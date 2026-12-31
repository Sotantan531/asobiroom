"""Generate dining.webp using only procedural print, woodgrain and hand drawn artwork.

Run with Python, NumPy, Pillow and Noto CJK (OFL) installed.
"""

import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = Path(__file__).resolve().parents[2] / "ore-sushi" / "dining.webp"
rng = np.random.default_rng(444)
atlas = Image.new("RGB", (1536, 1536), "#fff7e5")
d = ImageDraw.Draw(atlas)
blue = "#142e47"
red = "#bb3021"
gold = "#d8b67a"
ink = "#341e13"
rice = "#faf1d8"


def chars(x, y, size, text, color=ink, step=None, style="Serif"):
    font = ImageFont.truetype(f"/usr/share/fonts/opentype/noto/Noto{style}CJK-Bold.ttc", size)
    if step:
        for n, c in enumerate(text):
            d.text((x, y + n * step), c, color, font=font, anchor="mm")
    else:
        d.text((x, y), text, color, font=font, anchor="mm")


def stamp(x, y, size, text="遊", fill=red):
    d.rounded_rectangle((x - size, y - size, x + size, y + size), 4, fill)
    d.rounded_rectangle((x - size + 2, y - size + 2, x + size - 2, y + size - 2), 3, outline=rice, width=1)
    chars(x, y - 1, int(size * 1.5), text, rice)


def layer(w, h, outw=1024, outh=512):
    img = Image.fromarray(rng.standard_normal((h, w)).astype("f"))
    return np.asarray(img.resize((outw, outh), resample=Image.Resampling.BICUBIC))


def grain():
    """Longitudinal cut with non-parallel growth lines, rays, pores and wandering knots."""
    y, x = np.mgrid[0:512, 0:1024]
    bent = y + layer(5, 6) * 4.1 + layer(9, 18) + layer(1, 36) * 1.9
    for kx, ky, strength in [(190, 152, 0.4), (680, 407, 0.34), (495, 243, -0.31)]:
        r = ((x - kx) / 141) ** 2 + ((y - ky) / 32) ** 2
        bent += (y - ky) * np.exp(-r) * strength
    lon = (bent + layer(16, 72) * 0.3 + layer(64, 128) * 0.1) * (0.69 + x * 0.000011)
    growth = (np.sin(lon) * 0.5 + 0.5) ** 6
    line = layer(12, 474)
    fine = layer(128, 512)
    pores = np.clip(-layer(195, 453) - 0.92, 0, 2)
    signal = layer(4, 74) * 5.1 + layer(3, 22) * 5.7 + layer(7, 4) * 2.4
    signal += line * 4.2 + fine * 2.2 - pores * 11.3 + layer(1024, 512) * 2.5
    signal += np.cos(lon * 1.53) * 2.3 - growth * 14.4
    img = signal[..., None] * [0.79, 0.99, 0.89] + [232, 189, 133]
    atlas.paste(Image.fromarray(np.clip(img, 0, 255).astype("uint8")), (0, 0))


def waves(x0, y0, w, h, r, stroke):
    for j in range(0, h + r, r // 2):
        for x in range(-r + (j % r) * 2, w + r, r * 2):
            cx, cy = x0 + x, y0 + j
            if cx < x0 or cx > x0 + w:
                continue
            for rad in np.linspace(r, r * 0.17, 5):
                d.arc((cx - rad, cy - rad, cx + rad, cy + rad), 192, 348, stroke, max(1, r // 21))


def window():
    """Diffuse daylight and hints of trees through frosted glass."""
    pane = Image.new("RGB", (512, 256))
    y = np.arange(256) ** 0.85 / 111
    grad = np.array([172, 199, 215]) + y[:, None] * np.array([81, 42, -7])
    pane.paste(Image.fromarray(grad.clip(0, 255).astype("uint8")[:, None]).resize((512, 256)))
    sky = ImageDraw.Draw(pane)
    for _ in range(40):
        x, h = int(rng.uniform(5, 490)), int(rng.uniform(133, 210))
        sky.rectangle((x, h, x + 55, 256), rng.choice(["#cdbeb3", "#adafa9", "#c4bcb1"]))
        for i in range(0, 55, 11):
            sky.rectangle((x + i, h + 6, x + i + 6, h + 15), rng.choice(["#fadead", "#e5dcc9", "#aea697"]))
    for cx, cy in [(15, 142), (79, 104), (473, 80)]:
        sky.line((cx, 255, cx, cy + 8), "#877356", 17)
        for _ in range(310):
            x = rng.normal(cx, 47)
            v = rng.normal(cy, 37)
            r = int(rng.uniform(2, 13))
            sky.ellipse(
                (x - r, v - r, x + r, v + r),
                rng.choice(["#827c4b", "#6d8058", "#bbc287", "#e1c489", "#cfac60"]),
            )
    atlas.paste(pane.filter(ImageFilter.GaussianBlur(6)), (1024, 256))


def nigiri(cx, cy, size, color, accent, egg=False):
    d.rounded_rectangle(
        (cx - 0.421 * size, cy - 0.035 * size, cx + 0.421 * size, cy + 0.203 * size), size * 0.08, "#ecdbc2"
    )
    for i in range(120):
        x, y = (rng.uniform(-0.4, 0.4), rng.uniform(-0.02, 0.19))
        x *= 1 - 3 * (y - 0.1) ** 2
        cx1, cy1 = cx + x * size, cy + y * size
        r = size * 0.038
        d.ellipse(
            (cx1 - r, cy1 - r * 0.8, cx1 + r, cy1 + r * 0.8), rng.choice(["#e1d4b8", "#fff6df", "#ecd8bd"])
        )

    def path(pts):
        return [(cx + x * size, cy + y * size) for x, y in pts]

    def crown(x):
        return 0.73 * x * x - 0.235 + x * 0.04 - 0.024 * math.cos(x * 4)

    xs = np.linspace(-0.51, 0.51, 20)
    body = [(x, crown(x)) for x in xs]
    d.polygon(
        path(body + [(x - 0.04, y + 0.14 + 0.03 * math.cos(x * 4)) for x, y in reversed(body)]), color
    )
    d.line(path([(x, y + 0.022) for x, y in body]), accent, max(1, int(size * 0.023)))
    if egg:
        d.polygon(path([(-0.08, -0.25), (0.08, -0.25), (0.06, 0.21), (-0.1, 0.21)]), blue)
    else:
        for x in np.arange(-0.38, 0.51, 0.125):
            d.line(
                path([(x, crown(x)), (x - 0.055, crown(x) + 0.087), (x - 0.09, crown(x) + 0.144)]),
                accent,
                max(1, int(size * 0.015)),
            )


def curtain():
    d.rectangle((0, 512, 511, 1023), blue)
    waves(0, 666, 512, 39, 16, "#8390a0")
    d.ellipse((193, 521, 319, 647), outline=rice, width=5)
    d.ellipse((201, 529, 311, 639), outline=gold, width=2)
    chars(255, 576, 86, "鮨", rice)
    stamp(307, 632, 16)
    chars(96, 578, 26, "廻る寿司", rice)
    chars(416, 578, 26, "遊びの間", rice)
    # Dye and soft vertical gathers.
    cloth = np.asarray(atlas.crop((0, 512, 512, 1024))).astype(float)
    folds = layer(12, 5, 512) * 0.12 + layer(5, 1, 512) * 0.05 + layer(512, 512, 512) * 0.04
    atlas.paste(Image.fromarray((cloth * (1 + folds[..., None])).clip(0, 255).astype("uint8")), (0, 512))


def wall_menus():
    for i, name in enumerate(
        ["本鮪", "天然真鯛", "大とろ", "炙り鮭", "甘海老", "いくら", "厚焼玉子", "穴子"]
    ):
        x, y = 512 + i % 4 * 128, 512 + i // 4 * 256
        bg = red if i == 0 else rice
        fg = "#fff5dd" if i == 0 else ink
        d.rectangle((x, y, x + 127, y + 255), bg)
        d.rectangle((x + 14, y + 13, x + 113, y + 242), outline=gold, width=2)
        step = min(59, 180 // len(name))
        chars(x + 64, y + 105 - step * (len(name) - 1) / 2, step - 3, name, fg, step)
        chars(x + 61, y + 215, 19, "にぎり", fg)
        stamp(x + 106, y + 221, 13, "旬")
    d.rectangle((1024, 512, 1535, 703), "#2f1a12")
    d.rectangle((1035, 524, 1524, 691), outline="#c48747", width=3)
    d.rectangle((1041, 530, 1518, 685), outline="#aa6830", width=1)
    chars(1280, 562, 25, "江 戸 前  ・  廻 る 寿 司", gold)
    chars(1261, 620, 77, "遊 び の 間", rice)
    stamp(1471, 645, 24, "鮨")


def tablet():
    x, y = 1024, 704
    d.rectangle((x, y, x + 511, y + 319), "#f3e8d0")
    d.rectangle((x, y, x + 511, y + 55), "#411e18")
    stamp(x + 30, y + 28, 19, "鮨")
    for i, tab in enumerate(["おすすめ", "握り", "軍艦", "お飲物", "お会計"]):
        if i == 0:
            d.rounded_rectangle((x + 65, y + 10, x + 150, y + 47), 6, red)
        chars(x + 108 + i * 88, y + 26, 17, tab, rice, style="Sans")
    for i, (name, main, hi) in enumerate(
        [
            ("とろ", "#ea7766", "#fad4a2"),
            ("サーモン", "#f46a21", "#ffa968"),
            ("たまご", "#eba524", "#fff28f"),
        ]
    ):
        u, v = x + 91 + i * 165, y + 155
        d.rounded_rectangle((u - 75, v - 84, u + 75, v + 93), 5, "#fffaf0")
        d.ellipse((u - 66, v - 39, u + 66, v + 18), "#392e23", "#b7994e", 3)
        nigiri(u, v - 17, 105, main, hi, i == 2)
        chars(u, v + 47, 22, name, style="Sans")
        chars(u, v + 73, 16, f"{[330, 220, 110][i]}円", red, style="Sans")
    d.rounded_rectangle((x + 274, y + 259, x + 505, y + 309), 9, red)
    chars(x + 388, y + 283, 23, "注文リスト", rice, style="Sans")
    chars(x + 120, y + 283, 19, "〈      1 / 3      〉", style="Sans")


def posters():
    d.rectangle((0, 1024, 255, 1535), "#fff9e9")
    d.ellipse((-113, 1146, 204, 1463), "#b32f19")
    d.rectangle((0, 1418, 255, 1535), blue)
    chars(182, 1083, 71, "本鮪", ink, 75)
    chars(52, 1134, 24, "大とろ", rice, 29)
    stamp(216, 1385, 20, "極")
    # Brush-style fish silhouette.
    points = [
        (15, 1297),
        (59, 1268),
        (96, 1257),
        (142, 1262),
        (195, 1288),
        (229, 1261),
        (214, 1290),
        (236, 1323),
        (195, 1299),
        (139, 1330),
        (70, 1329),
    ]
    d.polygon(points, "#fff5d4")
    d.polygon([(15, 1297), (61, 1266), (96, 1257), (142, 1262), (195, 1288), (143, 1281), (61, 1287)], blue)
    d.polygon([(76, 1265), (88, 1231), (114, 1263)], blue)
    d.polygon([(76, 1294), (111, 1296), (119, 1317)], blue)
    d.ellipse((41, 1286, 53, 1298), blue)
    chars(128, 1473, 41, "鮪 祭 り", rice)
    d.rectangle((256, 1024, 511, 1535), "#ebdfc8")
    d.ellipse((288, 1191, 480, 1383), "#3d2920", "#b98545", 6)
    nigiri(380, 1254, 132, "#ec7433", "#ffc684")
    nigiri(392, 1317, 123, "#e34a38", "#ffb18b")
    chars(384, 1089, 46, "旬の味")
    chars(384, 1148, 25, "厳 選 握 り", red)
    chars(380, 1445, 33, "おまかせ")
    chars(380, 1491, 22, "二 貫 盛", red)


def tabletop():
    d.rectangle((512, 1024, 1023, 1215), "#fff6e7")
    for y in [1042, 1049, 1190, 1197]:
        d.line((512, y, 1023, y), "#315274", 3)
    waves(512, 1103, 512, 72, 32, "#567592")
    for x in (640, 896):
        d.ellipse((x - 49, 1069, x + 49, 1167), rice, "#315274", 3)
        chars(x, 1111, 68, "鮨", "#1e3b63")
    d.rectangle((512, 1216, 767, 1535), "#ffd797")
    for y in range(1218, 1536, 10):
        d.line((512, y, 767, y), "#d8a05f", 2)
    for x in [518, 640, 761]:
        d.line((x, 1216, x, 1535), "#b9793c", 3)
    # Bottle labels wrap on the cylindrical surface, so the type is repeated
    # at intervals rather than stretched around the whole circumference.
    for top, bg, fg, name in [(704, "#f7ead0", red, "醤油"), (864, "#214135", "#f8edd3", "粉茶")]:
        d.rectangle((0, top, 511, top + 159), bg)
        for h in (10, 17, 142, 149):
            d.line((0, top + h, 511, top + h), "#c99653", 3)
        for x in (64, 192, 320, 448):
            chars(x, top + 50, 45, name, fg, 55)
            stamp(x + 40, top + 111, 12, "鮨")
    for x, bg, fg, name in [(768, "#f5ebcc", red, "醤油"), (896, "#224037", "#fff6dd", "粉茶")]:
        d.rectangle((x, 1216, x + 127, 1535), bg)
        d.rectangle((x + 12, 1230, x + 115, 1521), outline="#cb9956", width=3)
        chars(x + 64, 1316, 59, name, fg, 72)
        stamp(x + 64, 1461, 22, "鮨")


def surfaces():
    # Oyster plaster and the solid patch for untextured elements.
    cloth = layer(37, 14, 256, 256) * 2 + layer(227, 223, 256, 256) * 4
    atlas.paste(
        Image.fromarray((cloth[..., None] + [242, 237, 230]).clip(0, 255).astype("uint8")), (1024, 0)
    )
    d.rectangle((1280, 0, 1535, 255), "#ffffff")
    # Anisotropic brushed stainless steel with a diffused reflection, and seat upholstery.
    x = np.arange(512)[None, :]
    q = layer(3, 256, 512, 256) * 7 + layer(177, 256, 512, 256) * 2 + np.sin(x * 0.023) * 11
    atlas.paste(
        Image.fromarray((q[..., None] + [215, 211, 200]).clip(0, 255).astype("uint8")), (1024, 1024)
    )
    y, x = np.mgrid[0:256, 0:256]
    weave = np.sin(x * 1.8) * np.cos(y * 1.45) * 3 + layer(231, 221, 256, 256) * 6
    atlas.paste(
        Image.fromarray((weave[..., None] + [230, 224, 214]).clip(0, 255).astype("uint8")), (1024, 1280)
    )
    # Tiled wall.
    d.rectangle((1280, 1280, 1535, 1535), "#938a7c")
    for j in range(8):
        for i in range(4):
            x, y = 1280 + i * 64, 1280 + j * 32
            d.rectangle((x + 1, y + 1, x + 63, y + 31), rng.choice(["#ddd5c7", "#dfd7c8", "#e5ddcf"]))
            d.line((x + 2, y + 2, x + 62, y + 2), "#f2eee4", 2)


grain()
window()
curtain()
wall_menus()
tablet()
posters()
tabletop()
# Very fine print texture across all artwork.
noisy = np.asarray(atlas) + rng.normal(0, 2.5, (1536, 1536, 1)) * (np.arange(1536)[:, None, None] >= 512)
atlas.paste(Image.fromarray(noisy.clip(0, 255).astype("uint8")))
surfaces()
atlas.save(OUT, quality=80, method=6)
