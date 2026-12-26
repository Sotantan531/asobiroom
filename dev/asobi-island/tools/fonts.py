"""Subset the OFL Japanese typeface to the glyphs actually used by this game.
Run from the game folder with fonttools and brotli installed when editing copy.
"""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont


root=Path('node_modules/@fontsource')
out=Path('public/fonts')
out.mkdir(exist_ok=True)
for family in ['m-plus-rounded-1c','nunito']:
    license=(root/family/'LICENSE').read_text()
    (out/(family+'.txt')).write_text('\n'.join(l.rstrip() for l in license.splitlines()).rstrip()+'\n')
(out/'nunito.woff2').write_bytes((root/'nunito/files/nunito-latin-900-normal.woff2').read_bytes())
files=[p for p in Path('src').rglob('*') if p.suffix in {'.ts','.css'}]
if Path('index.html').exists(): files.append(Path('index.html'))
text=''.join(p.read_text() for p in files)
glyphs={ord(c) for c in text if ord(c)>127}
glyphs.update(range(0x3000,0x3100))
glyphs.update(range(0xff01,0xff61))
font=TTFont(root/'m-plus-rounded-1c/files/m-plus-rounded-1c-japanese-900-normal.woff2',recalcTimestamp=False)
opts=subset.Options()
opts.layout_features=['ccmp','locl','kern']
s=subset.Subsetter(options=opts)
s.populate(unicodes=glyphs)
s.subset(font)
font.flavor='woff2'
for id,name in [(1,'Island Rounded JP'),(4,'Island Rounded JP Black'),(6,'IslandRoundedJP-Black')]:
 for n in list(font['name'].names):
  if n.nameID==id: font['name'].setName(name,id,n.platformID,n.platEncID,n.langID)
font.save(out/'island.woff2')
print(len(font.getBestCmap()),'glyphs,',(out/'island.woff2').stat().st_size,'bytes')
