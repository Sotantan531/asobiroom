"""Author a tileable pack for the weathered stone, brass and flame shaders.
Run from repository root with Python 3, NumPy, scipy and Pillow.
RG is a surface slope, B a mixture of height and accessibility, A roughness.
"""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image

n = 512
rng = np.random.default_rng(439)
y, x = np.mgrid[:n,:n] / n


def noise(a, b=None, offset=0):
    b = b or a
    return map_coordinates(rng.standard_normal((a, b)),
                           [(y+offset)*a,x*b],order=3,mode='grid-wrap')


def saturate(t):
    return np.clip(t, 0, 1)


fold = noise(8,6)*.04 + noise(36)*.007
vein = noise(13,7,fold)
base = noise(7,5)*.24 + noise(34,19,fold)*.16
chips = saturate(-noise(56,31)-1.02)*.22 + saturate(-noise(126)-1.56)*.21
stone = base + np.abs(vein)*.08 + noise(99,48,fold)*.07 + noise(241)*.044 - chips
abrasion = noise(116,4,fold*.25)*.019 + noise(414)*.037
stone += abrasion
h = gaussian_filter(stone, .67, mode='wrap')
slope = [(np.roll(h,1,k)-np.roll(h,-1,k))*1.18+.5 for k in (1,0)]
cavities = saturate((gaussian_filter(h,8,mode='wrap')-h)*2.1)
patina = np.around(saturate(.68+.3*base+.22*noise(12)+.25*cavities)*8)/8
ao = .55+.27*stone-.29*cavities+abrasion
rgba = np.stack([*slope,ao,patina],axis=-1)
data = Image.fromarray((saturate(rgba)*255).astype('uint8'))
path = Path(__file__).resolve().parents[1]/'treasure-rail'/'temple-stone.webp'
data.save(path,quality=94,method=6,exact=True)
print(path.stat().st_size, 'bytes')
