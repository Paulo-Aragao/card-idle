"""
Pipeline de arte do Sacred Cards Idle.

1. Recorta só a ilustração (22x22 texels em x=3..24, y=3..24) de cada folha `cards/NNN.png` (28x32,
   com a moldura do GBA) para `art/NNN.png` e monta `art/atlas.png` (30 colunas) que o jogo carrega
   numa única requisição. A moldura passa a ser desenhada pelo jogo (js/cardFrame.js).
2. Converte os ícones de raridade `ui/raritys/{N,R,SR,UR}.png` (223x54, HD) em pixel art 18x9
   (`ui/raritys/px/{common,rare,super,legend}.png`), com a paleta amostrada do original
   e letras de uma fonte 4x5 desenhada à mão.

Uso:  python tools/build_art.py
"""

from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent  # raiz do repo (este script fica em tools/)
CARDS = ROOT / "cards"
ART = ROOT / "art"
ART_BOX = (3, 3, 25, 25)  # left, top, right, bottom (exclusivo) -> 22x22
ART_SIZE = 22
ATLAS_COLS = 30


def build_art():
    ART.mkdir(exist_ok=True)
    sheets = sorted(CARDS.glob("[0-9][0-9][0-9].png"))
    top = max(int(p.stem) for p in sheets)  # ids não são contíguos (900 + #901 + campos 935+)
    rows = (top + ATLAS_COLS - 1) // ATLAS_COLS
    atlas = Image.new("RGBA", (ATLAS_COLS * ART_SIZE, rows * ART_SIZE), (0, 0, 0, 0))
    for i, path in enumerate(sheets):
        num = int(path.stem)
        im = Image.open(path).convert("RGBA")
        if im.size != (28, 32):
            raise SystemExit(f"{path.name}: esperado 28x32, veio {im.size}")
        art = im.crop(ART_BOX)
        art.save(ART / path.name)
        idx = num - 1
        atlas.paste(art, ((idx % ATLAS_COLS) * ART_SIZE, (idx // ATLAS_COLS) * ART_SIZE))
    atlas.save(ART / "atlas.png", optimize=True)
    print(f"{len(sheets)} arts -> art/NNN.png + art/atlas.png ({atlas.size[0]}x{atlas.size[1]})")


# ---------------------------------------------------------------------------
# Ícones de raridade em pixel art
# ---------------------------------------------------------------------------

FONT = {
    "N": ["X..X", "XX.X", "X.XX", "X..X", "X..X"],
    "R": ["XXX.", "X..X", "XXX.", "X.X.", "X..X"],
    "S": [".XXX", "X...", ".XX.", "...X", "XXX."],
    "U": ["X..X", "X..X", "X..X", "X..X", ".XX."],
}
# fonte 3x5 para o SEC (3 letras precisam caber no mesmo 18x9)
FONT_SMALL = {
    "S": ["XXX", "X..", "XXX", "..X", "XXX"],
    "E": ["XXX", "X..", "XX.", "X..", "XXX"],
    "C": [".XX", "X..", "X..", "X..", ".XX"],
}
ICONS = {"N": "common", "R": "rare", "SR": "super", "UR": "legend", "SEC": "secret"}
W, H = 18, 9
OUTLINE = (24, 16, 10, 255)
INK = (255, 252, 240, 255)
INK_SHADOW = (30, 20, 40, 255)


def sample(im, x, y):
    r, g, b, a = im.getpixel((int(x), int(y)))
    return (r, g, b, 255)


def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3)) + (255,)


def shade(c, f):
    return tuple(max(0, min(255, round(v * f))) for v in c[:3]) + (255,)


PRISM = [(255, 80, 110), (255, 190, 60), (120, 240, 120), (70, 200, 255), (190, 110, 255), (255, 90, 200)]


def prism_color(t, y):
    """Arco-íris em diagonal (desloca 1 tom a cada 3 linhas), escurecido para as letras brancas destacarem."""
    pos = (t * (len(PRISM) - 1) + y / 3) % (len(PRISM) - 1)
    i = int(pos)
    c = mix(PRISM[i], PRISM[i + 1], pos - i)
    return mix(c, (60, 20, 80, 255), 0.38)


def build_rarity_icons():
    src_dir = ROOT / "ui" / "raritys"
    out_dir = src_dir / "px"
    out_dir.mkdir(exist_ok=True)
    for label, name in ICONS.items():
        prism = label == "SEC"
        if prism:
            # SEC não tem PNG de origem: faixa prismática (arco-íris sobre prata)
            c_left = c_right = (200, 200, 215, 255)
            stripe = (90, 40, 120, 255)
        else:
            src = Image.open(src_dir / f"{label}.png").convert("RGBA")
            sw, sh = src.size
            # paleta: começo e fim do gradiente da faixa + cor da listra diagonal
            c_left = sample(src, sw * 0.32, sh * 0.5)
            c_right = sample(src, sw * 0.97, sh * 0.85)
            stripe = sample(src, sw * 0.16, sh * 0.82)
        px = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        put = px.putpixel
        # paralelogramo: borda esquerda inclinada (1 px a cada 2 linhas), direita reta
        for y in range(H):
            x0 = (H - 1 - y) // 2
            for x in range(x0, W):
                edge = x == x0 or x == W - 1 or y == 0 or y == H - 1
                if edge:
                    put((x, y), OUTLINE)
                    continue
                t = (x - x0) / max(1, W - 1 - x0)
                c = prism_color(t, y) if prism else mix(c_left, c_right, t)
                # 3 tons: brilho em cima, sombra embaixo (bevel de 1 texel)
                if y == 1:
                    c = shade(c, 1.25)
                elif y == H - 2:
                    c = shade(c, 0.72)
                # listra diagonal escura perto da ponta, como no original
                if x - x0 in (1, 2):
                    c = stripe if x - x0 == 1 else shade(stripe, 1.2)
                put((x, y), c)
        # letras alinhadas à direita, 1 px de respiro
        glyphs = [(FONT_SMALL if prism else FONT)[ch] for ch in label]
        text_w = sum(len(g[0]) for g in glyphs) + (len(glyphs) - 1)
        cx = W - 2 - text_w
        cy = 2
        for g in glyphs:
            for gy, row in enumerate(g):
                for gx, cell in enumerate(row):
                    if cell != "X":
                        continue
                    sx, sy = cx + gx + 1, cy + gy + 1
                    if 0 < sx < W - 1 and 0 < sy < H - 1 and px.getpixel((sx, sy)) != INK:
                        put((sx, sy), INK_SHADOW)
                    put((cx + gx, cy + gy), INK)
            cx += len(g[0]) + 1
        px.save(out_dir / f"{name}.png")
    print("ícones de raridade -> ui/raritys/px/{common,rare,super,legend,secret}.png (18x9)")


if __name__ == "__main__":
    build_art()
    build_rarity_icons()
