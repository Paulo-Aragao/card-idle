"""Poses de vitoria/derrota dos duelistas (estilo Duel Links) -> ui/duelists/poses.webp + atlas.json (campo `poses`).

Fonte: ui/duelists-src/DM/<Pasta>/ (copiado por `python tools/build_duelists.py --import <DM>`; ver duelists_src.py).
Uso: python tools/build_poses.py   (rode build_duelists.py antes: ele gera a ordem das linhas)
Colunas do atlas (CELL x CELL, pes na base): 0 = vitoria, 1 = derrota, 2 = vitoria 2 (so Kaiba/Yami Yugi).
Pose que falta no pacote: pasta alternativa do mesmo personagem; senao composto base_body + rosto
(feliz para vitoria, envergonhado/preocupado para derrota). Todo o elenco DM tem win e lose; `poses.win2` pode ser null.
`poseSrc` no atlas registra a origem de cada pose (arquivo | alt | composto).
"""
import json, os
import os as _os
_os.chdir(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), ".."))  # caminhos relativos (ui/, data/...) resolvem a partir da raiz do repo
from PIL import Image
from duelists_src import pose_image, trim

OUT = "ui/duelists"
CELL = 200
KINDS = ["win", "lose", "win2"]


def main():
    atlas = json.load(open(f"{OUT}/atlas.json", encoding="utf-8"))
    order = atlas["order"]
    img = Image.new("RGBA", (len(KINDS) * CELL, len(order) * CELL), (0, 0, 0, 0))
    missing, comp = [], []
    for row, slug in enumerate(order):
        d = atlas["duelists"][slug]
        have, src = {}, {}
        for col, kind in enumerate(KINDS):
            how, im = pose_image(slug, kind)
            if im is None:
                have[kind] = None
                continue
            im = trim(im)
            k = min(CELL / im.width, CELL / im.height)
            im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
            img.alpha_composite(im, (col * CELL + (CELL - im.width) // 2, row * CELL + CELL - im.height))
            have[kind] = col
            src[kind] = how
            if how == "composto":
                comp.append(f"{slug}.{kind}")
        if have["win"] is None or have["lose"] is None:
            missing.append(slug)
        d["poses"] = {"win": have["win"] if have["win"] is not None else have["lose"], "lose": have["lose"] if have["lose"] is not None else have["win"], "win2": have["win2"]}
        if d["poses"]["win"] is None:
            d["poses"] = None
        d["poseSrc"] = src
    atlas["poseCell"] = CELL
    atlas["poseCols"] = len(KINDS)
    img.save(f"{OUT}/poses.webp", quality=84, method=6)
    json.dump(atlas, open(f"{OUT}/atlas.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("poses.webp", os.path.getsize(f"{OUT}/poses.webp") // 1024, "KB; compostas:", comp, "; sem pose:", missing)


if __name__ == "__main__":
    main()
