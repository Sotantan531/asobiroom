"""Generate one set of Noto Serif CJK JP contours per level.

Run with Python, fontTools, Node and Debian fonts-noto-cjk installed.
The corresponding license is kanji-travelers/OFL.txt.
"""
import json
from pathlib import Path
import subprocess

from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont


GAME = Path(__file__).resolve().parents[1] / "kanji-travelers"
FONT = "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc"


class Pen(BasePen):
    def __init__(self, glyphs):
        super().__init__(glyphs)
        self.paths = []

    def _moveTo(self, p):
        self.paths.append([list(p)])

    def _lineTo(self, p):
        self.paths[-1].append(list(p))

    def _curveToOne(self, a, b, c):
        self.paths[-1].append([*a, *b, *c])

    def _closePath(self):
        pass  # Closed by ShapePath in render.js.


def build():
    # Use the same data as the game, independent of source formatting.
    words = subprocess.check_output(
        ["node", "--input-type=module", "-e",
         "import { bank } from './questions.mjs';"
         "console.log(JSON.stringify(bank.map(pool => pool.map(q => q.text))))"],
        cwd=GAME,
    )
    font = TTFont(FONT, fontNumber=0)
    if font["name"].getDebugName(1) != "Noto Serif CJK JP":
        raise ValueError("Expected Japanese font face")
    glyphs = font.getGlyphSet()
    cmap = font.getBestCmap()
    levels = json.loads(words)
    contours = {}
    for char in sorted(set("".join(word for pool in levels for word in pool))):
        pen = Pen(glyphs)
        glyphs[cmap[ord(char)]].draw(pen)
        if not pen.paths or any(len(path) < 2 for path in pen.paths):
            raise ValueError(f"Missing or empty glyph contour for {char}")
        contours[char] = pen.paths

    for i, pool in enumerate(levels, 1):
        subset = {c: contours[c] for c in sorted(set("".join(pool)))}
        path = GAME / f"glyphs{i}.json"
        path.write_text(json.dumps(subset, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(path.name, len(pool), "words,", len(subset), "glyphs")


if __name__ == "__main__":
    build()
