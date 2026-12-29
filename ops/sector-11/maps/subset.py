"""Write the lettering as a WOFF2 subset on stdout."""
from io import BytesIO
from pathlib import Path
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

font = TTFont(Path('/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc'),
              fontNumber=0, recalcTimestamp=False)
assert font['name'].getDebugName(1) == 'Noto Serif CJK JP'
alphabet = {c for c in sys.stdin.read() if ord(c) > 31}
alphabet |= {chr(i) for i in range(32, 127)}
missing = sorted(c for c in alphabet if ord(c) not in font.getBestCmap())
if missing:
    raise RuntimeError(f'Missing glyphs {missing}')
opts = subset.Options()
opts.layout_features = ['kern', 'liga']
opts.name_IDs = ['*']
opts.name_languages = [0x409]
opts.hinting = False
builder = subset.Subsetter(options=opts)
builder.populate(text=''.join(sorted(alphabet)))
builder.subset(font)
family, ps = 'Sector11 Atlas', 'Sector11Atlas-Regular'
for rec in font['name'].names:
    label = {1: family, 3: ps + ':1.0', 4: family, 6: ps, 16: family}.get(rec.nameID)
    if label:
        rec.string = label.encode(rec.getEncoding())
cff = font['CFF '].cff
cff.fontNames[0] = ps
cff.topDictIndex[0].FamilyName = family
cff.topDictIndex[0].FullName = family
font.flavor = 'woff2'
data = BytesIO()
font.save(data)
sys.stdout.buffer.write(data.getvalue())
