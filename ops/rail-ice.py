"""Periodic density, air veins and subsurface facet data for the ice palace.

The shader samples the three channels at different refracted positions.
Only this packed, linear data texture ships. Rebuild using NumPy/SciPy/Pillow.
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

rng = np.random.default_rng(581289)
size = 768
v, u = np.mgrid[:size, :size] / size


def noise(x, y, cols, rows):
    field = rng.normal(size=(rows, cols))
    return map_coordinates(field, (y * rows, x * cols), order=3, mode='grid-wrap')


def mist(x, y, cols, rows):
    return sum(0.57**i * noise(x, y, cols << i, rows << i) for i in range(5))


def smooth(channel, sigma):
    return gaussian_filter(channel, sigma, mode='wrap')


def boundary(x, y, count):
    # Fissures brighter along the edge of adjacent crystal planes.
    uv = np.stack((x % 1, y % 1), axis=-1)
    distance, face = cKDTree(rng.uniform(size=(count, 2)), boxsize=1).query(uv, k=2)
    return (distance[..., 1] - distance[..., 0]) * np.sqrt(count), face[..., 0]


warp_x = u + 0.027 * mist(u, v, 5, 5)
warp_y = v + 0.026 * mist(u, v, 5, 5)
banks = mist(warp_x, warp_y, 8, 5)
wisps = mist(warp_x, warp_y, 46, 5)
strata = noise(u, warp_y, 6, 93)
density = 0.43 + 0.18 * banks + 0.058 * wisps + 0.046 * strata
turbulence = mist(u, v, 28, 28)
tear, facet = boundary(u + 0.006 * turbulence, v + 0.004 * banks, 34)
fine, tiny = boundary(u + 0.0031 * wisps, v + 0.0027 * turbulence, 177)
facets = rng.uniform(0.17, 0.79, 34)[facet] + rng.uniform(-0.072, 0.072, 177)[tiny]
facets += 0.045 * turbulence + 0.09 * strata
mask = np.clip(banks + wisps * 0.46 + 0.35, 0, 1)
veins = (0.85 * np.exp(-tear * 68) + 0.235 * np.exp(-tear * 7)) * mask
veins += 0.55 * np.exp(-fine * 35) * np.clip(turbulence * 0.8 + 0.1, 0, 1)
# Air pockets in bands within the ice. A glancing highlight and the shadowed
# side of each bubble are separated to survive the first two mip levels.
pores = rng.random(size=(size, size)) > (0.999 - 0.011 * mask)
spheres = smooth(pores.astype(float), 0.79) + 1.27 * smooth(pores.astype(float), 1.25)
veins += 2.41 * spheres
density -= np.roll(spheres, 2, axis=0)
frost = np.stack((density, veins, facets), axis=-1)
path = Path(__file__).resolve().parents[1] / 'treasure-rail' / 'crystal.webp'
Image.fromarray((np.clip(frost, 0, 1) * 255 + 0.5).astype('uint8')).save(path, quality=88, method=6)
