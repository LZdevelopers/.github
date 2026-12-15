"""
Prepara as imagens que o build.mjs embute nos SVGs:

  scripts/images/src/   originais: logo-<projeto>.png e screen-<projeto>.png
                        (saem do `npm run portfolio`) e logo-lzdev.png
  scripts/images/       versões prontas: recortadas, no tamanho de uso

  logo-lzdev.png        a marca da LZdev do hero e do CTA, recortada do
                        logo original do site
  logo-<projeto>.png    o logo de cada projeto do projetos.json, recortado
                        justo e, com "logoBranca": true, pintado de branco
  screen-<projeto>.webp o print de cada projeto, 1200×675 (16:9)
  avatar-<login>.webp   foto do GitHub de cada dev (baixada na hora)

Roda depois do `npm run portfolio` (o workflow encadeia os dois):
    pip install pillow
    python scripts/images.py        (ou: npm run images)
"""
import io
import json
import re
import unicodedata
import urllib.request
from pathlib import Path

from PIL import Image, ImageOps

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


def hero_mark(size=480):
    """A marca da LZdev do hero e do CTA: quadrada, branca, no tamanho do <defs>."""
    im = Image.open(SRC / "logo-lzdev.png").convert("RGBA")
    out = crop_to_art(im).resize((size, size), Image.LANCZOS)
    out = Image.merge("LA", (Image.new("L", out.size, 255), out.split()[3]))
    out.save(OUT / "logo-lzdev.png", optimize=True)


def project_logo(pid, white, size=160):
    """Logo do cartão: recortado justo na arte (o build encaixa pela proporção).
    Com "logoBranca", vira branco: num logo com transparência só o alfa conta;
    num logo em fundo claro e opaco, a parte escura vira a arte."""
    im = Image.open(SRC / f"logo-{pid}.png").convert("RGBA")
    if white:
        alpha = im.split()[3]
        if alpha.getextrema()[0] >= 250:  # sem transparência: arte escura em fundo claro
            alpha = ImageOps.invert(im.convert("L"))
        im = Image.merge("RGBA", (*(Image.new("L", im.size, 255),) * 3, alpha))
    box = im.split()[3].point(lambda v: 255 if v > 24 else 0).getbbox()
    if not box:
        raise SystemExit(f"o logo de {pid} saiu vazio: confira o endereço em projetos.json")
    im = im.crop(box)
    k = size / max(im.size)
    im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    if white:  # cinza + alfa pesa bem menos
        im = Image.merge("LA", (Image.new("L", im.size, 255), im.split()[3]))
    im.save(OUT / f"logo-{pid}.png", optimize=True)


def screen(pid, width=1200):
    """Print em 16:9 (a janela do cartão), cobrindo pelo topo e pelo centro."""
    im = Image.open(SRC / f"screen-{pid}.png").convert("RGB")
    if im.width * 9 > im.height * 16:  # mais largo: corta as laterais
        w = round(im.height * 16 / 9)
        x = (im.width - w) // 2
        im = im.crop((x, 0, x + w, im.height))
    else:  # mais alto: fica o topo
        im = im.crop((0, 0, im.width, round(im.width * 9 / 16)))
    h = round(width * 9 / 16)
    im.resize((width, h), Image.LANCZOS).save(OUT / f"screen-{pid}.webp", "WEBP", quality=80, method=6)


def slug(nome):
    """O mesmo slug de scripts/projetos.mjs: "LZdev Website" → "lzdev-website"."""
    s = unicodedata.normalize("NFD", nome)
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def avatar(login, size=192):
    req = urllib.request.Request(f"https://github.com/{login}.png?size={size}", headers={"User-Agent": "lzdev-readme-build"})
    with urllib.request.urlopen(req, timeout=20) as r:
        im = Image.open(io.BytesIO(r.read())).convert("RGB")
    im.resize((size, size), Image.LANCZOS).save(OUT / f"avatar-{login}.webp", "WEBP", quality=85, method=6)


if __name__ == "__main__":
    hero_mark()
    projects = json.loads((HERE.parent / "projetos.json").read_text(encoding="utf-8-sig"))
    ids = set()
    for p in projects:
        pid = slug(p["nome"])
        ids.add(pid)
        for kind in ("logo", "screen"):
            if not (SRC / f"{kind}-{pid}.png").exists():
                raise SystemExit(f"falta scripts/images/src/{kind}-{pid}.png: rode `npm run portfolio` antes")
        project_logo(pid, p.get("logoBranca", False))
        screen(pid)

    # projeto que saiu do projetos.json: a imagem dele sai junto
    for f in OUT.glob("*.*"):
        m = re.match(r"(?:logo|screen)-(.+)\.(?:png|webp)$", f.name)
        if m and m[1] != "lzdev" and m[1] not in ids:
            f.unlink()
            print(f"removido scripts/images/{f.name}")

    # logins dos devs: lidos do content.mjs, para não manter a lista em dois lugares
    content = (HERE / "content.mjs").read_text(encoding="utf-8")
    for login in re.findall(r"github:\s*'([^']+)'", content):
        try:
            avatar(login)
        except Exception as e:  # sem rede: mantém a foto que já existe
            print(f"aviso: não baixei a foto de {login} ({e})")

    for f in sorted(OUT.glob("*.*")):
        print(f"{f.name:32} {f.stat().st_size / 1024:6.0f} kB")
