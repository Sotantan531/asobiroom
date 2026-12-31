"""Bake the two original, tile-padded sushi material atlases. Run with Python,
NumPy, SciPy and Pillow. No external images or input assets are used.
Coordinates are in pixels from the upper left, shared with ore-sushi/food.js.
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom

out = Path(__file__).resolve().parents[2] / "ore-sushi"
rng = np.random.default_rng(531)
albedo = np.zeros((1024, 1024, 3))
normals = np.zeros_like(albedo)
padding = 6


def coordinates(w=256, h=512):
    j, i = np.indices((h, w))
    return (i - padding) / (w - padding * 2 - 1), (j - padding) / (h - padding * 2 - 1)


def field(res, size, stretch=1):
    h, w = size
    grid = rng.normal(size=(max(2, round(h / res)), max(2, round(w / res / stretch))))
    return zoom(grid, [h / grid.shape[0], w / grid.shape[1]], order=2, mode="reflect")


def band(q, width):
    return np.exp(-((((q + 0.5) % 1 - 0.5) / width) ** 2))


def mix(a, b, t):
    return a + (np.asarray(b) - a) * np.clip(t, 0, 1)[..., None]


def tile(i, j, c, height, strength=1):
    dh, dw = np.gradient(gaussian_filter(height, 0.75))
    # Three.js UVs point up and images point down.
    n = np.stack((-dw * strength, dh * strength, np.ones_like(dh)), axis=-1)
    n /= np.linalg.norm(n, axis=2)[..., None]
    h, w = height.shape
    albedo[j : j + h, i : i + w] = c
    normals[j : j + h, i : i + w] = (1 + n) * 127.5


def fish(kind):
    u, t = coordinates()
    x = u * 2 - 1

    def n(scale, stretch=1):
        return field(scale, u.shape, stretch)

    cloud = n(28) * 0.7 + n(16) * 0.3
    grain = n(5) * 0.6 + n(2) * 0.4
    wet = n(1)
    if kind == 0:  # salmon. Broad, nested, curved fat bands and secondary fibres
        cut = 10.92 * t - 0.48 * x + 0.38 * x * x + 0.16 * np.sin(t * 8 + x) + 0.023 * cloud + 0.009 * grain
        split = 0.5 + 0.36 * np.cos(cut * 3) + 0.11 * cloud
        fat = (
            0.48 * band(cut, 0.117 + 0.022 * split)
            + 0.47 * band(cut, 0.055 + 0.014 * split)
            + 0.31 * band(cut - 0.115 - 0.09 * split, 0.022) * split
        )
        fibres = band(10 * cut + 0.43 * cloud - 0.5 * x, 0.24)
        warm = 0.44 + 0.13 * cloud + 0.087 * grain + 0.145 * fibres + 0.17 * band(cut + 0.16, 0.2)
        c = mix([198, 39, 9], [248, 103, 36], warm)
        c = mix(c, [255, 191, 152], fat * (0.89 + 0.13 * grain))
        ridge = 0.33 * fat + 0.04 * fibres
    elif kind == 1:  # lean tuna
        cut = 9 * t + 0.78 * x - 0.28 * x * x + 0.14 * np.sin(6 * t) + 0.045 * cloud + 0.015 * grain
        seam = 0.25 * band(cut, 0.028) + 0.16 * band(cut, 0.17)
        fibres = band(8 * cut + cloud * 0.23, 0.15)
        c = mix([118, 12, 22], [183, 35, 41], 0.51 + 0.24 * cloud + 0.1 * grain + 0.11 * fibres)
        c = mix(c, [250, 152, 125], seam * (0.74 + 0.23 * cloud))
        ridge = 0.36 * seam + 0.028 * fibres
    else:  # fatty tuna, irregular intersecting pink and ivory marbling
        cut = 6 * t - 0.96 * x + 0.5 * x * x + 0.17 * np.sin(7 * t + x) + 0.062 * cloud + 0.023 * grain
        marble = band(4.9 * x + 6 * t + 0.38 * cloud + 0.091 * grain, 0.105)
        seam = (
            0.68 * band(cut, 0.105)
            + 0.45 * band(cut - 0.15, 0.044)
            + 0.22 * marble
            + 0.23 * band(cut * 3 + 0.27 * cloud, 0.11)
        )
        c = mix([190, 39, 44], [240, 124, 107], 0.54 + 0.35 * cloud + 0.17 * grain)
        c = mix(c, [255, 237, 210], seam + 0.21 * cloud)
        ridge = 0.28 * seam + 0.025 * marble
    # A series of fine angled marks from the blade and dispersed moisture.
    blade = band((t - 0.19 * x) * 48 + 0.15 * cloud, 0.13)
    c += (4 * grain + 7 * wet + 5 * blade)[..., None]
    surface = ridge + 0.11 * cloud + 0.102 * grain + 0.069 * wet + 0.028 * blade
    tile(kind * 256, 0, c, surface, 2.2)


def shrimp():
    u, t = coordinates()
    x = 2 * u - 1

    def n(scale):
        return field(scale, u.shape)

    cloud, grain, speck = n(23), n(4), n(1)
    cut = t * 6.2 - 0.42 * x * x + 0.035 * cloud + 0.024 * grain
    pigment = 0.72 * band(cut - 0.06, 0.22) + 0.36 * band(cut + 0.07, 0.087) + 0.29 * x * x + 0.1 * cloud
    pigment *= 1 - 0.81 * np.exp(-((x / 0.13) ** 2))
    c = mix([247, 216, 192], [206, 41, 12], pigment)
    c = mix(c, [230, 100, 54], 0.46 * band(x * 0.49, 0.016))
    c += (6 * grain + 8 * speck)[..., None]
    ridge = 0.37 * band(cut, 0.3) + 0.12 * grain + 0.071 * speck
    tile(768, 0, c, ridge, 2.1)


def glaze():
    u, v = coordinates(512, 512)
    x, z = 2 * u - 1, 2 * v - 1
    r = np.hypot(x, z)

    def n(scale):
        return field(scale, u.shape)

    cloud, dust, fine = n(19), n(1.5), n(1)
    lines = np.sin(r * 380 + cloud * 0.41)
    c = mix([225, 194, 161], [255, 245, 224], 0.58 + 0.16 * cloud + 0.12 * dust + 0.045 * lines)
    c = mix(c, [147, 88, 54], 0.72 * np.exp(-(((r - 0.998) / 0.012) ** 2)))
    c = mix(
        c,
        [176, 118, 75],
        0.68 * np.exp(-(((r - 0.947) / 0.006) ** 2)) + 0.28 * np.exp(-(((r - 0.589) / 0.007) ** 2)),
    )
    grains = np.maximum(0, (dust - 1.68) * 0.52) + np.maximum(0, (fine - 2.08) * 0.67)
    c = mix(c, [92, 54, 35], grains)
    tile(0, 512, c, 0.08 * cloud + 0.026 * lines + 0.029 * dust + 0.014 * fine - 0.09 * grains, 1.22)


def egg():
    u, t = coordinates()

    def n(scale):
        return field(scale, u.shape)

    puff, grain, fine = n(21), n(4), n(1)
    toast = np.clip(0.65 * puff + 0.21 * grain - 0.48, 0, 1)
    holes = np.maximum(0, (-n(2) - 1.55) * 0.64)
    c = mix([235, 119, 3], [255, 206, 58], 0.59 + 0.22 * puff + 0.16 * grain)
    c = mix(c, [174, 76, 5], 0.55 * toast + 0.51 * holes)
    c += (6 * fine)[..., None]
    tile(512, 512, c, 0.32 * puff + 0.12 * grain + 0.056 * fine - 0.34 * holes, 2)
    u, v = coordinates(256, 128)
    h = np.abs(2 * u - 1) ** 2.6 + np.abs(2 * v - 1) ** 2
    roll = h**0.37 * 3.45 - np.arctan2(v - 0.5, u - 0.5) / (2 * np.pi) + 0.084 * n(11)
    fold = band(roll, 0.11)
    holes = np.maximum(0, (n(2.3) - 1.3) * 0.57)
    c = mix([241, 161, 20], [255, 236, 127], 0.52 + 0.23 * n(16) + 0.23 * n(3) - 0.4 * holes)
    c = mix(c, [170, 79, 6], 0.44 * fold + 0.48 * holes)
    tile(768, 512, c, -0.17 * fold + 0.14 * n(3) - 0.44 * holes, 2)


def laver():
    u, v = coordinates(256, 256)

    def n(scale, stretch=1):
        return field(scale, u.shape, stretch)

    fibre = n(3, 0.87) + n(1.4) * 0.78 + n(15, 0.18) * 0.82
    flake = field(15, u.shape)
    c = mix([17, 13, 8], [77, 71, 36], 0.28 + 0.22 * flake + 0.14 * fibre)
    c = mix(c, [119, 116, 76], np.maximum(0, fibre - 2.75) * 0.44)
    tile(768, 640, c, 0.098 * fibre + 0.16 * flake, 3.1)


def rice():
    u, v = coordinates(256, 128)
    x, y = u * 32, v * 7
    surface = np.zeros_like(u)
    # A tileable parboiled-rice relief for the distant LOD and between grains.
    for j in range(-1, 9):
        for i in range(32):
            angle = rng.uniform(-1.6, 1.6)
            dx = (x - i - rng.uniform(-0.3, 0.3) + 16) % 32 - 16
            dy = y - j - rng.uniform(-0.33, 0.33)
            a = (dx * np.cos(angle) + dy * np.sin(angle)) / rng.uniform(0.69, 0.94)
            b = (dx * np.sin(angle) - dy * np.cos(angle)) / rng.uniform(0.5, 0.63)
            surface = np.maximum(surface, 1 - np.abs(a) ** 2.2 - b * b)
    c = mix([190, 155, 130], [255, 250, 239], 0.25 + surface**0.43 * 0.8)
    tile(768, 896, c, surface, 0.96)


for i in range(3):
    fish(i)
shrimp()
glaze()
egg()
laver()
rice()
for data, name, q in [(albedo, "color", 80), (normals, "normal", 81)]:
    path = out / f"food-{name}.webp"
    Image.fromarray(data.clip(0, 255).astype(np.uint8)).save(path, format="WEBP", quality=q, method=6)
    print(path.name, path.stat().st_size)
