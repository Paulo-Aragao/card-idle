"""Empacota os retratos dos duelistas (ui/duelists-src/<Nome>/*.png, gitignored) em atlas leves.

Entrada por duelista: expressões 240x240
("Chara007_N #id.png", N = 1..8). Variantes duplicadas (mesmo N) e *_Alt_* / Cutin* são ignoradas.
Saída (ui/duelists/):
  faces.webp   linhas = duelistas, colunas = expressões (FACE px quadrado)
  atlas.json   { face, faceCols, order:[slug], duelists:{slug:{name,row,faces,body}} }
Expressões (convenção do Duel Links): 1 neutra, 2 feliz, 3 brava, 4 surpresa, 5 preocupada, 6 envergonhada, 7/8 extras.
Uso: python build_duelists.py [pasta_fonte]
"""
import json, os, re, sys, unicodedata
from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else "ui/duelists-src"
OUT = "ui/duelists"
FACE = 96
FACE_COLS = 8


def slug(name):
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def main():
    os.makedirs(OUT, exist_ok=True)
    names = sorted(d for d in os.listdir(SRC) if os.path.isdir(os.path.join(SRC, d)))
    faces_img = Image.new("RGBA", (FACE_COLS * FACE, len(names) * FACE), (0, 0, 0, 0))
    meta = {}
    for row, name in enumerate(names):
        folder = os.path.join(SRC, name)
        faces = {}
        for f in sorted(os.listdir(folder)):
            if not f.lower().endswith(".png") or f.lower().startswith("cutin") or "_alt_" in f.lower():
                continue
            m = re.match(r"Chara007(?:_(\d+))?", f)
            if not m:
                continue
            if m.group(1) not in (None, "0"):  # _0 / sem número = corpo inteiro SEM rosto: não usado
                faces.setdefault(int(m.group(1)), f)
        for i, n in enumerate(sorted(faces)[:FACE_COLS]):
            im = Image.open(os.path.join(folder, faces[n])).convert("RGBA").resize((FACE, FACE), Image.LANCZOS)
            faces_img.alpha_composite(im, (i * FACE, row * FACE))
        meta[slug(name)] = {"name": name, "row": row, "faces": min(len(faces), FACE_COLS)}
    faces_img.save(f"{OUT}/faces.webp", lossless=True, quality=100, method=6)
    atlas = {"face": FACE, "faceCols": FACE_COLS, "order": [slug(n) for n in names], "duelists": meta}
    with open(f"{OUT}/atlas.json", "w", encoding="utf-8") as fh:
        json.dump(atlas, fh, ensure_ascii=False, indent=1)
    print(len(names), "duelistas;", {k: os.path.getsize(f"{OUT}/{k}") // 1024 for k in ("faces.webp",)}, "KB")


main()
