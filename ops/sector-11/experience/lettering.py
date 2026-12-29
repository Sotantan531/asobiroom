"""Regenerate the display font from the Debian fonts-noto-cjk package.
Run with /usr/bin/python3, python3-fonttools and python3-brotli.
"""
from pathlib import Path
import re

from fontTools import subset
from fontTools.ttLib import TTFont

GAME = Path(__file__).resolve().parents[3] / "sector-11"
OUT = GAME / "interface"
BASE = Path("/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc")
FONT = TTFont(BASE, fontNumber=0, recalcTimestamp=False)
assert FONT["name"].getDebugName(1) == "Noto Serif CJK JP"

text = "".join(p.read_text() for p in sorted(GAME.rglob("*"))
               if p.suffix in {".html", ".js"} and "vendor" not in p.parts)
# DEV-only titles come from the portal. Include the common award labels
# without importing or publishing any of the other games' modules.
text += (Path(__file__).resolve().parents[1] / "dev" / "catalog.mjs").read_text()
text += "はじめの一歩 お気に入りの一作 ベテラン 1回開始 初めてクリア・完了を記録"
alphabet = set(re.findall(r"[\u3000-\u30ff\u3400-\u9fff\uff01-\uffef]", text))
alphabet.update(chr(i) for i in range(32, 127))
alphabet.update("…―・％")
opts = subset.Options()
opts.hinting = False
opts.layout_features = ["kern", "liga"]
opts.name_IDs = ["*"]
opts.name_languages = [0x409]
builder = subset.Subsetter(options=opts)
builder.populate(text="".join(sorted(alphabet)))
builder.subset(FONT)
name = "Sector11 Mincho"
postscript = "Sector11Mincho-Regular"
for n in FONT["name"].names:
    new = {1: name, 3: postscript + ":1.0", 4: name, 6: postscript, 16: name}.get(n.nameID)
    if new:
        n.string = new.encode(n.getEncoding())
cff = FONT["CFF "].cff
cff.fontNames[0] = postscript
cff.topDictIndex[0].FullName = name
cff.topDictIndex[0].FamilyName = name
FONT.flavor = "woff2"
FONT.save(OUT / "liturgy.woff2")
source = Path("/usr/share/doc/fonts-noto-cjk/copyright").read_text()
license_text = source.split("License: SIL-1.1\n ")[-1].split("\nLicense: GPL-3+")[0]
assert "SIL OPEN FONT LICENSE Version 1.1" in license_text
license_text = license_text.replace("\n .\n", "\n\n").replace("\n ", "\n")
(OUT / "OFL.txt").write_text(
    "Sector11 Mincho · Japanese subset of Noto Serif CJK JP Regular 2.003\n"
    "https://github.com/notofonts/noto-cjk\n"
    + FONT["name"].getDebugName(0) + "\n"
    + "Copyright 2010-2012, Google Corporation\n\n"
    + license_text)
restored = TTFont(OUT / "liturgy.woff2")
print("Display glyphs", len(restored.getBestCmap()), (OUT / "liturgy.woff2").stat().st_size, "B")
