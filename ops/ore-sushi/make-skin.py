"""Smooth skin and woven clothing share one atlas in guest-skin.js."""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

rng = np.random.default_rng(2157)
size = 640
y, x = np.indices((size, size))


def field(scale):
    a = gaussian_filter(rng.normal(size=x.shape), scale, mode="wrap")
    return a / np.std(a)


fine = field(0.4)
rng.normal(size=x.shape)  # Keep the original fabric pattern after removing skin noise.
broad = field(12)
# Twisted cotton thread. Keep a continuous vertical repeat on cuffs and lapels.
knit = (
    202
    + fine * 13
    + 30 * np.cos(np.pi * x / 2 + 1.45 * np.sin(np.pi * y / 4))
    + 16 * np.sin(np.pi * y / 2)
)
knit += 13 * np.cos(x * 0.24 + broad * 0.29)
# Keep the original 320 px of fabric, with a narrow flat strip for skin.
tone = np.pad(knit[:, 320:], ((0, 0), (32, 0)), constant_values=241)
output = Path(__file__).resolve().parents[2] / "ore-sushi" / "fabric.webp"
Image.fromarray(np.clip(tone, 0, 255).astype(np.uint8)).save(
    output, quality=77, method=6
)
print(output.name, output.stat().st_size)
