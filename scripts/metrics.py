"""
Gera scripts/metrics.json: largura de avanço de cada caractere (em em) por
fonte e peso. O build.mjs usa a tabela para medir texto sem navegador — é o que
deixa pílulas, chips e colunas do tamanho exato do conteúdo.

Rodar só quando as fontes em scripts/fonts/ mudarem:
    pip install fonttools brotli
    python scripts/metrics.py
"""
import json
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).parent
FONTS = {
    "display": ("plus-jakarta-sans.woff2", [500, 600, 700, 800]),
    "sans": ("inter.woff2", [400, 500, 600, 700]),
}
CHARS = [chr(c) for c in list(range(32, 127)) + list(range(160, 256))] + list("—–·→↗•●…’“”✓")

out = {}
for key, (file, weights) in FONTS.items():
    out[key] = {}
    for w in weights:
        font = TTFont(ROOT / "fonts" / file)
        inst = instantiateVariableFont(font, {"wght": w}, updateFontNames=False)
        upm = inst["head"].unitsPerEm
        cmap = inst.getBestCmap()
        hmtx = inst["hmtx"]
        table = {}
        for ch in CHARS:
            g = cmap.get(ord(ch))
            if g:
                table[ch] = round(hmtx[g][0] / upm, 4)
        out[key][str(w)] = table

(ROOT / "metrics.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print("ok", {k: list(v) for k, v in out.items()})
