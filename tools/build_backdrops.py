"""Arte de fundo da arena (arte grande do rival) -> ui/duelists/art/<slug>.webp + campo `art` no atlas.json.

Fonte: ui/duelists-src/DM/<Pasta>/ (copiado por `python tools/build_duelists.py --import <DM>`; ver duelists_src.py).
Uso: python tools/build_backdrops.py   (rode build_duelists.py e build_poses.py antes)
Ordem de preferencia do busto (a primeira que existir vence):
  1. extras/Cutin002.png  (512x512, busto dramatico com rosto)
  2. extras/Chara002.png  (~500x960, busto com fade embaixo)
  3. win_pose.png (1024^2, recortada pelo alpha)
  4. composto base_body + rosto neutro (so os 62% de cima: busto) — Bakura, Valon, Rafael, Dartz
Tambem gera as poses grandes `art/<slug>.win.webp` / `.lose.webp` (lado maior <= 420 px, carregadas so ao fim do
duelo) com a mesma regra de duelists_src.pose_image (arquivo -> alternativa -> composto) e grava `artPose`.
Apaga de art/ os arquivos de slugs que sairam do elenco. WebP lossy com alpha (qualidade reduzida ate MAX_KB).
"""
import io, json, os
import os as _os
_os.chdir(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), ".."))  # caminhos relativos (ui/, data/...) resolvem a partir da raiz do repo
from PIL import Image
from duelists_src import folder, find, composite, pose_image, trim

OUT = "ui/duelists"
ART = f"{OUT}/art"
MAX_SIDE = 512
MAX_KB = 60
SOURCES = ["extras/Cutin002.png", "extras/Chara002.png", "win_pose.png"]


def encode(im, max_kb=MAX_KB, start=85):
    for q in range(start, 45, -5):
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=q, method=6)
        if buf.tell() <= max_kb * 1024:
            return buf.getvalue(), q
    return buf.getvalue(), q


def bust(slug):
    for rel in SOURCES:
        p = os.path.join(folder(slug), rel)
        if os.path.exists(p):
            return rel, Image.open(p).convert("RGBA")
    im = composite(slug, [0])
    if im is None:
        return None, None
    im = trim(im)
    return "composto", im.crop((0, 0, im.width, round(im.height * 0.62)))


def main():
    atlas = json.load(open(f"{OUT}/atlas.json", encoding="utf-8"))
    os.makedirs(ART, exist_ok=True)
    keep = set()
    total, posetotal, fallback = 0, 0, []
    for slug in atlas["order"]:
        d = atlas["duelists"][slug]
        rel, im = bust(slug)
        if im is None:
            d["art"] = None
            d["artPose"] = None
            fallback.append(slug)
            continue
        im = trim(im, MAX_SIDE)
        data, q = encode(im)
        open(f"{ART}/{slug}.webp", "wb").write(data)
        keep.add(f"{slug}.webp")
        d["art"] = f"{slug}.webp"
        d["artSize"] = [im.width, im.height]
        total += len(data)
        poses = {}
        for kind in ("win", "lose"):
            how, pim = pose_image(slug, kind)
            if pim is None:
                poses[kind] = None
                continue
            pdata, _ = encode(trim(pim, 420), 48, 80)
            open(f"{ART}/{slug}.{kind}.webp", "wb").write(pdata)
            keep.add(f"{slug}.{kind}.webp")
            poses[kind] = f"{slug}.{kind}.webp"
            posetotal += len(pdata)
        d["artPose"] = {"win": poses["win"] or poses["lose"], "lose": poses["lose"] or poses["win"]}
        print(f"{slug:22} {rel:22} {im.width}x{im.height} q{q} {len(data)/1024:.0f} KB")
    for f in os.listdir(ART):
        if f not in keep:
            os.remove(os.path.join(ART, f))
    atlas["artDir"] = "art"
    with open(f"{OUT}/atlas.json", "w", encoding="utf-8") as f:
        json.dump(atlas, f, ensure_ascii=False, indent=1)
    print(f"fundos {total/1024:.0f} KB; poses grandes {posetotal/1024:.0f} KB; sem arte: {fallback}")


if __name__ == "__main__":
    main()
