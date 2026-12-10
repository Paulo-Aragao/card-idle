"""Fontes dos retratos/poses/artes dos duelistas (elenco SO Duel Monsters).

Pacote externo (fora do repo): "DuelLinks characters/DM/<Pasta>/" com a convencao real:
  faces/Chara007_N.png   rosto QUADRADO (240x240; Joey 360x360) com expressoes  <- usado
  faces/Chara003_N.png   rosto 400x240 (recorte largo, mesmas expressoes)       <- ignorado
  base_body.png          corpo inteiro 1024x1024 SEM rosto (o rosto Chara007 encaixa por cima, escala 1)
  win_pose.png / lose_pose.png / win_pose_2.png   poses 1024x1024 com rosto (nem todos tem)
  extras/Cutin002.png    busto dramatico 512x512;  extras/Chara002.png  busto ~500x960
Expressoes (Chara007_N, N crescente): 1 neutra, 2 feliz, 3 brava, 4 surpresa, 5 preocupada, 6 envergonhada, 7/8 extras.

`python tools/build_duelists.py --import "<...>/DuelLinks characters/DM"` copia SO o necessario de cada pasta
do ROSTER para ui/duelists-src/DM/<Pasta>/ (gitignored, mesmo layout); os 3 builds leem de la.

Fallback quando falta pose/arte (documentado em AGENTS.md):
  pose win  = win_pose -> pasta alternativa do mesmo personagem -> composto base_body + rosto feliz (2)
  pose lose = lose_pose -> alternativa -> composto base_body + rosto envergonhado (6, senao preocupado 5, senao neutro)
  arte (fundo) = Cutin002 -> Chara002 -> win_pose -> composto base_body + rosto neutro (busto)
O encaixe do rosto no base_body e achado por template matching (OpenCV, mascara so na borda do rosto).
"""
import os, shutil
import os as _os
_os.chdir(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), ".."))  # caminhos relativos (ui/, data/...) resolvem a partir da raiz do repo
from PIL import Image

SRC_ROOT = "ui/duelists-src/DM"

# slug do jogo (= js/duelistsData.js) -> pastas do pacote DM (1a = principal; demais = mesmo personagem, so para poses)
ROSTER = {
    "mokuba-kaiba": ["Mokuba Kaiba"],
    "tea-gardner": ["Tea Gardner"],
    "joey-wheeler": ["Joey Wheeler"],
    "weevil-underwood": ["Weevil Underwood"],
    "rex-raptor": ["Rex Raptor"],
    "mako-tsunami": ["Mako Tsunami"],
    "mai-valentine": ["Mai Valentine"],
    "espa-roba": ["Espa Roba"],
    "bandit-keith": ["Bandit Keith"],
    "maximillion-pegasus": ["Maximillion Pegasus"],
    "seto-kaiba": ["Seto Kaiba"],
    "yami-yugi": ["Yami Yugi"],
    "marik-ishtar": ["Marik Ishtar", "Marik Ishtar (Playable)"],
    "bonz": ["Bonz"],
    "yugi-muto": ["Yugi Muto"],
    "para": ["Para"],
    "solomon-muto": ["Solomon Muto"],
    "umbra": ["Umbra"],
    "bakura": ["Ryo Bakura"],
    "arkana": ["Arkana"],
    "odion": ["Odion"],
    "ishizu-ishtar": ["Ishizu Ishtar"],
    "yami-bakura": ["Yami Bakura"],
    "yami-marik": ["Yami Marik"],
    "tristan-taylor": ["Tristan Taylor"],
    "serenity-wheeler": ["Serenity Wheeler"],
    "duke-devlin": ["Duke Devlin"],
    "rebecca-hawkins": ["Rebecca Hawkins"],
    "rare-hunter": ["Rare Hunter"],
    "noah-kaiba": ["Noah Kaiba"],
    "valon": ["Valon"],
    "alister": ["Alister"],
    "rafael": ["Rafael"],
    "dartz": ["Dartz"],
}
FACE_MAX = 8
KEEP = ["base_body.png", "win_pose.png", "lose_pose.png", "win_pose_2.png", "extras/Cutin002.png", "extras/Chara002.png"]


def folder(slug, i=0):
    names = ROSTER[slug]
    return os.path.join(SRC_ROOT, names[i]) if i < len(names) else None


def face_files(slug):
    """{N: caminho} das expressoes Chara007_N (N = 1.. crescente, ate FACE_MAX)."""
    d = os.path.join(folder(slug), "faces")
    out = {}
    if os.path.isdir(d):
        for f in os.listdir(d):
            if f.startswith("Chara007_") and f.endswith(".png"):
                try:
                    n = int(f[len("Chara007_"):-4])
                except ValueError:
                    continue
                if n >= 1:
                    out[n] = os.path.join(d, f)
    keys = sorted(out)[:FACE_MAX]
    return {n: out[n] for n in keys}


def find(slug, rel):
    """Primeira pasta do personagem que tem `rel` (ex.: 'win_pose.png')."""
    for i in range(len(ROSTER[slug])):
        p = os.path.join(folder(slug, i), rel)
        if os.path.exists(p):
            return p
    return None


def import_from(dm_root):
    """Copia do pacote DM so o necessario (rostos Chara007 + poses + base_body + 2 extras)."""
    total = 0
    for slug, names in ROSTER.items():
        for name in names:
            src = os.path.join(dm_root, name)
            if not os.path.isdir(src):
                print("  AVISO: pasta ausente", src)
                continue
            dst = os.path.join(SRC_ROOT, name)
            files = [r for r in KEEP if os.path.exists(os.path.join(src, r))]
            fdir = os.path.join(src, "faces")
            if os.path.isdir(fdir):
                nums = sorted(int(f[9:-4]) for f in os.listdir(fdir) if f.startswith("Chara007_") and f[9:-4].isdigit())
                files += [f"faces/Chara007_{n}.png" for n in nums[:FACE_MAX] if n >= 1]
            for r in files:
                os.makedirs(os.path.dirname(os.path.join(dst, r)) or dst, exist_ok=True)
                shutil.copy2(os.path.join(src, r), os.path.join(dst, r))
                total += os.path.getsize(os.path.join(dst, r))
    print(f"importado para {SRC_ROOT}: {total / 1048576:.1f} MB")


_fit_cache = {}


def face_fit(slug):
    """(x, y) do canto do rosto Chara007 sobre o base_body (escala 1), ou None."""
    if slug in _fit_cache:
        return _fit_cache[slug]
    import numpy as np, cv2
    body_p = os.path.join(folder(slug), "base_body.png")
    faces = face_files(slug)
    if not os.path.exists(body_p) or not faces:
        _fit_cache[slug] = None
        return None
    body = np.array(Image.open(body_p).convert("RGBA")).astype(np.float32)
    face = np.array(Image.open(faces[min(faces)]).convert("RGBA")).astype(np.float32)
    a = body[..., 3:] / 255
    bodyc = (body[..., :3] * a + 128 * (1 - a)).astype(np.uint8)
    best = None
    for s in (1.0, 0.75, 1.25, 0.5, 1.5, 2.0):
        h, w = int(round(face.shape[0] * s)), int(round(face.shape[1] * s))
        if w > 1024 or h > 1024:
            continue
        fs = cv2.resize(face, (w, h), interpolation=cv2.INTER_AREA) if s != 1.0 else face
        fa = fs[..., 3:] / 255
        tpl = (fs[..., :3] * fa + 128 * (1 - fa)).astype(np.uint8)
        m = (fs[..., 3] > 250).astype(np.uint8)
        m[int(h * 0.35):int(h * 0.9), int(w * 0.25):int(w * 0.75)] = 0  # ignora olhos/boca (o que muda)
        if m.sum() < 50:
            continue
        r = cv2.matchTemplate(bodyc, tpl, cv2.TM_SQDIFF, mask=np.dstack([m] * 3)) / max(1, m.sum())
        mn, _, loc, _ = cv2.minMaxLoc(r)
        if best is None or mn < best[0]:
            best = (mn, s, loc)
    fit = (best[2], best[1]) if best and best[0] < 1200 else None  # erro médio² por canal; encaixes bons ficam < 500
    _fit_cache[slug] = fit
    return fit


def composite(slug, mood_cols):
    """base_body + rosto (primeira expressao existente em mood_cols, 0-based) -> RGBA 1024 ou None."""
    fit = face_fit(slug)
    if not fit:
        return None
    (x, y), s = fit
    faces = face_files(slug)
    ns = sorted(faces)
    pick = next((ns[c] for c in mood_cols if c < len(ns)), ns[0])
    body = Image.open(os.path.join(folder(slug), "base_body.png")).convert("RGBA")
    face = Image.open(faces[pick]).convert("RGBA")
    if s != 1.0:
        face = face.resize((round(face.width * s), round(face.height * s)), Image.LANCZOS)
    body.alpha_composite(face, (x, y))
    return body


WIN_MOODS = [1, 0]  # feliz, neutro
LOSE_MOODS = [5, 4, 0]  # envergonhado, preocupado, neutro


def pose_image(slug, kind):
    """('arquivo'|'alt'|'composto', RGBA) da pose win/lose/win2, ou (None, None)."""
    rel = {"win": "win_pose.png", "lose": "lose_pose.png", "win2": "win_pose_2.png"}[kind]
    p = os.path.join(folder(slug), rel)
    if os.path.exists(p):
        return "arquivo", Image.open(p).convert("RGBA")
    p = find(slug, rel)
    if p:
        return "alt", Image.open(p).convert("RGBA")
    if kind == "win2":
        return None, None
    im = composite(slug, WIN_MOODS if kind == "win" else LOSE_MOODS)
    return ("composto", im) if im else (None, None)


def trim(im, side=None, alpha_min=8):
    im = im.convert("RGBA")
    box = im.getchannel("A").point(lambda a: 255 if a > alpha_min else 0).getbbox()
    if box:
        im = im.crop(box)
    if side:
        k = min(1, side / max(im.size))
        if k < 1:
            im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    return im
