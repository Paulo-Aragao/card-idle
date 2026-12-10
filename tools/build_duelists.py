"""Empacota os rostos dos duelistas (elenco so Duel Monsters) num atlas leve.

Uso:
  python tools/build_duelists.py --import "E:/.../DuelLinks characters/DM"   # copia as fontes para ui/duelists-src/DM (gitignored)
  python tools/build_duelists.py                                            # gera ui/duelists/faces.webp + atlas.json
Depois: python tools/build_poses.py && python tools/build_backdrops.py

Fonte por duelista (ver duelists_src.py): DM/<Pasta>/faces/Chara007_N.png (240x240, Joey 360x360; N crescente =
1 neutra, 2 feliz, 3 brava, 4 surpresa, 5 preocupada, 6 envergonhada, 7/8 extras). Chara003_N (400x240) e ignorado.
Saida (ui/duelists/):
  faces.webp   linhas = duelistas (ordem de duelists_src.ROSTER), colunas = expressoes (FACE px), WebP q90
  atlas.json   { face, faceCols, order:[slug], duelists:{slug:{name,folder,row,faces}} }
Duelista com menos expressoes: `faces` = quantas existem (portraits.js cai para a neutra).
"""
import json, os, sys
import os as _os
_os.chdir(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), ".."))  # caminhos relativos (ui/, data/...) resolvem a partir da raiz do repo
from PIL import Image
from duelists_src import ROSTER, face_files, import_from

OUT = "ui/duelists"
FACE = 96
FACE_COLS = 8
NAMES = {"tea-gardner": "Téa Gardner", "bakura": "Bakura"}


def main():
    if len(sys.argv) > 2 and sys.argv[1] == "--import":
        import_from(sys.argv[2])
    os.makedirs(OUT, exist_ok=True)
    order = list(ROSTER)
    img = Image.new("RGBA", (FACE_COLS * FACE, len(order) * FACE), (0, 0, 0, 0))
    meta = {}
    missing = []
    for row, slug in enumerate(order):
        faces = face_files(slug)
        if not faces:
            missing.append(slug)
        for col, n in enumerate(sorted(faces)[:FACE_COLS]):
            im = Image.open(faces[n]).convert("RGBA")
            if im.width != im.height:  # garante quadrado
                side = min(im.size)
                im = im.crop((0, 0, side, side))
            img.alpha_composite(im.resize((FACE, FACE), Image.LANCZOS), (col * FACE, row * FACE))
        meta[slug] = {"name": NAMES.get(slug, ROSTER[slug][0]), "folder": ROSTER[slug][0], "row": row, "faces": min(len(faces), FACE_COLS)}
    img.save(f"{OUT}/faces.webp", quality=90, method=6)
    atlas = {"face": FACE, "faceCols": FACE_COLS, "order": order, "duelists": meta}
    with open(f"{OUT}/atlas.json", "w", encoding="utf-8") as fh:
        json.dump(atlas, fh, ensure_ascii=False, indent=1)
    print(len(order), "duelistas; faces.webp", os.path.getsize(f"{OUT}/faces.webp") // 1024, "KB; sem rosto:", missing)


if __name__ == "__main__":
    main()
