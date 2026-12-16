"""Amplia 3x (vizinho mais próximo) as ilustrações art/NNN.png para docs/relatorio-cartas/img/ (usadas por docs/RELATORIO-CARTAS.md)."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "relatorio-cartas" / "img"
OUT.mkdir(parents=True, exist_ok=True)
n = 0
for p in sorted((ROOT / "art").glob("[0-9][0-9][0-9].png")):
    im = Image.open(p).convert("RGBA")
    im.resize((im.width * 3, im.height * 3), Image.NEAREST).save(OUT / p.name, optimize=True)
    n += 1
print(f"{n} imagens em {OUT}")
