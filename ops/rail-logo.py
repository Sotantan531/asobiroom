"""Outline the legacy 星図の特急 wordmark. For the new title use rail-hud.py."""
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from pathlib import Path

font=TTFont('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',fontNumber=0)
glyphs=font.getGlyphSet()
cmap=font.getBestCmap()
out=['''<svg viewBox="0 0 740 372" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" stroke-linejoin="round" stroke-linecap="round">
<title>トロッコラッシュ！</title>
<defs>
<linearGradient id="ice" x2="0" y2="1"><stop stop-color="white"/><stop offset=".46" stop-color="#fffad4"/><stop offset=".48" stop-color="#ffe478"/><stop offset="1" stop-color="#ffb10d"/></linearGradient>
<linearGradient id="sun" x2="0" y2="1"><stop stop-color="#ffff92"/><stop offset=".5" stop-color="#ffcb0a"/><stop offset=".52" stop-color="#ffa000"/><stop offset="1" stop-color="#ff5800"/></linearGradient>
<linearGradient id="jade" x2=".3" y2="1"><stop stop-color="#dffff7"/><stop offset=".4" stop-color="#56fff0"/><stop offset=".45" stop-color="#10ded4"/><stop offset="1" stop-color="#097c97"/></linearGradient>
<path id="spark" fill="#fffcd4" d="M0-38Q3-3 29 0Q3 3 0 38Q-3 3-29 0Q-3-3 0-38"/>
<g id="wing" fill="#ffe45d" stroke="#39192b" stroke-width="7"><path d="M0 12L106 21L124 58L38 51Z"/><path d="M32 64L126 65L134 95L70 93Z"/><path d="M63 107L120 102L126 124L97 129Z"/></g>''']
for key,row in enumerate(['トロッコ','ラッシュ！']):
    out.append(f'<g id="row{key}">')
    xs=([146,293,414,550],[126,249,371,489,613])[key]
    for j,(x,c) in enumerate(zip(xs,row)):
        pen=SVGPathPen(glyphs)
        glyphs[cmap[ord(c)]].draw(pen)
        y=([102,89,92,93],[229,229,224,230,216])[key][j]
        a=([-9,-4,1,6],[-9,-3,3,7,10])[key][j]
        h=([.196,.169,.177,.178],[.181,.165,.16,.169,.197])[key][j]
        w=([.222,.173,.175,.158],[.158,.15,.147,.156,.197])[key][j]
        out.append(f'<path transform="translate({x} {y}) rotate({a}) skewX(-8) scale({w} -{h}) translate(-500 -368)" d="{pen.getCommands()}"/>')
    out.append('</g>')
out.append('''</defs>
<g transform="translate(4 19) rotate(-4 370 180)">
<use xlink:href="#wing" transform="translate(21 26) rotate(6) scale(.85)"/>
<use xlink:href="#wing" transform="translate(726 8) scale(-1 1) rotate(6) scale(.89)"/>''')
for y,width,clr in [(19,271,'#201429'),(12,250,'#201429'),(5,225,'#fff7cd'),(7,192,'#ffb315'),(4,160,'#351727'),(11,115,'#692229'),(7,89,'#ae3705'),(0,64,'#fffdad')]:
    for r in [0,1]:
        out.append(f'<use xlink:href="#row{r}" y="{y}" stroke-width="{width}" stroke="{clr}" fill="{clr}"/>')
for r,grad in enumerate(['ice','sun']):
    out.append(f'<use xlink:href="#row{r}" y="2" stroke-width="38" stroke="url(#{grad})" fill="url(#{grad})"/>')
out.append('''<path transform="translate(624 76) rotate(13)" d="M0-61L18-25L60-16L30 15L38 58L0 38L-38 58L-30 15L-60-16L-18-25Z" fill="url(#jade)" stroke="#351727" stroke-width="10"/>
<path transform="translate(624 76) rotate(13)" d="M0-49L15-20L49-13L24 13L31 47L0 32L-31 47L-24 13L-49-13L-15-20Z" fill="none" stroke="white" stroke-width="5"/>
<use xlink:href="#spark" x="602" y="61"/><use xlink:href="#spark" x="157" y="91"/><use xlink:href="#spark" x="490" y="260"/><use xlink:href="#spark" transform="translate(58 278) scale(.68)"/>
</g></svg>''')
Path('treasure-rail/express/logo.svg').write_text('\n'.join(out))
