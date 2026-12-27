"""Use 390 x 844 DPR2 scene captures in argv[1]. Run in kanji-travelers."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
from base64 import b64encode
from io import BytesIO
import sys
shots=[]
for i in range(4):
    shot=Image.open(Path(sys.argv[1])/f'scene{i}.png').convert('RGB').crop((0,146,780,854))
    shot.resize((460,418),Image.Resampling.LANCZOS).save(f'course{i}.webp',quality=87)
    shots.append(shot)
for portrait in [False,True]:
    im=Image.new('RGB',(600,800) if portrait else (1280,720),'#000925')
    if portrait:
        im.paste(shots[0].resize((600,545)),(0,0))
        for i in range(3):im.paste(shots[i+1].resize((300,272)).crop((50,0,250,272)),(i*200,545))
    else:
        for i in range(2):im.paste(shots[i*2].crop((70,0,710,708)),(i*640,0))
    draw=ImageDraw.Draw(im)
    size=61 if portrait else 112
    font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',size,index=0)
    draw.text((im.width//2,546 if portrait else 625),'漢字トラベラーズ',fill='#fff4ae',stroke_width=size//12,stroke_fill='#022264',font=font,anchor='mm')
    buf=BytesIO()
    im.save(buf,format='WEBP',quality=86)
    key='portrait' if portrait else 'landscape'
    Path(key+'.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{im.width}" height="{im.height}"><image width="100%" height="100%" href="data:image/webp;base64,{b64encode(buf.getvalue()).decode()}"/></svg>')
    if not portrait:im.resize((640,360),Image.Resampling.LANCZOS).save('tile.webp',quality=85)
