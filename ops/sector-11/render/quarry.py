"""Create the cathedral surface library from parametric relief, noise and engraving.
The two maps per stone contain linear gradients, not a photograph of a wall.
Run: python3 ops/sector-11/render/quarry.py [one or more material names]
"""
from pathlib import Path
import math, sys
import numpy as np
from scipy import ndimage as nd
from PIL import Image,ImageDraw

dest=Path(__file__).resolve().parents[3]/'sector-11'/'surfaces'
dest.mkdir(parents=True,exist_ok=True)
N=1024
rng=np.random.default_rng(1147)
y,x=np.mgrid[0:N,0:N].astype(np.float32)/N
tau=math.tau
clip=lambda f:np.clip(f,0.,1.)
def smooth(v):
    f=clip(v);return f*f*(3-2*f)
def colors(a):
    return np.asarray(a,dtype=np.float32)
def noise(n,n2=None,seed=None):
    z=np.random.default_rng(seed) if seed else rng
    a=z.normal(size=(n2 or n,n)).astype(np.float32)
    if n==N and n2==None:return a
    return nd.map_coordinates(a,[y*(n2 or n),x*n],mode='grid-wrap',order=3)
def fractal(start=4,octaves=8,gain=.69):
    return sum(noise(min(N,start<<i))*gain**i for i in range(octaves))
def blur(a,d):return nd.gaussian_filter(a,d,mode='wrap')
def mix(a,b,t):return a+(b-a)*t
def rgb(sr):
    return np.stack(sr,axis=2)
def save(name,albedo,high,rough,strength,quality=92):
    # Y is down in the file. UV v follows this same convention.
    dx=(np.roll(high,1,axis=1)-np.roll(high,-1,axis=1))*strength
    dy=(np.roll(high,1,axis=0)-np.roll(high,-1,axis=0))*strength
    l=1./np.sqrt(1+dx**2+dy**2)
    normal=rgb([.5+dx*l*.5,.5+dy*l*.5,clip(rough)])
    Image.fromarray(np.clip(albedo,0,255).astype('uint8')).save(dest/(name+'.webp'),quality=quality,method=6)
    Image.fromarray((normal*255).astype('uint8')).save(dest/(name+'-n.webp'),quality=94,method=5)
    print(name,[(f.name,f.stat().st_size) for f in dest.glob(name+'*.webp')],flush=True)

def hairline(count,scale=1):
    im=Image.new('L',(N,N)); art=ImageDraw.Draw(im)
    def branch(a,b,angle,runs,width):
        if runs<2:return
        for i in range(runs):
            r=rng.uniform(1,5)*scale
            angle+=rng.normal()*.43
            c,d=a+r*math.cos(angle),b+r*math.sin(angle)
            for x0 in ([0,N] if a<9 else [0,-N] if a>N-9 else [0]):
                for y0 in ([0,N] if b<9 else [0,-N] if b>N-9 else [0]):
                    art.line((a+x0,b+y0,c+x0,d+y0),int(255*rng.uniform(.51,1)),width=width)
            if runs>8 and rng.random()<.032:branch(a,b,angle+.82,runs//3,1)
            a,b=c%N,d%N
    for i in range(count):
        branch(*rng.uniform(0,N,size=2),rng.uniform(0,tau),rng.integers(13,92),1+(i%6==0))
    return np.asarray(im,dtype=np.float32)/255

def stone(kind,cols=0,rows=0):
    flags=kind in ('flags','check')
    colorscale=fractal(3,9,.79)
    grit=fractal(37,5,.78)
    dust=noise(N)
    oxide=clip(fractal(11,6,.73)*.51-.51)
    warp=fractal(3,7,.58)
    d=fractal(9,5,.59)
    vein=abs(fractal(3,6,.47)+.03*grit)
    dark=np.exp(-vein*56)+np.exp(-vein*6)*.37
    chip=clip((fractal(94,3,.9)-1.72)*1.2)
    if cols:
        # Edge distances from individual coursing. Mitred corners have more
        # missing stone and thicker deposits than straight, sheltered joints.
        u=x+(.00113 if flags else .0026)*(fractal(10,5,.59)+.14*grit)
        v=y+(.00113 if flags else .0026)*(fractal(11,5,.56)+.12*grit)
        by=np.floor(v*rows).astype('int32')
        stagger=0 if kind=='check' else (by%2)*.5
        bx=np.floor(u*cols+stagger).astype('int32')
        dx=(.5-abs((u*cols+stagger)%1-.5))/cols*N
        dy=(.5-abs((v*rows)%1-.5))/rows*N
        corner=clip(1-np.hypot(dx,dy)*.055)**1.7
        dist=np.minimum(dx,dy)-corner*7.3+fractal(54,4,.76)*1.1
        mortar=smooth((dist-.8)/(4 if flags else 5.5))
        edge=np.exp(-np.maximum(0,dist)/11.6)
        dist2=dist+np.exp(-edge*4)*d
        shoulder=smooth((dist2-3)/10.2)
        rand=rng.normal(size=(rows,cols)).astype(np.float32)[by%rows,bx%cols]
        body=165+rand*14.6
        if kind=='check':body=((bx+by)%2)*130.+63+rand*9
    else:
        shoulder=mortar=1
        rand=0
        body=187
        edge=0
    chips=chip*(.4+.69*edge)
    crack=hairline(26 if flags else 47 if kind=='marble' else 15)
    if kind=='marble':
        dark*=.68
        colorscale*=.72
        crack=crack*(.7+.3*smooth(warp))
    moss=clip(.6*fractal(8,6,.66)+.17*grit+.66*oxide-1.21+edge*.47) if kind not in ('marble','check') else 0.
    # Patches of lichen, calcite seams, pits and old lime repair.
    patch=clip(.52*fractal(8,7,.62)-.5)
    h=(warp*.13+d*.046+grit*.018+dust*.007-dark*.065-.124*chips-.19*crack+
       .69*mortar+.23*shoulder+.079*rand*mortar+.026*oxide+.026*moss)
    high=h-blur(h,4.0)
    alb=body+colorscale*10.1+grit*8.34+dust*4.8-17*dark+patch*18+oxide*3
    alb*=((.48+.52*mortar)*(.9+.1*shoulder)*(1-.19*chips)*(1-.58*crack))*(1+np.minimum(0,high)*.56)
    tint=np.array([1,.974,.943]) if kind in ('ashlar','marble') else np.array([.947,.968,1.])
    albedo=alb[:,:,None]*tint+oxide[:,:,None]*np.array([8.,-6.,-21.])
    if not isinstance(moss,float):
        albedo=mix(albedo,albedo*colors([.483,.561,.288]),moss[:,:,None])
    wet=clip((fractal(3,7,.6)+.21*grit)*.59+.38) if flags else 0
    rough=mix(.53 if flags else .72,.127,wet)+.051*grit+.021*dust+.19*edge+.092*oxide+.071*chips
    if kind=='marble':rough=rough*.77
    save(kind,albedo,h,rough,1.71 if flags else 2.04)

def wood():
    swirl=noise(4,6)
    u=x+.0023*fractal(3,6,.69)+.0015*noise(33,8)
    for k in range(12):
        a,b=rng.uniform(0,1,2)
        dx,dy=(x-a+.5)%1-.5,(y-b+.5)%1-.5
        u+=.0021*np.sin(143*np.hypot(dx,dy*.48))*np.exp(-(dx**2+dy**2*.16)/.0023)
    def grains(cols,rows):
        g=rng.normal(size=(rows,cols)).astype(np.float32)
        return nd.map_coordinates(g,[y*rows,u*cols],order=3,mode='grid-wrap')
    grain=grains(192,7)*.56+grains(443,19)*.47+grains(52,4)*.77
    fibre=grains(628,112)
    rings=np.sin(tau*(37*u+swirl*.537))
    n=fractal(14,7,.78)
    stain=smooth(n*.45-.1+noise(5)*.36)
    scratch=clip(grains(569,41)*1.24-1.73)
    pits=clip(.81*noise(738)-1.13)
    r=189+grain*28+13*rings+9*n+fibre*9-46*scratch-32*stain+noise(N)*7
    tint=rgb([r+stain*16,r,r-scratch*24-stain*14])
    h=.036*grain+.018*fibre+.012*n-.092*scratch-.048*pits
    save('oak',tint,h,.476+.034*grain+.03*n+.123*stain,1.36)

def metal():
    n=fractal(6,8,.749)
    stain=clip(.46*n-.23+.22*fractal(19))
    pock=clip(.81*noise(820)+.42*n-1.47)
    scratch=hairline(73,.33)
    grain=noise(670)
    r=211-grain*8+n*6-78*stain-35*pock-66*scratch
    albedo=rgb([r+stain*16,r-stain*6,r-stain*29])
    save('alloy',albedo,n*.009+pock*.069-scratch*.053+grain*.008,.33+stain*.38+.04*grain,1.86)

def velvet():
    weave=np.sin(tau*324*x)*np.sin(tau*324*y)*.5
    fibre=noise(902)
    n=fractal(6)
    value=207+n*16+weave*34+fibre*12
    save('linen',rgb([value,value,value]),n*.018+weave*.08+fibre*.027,.83+n*.046,1.24)

if __name__=='__main__':
    for i,name in enumerate(['flags','ashlar','marble','check','oak','alloy','linen']):
        if len(sys.argv)>1 and name not in sys.argv:continue
        rng=np.random.default_rng(i+1147)
        if name=='flags':stone(name,6,6)
        if name=='ashlar':stone(name,4,8)
        if name=='marble':stone(name)
        if name=='check':stone(name,6,6)
        if name=='oak':wood()
        if name=='alloy':metal()
        if name=='linen':velvet()
