"""
Arte e cadastro das Magias de Campo novas (#935+), lidas de data/fields.json.

Para cada campo T(...) / E(...) desenha uma cena 22x22 em pixel art (céu em degradê + relevo da cena
na cor do campo + o ícone 16x16 do Tipo/Atributo de ui/icons/), aplica cores de 15 bits (GBA),
grava cards/NNN.png (folha 28x32) e cadastra/atualiza a carta em data/cards.json (match_method "custom").
Arte 100% gerada aqui: nada é baixado.

Uso:  python tools/gen_field_art.py && python tools/build_art.py
"""

import json
import math
import re
from pathlib import Path

from PIL import Image

from custom_art import gba15, write_sheet

ROOT = Path(__file__).resolve().parent.parent  # raiz do repo (este script fica em tools/)
ICONS = ROOT / "ui" / "icons"
DEFS = json.loads((ROOT / "data" / "fields.json").read_text(encoding="utf8"))["defs"]
# campos gerados (1 por Tipo / Atributo): vêm de data/fields.json; os clássicos do GBA já têm folha própria
FIELDS = [
    dict(id=d["id"], kind=d["kind"], key=(d["boost"] or d["elements"])[0], name=d["name"], color=d["color"], scene=d["scene"])
    for d in DEFS.values()
    if d["kind"] in ("type", "element")
]


def hex2rgb(h):
    return tuple(int(h[i : i + 2], 16) for i in (1, 3, 5))


def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def shade(c, f):
    return tuple(max(0, min(255, round(v * f))) for v in c)


def terrain_height(scene, x):
    """altura do relevo (em pixels a partir de baixo) para a coluna x (0..21)"""
    t = x / 21
    if scene in ("peaks", "volcano"):
        h = 9 + 6 * abs(math.sin(t * math.pi * 2.2)) - (3 if scene == "volcano" and 9 <= x <= 12 else 0)
    elif scene in ("sea", "reef"):
        h = 6 + (1 if x % 4 < 2 else 0)
    elif scene == "sky":
        h = 4 + 2 * math.sin(t * math.pi * 3)
    elif scene in ("tower", "factory"):
        h = 6 + (10 if 9 <= x <= 12 else 0) + (5 if scene == "factory" and x in (3, 4, 16, 17) else 0)
    elif scene == "arena":
        h = 7 + (4 if x < 3 or x > 18 else 0) + (2 if x % 3 == 0 else 0)
    elif scene == "graves":
        h = 5 + (3 if x % 5 == 2 else 0)
    elif scene in ("forest", "swamp"):
        h = 7 + 4 * abs(math.sin(t * math.pi * 4))
    elif scene == "hell":
        h = 6 + 5 * abs(math.sin(t * math.pi * 5))
    elif scene == "storm":
        h = 7 + 2 * math.sin(t * math.pi * 2)
    else:  # plains
        h = 5 + math.sin(t * math.pi)
    return int(h)


SKY = {
    "volcano": ((60, 16, 16), (200, 80, 30)),
    "hell": ((30, 8, 30), (120, 30, 60)),
    "graves": ((20, 30, 30), (80, 100, 90)),
    "storm": ((30, 30, 60), (110, 110, 150)),
    "sea": ((40, 90, 170), (150, 210, 240)),
    "reef": ((20, 90, 120), (90, 200, 210)),
    "sky": ((90, 150, 230), (230, 240, 255)),
}


def draw(field):
    base = hex2rgb(field["color"])
    top, bottom = SKY.get(field["scene"], ((70, 110, 170), (210, 220, 200)))
    im = Image.new("RGB", (22, 22))
    px = im.load()
    for y in range(22):
        sky = mix(top, bottom, y / 21)
        for x in range(22):
            px[x, y] = sky
    # relevo em duas camadas (fundo mais claro)
    for layer, (dy, f) in enumerate(((3, 0.75), (0, 1.0))):
        col = shade(base, f if layer else 0.75)
        for x in range(22):
            h = terrain_height(field["scene"], (x + 5 * (1 - layer)) % 22) - dy
            for y in range(22 - max(0, h), 22):
                px[x, y] = shade(col, 1.15 if y == 22 - h else 1.0)
    if field["scene"] in ("sea", "reef"):
        for x in range(0, 22, 3):
            px[x, 21 - terrain_height(field["scene"], x)] = (240, 250, 255)
    if field["scene"] == "storm":
        for x, y in ((15, 2), (14, 3), (15, 4), (14, 5), (13, 6)):
            px[x, y] = (255, 240, 120)
    # ícone do Tipo/Atributo com sombra
    slug = field["key"].lower().replace(" ", "-")
    icon_path = ICONS / (f"type-{slug}.png" if field["kind"] == "type" else f"attr-{slug}.png")
    icon = Image.open(icon_path).convert("RGBA")
    if icon.size != (16, 16):
        icon = icon.resize((16, 16), Image.NEAREST)
    shadow = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    shadow.putalpha(icon.getchannel("A").point(lambda a: 150 if a > 40 else 0))
    rgba = im.convert("RGBA")
    rgba.alpha_composite(shadow, (4, 4))
    rgba.alpha_composite(icon, (3, 3))
    return gba15(rgba.convert("RGB"))


def upsert_card(cards, field):
    num = int(field["id"])
    entry = next((c for c in cards if c["tsc_id"] == field["id"]), None)
    data = {
        "tsc_number": num,
        "tsc_id": field["id"],
        "tsc_name": field["name"],
        "tsc_password": None,
        "pixelart_image": f"cards/{field['id']}.png",
        "has_pixelart": True,
        "is_game_only": True,
        "match_method": "custom",
        "sacred_cards": {"deck_cost": 0, "card_type": "Magic", "monster_type": None, "type": None, "alignment": None, "level": None, "atk": None, "def": None},
        "ygoprodeck": {"id": None, "name": field["name"], "type": "Spell Card", "humanReadableCardType": "Field Spell", "frameType": "spell", "desc": "", "atk": None, "def": None, "level": None, "race": "Field", "attribute": None},
    }
    if entry:
        entry.update(data)
    else:
        cards.append(data)


def main():
    db_path = ROOT / "data" / "cards.json"
    db = json.loads(db_path.read_text(encoding="utf8"))
    for f in FIELDS:
        write_sheet(draw(f), int(f["id"]))
        upsert_card(db["cards"], f)
    db["cards"].sort(key=lambda c: c["tsc_number"])
    db_path.write_text(json.dumps(db, ensure_ascii=False, indent=2), encoding="utf8")
    print(f"{len(FIELDS)} campos -> cards/NNN.png + data/cards.json. Rode `python tools/build_art.py`.")


if __name__ == "__main__":
    main()
