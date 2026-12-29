"""Repeatable woven and leaded ornaments. Rasterize only surface textures.
The flower centres continue the 12-fold chapel ornament of the old TEST LAB.
"""
import math,random
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
from quarry import dest,N,noise,fractal,save,clip,x,y
tau=math.tau
S=3
T=N*S
def point(x,y,r,a):return (x+math.sin(a)*r,y-math.cos(a)*r)
def pt(p):return tuple(round(q*S) for q in p)
def draw_line(points,col,w=1):
    draw.line([pt(p) for p in points],fill=col,width=max(1,int(w*S)),joint='curve')
def disk(x,y,r,fill,stroke=None,w=1):
    draw.ellipse([pt((x-r,y-r)),pt((x+r,y+r))],fill=fill,outline=stroke,width=max(1,int(w*S)))
def shape(points,fill,stroke=None,w=1):
    draw.polygon([pt(p) for p in points],fill=fill)
    if stroke:draw_line(points+[points[0]],stroke,w)
def leaf(x,y,r,a,wide,fill,stroke,edge=1):
    x1,y1=point(x,y,r,a)
    path=[]
    for sign in [-1,1]:
        for i in range(17):
            t=i/16
            if sign>0:t=1-t
            p=(x*(1-t)+x1*t,y*(1-t)+y1*t)
            side=math.sin(math.pi*t)**.81*r*wide*sign*(1-.46*t)
            path.append(point(*p,side,a+tau/4))
    shape(path,fill,stroke,edge)
    draw_line([point(x,y,r*f,a) for f in (.02,.77)],stroke,max(.45,edge*.7))
def flower(x,y,r,n,a,co,ink,gem,edge=1):
    for i in range(n):leaf(x,y,r,a+i*tau/n,1.8/n,co,ink,edge)
    disk(x,y,r*.22,gem,ink,edge)
    disk(x,y,r*.087,ink)
def carpet():
    global draw
    cloth='#64202a'; filigree='#bea271';bright='#e3c58d';ink='#391626';field='#363246'; pale='#969386'
    im=Image.new('RGB',(T,T),cloth); draw=ImageDraw.Draw(im)
    for f in [0,1024]:
        d=1 if f==0 else -1
        for px,w,c in [(66,124,field),(82,70,ink),(98,4,filigree),(107,2,filigree),(20,12,ink),(41,10,cloth),(8,3,bright),(130,3,filigree),(143,1.8,bright)]:
            draw_line([(f+px*d,0),(f+px*d,1024)],c,w)
        path=[(f+(68+13*math.sin(tau*k/64))*d,k) for k in range(1025)]
        draw_line(path,bright,1.8)
        for k in range(16):
            flower(f+d*68,k*64+32,23,8,0,filigree,ink,bright,1.5)
            disk(f+d*27,k*64+32,6,filigree)
            for s in [-1,1]:
                leaf(f+d*108,k*64+32,29,s*.42, .24,pale,ink)
                leaf(f+d*108,k*64+32,28,math.pi+s*.42,.24,pale,ink)
        for k in range(8):
            yy=k*128+64
            X=f+d*152
            leaf(X,yy,63,d*tau/4,.25,pale,ink,1.3)
            for i in (-1,1):leaf(X,yy,68,d*tau/4+i*.73,.19,filigree,ink)
            disk(X,yy,9,filigree,ink,2)
    for i in [0,512,1024]:
        # Eightfold central medallion and four palmettes
        f=1 if i==512 else .78
        for k in range(8):
            a=k*tau/8
            stem=[point(512,i,r*f,a+math.sin(r/26)*.071) for r in range(28,232)]
            draw_line(stem,ink,7);draw_line(stem,filigree,3)
            for j in range(2):
                for s in [-1,1]:
                    leaf(*point(512,i,(124+67*j)*f,a),48*f,a+s*.87,.29,pale,ink)
            flower(*point(512,i,237*f,a),22*f,6,a,filigree,ink,bright,1.72)
            leaf(*point(512,i,90*f,a+tau/16),96*f,a+tau/16,.16,filigree,ink)
            for s in [-1,1]:
                c=point(512,i,192*f,a+tau/16+.125*s)
                flower(*c,17*f,5,a,field,filigree,bright,1.2)
        for radius,c in [(144,ink),(139,filigree),(135,field),(123,ink),(115,cloth)]:
            shape([point(512,i,radius*f*(1+.19*math.cos(8*j*tau/160)),j*tau/160) for j in range(160)],c)
        flower(512,i,113*f,8,0,filigree,ink,field,2.1)
        flower(512,i,81*f,8,tau/16,pale,ink,field,1.9)
        flower(512,i,42*f,8,0,field,filigree,cloth,2.1)
        for u in range(8):disk(*point(512,i,122*f,u*tau/8+tau/16),4.5,bright)
    for i in [256,768]:
        for xx in [303,721]:
            flower(xx,i,53,6,tau/8,filigree,ink,field,2)
            flower(xx,i,26,5,0,pale,ink,bright)
            for j in range(8):
                a=j*tau/8
                sx,sy=point(xx,i,54,a)
                leaf(sx,sy,43,a,.25,field,filigree)
    a=np.array(im.resize((N,N),Image.Resampling.LANCZOS),dtype=np.float32)
    t=fractal(7,7,.76)
    wear=clip(noise(7)*.21+.28*t+.34+.17*noise(N))*.82
    a=a*(1-wear[:,:,None])+np.array([91,55,51])*wear[:,:,None]
    fibre=noise(N)+.71*np.cos(tau*x*373)*np.sin(tau*y*389)
    a+=((fibre*11+t*6)+noise(327,80)*6)[:,:,None]
    save('runner',a,t*.013+fibre*.043+(a[:,:,1]-64)*.0013,.85+.029*fibre,1.12,94)

def glass():
    global draw
    random.seed(1861)
    im=Image.new('RGB',(T,T),'#a5d8f3');draw=ImageDraw.Draw(im)
    pale=['#5485cf','#accdee','#78a8df','#cceafa','#557dcc','#d4dafc','#bbddeb']
    vivid=['#8c5292','#3a5590','#c47379','#772f6d','#8363b5','#8fa0de','#4254a0','#c4ab87']
    ink='#111528';brass='#e5c487'
    # Lead cames radiate to a row of joined quatrefoils. Each cell is
    # painted separately underneath the geometric window mullions.
    for j in range(9):
        for i in range(9):
            X=i*128;Y=j*128
            shape([(X,Y-64),(X+64,Y),(X,Y+64),(X-64,Y)],random.choice(pale),ink,4)
            shape([(X-64,Y-64),(X,Y-128),(X+64,Y-64),(X,Y)],random.choice(pale),ink,4)
            if (i+j)%2==0:
                disk(X,Y,39,'#5367a8',ink,4)
                flower(X,Y,36,6,0,random.choice(pale),ink,brass,2)
            else:
                disk(X,Y,11,brass,ink,3)
    for X in (34,990):
        for dx in [-25,25]:draw_line([(X+dx,0),(X+dx,1024)],ink,9)
        for j in range(16):
            y=j*64
            shape([(X-22,y),(X+22,y),(X+22,y+64),(X-22,y+64)],random.choice(vivid),ink,3)
            flower(X,y+32,22,4,0,brass,ink,random.choice(pale),1.9)
    for yc in [0,512,1024]:
        for r,c in [(240,ink),(231,brass),(223,ink),(216,'#506ac1')]:disk(512,yc,r,c)
        for i in range(20):
            a=tau*i/20
            cc=random.choice(vivid)
            shape([point(512,yc,r,a+da) for r,da in [(215,0),(215,tau/20),(170,tau/20),(170,0)]],cc,ink,3)
            flower(*point(512,yc,192,a+tau/40),21,5,a,random.choice(pale),ink,brass,2.4)
        disk(512,yc,168,'#242e56',ink,5)
        for k in range(10):
            a=tau*k/10
            leaf(512,yc,166,a,.243,random.choice(pale),ink,4)
            disk(*point(512,yc,124,a+tau/20),21,random.choice(vivid),ink,4)
        flower(512,yc,87,5,0,'#a94e77',brass,'#f8ecb9',5)
        flower(512,yc,55,5,tau/10,'#eee4f2',ink,brass,2)
    for i in range(6):
        for j in range(13):
            c=point(512,512,240+i*29,tau*j/13+i*.12)
            if 80<c[0]<944:disk(*c,6,random.choice(vivid),ink,2.7)
    a=np.array(im.resize((N,N),Image.Resampling.LANCZOS),np.float32)
    t=fractal(8,7,.75)
    v=np.where(a[:,:,2]<55,.35,.96+.099*t+.084*noise(786))
    a*=v[:,:,None]
    Image.fromarray(np.clip(a,0,255).astype('uint8')).save(dest/'glass.webp',quality=97,method=6)
if __name__=='__main__':
    carpet()
    glass()
