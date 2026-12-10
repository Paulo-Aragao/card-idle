#!/usr/bin/env python3
"""
Slice Yu-Gi-Oh!: The Sacred Cards pixelart sprite sheets (10x10 grids of 28x32 cards)
into individual PNG files and generate a JSON mapping each card to its real
YGOProDeck API data.

Usage:
    python tools/extract_cards.py
    python tools/extract_cards.py --scale 4
    python tools/extract_cards.py --slice-only
    python tools/extract_cards.py --json-only
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import re
from pathlib import Path
from typing import Any

import requests
from PIL import Image

# Sprite sheet grid geometry (The Spriters Resource - Sora's Sacred Cards sheets)
CARD_WIDTH = 28
CARD_HEIGHT = 32
STEP_X = 29  # 28px card + 1px green divider
STEP_Y = 33  # 32px card + 1px green divider
GRID_COLS = 10
GRID_ROWS = 10

YUGIPEDIA_API = "https://yugipedia.com/api.php"
YUGIPEDIA_PAGE = "List_of_Yu-Gi-Oh!_The_Sacred_Cards_cards"
YGOPRODECK_API = "https://db.ygoprodeck.com/api/v7/cardinfo.php"
USER_AGENT = "ygo-sacred-cards-mapper/1.0"

# Known TSC-name -> current TCG/YGOProDeck-name aliases for passwordless cards
PASSWORDLESS_NAME_ALIASES = {
    "Red-Eyes B. Dragon": "Red-Eyes Black Dragon",
}


def strip_wiki_markup(value: str) -> str:
    """Convert MediaWiki cell text into clean plain text."""
    text = value.strip()
    # Remove <ref>...</ref> and self-closing tags
    text = re.sub(r"<ref[^>]*>.*?</ref>", "", text, flags=re.S)
    text = re.sub(r"<[^>]+>", "", text)
    # Replace [[Target|Display]] -> Display, [[Display]] -> Display
    text = re.sub(r"\[\[[^|\]]+\|([^\]]+)\]\]", r"\1", text)
    text = re.sub(r"\[\[([^\]]+)\]\]", r"\1", text)
    # Strip wiki formatting quotes/double quotes
    text = text.replace("'''", "").replace("''", "").strip().strip('"').strip()
    return text


def parse_optional_int(value: str) -> int | None:
    cleaned = strip_wiki_markup(value).replace(",", "").strip()
    if re.fullmatch(r"-?\d+", cleaned):
        return int(cleaned)
    return None


def find_sprite_sheets(base_dir: Path) -> list[tuple[int, int, Path]]:
    """Find all Sacred Cards sprite sheet PNGs matching 'Cards <start>-<end>.png'."""
    sheets: list[tuple[int, int, Path]] = []
    pattern = re.compile(r"Cards\s+(\d+)-(\d+)\.png$", re.IGNORECASE)
    for file_path in sorted(base_dir.glob("*.png")):
        match = pattern.search(file_path.name)
        if match:
            start = int(match.group(1))
            end = int(match.group(2))
            sheets.append((start, end, file_path))
    sheets.sort(key=lambda item: item[0])
    return sheets


def slice_sprite_sheets(
    base_dir: Path,
    output_dir: Path,
    scale: int = 1,
    sheets_dir: Path | None = None,
) -> dict[int, str]:
    """Slice every 10x10 sprite sheet into individual PNG files and return {tsc_num: rel_path}."""
    sheets = find_sprite_sheets(sheets_dir or base_dir)
    if not sheets:
        print("Warning: No sprite sheets matching 'Cards <start>-<end>.png' were found.")
        return {}

    output_dir.mkdir(parents=True, exist_ok=True)
    rel_dir = output_dir.relative_to(base_dir).as_posix() if output_dir.is_relative_to(base_dir) else output_dir.as_posix()
    extracted: dict[int, str] = {}

    for start, end, sheet_path in sheets:
        expected_count = end - start + 1
        with Image.open(sheet_path) as img:
            w, h = img.size
            min_w = (GRID_COLS - 1) * STEP_X + CARD_WIDTH
            min_h = (GRID_ROWS - 1) * STEP_Y + CARD_HEIGHT
            if w < min_w or h < min_h:
                raise ValueError(
                    f"Unexpected dimensions for {sheet_path.name}: {w}x{h} (expected at least {min_w}x{min_h})"
                )

            count = 0
            for row in range(GRID_ROWS):
                for col in range(GRID_COLS):
                    card_num = start + row * GRID_COLS + col
                    if card_num > end:
                        break
                    left = col * STEP_X
                    top = row * STEP_Y
                    card_img = img.crop((left, top, left + CARD_WIDTH, top + CARD_HEIGHT))
                    if scale > 1:
                        card_img = card_img.resize(
                            (CARD_WIDTH * scale, CARD_HEIGHT * scale),
                            resample=Image.Resampling.NEAREST,
                        )
                    filename = f"{card_num:03d}.png"
                    card_img.save(output_dir / filename, format="PNG")
                    extracted[card_num] = f"{rel_dir}/{filename}"
                    count += 1

        print(f"Sliced {count:3d}/{expected_count} cards from {sheet_path.name} -> {output_dir}")

    return extracted


def fetch_sacred_cards_list() -> list[dict[str, Any]]:
    """Fetch and parse all 900 cards from Yugipedia's The Sacred Cards list."""
    print("Fetching Yu-Gi-Oh! The Sacred Cards card list (001-900) from Yugipedia...")
    resp = requests.get(
        YUGIPEDIA_API,
        params={
            "action": "parse",
            "page": YUGIPEDIA_PAGE,
            "prop": "wikitext",
            "format": "json",
        },
        headers={"User-Agent": USER_AGENT},
        timeout=30,
    )
    resp.raise_for_status()
    wikitext = resp.json()["parse"]["wikitext"]["*"]

    cards: list[dict[str, Any]] = []
    for block in re.split(r"\n\|-\s*\n", wikitext):
        lines = [
            line.strip()
            for line in block.strip().splitlines()
            if line.strip().startswith("|")
            and not line.strip().startswith(("|-", "|}"))
        ]
        if len(lines) < 11:
            continue

        num_str = lines[0].lstrip("|").strip()
        if not num_str.isdigit():
            continue

        tsc_number = int(num_str)
        tsc_name = strip_wiki_markup(lines[1].lstrip("|"))
        deck_cost = parse_optional_int(lines[2].lstrip("|"))
        card_type = strip_wiki_markup(lines[3].lstrip("|")) or None
        monster_type = strip_wiki_markup(lines[4].lstrip("|")) or None
        race_type = strip_wiki_markup(lines[5].lstrip("|")) or None
        alignment = strip_wiki_markup(lines[6].lstrip("|")) or None
        level = parse_optional_int(lines[7].lstrip("|"))
        atk = parse_optional_int(lines[8].lstrip("|"))
        defense = parse_optional_int(lines[9].lstrip("|"))

        raw_pw = strip_wiki_markup(lines[10].lstrip("|"))
        pw_digits = re.sub(r"[^0-9]", "", raw_pw)
        password = pw_digits if len(pw_digits) >= 7 else None

        cards.append(
            {
                "tsc_number": tsc_number,
                "tsc_id": f"{tsc_number:03d}",
                "tsc_name": tsc_name,
                "tsc_password": password,
                "sacred_cards": {
                    "deck_cost": deck_cost,
                    "card_type": card_type,
                    "monster_type": monster_type,
                    "type": race_type,
                    "alignment": alignment,
                    "level": level,
                    "atk": atk,
                    "def": defense,
                },
            }
        )

    cards.sort(key=lambda c: c["tsc_number"])
    print(f"Loaded {len(cards)} cards from Yugipedia.")
    return cards


def fetch_ygoprodeck_cards() -> list[dict[str, Any]]:
    """Fetch the full real card database from YGOProDeck API in a single request."""
    print("Fetching real card database from YGOProDeck API...")
    resp = requests.get(
        YGOPRODECK_API,
        headers={"User-Agent": USER_AGENT},
        timeout=60,
    )
    resp.raise_for_status()
    data = resp.json()["data"]
    print(f"Loaded {len(data)} cards from YGOProDeck API.")
    return data


def format_ygoprodeck_entry(card: dict[str, Any], matched_password: str | None) -> dict[str, Any]:
    """Extract the most useful fields from a YGOProDeck API card object."""
    images = card.get("card_images") or []
    # Prefer the specific alternate art matching the TSC password when available
    chosen_image = images[0] if images else {}
    if matched_password and images:
        pw_int = int(matched_password)
        for img in images:
            if int(img.get("id", -1)) == pw_int:
                chosen_image = img
                break

    return {
        "id": card.get("id"),
        "name": card.get("name"),
        "type": card.get("type"),
        "humanReadableCardType": card.get("humanReadableCardType"),
        "frameType": card.get("frameType"),
        "desc": card.get("desc"),
        "atk": card.get("atk"),
        "def": card.get("def"),
        "level": card.get("level"),
        "race": card.get("race"),
        "attribute": card.get("attribute"),
        "archetype": card.get("archetype"),
        "ygoprodeck_url": card.get("ygoprodeck_url"),
        "image_url": chosen_image.get("image_url"),
        "image_url_small": chosen_image.get("image_url_small"),
        "image_url_cropped": chosen_image.get("image_url_cropped"),
    }


def compute_missing_ranges(present_numbers: set[int], total: int = 900) -> list[str]:
    """Return human-readable missing number ranges like ['001-100', '801-900']."""
    missing = sorted(set(range(1, total + 1)) - present_numbers)
    if not missing:
        return []
    ranges: list[str] = []
    start = prev = missing[0]
    for num in missing[1:]:
        if num == prev + 1:
            prev = num
        else:
            ranges.append(f"{start:03d}-{prev:03d}" if start != prev else f"{start:03d}")
            start = prev = num
    ranges.append(f"{start:03d}-{prev:03d}" if start != prev else f"{start:03d}")
    return ranges


def build_cards_json(
    base_dir: Path,
    output_dir: Path,
    json_path: Path,
    scale: int = 1,
    only_existing_images: bool = False,
) -> dict[str, Any]:
    """Link Sacred Cards entries to YGOProDeck API data and local sliced pixelart PNGs."""
    tsc_cards = fetch_sacred_cards_list()
    ygo_cards = fetch_ygoprodeck_cards()

    by_id: dict[int, dict[str, Any]] = {}
    by_name: dict[str, dict[str, Any]] = {}
    for card in ygo_cards:
        by_id[int(card["id"])] = card
        for img in card.get("card_images", []):
            if "id" in img:
                by_id.setdefault(int(img["id"]), card)
        by_name[card["name"].lower()] = card

    rel_dir = output_dir.relative_to(base_dir).as_posix() if output_dir.is_relative_to(base_dir) else output_dir.as_posix()
    present_images: set[int] = set()
    entries: list[dict[str, Any]] = []

    matched_total = 0
    matched_with_pixelart = 0
    game_only_total = 0

    for item in tsc_cards:
        num = item["tsc_number"]
        img_file = output_dir / f"{num:03d}.png"
        has_pixelart = img_file.exists()
        if has_pixelart:
            present_images.add(num)
        elif only_existing_images:
            continue

        password = item["tsc_password"]
        matched_card = None
        match_method = None

        # 1. Exact Konami passcode match (covers all real OCG/TCG cards with passwords)
        if password:
            matched_card = by_id.get(int(password))
            if matched_card:
                match_method = "password"
        # 2. Passwordless entries only (Egyptian Gods + alt-art duplicates without passwords)
        else:
            lookup_name = PASSWORDLESS_NAME_ALIASES.get(item["tsc_name"], item["tsc_name"])
            matched_card = by_name.get(lookup_name.lower())
            if matched_card:
                match_method = "name_passwordless"

        is_game_only = matched_card is None
        if is_game_only:
            game_only_total += 1
        else:
            matched_total += 1
            if has_pixelart:
                matched_with_pixelart += 1

        entries.append(
            {
                "tsc_number": num,
                "tsc_id": item["tsc_id"],
                "tsc_name": item["tsc_name"],
                "tsc_password": password,
                "pixelart_image": f"{rel_dir}/{num:03d}.png" if has_pixelart else None,
                "has_pixelart": has_pixelart,
                "is_game_only": is_game_only,
                "match_method": match_method,
                "sacred_cards": item["sacred_cards"],
                "ygoprodeck": format_ygoprodeck_entry(matched_card, password) if matched_card else None,
            }
        )

    payload = {
        "metadata": {
            "game": "Yu-Gi-Oh! The Sacred Cards",
            "total_entries": len(entries),
            "total_game_cards": len(tsc_cards),
            "sliced_images_count": len(present_images),
            "missing_image_ranges": compute_missing_ranges(present_images, total=len(tsc_cards)),
            "matched_ygoprodeck_count": matched_total,
            "matched_with_pixelart_count": matched_with_pixelart,
            "game_only_unmatched_count": game_only_total,
            "sprite_size": {
                "width": CARD_WIDTH * scale,
                "height": CARD_HEIGHT * scale,
            },
            "sources": {
                "card_list": f"https://yugipedia.com/wiki/{YUGIPEDIA_PAGE}",
                "card_api": YGOPRODECK_API,
            },
        },
        "cards": entries,
    }

    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    print(f"Wrote {json_path} ({len(entries)} entries, {matched_total} matched to YGOProDeck, {game_only_total} game-only).")
    return payload


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Slice Yu-Gi-Oh! The Sacred Cards sprite sheets and generate a YGOProDeck-linked JSON."
    )
    parser.add_argument(
        "--input-dir",
        type=Path,
        default=Path(__file__).resolve().parent.parent,
        help="Repo root; default outputs go to <input-dir>/cards and <input-dir>/data/cards.json (default: repo root).",
    )
    parser.add_argument(
        "--sheets-dir",
        type=Path,
        default=None,
        help="Directory containing the sprite sheet PNGs (default: <input-dir>/sources/gba-sheets).",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=None,
        help="Directory to save individual sliced card PNGs (default: <input-dir>/cards).",
    )
    parser.add_argument(
        "--json-out",
        type=Path,
        default=None,
        help="Output path for the generated JSON file (default: <input-dir>/data/cards.json).",
    )
    parser.add_argument(
        "--scale",
        type=int,
        default=1,
        help="Integer nearest-neighbor upscale factor for sliced sprites (default: 1 = native 28x32).",
    )
    parser.add_argument(
        "--slice-only",
        action="store_true",
        help="Only slice the sprite sheets into individual PNG files.",
    )
    parser.add_argument(
        "--json-only",
        action="store_true",
        help="Only generate cards.json without re-slicing images.",
    )
    parser.add_argument(
        "--only-existing-images",
        action="store_true",
        help="Include only cards that have a sliced PNG in the generated JSON.",
    )
    args = parser.parse_args()

    if args.scale < 1:
        raise ValueError("--scale must be >= 1")

    base_dir = args.input_dir.resolve()
    sheets_dir = (args.sheets_dir or (base_dir / "sources" / "gba-sheets")).resolve()
    output_dir = (args.output_dir or (base_dir / "cards")).resolve()
    json_path = (args.json_out or (base_dir / "data" / "cards.json")).resolve()

    if not args.json_only:
        slice_sprite_sheets(base_dir=base_dir, output_dir=output_dir, scale=args.scale, sheets_dir=sheets_dir)

    if not args.slice_only:
        build_cards_json(
            base_dir=base_dir,
            output_dir=output_dir,
            json_path=json_path,
            scale=args.scale,
            only_existing_images=args.only_existing_images,
        )


if __name__ == "__main__":
    main()
