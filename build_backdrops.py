"""Arte de fundo da arena (arte grande do rival) -> ui/duelists/art/<slug>.webp + campo `art` no atlas.json.

Fonte: pasta do pacote de personagens (DM/GX/5Ds/DSOD/<Nome>/...). Uso:
  python build_backdrops.py "E:/Jogos-e-Mods/Engenharia-Reversa/Recomp/DuelLinks characters"
Ordem de preferência por duelista (a primeira que existir vence):
  1. extras/Cutin002.png  (512x512, busto dramático com rosto)
  2. extras/Chara002.png  (~500x960, busto com fade embaixo)
  3. win_pose.png / lose_pose.png (1024², recortada pelo alpha)
  Sem nenhuma fonte (Shay Obsidian, Vagabond; Mako/Torneio Infinito nem estão no atlas) -> art = null
  e o jogo usa o fallback (rosto neutro ampliado e desfocado + tinta/emblema da cor do duelista).
Também gera as poses grandes `art/<slug>.win.webp` / `.lose.webp` (win_pose/lose_pose, lado maior <= 420 px, carregadas só ao
fim do duelo) e registra `artPose: {win, lose}` (nome do arquivo ou null; falta uma -> reaproveita a outra).
A imagem é recortada pelo bbox do alpha, limitada a 512 px de lado maior, WebP lossy com alpha
(qualidade 85, reduzida em passos até caber em MAX_KB). Rode build_duelists.py antes.
"""
import io, json, os, sys
from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else "E:/Jogos-e-Mods/Engenharia-Reversa/Recomp/DuelLinks characters"
OUT = "ui/duelists"
ART = f"{OUT}/art"
MAX_SIDE = 512
MAX_KB = 60
ALIAS = {"Téa Gardner": "Tea Gardner", "Jessie Anderson": "Jesse Anderson"}
SOURCES = ["extras/Cutin002", "extras/Chara002", "win_pose", "lose_pose"]


def folders(name):
    want = ALIAS.get(name, name)
    return [os.path.join(SRC, s, want) for s in sorted(os.listdir(SRC)) if os.path.isdir(os.path.join(SRC, s, want))]


def pick(name):
    best = None
    for rank, rel in enumerate(SOURCES):
        for f in folders(name):
            p = os.path.join(f, rel + ".png")
            if os.path.exists(p):
                return rel, p
    return best


def encode(im):
    for q in (85, 80, 75, 70, 65, 60, 55, 50):
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=q, method=6)
        if buf.tell() <= MAX_KB * 1024:
            return buf.getvalue(), q
    return buf.getvalue(), q


def trim(im, side):
    im = im.convert("RGBA")
    im = im.crop(im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox())
    k = min(1, side / max(im.size))
    return im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS) if k < 1 else im


def poses(name, slug):
    got = {}
    for kind in ("win", "lose"):
        for f in folders(name):
            p = os.path.join(f, kind + "_pose.png")
            if os.path.exists(p):
                got[kind] = p
                break
    got = {"win": got.get("win") or got.get("lose"), "lose": got.get("lose") or got.get("win")}
    out, size = {}, 0
    for kind, p in got.items():
        if not p:
            out[kind] = None
            continue
        im = trim(Image.open(p), 420)
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=80, method=6)
        open(f"{ART}/{slug}.{kind}.webp", "wb").write(buf.getvalue())
        out[kind] = f"{slug}.{kind}.webp"
        size += buf.tell()
    return out, size


def main():
    atlas = json.load(open(f"{OUT}/atlas.json", encoding="utf-8"))
    os.makedirs(ART, exist_ok=True)
    total, posetotal, fallback = 0, 0, []
    for slug in atlas["order"]:
        d = atlas["duelists"][slug]
        found = pick(d["name"])
        if not found:
            d["art"] = None
            d["artPose"] = None
            fallback.append(slug)
            continue
        rel, path = found
        im = Image.open(path).convert("RGBA")
        im = im.crop(im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox())
        k = min(1, MAX_SIDE / max(im.size))
        if k < 1:
            im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        data, q = encode(im)
        open(f"{ART}/{slug}.webp", "wb").write(data)
        d["art"] = f"{slug}.webp"
        d["artSize"] = [im.width, im.height]
        total += len(data)
        d["artPose"], ps = poses(d["name"], slug)
        posetotal += ps
        print(f"{slug:22} {rel:16} {im.width}x{im.height} q{q} {len(data)/1024:.0f} KB")
    atlas["artDir"] = "art"
    with open(f"{OUT}/atlas.json", "w", encoding="utf-8") as f:
        json.dump(atlas, f, ensure_ascii=False, indent=1)
    print(f"fundos {total/1024:.0f} KB; poses grandes {posetotal/1024:.0f} KB; fallback: {fallback}")


main()
