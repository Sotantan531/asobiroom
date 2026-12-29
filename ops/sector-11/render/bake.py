"""Bake local irradiance, sky access and AO into metre-aligned maps.

No scene pictures or input photographs. Source geometry and lamp positions
are the same records used by the renderer. Run with python3 -B bake.py.
"""
import sys, ctypes as C, math, json, subprocess, tempfile
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image
here=Path(__file__).resolve().parent
dest=here.parents[2]/'sector-11'/'surfaces'
def publish(pixels,name):
    # A live local preview may still be streaming the previous bake.
    with tempfile.TemporaryDirectory(dir=dest) as tmp:
        path=Path(tmp)/name
        Image.fromarray((pixels*255+.5).astype('uint8')).save(path,lossless=True,method=5)
        with Image.open(path) as check:
            check.load()
            assert check.size == (pixels.shape[1],pixels.shape[0])
        path.replace(dest/name)

data=json.loads(subprocess.check_output(['node',here/'survey.mjs']))
nx,ny,nz=240,96,222
occ=np.empty((ny*2,nz*2,nx*2),dtype=np.uint8)
occ.fill(0)
N=1792
contact=np.ones((N,N,3),np.float32)
# Hundreds of column members and close fitting prisms are a union. Repeated
# contact multiplication at one joint would build a false halo of darkness.
cores=np.ones_like(contact)
def box(a):
    x,y,z=a['x'],a['y'],a['z']
    r=a.get('r',0)
    w,h,d=(r*2,a['h'],r*2) if r else (a['w'],a['h'],a['d'])
    c,s=math.cos(a.get('rot',0)),math.sin(a.get('rot',0))
    def slice_axis(mid,half,offset,dim,scale=6):
        lo=int(max(0,math.floor((mid-half+offset)*scale)))
        hi=int(min(dim,math.ceil((mid+half+offset)*scale)))
        return slice(lo,hi)
    def mask(shift,step,Nx,Nz,rad):
        sx=slice_axis(x,(abs(c)*w+abs(s)*d)*.5+rad,shift[0],Nx,step)
        sz=slice_axis(z,(abs(s)*w+abs(c)*d)*.5+rad,shift[1],Nz,step)
        dx=(np.arange(sx.start,sx.stop,dtype='f')+.5)/step-shift[0]-x
        dz=(np.arange(sz.start,sz.stop,dtype='f')[:,None]+.5)/step-shift[1]-z
        if r:dist=np.sqrt(dx*dx+dz*dz)-r
        else:
            q=np.abs(dx*c-dz*s)-w*.5
            p=np.abs(dx*s+dz*c)-d*.5
            dist=np.sqrt(np.maximum(0,q)**2+np.maximum(0,p)**2)+np.minimum(np.maximum(q,p),0)
        return sx,sz,dist
    kind=a.get('kind')
    if kind!='support':
        sx,sz,dist=mask([40,37],6,nx*2,nz*2,.09)
        rise=a.get('rise',0)
        sy=slice_axis(y+h*.5,h*.5+abs(rise)*w*.5,8,ny*2)
        inside=(dist<=.042)[None,:,:]
        if rise:
            dx=(np.arange(sx.start,sx.stop,dtype='f')+.5)/6-40-x
            dz=(np.arange(sz.start,sz.stop,dtype='f')[:,None]+.5)/6-37-z
            base=y+rise*np.clip(dx*c-dz*s,-w*.5,w*.5)
            dy=np.arange(sy.start,sy.stop,dtype='f')[:,None,None]/6-8-base[None,:,:]
            inside=inside & (dy<h) & (dy>-1/6)
        occ[sy,sz,sx]|=inside
    if kind in ['roof','flight','slab','canopy','spandrel']:return
    for i,height in enumerate([-4,0,6]):
        if height>y+h+.03 or height+.72<y:continue
        if kind=='support' and y>height+.11:continue
        sx,sz,dist=mask([40,40],N/80,N,N,1.1)
        g=np.maximum(0,dist)
        a0=np.clip((y-height)/.72,0,1)
        amp=(1-.68*a0)*min(1,h*4)*(.93 if kind in ['wall','pier','shelf','foot'] else .81)
        k=1-amp*(.49*np.exp(-g*2.98)+.51*np.exp(-g*16.84))
        # A carved capital and its spindle form one foot. They can cast
        # overlapping shadows, but shouldn't stack several contact stains.
        if kind in ['optical','newel','abacus','baseRoll','capital','tracery','capstone']:np.minimum(cores[sz,sx,i],k,out=cores[sz,sx,i])
        else:contact[sz,sx,i]*=k
for item in data['geometry']:box(item)
contact=np.clip(contact*cores,.15,1)
publish(contact,'contact.webp')
print('footprints',len(data['geometry']),flush=True)
density=occ.reshape(ny,2,nz,2,nx,2).mean(axis=(1,3,5),dtype=np.float32)
ao=np.exp(-1.43*gaussian_filter(density,1.17)-.81*gaussian_filter(density,4.1))
a,b=np.zeros_like(ao),np.zeros_like(ao)
with tempfile.TemporaryDirectory() as scratch:
    lib=Path(scratch)/'light.so'
    subprocess.run(['g++','-O3','-fPIC','-shared','-std=c++17',here/'visibility.cpp','-o',lib],check=True)
    deposit=C.CDLL(str(lib)).deposit
    deposit.argtypes=[C.c_void_p,C.c_void_p,C.c_int,C.c_int,C.c_int]+[C.c_float]*5+[C.c_int]
    deposit.restype=None
    def cast(vol,x,y,z,power,r,sky=0):
        assert -40<x<40 and -8<y<24 and -37<z<37
        deposit(occ.ctypes.data,vol.ctypes.data,nx,ny,nz,(x+40)*3,(y+8)*3,(z+37)*3,power,r,sky)
    for x,y,z,power in data['lights']:cast(a,x,y,z,power,8.4)
    print('emissions',len(data['lights']),flush=True)
    for win in data['windows']:
        x,y,z=win['x'],win['y'],win['z']
        h,w=win['h']+win['rise']*.5,win['w']
        if win['type']=='rose':h*=.92
        n=math.ceil(h/2)
        for i in range(n):
            cast(b,x,y+h*(i+.5)/n,z,min(2.45,w*.71)*h/n*2.2,17,1)
    for z in range(-15,19,4):
        cast(b,-19.3,3.8,z,13,11,1)
        cast(b,-26.5,7.2,z,23,15,1)
    cast(b,6.91,-.46,10.9,4.15,7.2,1)
    cast(b,17.77,-.61,-12.41,4.85,7.9,1)
    cast(b,21.35,-1.48,-6.26,4.35,7.5,1)
x0=a.copy()
a=gaussian_filter(a,.68)*.84+gaussian_filter(a,2.02)*.16
b=gaussian_filter(b,.99)*.86+gaussian_filter(b,3.12)*.14
# The square-root encoding retains penumbrae and the dark end of the scale.
light=np.stack((ao,np.sqrt(a/4.6),np.sqrt(b/3.52)),axis=-1).clip(0,1)
atlas=light.reshape(8,12,nz,nx,3).transpose(0,2,1,3,4).reshape(8*nz,12*nx,3)
publish(atlas,'irradiance.webp')
print('grids',ao.shape,'bytes',[(n,(dest/n).stat().st_size) for n in ['irradiance.webp','contact.webp']])
