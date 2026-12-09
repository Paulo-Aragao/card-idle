"""Poses de vitória/derrota dos duelistas (estilo Duel Links) -> ui/duelists/poses.webp + atlas.json (campo `poses`).

Fonte: pasta do pacote de personagens (DM/GX/5Ds/DSOD/<Nome>/{win_pose,win_pose_2,lose_pose}.png, 1024x1024 com rosto).
Uso: python build_poses.py "E:/Jogos-e-Mods/Engenharia-Reversa/Recomp/DuelLinks characters"
Colunas do atlas (CELL x CELL cada, pés na base): 0 = vitória, 1 = derrota, 2 = vitória 2.
Quando falta uma pose, o atlas.json aponta a alternativa (`win`/`lose` = coluna a usar) ou null (usar o rosto grande).
Duelistas sem pasta no pacote (ex.: Shay Obsidian, Vagabond) ficam com poses = null.
Rode build_duelists.py antes (gera a ordem das linhas).
"""
import json, os, sys
from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else "E:/Jogos-e-Mods/Engenharia-Reversa/Recomp/DuelLinks characters"
OUT = "ui/duelists"
CELL = 200
ALIAS = {"Téa Gardner": "Tea Gardner", "Jessie Anderson": "Jesse Anderson"}
FILES = ["win_pose", "lose_pose", "win_pose_2"]


def candidates(name):
    want = ALIAS.get(name, name)
    out = []
    for series in sorted(os.listdir(SRC)):
        p = os.path.join(SRC, series, want)
        if os.path.isdir(p):
            out.append(p)
    return out


def score(folder):
    return sum(os.path.exists(os.path.join(folder, f + ".png")) for f in FILES[:2]) * 10 + os.path.exists(os.path.join(folder, FILES[2] + ".png"))


def main():
    atlas = json.load(open(f"{OUT}/atlas.json", encoding="utf-8"))
    order = atlas["order"]
    img = Image.new("RGBA", (len(FILES) * CELL, len(order) * CELL), (0, 0, 0, 0))
    for row, slug in enumerate(order):
        d = atlas["duelists"][slug]
        folders = candidates(d["name"])
        if not folders:
            d["poses"] = None
            continue
        folder = max(folders, key=score)
        have = []
        for col, f in enumerate(FILES):
            p = os.path.join(folder, f + ".png")
            if not os.path.exists(p):
                have.append(False)
                continue
            im = Image.open(p).convert("RGBA")
            im = im.crop(im.getbbox())
            k = min(CELL / im.width, CELL / im.height)
            im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
            img.alpha_composite(im, (col * CELL + (CELL - im.width) // 2, row * CELL + CELL - im.height))
            have.append(True)
        win = 0 if have[0] else (2 if have[2] else (1 if have[1] else None))
        lose = 1 if have[1] else (0 if have[0] else None)
        d["poses"] = {"win": win, "lose": lose, "win2": 2 if have[2] else None}
    atlas["poseCell"] = CELL
    atlas["poseCols"] = len(FILES)
    img.save(f"{OUT}/poses.webp", quality=88, method=6)
    json.dump(atlas, open(f"{OUT}/atlas.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    missing = [s for s in order if not atlas["duelists"][s]["poses"]]
    print("poses.webp", os.path.getsize(f"{OUT}/poses.webp") // 1024, "KB; sem pose:", missing)


main()
