"""Bake original UI meshes and material maps for Treasure Rail.

Run python ops/rail-hud.py in a checkout with NumPy, SciPy, Pillow and
Noto Sans CJK JP Bold (OFL.txt). Only finished WebP assets ship to players.
The bevels below are cross-sections sampled on signed distance fields.
"""
from pathlib import Path
import math
import numpy as np
from scipy import ndimage as ndi
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'treasure-rail/ui'
OUT.mkdir(exist_ok=True, parents=True)
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
rng = np.random.default_rng(1408)


def save(name, rgb, alpha, scale=1, quality=87):
    rgba = np.dstack((rgb, 255 * alpha)).clip(0,255).astype(np.uint8)
    tex = Image.fromarray(rgba)
    if scale != 1:
        tex = tex.resize((round(tex.width*scale),round(tex.height*scale)),Image.Resampling.LANCZOS)
    tex.save(OUT / (name+'.webp'), quality=quality, method=5)


def ramp(t, keys, *values):
    """Interpolate either three-channel colours or scalars."""
    if np.isscalar(values[0]):
        return np.interp(t, keys, values).astype('f')
    return np.stack([np.interp(t, keys, v) for v in zip(*values)],axis=-1).astype('f')


def grid(w,h):
    y,x = np.indices((h,w),dtype='f')
    return x+.5,y+.5


def mix(a,b,factor):
    return (b - a)*np.clip(factor,0,1)[...,None] + a


def noise(shape,blur=0):
    f = rng.standard_normal(shape,dtype='f')
    if blur:
        f = ndi.gaussian_filter(f,blur,mode='wrap')
        f /= f.std()
    return f


def woodgrain(x,y):
    """Warped tangential cut through a charred mahogany board."""
    n = x.shape
    warp = y+5*np.sin(x*.017+y*.019)+3*noise(n,(16,93))+.8*noise(n,(4,28))
    density = noise(n,(.6,17))*.65 + noise(n,(1,2.7))*.55 + .42*noise(n)
    v = np.sin(warp*1.53)*.53 + np.sin(warp*2.97)*.27 + noise(n,(4,46))*.35
    return ramp(v+density,[-2,-1,0,1,2,3],
                (11,6,4),(34,14,7),(61,30,17),(79,43,23),(122,65,35),(166,100,48))


def bolt(rgb,x,y,radius,tint):
    """Burnished rivet with a raised socket, patina, cast shadow and glint."""
    px,py=x/radius,y/radius
    r=np.hypot(px,py)
    spec = np.exp(-((px+.32)**2+(py+.51)**2)*10)
    light = np.clip(-px*.47-py*.8,-1,1)
    lum = ramp(r,[0,.38,.58,.7,.78,.89,.98,1],
               121,98,48,35,12,151,38,19)
    lum += light * np.where(r<.82,73,131) + 225*spec
    col = np.maximum(0,lum[...,None]*tint) + np.maximum(0,spec[...,None]-.4)*200
    covered = np.exp(-((px-.24)**2+(py-.31)**2)**2*.42)
    rgb *= 1-covered[...,None]*.76
    return mix(rgb,col,(1-r)*radius+.5)


def bezel(name,w,h,rim,brass=False,small=False):
    x,y=grid(w,h)
    radius=(.56 if not brass else 1.86) * rim
    if small: radius = .78*rim
    rx=np.minimum(x,w-x)-radius
    ry=np.minimum(y,h-y)-radius
    edge=radius + np.minimum(0,np.minimum(rx,ry)) if small else radius+np.minimum(rx,ry)
    edge = np.where((rx<0)&(ry<0),radius-np.hypot(rx,ry),edge)
    t=edge/rim
    gy,gx = np.gradient(edge)
    light = .35*gx+.6*gy
    large=noise(x.shape,(1.4,2.5))
    smallgrain=noise(x.shape)
    pitting=noise(x.shape,.7)
    mottling=large*.58+smallgrain*.58+pitting*.7
    # Tapered extrusion lips enclosing a dark hammered steel band.
    lum=ramp(t,[0,.035,.065,.1,.16,.23,.30,.57,.72,.8,.84,.9,.95,.98,1],
              11,119,229,176,69,30,66,63,52,30,5,223,120,25,8)
    lum += light * np.where((t<.23)|(t>.85),100,24)
    lum += mottling*25 + 45*np.maximum(0,pitting-1.24)
    tint=(1.32,.94,.49) if brass else (.98,.96,1)
    rgb = lum[...,None]*tint
    rgb += (np.maximum(0,large-1)*np.maximum(0,pitting)*30)[...,None]*[2,.84,.15]
    # Small worn scratches over the finish
    cuts=Image.new('L',(w,h))
    ink=ImageDraw.Draw(cuts)
    for _ in range(int((w+h)*.9)):
        p,q=rng.uniform(0,w),rng.uniform(0,h)
        a,b=rng.uniform(-16,16),rng.uniform(-13,13)
        ink.line((p,q,p+a,q+b),int(rng.uniform(14,115)),width=1)
    scratches=np.array(cuts,dtype='f')
    rgb += (scratches - np.roll(scratches,1,axis=0)*.69)[...,None]
    if brass:
        board=woodgrain(x,y)*ramp(t,[.9,1.25,2.28,4.3],.16,.42,.85,1)[...,None]
        rgb=mix(rgb,board,edge-rim+.5)
    if small:
        # A bright warm rim on the chapter tiles and transport controls.
        rgb=mix(rgb,lum[...,None]*[1.38,1.05,.65],(1-t)*rim)
    alpha = np.clip(edge+.5,0,1)
    if not brass:
        alpha *= np.clip(rim-edge+.5,0,1)
    inset=(.80 if small else (2.28 if brass else .52))*rim
    bolt_radius=(.42 if small else (1.13 if brass else .29))*rim
    countX,countY=(2,2) if brass else (9,8)
    for row in range(countY):
        for col in range(countX):
            if 0<row<countY-1 and 0<col<countX-1:
                continue
            cx=inset+(w-2*inset)*col/(countX-1)
            cy=inset+(h-2*inset)*row/(countY-1)
            if not brass and col in [0,countX-1] and row in [0,countY-1]:
                cx += (1 if col==0 else -1)*rim*.08
                cy += (1 if row==0 else -1)*rim*.08
            # Shade only the pixels around this rivet.
            rb=math.ceil(bolt_radius*2)
            region=np.s_[max(0,int(cy)-rb):int(cy)+rb,max(0,int(cx)-rb):int(cx)+rb]
            metal=(1.46,1.03,.53) if brass else (1.16,1,.84)
            rgb[region]=bolt(rgb[region],x[region]-cx,y[region]-cy,bolt_radius,metal)
    save(name,rgb,alpha,.5 if small else 1,79)


def chain(vertical=False, horizontal=False):
    """Interlocking oval links. Twist the alternate links about the chain axis."""
    source=np.random.default_rng(1408) if vertical or horizontal else rng
    x,y=grid(336,54) if horizontal else grid(60,356) if vertical else grid(248,332)
    rgb=np.zeros((*x.shape,3))
    alpha=np.zeros(x.shape)
    for i in range(10):
        a=1.42-i*.165
        cx=226-205*np.sin(a)
        cy=41+205*np.cos(a)
        if vertical:
            cx,cy,a=30,42*i-8,math.pi/2
        if horizontal:
            # Eight links per tile, continuing on the opposite side.
            # Mirror the two runs at a wide link in the middle of the board.
            cx,cy,a=42*i,27,0
        dx,dy=x-cx,y-cy
        s=dx*np.cos(a)+dy*np.sin(a)
        v=-dx*np.sin(a)+dy*np.cos(a)
        thin=i%2
        # Distance to a link swept around a small stadium profile.
        t=np.hypot(v*(1.93 if thin else 1),np.maximum(np.abs(s)-13,0))-17
        d=t/6.2
        gy,gx=np.gradient(t)
        light=(-gy*.76-gx*.5)*d
        lum=75 + 130*light + np.exp(-((light-.58)*4.6)**2)*152
        lum+=np.sin(s*.2)*28 + source.standard_normal(x.shape,dtype='f')*9
        color=lum[...,None]*[1.34,1,.67] + np.maximum(0,lum-126)[...,None]*.55
        if horizontal:
            color=ramp(lum,[-60,3,72,154,255,332],
                       (24,8,2),(65,23,4),(176,87,7),(247,166,27),
                       (255,227,94),(255,255,238))
            color+=np.exp(-((d+.62)*8)**2)[...,None]*[58,38,17]
        inside=np.clip((1-np.abs(d))*6.2+.5,0,1)
        if i:
            inside*=np.where((s<-9)&((v<0)==bool(thin))&(alpha>.5),0,1)
        rgb=mix(rgb,color,inside)
        alpha=np.maximum(alpha,inside)
    if horizontal:
        save('links',rgb,alpha,quality=96)
    else:
        save('sling' if vertical else 'chain',rgb,alpha,.7 if vertical else .6)


def mask(width,height):
    return Image.new('L',(width,height),0)


def letters(img,text,positions,baseline,sz,stroke):
    font=ImageFont.truetype(FONT,sz)
    ink=ImageDraw.Draw(img)
    for letter, x in zip(text,positions):
        ink.text((x,baseline),letter,anchor='ms',fill=255,font=font,stroke_width=stroke)


def relief(layer,style,depth):
    """Extrude a lettering mask, then shade separate face, bevel, edge and wall."""
    m=np.asarray(layer,dtype='f')/255
    d=ndi.distance_transform_edt(m>.5)-ndi.distance_transform_edt(m<=.5)
    d=ndi.gaussian_filter((d+m-.5).astype('f'),.95)
    x,y=grid(layer.width,layer.height)
    shadow=ndi.maximum_filter1d(d,depth+1,axis=0,origin=depth//2,mode='constant',cval=-100)
    shadow = np.maximum(d,shadow)
    ay,ax=np.gradient(ndi.gaussian_filter(d,1.4))
    light=(ay*.85+ax*.47)
    top,bottom=np.where(np.any(m,axis=1))[0][[0,-1]]
    v=(y-top)/(bottom-top)
    reflection=np.cos((x+y*.52)*.046)+.5*np.cos((x-y*.35)*.091)
    overcast=0 if style=='timer' else noise(v.shape)*8+noise(v.shape,2)*7
    bevel=6 if style in ('silver','brass','stamp') else 3
    edge=14 if style in ('silver','brass') else 9
    if style=='silver':
        face=ramp(v,[0,.32,.46,.5,.82,1],
                  (247,254,255),(198,191,166),(254,247,214),(143,133,117),(240,222,192),(255,254,225))
    elif style=='timer':
        face=ramp(v+.08*np.sin(x*.023+y*.018),[0,.23,.47,.73,.94],
                  (255,172,1),(255,246,64),(255,205,4),(255,162,0),(255,252,99))
    elif style=='stamp':
        face=ramp(v,[0,.34,.49,.59,.9],
                  (255,255,190),(255,236,56),(255,180,8),(255,229,29),(255,92,4))
    else:
        face=ramp(v,[0,.37,.46,.51,.86,1],
                  (255,255,196),(255,193,42),(255,235,93),(204,83,7),(252,150,17),(254,208,64))
    if style=='timer':
        wall=[12,14,34] + ((reflection+light*.28)*9)[...,None]*[.65,1,1.8]
        trim=(41,44,89)
        copper=(202,130,42)
    else:
        wall=[69,26,9]+((reflection+light*.7)*19)[...,None]*[1,.56,.39]
        trim=(37,12,3)
        copper=(229,158,63)
    if style!='timer':
        face += (reflection*13+overcast)[...,None]
    alpha=np.clip(shadow + edge + .5,0,1)
    rgb=mix(0*face+(8,5,7),wall,shadow+edge*.68)
    rgb=mix(rgb,0*face+trim+(light*38)[...,None],d+edge-1.5)
    rgb=mix(rgb,0*face+(23,11,7),d+edge-3)
    rgb=mix(rgb,(199*light)[...,None]+copper,d+4)
    rgb=mix(rgb,0*face+(115,50,5),d+.5)
    metal=face + (light*122+reflection*8-16)[...,None]
    rgb=mix(rgb,metal,d-.8)
    rgb=mix(rgb,0*face+(255,255,211),d-bevel+2)
    rgb=mix(rgb,face,d-bevel+.55)
    return rgb.clip(0,255), alpha


def crest():
    """Stepped wings, brass sun disc and inlaid rail motifs behind the name."""
    img=mask(1450,603)
    ink=ImageDraw.Draw(img)
    for side in [1,-1]:
        for j in range(3):
            points=[(108+j*64,102+j*60),(416,137+j*53),
                    (419,177+j*54),(161+j*64,151+j*60)]
            ink.polygon([(725+(u-725)*side,v) for u,v in points],255)
    ink.ellipse((481,11,969,499),fill=255)
    ink.ellipse((502,32,948,478),fill=0)
    ink.ellipse((510,40,940,470),fill=255)
    disc,edges=relief(img,'brass',11)
    x,y=grid(img.width,img.height)
    # Radial inlay. Keep the edge of the solar clock visible above the letters.
    phi=np.arctan2(y-255,x-725)
    r=np.hypot(x-725,y-255)
    disc*=np.where(r<211,.67+.22*np.sin(40*phi),.89)[...,None]
    for name,letters_,positions,base,size,pad in [
        ('silver','トロッコ',[370,602,817,1017],307,247,9),
        ('brass','アドベンチャー',[176,366,536,704,898,1070,1249],481,199,6)]:
        m=mask(img.width,img.height)
        letters(m,letters_,positions,base,size,pad)
        offsets=y - ((x-725)/720)**2*(26 if name=='silver' else 51)
        # A forward rake and arched baseline maintain the reading direction.
        skewed=ndi.map_coordinates(np.asarray(m),[offsets,x+.105*(y-266)],order=1)
        face,alpha=relief(Image.fromarray(skewed),name,29)
        disc=mix(disc,face,alpha)
        edges=np.maximum(edges,alpha)
    save('logo',disc,edges,.95,79)


def numerals():
    digits=[]
    for n in range(1,6):
        glyph=mask(244,310)
        letters(glyph,str(n),[122],264,310,7)
        face,alpha=relief(glyph,'timer',23)
        digits.append((face,alpha))
    save('timer',np.vstack([d[0] for d in digits]),np.vstack([d[1] for d in digits]))
    stamp=mask(620,322)
    letters(stamp,'正解',[154,448],267,277,2)
    face,alpha=relief(stamp,'stamp',18)
    save('correct',face,alpha,.95,80)


if __name__=='__main__':
    # The question uses timber.webp in CSS. The square frame is ui/answer.svg.
    bezel('chapter',216,216,26,True,True)
    chain()
    crest()
    numerals()
    chain(vertical=True)
    chain(horizontal=True)
