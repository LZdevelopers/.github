"""
Prepara as imagens que o build.mjs embute nos SVGs:

  scripts/images/src/   originais (logos dos projetos e prints dos sites)
  scripts/images/       versões prontas: recortadas, no tamanho de uso

  logo-lzdev.png        a marca da LZdev, recortada do logo.png original do
                        site (mesmo arquivo de onde sai o logo-mark do site)
  logo-*.png            símbolos do GlobalTime e do Fileosophy (este, renderizado
                        do logo-atlas.svg do projeto, em branco)
  screen-*.webp         prints dos sites, 1200px de largura
  avatar-<login>.webp   foto do GitHub de cada dev (baixada na hora)

Rodar quando trocar um print, um logo ou a foto de alguém no GitHub:
    pip install pillow
    python scripts/images.py        (ou: npm run images)
"""
import io
import json
import re
import urllib.request
from pathlib import Path

from PIL import Image

HERE = Path(__file__).parent
SRC = HERE / "images" / "src"
OUT = HERE / "images"


def crop_to_art(im, threshold=40):
    """Recorta o canvas vazio e centra a arte num quadrado, sem esticar."""
    alpha = im.split()[3].point(lambda v: 255 if v > threshold else 0)
    x0, y0, x1, y1 = alpha.getbbox()
    side = max(x1 - x0, y1 - y0)
    pad = round(side * 0.02)
    side += pad * 2
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    square.paste(im.crop((cx - side // 2, cy - side // 2, cx + side // 2, cy + side // 2)), (0, 0))
    return square


def logo(name, size, white=False):
    im = Image.open(SRC / f"logo-{name}.png").convert("RGBA")
    out = crop_to_art(im).resize((size, size), Image.LANCZOS)
    if white:
        # arte de traço branco: só o alfa importa, e cinza + alfa pesa bem menos
        out = Image.merge("LA", (Image.new("L", out.size, 255), out.split()[3]))
    out.save(OUT / f"logo-{name}.png", optimize=True)


def screen(name, width=1200, crop=False):
    """Print em 16:9 (a janela do cartão). Mais largo que isso, o print ganha
    altura embaixo na cor do fundo da página — em vez de perder as laterais."""
    im = Image.open(SRC / f"screen-{name}.png").convert("RGB")
    if crop and im.width * 9 > im.height * 16:
        # página com margens laterais largas: corta as laterais, centrado
        w = round(im.height * 16 / 9)
        x = (im.width - w) // 2
        im = im.crop((x, 0, x + w, im.height))
    target_h = round(im.width * 9 / 16)
    if im.height < target_h:
        fill = im.getpixel((8, im.height - 8))
        canvas = Image.new("RGB", (im.width, target_h), fill)
        canvas.paste(im, (0, 0))
        im = canvas
    h = round(im.height * width / im.width)
    im.resize((width, h), Image.LANCZOS).save(OUT / f"screen-{name}.webp", "WEBP", quality=80, method=6)


def avatar(login, size=192):
    req = urllib.request.Request(f"https://github.com/{login}.png?size={size}", headers={"User-Agent": "lzdev-readme-build"})
    with urllib.request.urlopen(req, timeout=20) as r:
        im = Image.open(io.BytesIO(r.read())).convert("RGB")
    im.resize((size, size), Image.LANCZOS).save(OUT / f"avatar-{login}.webp", "WEBP", quality=85, method=6)


if __name__ == "__main__":
    logo("lzdev", 480, white=True)
    logo("global-time", 160, white=True)
    logo("fileosophy", 160, white=True)
    for s in ("lzdev-website", "global-time"):
        screen(s)
    screen("fileosophy", crop=True)

    # logins dos devs: lidos do content.mjs, para não manter a lista em dois lugares
    content = (HERE / "content.mjs").read_text(encoding="utf-8")
    for login in re.findall(r"github:\s*'([^']+)'", content):
        try:
            avatar(login)
        except Exception as e:  # sem rede: mantém a foto que já existe
            print(f"aviso: não baixei a foto de {login} ({e})")

    for f in sorted(OUT.glob("*.*")):
        print(f"{f.name:32} {f.stat().st_size / 1024:6.0f} kB")
