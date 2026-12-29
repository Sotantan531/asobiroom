"""Two full-height clerestory lights on a 2-column sheet.

The garden rose climbs the outside stem and ends in a chalice. The two inner
panels carry the paired shafts of the number 11. Coordinates increase from sill to apex, as
in the west-wall UVs. The same atlas transmits moonlight in optics.js.
"""
from math import cos, sin, pi, tau
from random import Random
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import map_coordinates
import brocade as engraver
from brocade import S, shape, disk, draw_line, point, flower, leaf
from quarry import dest

W, H = 512, 3584
ink, rim = '#091020', '#152049'
opal = ['#9dc4e3','#bbd9f0','#b9d3fb','#5789b5','#b5b9e9','#82a4d9','#749dd0','#cadffd']
water = ['#2d487e','#587bb1','#5166aa','#695e8c','#456da3','#5e96cb','#346eaa','#5d8dae']
ruby = ['#923559','#7b3583','#8b4691','#515589','#bc6b7e','#612a4c','#8766a2','#68366a']
gold = ['#c79b68','#f3c98e','#ce9083','#e8d0aa','#d09975']
rng = Random(1755)
pick = rng.choice


def wheel(x, y, r, n, sky, petals):
    for s,c in [(1.,ink),(.963,pick(gold)),(.921,ink),(.893,rim)]:
        disk(x,y,r*s,c)
    for j in range(n):
        a=tau*j/n
        b=a+pi/n
        color=pick(ruby if j%2 else water)
        disk(*point(x,y,.715*r,b),r*.14,color,ink,r*.026)
        leaf(x,y,.865*r,a,2.57/n,pick(sky),ink,r*.037)
        disk(*point(x,y,.618*r,a),r*.053,pick(gold),ink,r*.022)
    disk(x,y,r*.447,pick(petals),ink,r*.033)
    flower(x,y,r*.43,n//2,pi/n,pick(opal),ink,pick(gold),r*.028)


def lancet(x,y,d,w,fill):
    outline=[(x,y-d)]
    for i in range(1,65):
        t=i/64.
        outline.append((x-w*sin(t*pi)**.78,y+(2*t-1)*d))
    outline.extend([(2*x-u,v) for u,v in reversed(outline[1:-1])])
    shape(outline,fill,ink,9)


def emblem(x,y,rose):
    # A lozenge, raised mounts and four small satellites.
    for d,w,c in [(442,188,rim),(417,171,pick(gold)),(392,154,ink),(379,144,pick(water))]:
        lancet(x,y,d,w,c)
    for s in [-1,1]:
        for p in [-1,1]:
            disk(x+s*134,y+p*219,56,pick(ruby),ink,6)
            flower(x+s*134,y+p*219,52,5,p*pi/6,pick(opal),ink,pick(gold),4)
        leaf(x,y+s*147,176,pi if s>0 else 0,.374,pick(opal),ink,5)
        spark=point(x,y,258,pi if s>0 else 0)
        disk(*spark,22,pick(ruby),ink,4)
        disk(*spark,11,pick(gold),ink,3)
    if rose:
        wheel(x,y,138,12,opal,ruby)
        return
    disk(x,y,139,rim,ink,11)
    disk(x,y,124,pick(opal),ink,6)
    for n in range(8):
        a=pi*n/4
        leaf(x,y,119,a,.398,pick(water),ink,5)
    # Two long fillets, each with a moulded foot and trefoil terminals.
    for s in [-1,1]:
        u=x+29*s
        shape([(u+dx,y+dy) for dx,dy in [
            (-23,-77),(23,-77),(19,-66),(10,-61),(12,77),(4,84),
            (-26,60),(-26,49),(-10,54),(-10,-61),(-19,-66)]],pick(gold),ink,5)
        disk(u,y+88,17,pick(ruby),ink,4)


def panel(inner):
    im=Image.new('RGB',(W*S,H*S),rim)
    engraver.draw=ImageDraw.Draw(im)
    # Individual diamond quarries. Change ground tone at saddle bars.
    for i in range(-1,60):
        for j in range(-2,10):
            x=64*j+(32 if i%2 else 0)
            y=i*64
            palette=water if (i//7+int(inner))%4==1 else opal
            shape([(x-32,y),(x,y-63),(x+32,y),(x,y+63)],pick(palette),ink,4.2)
    for i in range(9):
        y=i*448+130
        if i%2:
            for s in [-1,1]:
                wheel(256+s*139,y,70,8,opal,water)
            wheel(256,y,84,8,ruby,gold)
        else:
            emblem(256,y,inner!=(i==4))
    for s in [-1,1]:
        x=256+s*210
        for w,c in [(104,ink),(89,pick(gold)),(76,ink),(66,pick(ruby))]:
            draw_line([(x,0),(x,H)],c,w)
        for j in range(28):
            y=j*128
            shape([(x-29,y),(x,y+54),(x+29,y),(x,y-54)],pick(opal),ink,5)
            flower(x,y+64,31,4,pi/4,pick(gold),ink,pick(ruby),3)
            disk(x,y,9,pick(water),ink,3)
            stem=[(x-s*(67+21*sin(t*pi/32)),y+t*2) for t in range(65)]
            draw_line(stem,ink,10)
            draw_line(stem,pick(gold),3)
            for count in (13,36,54):
                leaf(*stem[count],42,s*(1.61+count*.127),.438,pick(water),ink,3)
    return im.resize((W,H),Image.Resampling.LANCZOS)


def build():
    a=np.concatenate([np.array(panel(i)) for i in [False,True]],axis=1).astype('f')
    gen=np.random.default_rng(11)
    y,x=np.mgrid[0:H,0:W*2].astype('f')
    def field(n):
        h=round(n*H/(W*2))
        grid=gen.standard_normal((h,n),dtype=np.float32)
        return map_coordinates(grid,[y*(h/H),x*(n/(2*W))],order=1,mode='wrap')
    # Small striations in blown glass, bubbles and uneven silver stain.
    flow=.083*field(22)+.066*field(79)+.054*field(216)+.079*field(623)
    scale=np.where(a[:,:,2]<51,.316,.957+flow)
    a*=np.clip(scale,.18,1.32)[:,:,None]
    out=Image.fromarray(a.clip(0,255).astype('uint8')).resize((768,2688),Image.Resampling.LANCZOS)
    out.save(dest/'leadlight.webp',quality=93,method=6)
    print(out.size,(dest/'leadlight.webp').stat().st_size)


if __name__=='__main__':
    build()
