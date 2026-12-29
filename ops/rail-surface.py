"""Periodic packed rock, wood and flow fields. Python 3 with NumPy, SciPy and Pillow."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates,gaussian_filter
from scipy.spatial import cKDTree
out=Path(__file__).resolve().parents[1]/'treasure-rail'
rng=np.random.default_rng(42035)
size=512
y,x=np.mgrid[:size,:size]/size
def noise(n,m=None,a=x,b=y):
    m=m or n
    return map_coordinates(rng.normal(size=(n,m)),(b*n,a*m),mode='grid-wrap',order=3)
def write(path,*channels):
    a=np.dstack(channels)
    Image.fromarray(np.rint(255*np.clip(a,0,1)).astype('uint8')).save(out/(path+'.webp'),quality=87,method=6)
def fbm(n):
    return sum(noise(n*2**i)*.55**i for i in range(6))
a,b=x+fbm(5)*.023,y+fbm(6)*.024
def stones(n):
    p=np.stack([a%1,b%1],axis=-1)
    d,i=cKDTree(rng.uniform(size=(n*n,2)),boxsize=1).query(p,k=2)
    gap=(d[:,:,1]-d[:,:,0])*n
    edge=np.sqrt(np.clip(gap,0,.45))
    return edge+rng.uniform(-.15,.15,n*n)[i[:,:,0]],gap
field,gap=stones(7)
h=field
for i,n in enumerate((14,28,56,112)):
    s,g=stones(n)
    h=h+s*(.48**(i+1))
h=h+.08*fbm(18)+.012*noise(500)
ao=sum(np.clip((h-gaussian_filter(h,w,mode='wrap'))*.93,-.4,.25) for w in (3,17))
dx,dy=[np.roll(h,1,axis=k)-np.roll(h,-1,axis=k) for k in (1,0)]
length=np.sqrt(dx**2+dy**2+.044)
write('basalt',dx/length*.5+.5,-dy/length*.5+.5,.44+ao*.48+.37*(h-.6))
write('current',.5+.175*fbm(6),.5+.2*fbm(11),np.clip(gap*1.7,0,1))
swirl=noise(11,3)*.006+.035*noise(5,3)
grain=noise(98,9,x,y+swirl)*.09+noise(312,34,x,y+swirl)*.076+noise(16,4,x,y+swirl)*.071+.48
write('timber',grain,grain*.78,grain*.62)
