"""Generate tileable walnut, woven wool and embossed calfskin textures.

Run with python (NumPy, Pillow and SciPy). No external samples or stock maps.
"""
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
from PIL import Image, ImageDraw
from pathlib import Path

out = Path(__file__).resolve().parents[1]/"models"
rng = np.random.default_rng(1358)

def write(name, color, quality):
    image = Image.fromarray(np.clip(color, 0, 255).astype('uint8'))
    image.save(out/(name+'.webp'), quality=quality, method=6)

def field(shape, sx, sy):
    v = gaussian_filter(rng.normal(size=shape), (sy, sx), mode='wrap')
    return (v - v.mean()) / v.std()

def dye(base, variation):
    return (variation[...,None] * np.array(base))

def walnut():
    shape = (512, 1024)
    Y, X = np.indices(shape)
    # Interleaved growth rings and pores following an undulating grain.
    drift = 11*field(shape, 93, 77) + 3.1*field(shape, 52, 31) + .68*field(shape, 26, 11)
    y = Y + drift
    grain = np.sin(np.pi*2*(y/32 + .15*field(shape, 85, 57)))
    value = .84 + .115*field(shape, 85, 59) + .085*grain - .13*(.5+.5*grain)**5
    surface = np.zeros(shape)
    for xwidth, ywidth, amplitude in [(68, 5, .089), (85, 1.2, .062), (25, .6, .081), (13,.1,.066)]:
        surface += field(shape, xwidth, ywidth) * amplitude
    surface -= .2*np.maximum(0, field(shape, 5, .3)-1.1)
    value += map_coordinates(surface, [y, X], mode='grid-wrap')
    value += field(shape, .4, .2)*.041
    # Fine varnish scratches only in the grain's upper reflective layer.
    scratches = Image.new("L", shape[::-1])
    pen = ImageDraw.Draw(scratches)
    marks = np.random.default_rng(14)
    for _ in range(185):
        x, y = marks.uniform([0,0], shape[::-1])
        dx, dy = marks.normal(0,[21,11])
        pen.line((x,y,x+dx,y+dy), fill=int(marks.uniform(9,42)), width=1)
    sheen = np.expand_dims(np.array(scratches), 2)
    write("walnut", dye([156, 84, 45], value) + [8, 6, 4] + sheen, 85)

def baize():
    shape = (512, 512)
    Y, X = np.indices(shape)
    wool = field(shape, .3,.3) * .126 + field(shape, 1.5,.5)*.064
    wool += field(shape, 2, 5)*.03 + field(shape, 19, 31)*.032
    wool += .044*np.sin((Y-X)*np.pi/2.8)*np.sin(Y*np.pi/2.6)
    wool += np.maximum(0,field(shape, 2.1,.2) - 1.6)*.095
    write("baize", dye([20, 97, 76], 1+wool) + np.broadcast_to(
        (wool*43)[...,None],[*shape,3]), 88)

def calfskin():
    shape = (384, 384)
    points = rng.uniform(0, shape[0], (3700, 2))
    xy = np.indices(shape).astype(float)
    for k in (0,1):
        xy[k] += field(shape, 5, 5)*1.8 + field(shape, .6, .9)*.38
    lengths, _ = cKDTree(points, boxsize=shape).query(xy.transpose((1,2,0)), k=2)
    value = 1 - np.exp(-.87*np.diff(lengths, axis=2)[...,0])
    value = .7 + .28*value + field(shape, .2,.2)*.038 + field(shape, 23,17)*.062
    write("calfskin", dye([89, 39, 24], value), 83)
    write("patina", (field((128,128), .5,.25)*18 + 198), 64)

walnut()
baize()
calfskin()
