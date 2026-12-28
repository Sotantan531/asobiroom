/* Loaded only by capture-covers.py, never by the site.
 * Each composition uses a crop of a real scene, a local contrast fade, and
 * the title. Rasterize type in the same browser for consistent small kana
 * on devices with different fonts. No external images or fonts. */
(() => {
  'use strict';

  const paper = '#fffdf2';
  const gold = '#fff9c7|#ffcd59';
  const ice = '#ffffff|#b5f6ff';
  const amber = '#fff080|#ffa521';
  const red = '#fff4a4|#ff7340';
  const black = '#081330';
  const serif = '"Noto Serif CJK JP", serif';
  const latin = 'Georgia, "Liberation Serif", serif';
  const sans = '"Noto Sans CJK JP", sans-serif';
  const block = '"Arial Black", "DejaVu Sans", sans-serif';

  // Text, horizontal center, vertical center, desired width, maximum height.
  // All dimensions and crop centers are relative to their own image.
  const line = (text, x, y, width, height, style) => ({ text, x, y, width, height, ...style });
  const crop = (x = 0.5, y = 0.5, zoom = 1) => ({ x, y, zoom });
  const layout = (focus, shade, ...lines) => ({ focus, shade, lines });
  const shade = (side = 'bottom', color = black, opacity = 0.88, length = 0.55) => ({
    side,
    color,
    opacity,
    length,
  });
  const series = (label, sub, ink, fill, accent, focus, wide = crop(0.69, 0.49, 1.12)) => {
    const name = [[label, fill]],
      suffix = [[sub, accent]];
    return {
      style: { font: serif, ink, stroke: 0.04, tracking: 0.026 },
      landscape: layout(
        wide,
        shade('left', ink, 0.92, 0.68),
        line(name, 0.3, 0.46, 0.49, 0.215),
        line(suffix, 0.3, 0.658, 0.37, 0.103, { tracking: 0.17 }),
      ),
      portrait: layout(
        focus,
        shade('bottom', ink, 0.98, 0.58),
        line(name, 0.5, 0.734, 0.86, 0.134),
        line(suffix, 0.5, 0.874, 0.61, 0.067, { tracking: 0.13 }),
      ),
    };
  };
  const covers = {
    billiards: {
      style: { font: latin, ink: '#101009', stroke: 0.045, tracking: 0.02 },
      landscape: layout(
        crop(0.5, 0.505, 1.075),
        shade('top', '#081510', 0.94, 0.49),
        line('BILLIARDS', 0.432, 0.163, 0.72, 0.165),
        line([['CLUB', gold]], 0.435, 0.323, 0.34, 0.092, { tracking: 0.23 }),
      ),
      portrait: layout(
        crop(0.5, 0.51),
        shade('top', '#07100c', 0.9, 0.45),
        line('BILLIARDS', 0.5, 0.157, 0.875, 0.12),
        line([['CLUB', gold]], 0.5, 0.271, 0.47, 0.065, { tracking: 0.23 }),
      ),
    },
    bowling: {
      style: { font: block, ink: '#0c0c29', stroke: 0.097, weight: 0.026, slant: 0.14, angle: -0.045 },
      landscape: layout(
        crop(0.5, 0.512),
        shade('top', '#0c1748', 0.85, 0.49),
        line(
          [
            ['Pocket ', '#b2fff9|#23e1ee'],
            ['BOWLING', paper],
          ],
          0.427,
          0.183,
          0.731,
          0.185,
        ),
      ),
      portrait: layout(
        crop(0.5, 0.5),
        shade('top', '#091136', 0.87, 0.53),
        line([['Pocket', '#b2fff9|#23e1ee']], 0.45, 0.115, 0.55, 0.102, { font: latin }),
        line('BOWLING', 0.5, 0.231, 0.868, 0.106),
      ),
      feature: crop(0.5, 0.59),
    },
    'choice-ten': {
      style: { ink: '#07194a', slant: 0.14, stroke: 0.098, weight: 0.026 },
      landscape: layout(
        crop(0.5, 0.595),
        shade('bottom', '#0e2140', 0.9, 0.42),
        line(
          [
            ['2択', amber],
            ['ラッシュ', paper],
          ],
          0.493,
          0.806,
          0.748,
          0.23,
        ),
      ),
      portrait: layout(
        crop(0.495, 0.5),
        shade('bottom', '#081433', 0.95, 0.5),
        line([['2択', amber]], 0.5, 0.657, 0.45, 0.175),
        line('ラッシュ', 0.494, 0.843, 0.85, 0.144),
      ),
    },
    'crystal-pop': {
      style: { ink: '#210b4c', slant: 0.045, stroke: 0.109, weight: 0.041 },
      landscape: layout(
        crop(0.5, 0.49, 1.025),
        shade('bottom', '#190540', 0.95, 0.65),
        line(
          [
            ['クリスタル', ice],
            ['・ポップ', '#fff2fc|#ecb7ff'],
          ],
          0.5,
          0.795,
          0.881,
          0.198,
        ),
      ),
      portrait: layout(
        crop(),
        shade('bottom', '#180431', 0.96, 0.58),
        line([['クリスタル', ice]], 0.5, 0.683, 0.857, 0.141),
        line([['ポップ', '#fff2fc|#ecb7ff']], 0.5, 0.846, 0.63, 0.147),
      ),
      feature: crop(0.5, 0.49, 1.052),
    },
    darts: {
      style: { ink: '#091322', font: block, slant: 0.19, weight: 0.02, stroke: 0.09 },
      landscape: layout(
        crop(0.5, 0.546, 1.16),
        shade('bottom', '#08131f', 0.96, 0.62),
        line(
          [
            ['FLIGHTLINE ', paper],
            ['DARTS', red],
          ],
          0.5,
          0.8,
          0.871,
          0.176,
        ),
      ),
      portrait: layout(
        crop(),
        shade('bottom', '#04101b', 0.97, 0.59),
        line('FLIGHTLINE', 0.5, 0.669, 0.84, 0.092),
        line([['DARTS', red]], 0.494, 0.827, 0.807, 0.154),
      ),
    },
    'dobon-quiz': {
      style: { ink: '#fffdf4', stroke: 0.125, shadow: '#2f385f73', weight: 0.025, angle: -0.045 },
      landscape: layout(
        crop(0.5, 0.43),
        null,
        line(
          [
            ['ドボン', '#d63922'],
            ['クイズ', '#0a2244'],
          ],
          0.495,
          0.795,
          0.777,
          0.226,
        ),
      ),
      portrait: layout(
        crop(),
        null,
        line([['ドボン', '#d63922']], 0.489, 0.72, 0.734, 0.146),
        line([['クイズ', '#092346']], 0.51, 0.862, 0.728, 0.14),
      ),
    },
    'gravity-crash': {
      style: { font: block, ink: '#071331', slant: 0.155, stroke: 0.11, weight: 0.032 },
      landscape: layout(
        crop(0.5, 0.489, 1.03),
        shade('bottom', '#081743', 0.94, 0.57),
        line(
          [
            ['GRAVITY ', ice],
            ['CRASH', amber],
          ],
          0.493,
          0.798,
          0.868,
          0.175,
        ),
      ),
      portrait: layout(
        crop(0.5, 0.55),
        shade('bottom', '#081738', 0.95, 0.62),
        line([['GRAVITY', ice]], 0.498, 0.701, 0.82, 0.121),
        line([['CRASH', amber]], 0.5, 0.841, 0.774, 0.114),
      ),
    },
    gunman: {
      style: { ink: '#2f0d17', angle: -0.098, weight: 0.023, stroke: 0.061 },
      landscape: layout(
        crop(0.492, 0.69, 1.127),
        shade('right', '#2b1020', 0.91, 0.48),
        line('早撃ち', 0.685, 0.421, 0.302, 0.187),
        line([['ガンマン', gold]], 0.717, 0.641, 0.427, 0.194),
      ),
      portrait: layout(
        crop(0.263, 0.54, 1.12),
        shade('top', '#2a1424', 0.97, 0.49),
        line('早撃ち', 0.408, 0.148, 0.55, 0.138),
        line([['ガンマン', gold]], 0.512, 0.299, 0.834, 0.146),
      ),
    },
    'hanger-toss': {
      style: { font: block, ink: '#102c2b', angle: -0.07, slant: 0.138, stroke: 0.096, weight: 0.025 },
      landscape: layout(
        crop(0.416, 0.72, 1.04),
        shade('right', '#122f28', 0.54, 0.612),
        line('HANGER', 0.668, 0.46, 0.47, 0.165),
        line([['TOSS', amber]], 0.63, 0.668, 0.404, 0.186),
      ),
      portrait: layout(
        crop(0.266, 0.72, 1.075),
        shade('top', '#092f27', 0.67, 0.51),
        line('HANGER', 0.504, 0.17, 0.83, 0.121),
        line([['TOSS', amber]], 0.458, 0.316, 0.685, 0.138),
      ),
    },
    'homerun-impact': {
      style: {
        font: block,
        stroke: 0.108,
        ink: '#101d3d',
        shadow: '#ad2a1f',
        slant: 0.13,
        angle: -0.078,
        weight: 0.029,
      },
      landscape: layout(
        crop(0.516, 0.496, 1.059),
        shade('left', '#031939', 0.462, 0.491),
        line([['HOME RUN', '#fffdf3|#ffe5a3']], 0.303, 0.393, 0.498, 0.184),
        line([['IMPACT', amber]], 0.293, 0.609, 0.501, 0.194),
        line('ホームラン・インパクト', 0.297, 0.799, 0.461, 0.083, {
          font: sans,
          slant: 0,
          weight: 0.023,
          shadow: black,
        }),
      ),
      portrait: layout(
        crop(0.699, 0.513),
        shade('bottom', '#121532', 0.94, 0.49),
        line('HOME RUN', 0.499, 0.675, 0.809, 0.12),
        line([['IMPACT', amber]], 0.494, 0.798, 0.844, 0.133),
        line('ホームラン・インパクト', 0.5, 0.924, 0.76, 0.055, {
          font: sans,
          slant: 0,
          weight: 0.018,
          shadow: black,
        }),
      ),
      feature: crop(0.66, 0.422, 1.29),
    },
    kyudo: {
      style: { font: serif, ink: '#172321', stroke: 0.03, shadow: '#130f0fd4', tracking: 0.084 },
      landscape: layout(
        crop(0.535, 0.483, 1.08),
        shade('left', '#19201e', 0.716, 0.476),
        line('弓道', 0.237, 0.425, 0.32, 0.296),
        line([['一射の間', gold]], 0.243, 0.704, 0.31, 0.119, { tracking: 0.1 }),
      ),
      portrait: layout(
        crop(0.702, 0.45, 1.15),
        shade('bottom', '#16231f', 0.808, 0.514),
        line('弓道', 0.498, 0.685, 0.565, 0.179),
        line([['一射の間', gold]], 0.499, 0.863, 0.562, 0.093, { tracking: 0.09 }),
      ),
    },
    'new-year-jump': {
      style: { ink: '#290e26', shadow: '#d53424', stroke: 0.073, angle: -0.07, weight: 0.044 },
      landscape: layout(
        crop(0.64, 0.493, 1.183),
        shade('left', '#070d2f', 0.79, 0.591),
        line('年越し', 0.246, 0.343, 0.316, 0.198),
        line('ジャンプ', 0.274, 0.565, 0.438, 0.202),
        line([['2027', amber]], 0.356, 0.755, 0.242, 0.113, { font: block, shadow: '#170a29' }),
      ),
      portrait: layout(
        crop(0.73, 0.465),
        shade('bottom', '#080e32', 0.94, 0.59),
        line('年越し', 0.424, 0.604, 0.604, 0.132),
        line('ジャンプ', 0.5, 0.764, 0.831, 0.142),
        line([['2027', amber]], 0.659, 0.885, 0.41, 0.077, { font: block, shadow: '#170a29' }),
      ),
    },
    'otoshidama-gacha': {
      style: { ink: '#66162b', stroke: 0.073, shadow: '#480315ce', weight: 0.024 },
      landscape: layout(
        crop(0.498, 0.524, 1.016),
        shade('right', '#460d1e', 0.667, 0.43),
        line([['お年玉', gold]], 0.705, 0.426, 0.355, 0.211),
        line([['ガチャ', paper]], 0.71, 0.655, 0.347, 0.19),
      ),
      portrait: layout(
        crop(0.286, 0.41, 1.029),
        shade('bottom', '#54122b', 0.913, 0.472),
        line([['お年玉', gold]], 0.5, 0.704, 0.667, 0.134),
        line([['ガチャ', paper]], 0.5, 0.857, 0.628, 0.132),
      ),
    },
    reversi: {
      style: { font: serif, ink: '#051f18', stroke: 0.051, tracking: 0.015 },
      landscape: layout(
        crop(0.52, 0.535, 1.043),
        shade('bottom', '#041e17', 0.952, 0.67),
        line(
          [
            ['3D ', gold],
            ['リバーシ', paper],
          ],
          0.497,
          0.766,
          0.746,
          0.203,
        ),
      ),
      portrait: layout(
        crop(0.53, 0.5),
        shade('bottom', '#051c18', 0.962, 0.633),
        line([['3D', gold]], 0.5, 0.683, 0.272, 0.103),
        line([['リバーシ', paper]], 0.5, 0.829, 0.858, 0.147),
      ),
    },
    'sector-01': series('隔離区画 01', '石像の庭園', '#030d17', paper, gold, crop(0.77, 0.448, 1.18)),
    'sector-02': series(
      '隔離区画 02',
      '呪われた屋敷',
      '#0a0611',
      '#fcf9ff',
      '#efd5ff|#b494da',
      crop(0.732, 0.42, 1.215),
    ),
    'sector-03': series(
      '隔離区画 03',
      '無音倉庫',
      '#030d17',
      paper,
      '#fff0c8|#e9bf74',
      crop(0.714, 0.42, 1.11),
      crop(),
    ),
    shogi: {
      style: { font: serif, ink: '#281103', stroke: 0.055, tracking: 0.03 },
      landscape: layout(
        crop(0.5, 0.315, 1.043),
        shade('bottom', '#281002', 0.964, 0.62),
        line(
          [
            ['3D ', gold],
            ['将棋', paper],
          ],
          0.5,
          0.775,
          0.592,
          0.245,
        ),
      ),
      portrait: layout(
        crop(0.5, 0.5),
        shade('bottom', '#291404', 0.966, 0.61),
        line(
          [
            ['3D ', gold],
            ['将棋', paper],
          ],
          0.5,
          0.798,
          0.799,
          0.159,
        ),
      ),
    },
    'zero-dive': {
      style: { ink: '#032b4a', stroke: 0.098, weight: 0.028 },
      landscape: layout(
        crop(0.5, 0.556, 1.038),
        shade('bottom', '#032744', 0.97, 0.49),
        line(
          [
            ['深海', ice],
            ['ゼロ', amber],
            ['ダイブ', paper],
          ],
          0.493,
          0.813,
          0.822,
          0.187,
        ),
      ),
      portrait: layout(
        crop(0.5, 0.51),
        shade('bottom', '#032740', 0.96, 0.47),
        line([['深海', ice]], 0.5, 0.677, 0.371, 0.125),
        line(
          [
            ['ゼロ', amber],
            ['ダイブ', paper],
          ],
          0.491,
          0.838,
          0.844,
          0.117,
        ),
      ),
      feature: crop(0.5, 0.485),
    },
  };

  function drawPhoto(ctx, image, { x, y, zoom }) {
    const { width: w, height: h } = ctx.canvas;
    const ratio = Math.min(image.width / w, image.height / h) / zoom;
    const sw = w * ratio,
      sh = h * ratio;
    const start = (a, b, c) => Math.max(0, Math.min(a - b, c * a - b / 2));
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, start(image.width, sw, x), start(image.height, sh, y), sw, sh, 0, 0, w, h);
  }

  function fade(ctx, { side, color, opacity, length }) {
    const { width: w, height: h } = ctx.canvas;
    const axis = {
      left: [0, 0, w * length, 0],
      right: [w, 0, w * (1 - length), 0],
      top: [0, 0, 0, h * length],
      bottom: [0, h, 0, h * (1 - length)],
    }[side];
    const gradient = ctx.createLinearGradient(...axis);
    gradient.addColorStop(0, color);
    gradient.addColorStop(0.37, color + 'ce');
    gradient.addColorStop(0.72, color + '56');
    gradient.addColorStop(1, color + '00');
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function paint(ctx, color, top, bottom) {
    if (!color.includes('|')) return color;
    const [a, b] = color.split('|');
    const gradient = ctx.createLinearGradient(0, top, 0, bottom);
    gradient.addColorStop(0.045, a);
    gradient.addColorStop(0.9, b);
    return gradient;
  }

  function titleLine(ctx, spec) {
    const { width: w, height: h } = ctx.canvas;
    const {
      text,
      x,
      y,
      width,
      height,
      font = sans,
      ink = black,
      stroke = 0.08,
      slant = 0,
      angle = 0,
      tracking = -0.024,
      weight = 0.011,
      shadow = '#00000098',
    } = spec;
    const pieces = typeof text === 'string' ? [[text, paper]] : text;
    ctx.save();
    ctx.font = '900 180px ' + font;
    ctx.letterSpacing = 180 * tracking + 'px';
    ctx.textBaseline = 'alphabetic';
    const bounds = pieces.map(([s]) => ctx.measureText(s));
    const length = bounds.reduce((n, b) => n + b.width, 0);
    const ascent = Math.max(...bounds.map((b) => b.actualBoundingBoxAscent));
    const descent = Math.max(...bounds.map((b) => b.actualBoundingBoxDescent));
    const xScale = (width * w) / length;
    const yScale = Math.min((height * h) / (ascent + descent), xScale * 1.33);
    ctx.translate(x * w, y * h);
    ctx.rotate(angle);
    ctx.scale(xScale, yScale);
    ctx.transform(1, 0, -slant, 1, 0, 0);
    ctx.translate(-length / 2, (ascent - descent) / 2);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // Stroke once underneath every run so joining colors never cuts a glyph.
    ctx.lineWidth = 180 * (stroke + weight);
    ctx.strokeStyle = ink;
    ctx.shadowColor = shadow;
    ctx.shadowBlur = 180 * yScale * 0.074;
    ctx.shadowOffsetY = 180 * yScale * 0.077;
    let offset = 0;
    for (const [i, [text]] of pieces.entries()) {
      ctx.strokeText(text, offset, 0);
      offset += bounds[i].width;
    }
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = ctx.shadowOffsetY = 0;
    ctx.lineWidth = 180 * weight;
    offset = 0;
    for (const [i, [text, fill]] of pieces.entries()) {
      ctx.fillStyle = ctx.strokeStyle = paint(ctx, fill, -ascent, descent);
      if (weight > 0) ctx.strokeText(text, offset, 0);
      ctx.fillText(text, offset, 0);
      offset += bounds[i].width;
    }
    ctx.restore();
  }

  async function renderGameCover({ id, image, feature, vertical, design }) {
    const recipe = design || covers[id];
    if (!recipe) throw Error('Missing title layout for ' + id);
    const photo = new Image();
    photo.src = image;
    await photo.decode();
    let tall = photo;
    if (vertical) {
      tall = new Image();
      tall.src = vertical;
      await tall.decode();
    }
    await document.fonts.ready;
    function encode(w, h, layout, source = photo, quality = 0.862) {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { alpha: false });
      drawPhoto(ctx, source, layout.focus);
      if (layout.shade) fade(ctx, layout.shade);
      for (const line of layout.lines) titleLine(ctx, { ...recipe.style, ...line });
      const data = canvas.toDataURL('image/webp', quality);
      if (!data.startsWith('data:image/webp;base64,')) throw Error('WebP encoder unavailable');
      return data.split(',')[1];
    }
    return {
      landscape: encode(1280, 720, recipe.landscape),
      portrait: encode(600, 800, recipe.portrait, tall),
      tile: encode(640, 360, recipe.landscape, photo, 0.825),
      feature: feature ? encode(1344, 756, layout(recipe.feature || crop(), null)) : null,
    };
  }
  window.renderGameCover = renderGameCover;
})();
