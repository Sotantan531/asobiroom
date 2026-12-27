# Run from kanji-travelers with fontTools and Debian fonts-noto-cjk.
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
import json,re
font=TTFont('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',fontNumber=0)
glyphs=font.getGlyphSet()
class Pen(BasePen):
 def _moveTo(self,p): self.paths.append([list(p)])
 def _lineTo(self,p): self.paths[-1].append(list(p))
 def _curveToOne(self,a,b,c): self.paths[-1].append([*a,*b,*c])
 def _closePath(self): pass
out={}
for c in sorted(set(''.join(re.findall(r'[一-龯々ぁ-ん]+(?= [ぁ-ん])',open('questions.mjs').read())))):
 p=Pen(glyphs);p.paths=[]
 glyphs[font.getBestCmap()[ord(c)]].draw(p)
 out[c]=p.paths
json.dump(out,open('glyphs.json','w'),ensure_ascii=False,separators=(',',':'))
