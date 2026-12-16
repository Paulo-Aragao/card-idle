"""
Arte e cadastro das Magias novas do rebalance (#972+), lidas de data/spells.json.

Cada Magia ganha uma cena 22x22 (degradê vertical c1→c2 + moldura de pontos) com o ícone 16x16 de ui/icons/ no centro,
cores de 15 bits (GBA), folha cards/NNN.png e entrada em data/cards.json (match_method "custom").
Arte 100% gerada aqui: nada é baixado.   Uso:  python tools/gen_spell_art.py && python tools/build_art.py
"""

import json
from pathlib import Path

from PIL import Image

from custom_art import gba15, write_sheet

ROOT = Path(__file__).resolve().parent.parent
SPELLS = json.loads((ROOT / "data" / "spells.json").read_text(encoding="utf8"))


def hex2rgb(h):
    return tuple(int(h[i : i + 2], 16) for i in (1, 3, 5))


def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def draw(spell):
    c1, c2 = hex2rgb(spell["art"]["c1"]), hex2rgb(spell["art"]["c2"])
    im = Image.new("RGB", (22, 22))
    px = im.load()
    for y in range(22):
        for x in range(22):
            px[x, y] = mix(c1, c2, y / 21)
    for i in range(0, 22, 3):  # faíscas nos cantos
        for x, y in ((i, 0), (21 - i, 21)):
            px[x, y] = mix(c2, (255, 255, 255), 0.6)
    icon = Image.open(ROOT / "ui" / "icons" / f"{spell['art']['icon']}.png").convert("RGBA")
    if icon.size != (16, 16):
        icon = icon.resize((16, 16), Image.NEAREST)
    shadow = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    shadow.putalpha(icon.getchannel("A").point(lambda a: 150 if a > 40 else 0))
    rgba = im.convert("RGBA")
    rgba.alpha_composite(shadow, (4, 4))
    rgba.alpha_composite(icon, (3, 3))
    return gba15(rgba.convert("RGB"))


def entry(sid, spell):
    return {
        "tsc_number": int(sid),
        "tsc_id": sid,
        "tsc_name": spell["name"],
        "tsc_password": None,
        "pixelart_image": f"cards/{sid}.png",
        "has_pixelart": True,
        "is_game_only": True,
        "match_method": "custom",
        "sacred_cards": {"deck_cost": 0, "card_type": spell.get("type", "Magic"), "monster_type": None, "type": None, "alignment": None, "level": None, "atk": None, "def": None},
        "ygoprodeck": {"id": None, "name": spell["name"], "type": "Trap Card" if spell.get("type") == "Trap" else "Spell Card", "humanReadableCardType": "Normal Trap" if spell.get("type") == "Trap" else "Normal Spell", "frameType": "trap" if spell.get("type") == "Trap" else "spell", "desc": "", "atk": None, "def": None, "level": None, "race": "Normal", "attribute": None},
    }


def main():
    db_path = ROOT / "data" / "cards.json"
    db = json.loads(db_path.read_text(encoding="utf8"))
    for sid, spell in SPELLS.items():
        if not spell.get("art"):  # perfil customizado de carta existente (sem arte própria): não mexe na folha nem no cadastro
            continue
        write_sheet(draw(spell), int(sid))
        cur = next((c for c in db["cards"] if c["tsc_id"] == sid), None)
        if cur:
            desc = (cur.get("ygoprodeck") or {}).get("desc") or ""
            cur.update(entry(sid, spell))
            cur["ygoprodeck"]["desc"] = desc  # mantém o texto editado no editor de cartas
        else:
            db["cards"].append(entry(sid, spell))
    db["cards"].sort(key=lambda c: c["tsc_number"])
    db["metadata"]["total_entries"] = len(db["cards"])
    db_path.write_text(json.dumps(db, ensure_ascii=False, indent=2), encoding="utf8")
    print(f"{len(SPELLS)} Magias -> cards/NNN.png + data/cards.json. Rode `python tools/build_art.py`.")


if __name__ == "__main__":
    main()
