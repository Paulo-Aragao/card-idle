"""
Arte de carta personalizada (#901+) no estilo das 900 do GBA.

Recebe a ilustração original (qualquer tamanho; ex.: image_url_cropped do YGOProDeck),
recorta um quadrado central, reduz para 22×22 e "pixeliza":
  saturação ×1.5, contraste ×1.2, nitidez leve, paleta de 32 cores sem dithering
  e cores de 15 bits (5 bits por canal, como no GBA).
As 900 originais têm ~49 cores por arte; uma redução simples deixa ~480 (fica borrado).

Uso:
  python tools/custom_art.py <imagem> <número>      ex.: python tools/custom_art.py ecclesia.jpg 901
Gera cards/NNN.png (folha 28×32 com a arte em x=3, y=3). Depois rode `python tools/build_art.py`.
"""

import sys
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent  # raiz do repo (este script fica em tools/)
COLORS = 32
SATURATION = 1.5
CONTRAST = 1.2
SHARPEN = 60


def gba15(im):
    """Cores de 15 bits: 5 bits por canal, repetindo os bits altos (v8 = v5<<3 | v5>>2)."""
    return im.point(lambda v: ((v >> 3) << 3) | (v >> 5))


def pixelize(src: Image.Image) -> Image.Image:
    im = src.convert("RGB")
    w, h = im.size
    s = min(w, h)
    im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s))
    # cor e contraste num tamanho intermediário (fonte pequena demais não aguenta o ajuste)
    if s > 88:
        im = im.resize((88, 88), Image.LANCZOS)
    im = ImageEnhance.Color(im).enhance(SATURATION)
    im = ImageEnhance.Contrast(im).enhance(CONTRAST)
    if im.size != (22, 22):
        im = im.resize((22, 22), Image.LANCZOS)
    im = im.filter(ImageFilter.UnsharpMask(radius=1, percent=SHARPEN, threshold=2))
    im = im.quantize(colors=COLORS, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    return gba15(im)


def write_sheet(art: Image.Image, number: int) -> Path:
    sheet = Image.new("RGBA", (28, 32), (24, 16, 8, 255))
    sheet.paste(art, (3, 3))
    out = ROOT / "cards" / f"{number:03d}.png"
    sheet.save(out)
    return out


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    path = write_sheet(pixelize(Image.open(sys.argv[1])), int(sys.argv[2]))
    print(f"{path.relative_to(ROOT)} pronto. Rode `python tools/build_art.py` para atualizar o atlas.")
