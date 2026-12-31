"""Original albedo + micro-relief atlas for the articulated hands and clothes.
Coordinates match guest-skin.js. The cloth repeats vertically. A separate UV
strip maps the two flexion creases to the actual joint of every digit.
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

rng = np.random.default_rng(2157)
size = 640
y, x = np.indices((size, size))
u, v = x / size, y / size


def field(scale):
    a = gaussian_filter(rng.normal(size=u.shape), scale, mode="wrap")
    return a / np.std(a)


def bell(distance, radius=1):
    return np.exp(-np.square(distance / radius))


def stroke(d, width):
    return bell(d, width) - 0.34 * bell(d - 2.1 * width, 1.6 * width)


fine = field(0.4)
mid = field(1.7)
broad = field(12)
# Differential skin tint and scattered pores over slightly stretched creases.
skin = 227 + 6 * broad + 3.9 * mid + fine * 7.7 - 19 * np.maximum(0, fine - 1.5)
fold = np.zeros(u.shape)
for t in (-0.23, 0.53, 1.24):
    z = x * np.cos(t) + y * np.sin(t) + 6 * field(22) + 0.74 * mid
    fold += (
        6.4 * stroke((z + 7.5) % 15 - 7.5, 0.81) * np.clip(0.45 + 0.5 * field(9), 0, 1)
    )

# Across the knuckles. Curved lines are strongest at the extensor tendon,
# with short, staggered branches extending to either side.
across = (u - 0.12) / 0.097
knuckle = np.zeros_like(skin)
for joint in (0.699, 0.84):
    for d in [-10, -6, -3, 0, 4, 8]:
        slope = rng.normal() * 2.9
        distance = (v - joint) * size + d + slope * across + 3 * np.square(across)
        distance += 0.61 * mid + 1.9 * field(12)
        knuckle += (27 if not d else 18) * stroke(distance, 0.83) * bell(across, 0.82)
    palm = (u - 0.322) / 0.078
    distance = (v - joint) * size - 6 * palm**2 + 0.64 * mid
    knuckle += (49 * stroke(distance, 1.7) + 26 * stroke(distance + 6, 0.87)) * bell(
        palm, 0.92
    )

# Furrows and the small ridges on the fingertip pads.
pad = np.hypot((u - 0.32) * 0.72, v - 0.912)
print_ridges = 6.5 * np.sin(930 * pad + 0.7 * mid) * bell(pad, 0.067)
skin -= fold + knuckle + print_ridges
tone = np.stack([skin + 5, skin - 4 + 2 * broad, skin - 7 + 2 * field(13)], axis=-1)
# Nail and cuticle have a smoother finish, with faint longitudinal striae.
nail = (u >= 0.451) & (u < 0.5)
tone[nail] = (240 + fine * 1.6 + 4 * np.sin(2 * x + v * 0.25))[nail, None]
# Twisted cotton thread. Keep a continuous vertical repeat on cuffs and lapels.
knit = (
    202
    + fine * 13
    + 30 * np.cos(np.pi * x / 2 + 1.45 * np.sin(np.pi * y / 4))
    + 16 * np.sin(np.pi * y / 2)
)
knit += 13 * np.cos(x * 0.24 + broad * 0.29)
tone[u >= 0.5] = knit[u >= 0.5, None]
output = Path(__file__).resolve().parents[2] / "ore-sushi" / "fabric.webp"
Image.fromarray(np.clip(tone, 0, 255).astype(np.uint8)).save(
    output, quality=83, method=6
)
print(output.name, output.stat().st_size)
