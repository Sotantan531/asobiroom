// Procedural cut-ins for normal spins, exams and the final career draw.
import { cueLevels, RC } from './catalog.js';
import { easeInOut } from './rules.js';
const $ = (id) => document.getElementById(id);
let fxKey = '';
const cinema = $('cinemaCanvas'),
  cinemaCtx = cinema.getContext('2d');
const clamp01 = (x) => Math.max(0, Math.min(1, x)),
  mix = (a, b, t) => a + (b - a) * t;

function cinemaGradient(g, x0, y0, x1, y1, stops) {
  const a = g.createLinearGradient(x0, y0, x1, y1);
  for (const [p, c] of stops) a.addColorStop(p, c);
  return a;
}
function prism(g, x, y, w, h) {
  return cinemaGradient(g, x, y, x + w, y + h, [
    [0, '#fa9ca8'],
    [0.2, '#f6d582'],
    [0.4, '#9be5b6'],
    [0.61, '#8bcdf3'],
    [0.81, '#c4a2ee'],
    [1, '#ffd4eb'],
  ]);
}
function star(g, x, y, r, c, alpha) {
  g.save();
  g.translate(x, y);
  g.globalAlpha = alpha;
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(0, -r);
  g.quadraticCurveTo(r * 0.13, -r * 0.13, r * 0.72, 0);
  g.quadraticCurveTo(r * 0.13, r * 0.13, 0, r);
  g.quadraticCurveTo(-r * 0.13, r * 0.13, -r * 0.72, 0);
  g.quadraticCurveTo(-r * 0.13, -r * 0.13, 0, -r);
  g.fill();
  g.restore();
}
function crown(g, x, y, s, level, angle) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.scale(s, s);
  const gold =
    level === 5
      ? prism(g, -60, -50, 120, 100)
      : cinemaGradient(g, 0, -55, 0, 50, [
          [0, '#fff9dc'],
          [0.16, '#e6c177'],
          [0.32, '#835322'],
          [0.48, '#fff0b3'],
          [0.7, '#b77d2d'],
          [0.89, '#f5ce7d'],
          [1, '#79501b'],
        ]);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.shadowColor = '#08050b';
  g.shadowBlur = 5;
  g.shadowOffsetY = 4;
  g.beginPath();
  g.moveTo(-51, 28);
  g.lineTo(-65, -24);
  g.quadraticCurveTo(-43, -18, -31, 4);
  g.quadraticCurveTo(-29, -22, -16, -28);
  g.lineTo(0, -52);
  g.lineTo(16, -28);
  g.quadraticCurveTo(29, -22, 31, 4);
  g.quadraticCurveTo(43, -18, 65, -24);
  g.lineTo(51, 28);
  g.quadraticCurveTo(0, 42, -51, 28);
  g.closePath();
  g.fillStyle = gold;
  g.fill();
  g.shadowBlur = 0;
  g.shadowOffsetY = 0;
  g.strokeStyle = '#fff2c7';
  g.lineWidth = 1.6;
  g.stroke();
  g.beginPath();
  g.moveTo(-43, 16);
  g.quadraticCurveTo(-23, 1, 0, -28);
  g.quadraticCurveTo(23, 1, 43, 16);
  g.lineTo(38, 25);
  g.quadraticCurveTo(0, 32, -38, 25);
  g.closePath();
  g.fillStyle = cinemaGradient(g, 0, -28, 0, 30, [
    [0, '#751e37'],
    [0.55, '#dc5367'],
    [1, '#3a0d22'],
  ]);
  g.fill();
  g.strokeStyle = '#7e4f27';
  g.lineWidth = 2;
  g.stroke();
  for (const [xx, yy, rr] of [
    [-65, -24, 5],
    [-16, -28, 4],
    [0, -52, 6],
    [16, -28, 4],
    [65, -24, 5],
  ]) {
    g.beginPath();
    g.arc(xx, yy, rr, 0, Math.PI * 2);
    g.fillStyle = gold;
    g.fill();
    g.strokeStyle = '#fff1c5';
    g.lineWidth = 1;
    g.stroke();
  }
  g.beginPath();
  g.moveTo(-51, 28);
  g.quadraticCurveTo(0, 37, 51, 28);
  g.lineTo(49, 40);
  g.quadraticCurveTo(0, 49, -49, 40);
  g.closePath();
  g.fillStyle = gold;
  g.fill();
  g.strokeStyle = '#fff0c1';
  g.lineWidth = 1;
  g.stroke();
  for (let j = -2; j <= 2; j++) {
    const xx = j * 17,
      yy = 35 + Math.abs(j) * -1;
    g.beginPath();
    g.moveTo(xx, yy - 4);
    g.lineTo(xx + 4, yy);
    g.lineTo(xx, yy + 4);
    g.lineTo(xx - 4, yy);
    g.closePath();
    g.fillStyle = level === 5 ? ['#89cced', '#d6a5ed', '#fff4c9', '#90e1ba', '#e89db7'][j + 2] : '#971d35';
    g.fill();
    g.strokeStyle = '#fff1c1';
    g.lineWidth = 0.7;
    g.stroke();
  }

  // Engraved metal ribs and a faceted cabochon catch the same moving light.
  g.save();
  g.strokeStyle = level === 5 ? '#fff2e3' : '#ffe9a4';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(-53, -13);
  g.quadraticCurveTo(-33, 12, -44, 24);
  g.moveTo(53, -13);
  g.quadraticCurveTo(33, 12, 44, 24);
  g.moveTo(0, -38);
  g.quadraticCurveTo(-8, -5, -31, 17);
  g.moveTo(0, -38);
  g.quadraticCurveTo(8, -5, 31, 17);
  g.stroke();
  g.strokeStyle = '#382019';
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(-46, 30);
  g.quadraticCurveTo(0, 40, 46, 30);
  g.moveTo(-45, 39);
  g.quadraticCurveTo(0, 47, 45, 39);
  g.stroke();
  g.beginPath();
  g.moveTo(0, -17);
  g.lineTo(17, 0);
  g.lineTo(12, 18);
  g.lineTo(0, 25);
  g.lineTo(-12, 18);
  g.lineTo(-17, 0);
  g.closePath();
  g.fillStyle = gold;
  g.fill();
  g.strokeStyle = '#fff5cd';
  g.lineWidth = 1.1;
  g.stroke();
  g.beginPath();
  g.moveTo(0, -12);
  g.lineTo(12, 1);
  g.lineTo(8, 15);
  g.lineTo(0, 20);
  g.lineTo(-8, 15);
  g.lineTo(-12, 1);
  g.closePath();
  g.fillStyle = cinemaGradient(g, -12, -12, 12, 20, [
    [0, '#fff2f5'],
    [0.18, level === 5 ? '#d7b8ff' : '#e78c96'],
    [0.5, level === 5 ? '#865bc0' : '#bc234e'],
    [1, '#371129'],
  ]);
  g.fill();
  g.strokeStyle = '#ffffff88';
  g.lineWidth = 0.6;
  g.stroke();
  g.beginPath();
  g.moveTo(0, -12);
  g.lineTo(-3, 2);
  g.lineTo(0, 20);
  g.lineTo(5, 2);
  g.closePath();
  g.moveTo(-12, 1);
  g.lineTo(12, 1);
  g.stroke();
  g.restore();
  g.restore();
}
function cinemaOrnament(g, w, h, level, p, env, color) {
  const s = Math.min(w, h),
    cx = w / 2,
    cy = h * 0.52;
  g.save();
  g.globalAlpha = env * (0.25 + level * 0.09);
  const metal =
    level === 5
      ? prism(g, 0, 0, w, h)
      : cinemaGradient(g, 0, 0, w, h, [
          [0, '#15101c'],
          [0.22, color],
          [0.4, '#fff1ce'],
          [0.55, '#54341e'],
          [0.76, color],
          [1, '#17111d'],
        ]);
  if (level >= 2) {
    const inset = s * 0.025,
      cut = s * 0.09;
    g.strokeStyle = metal;
    g.lineWidth = s * 0.009;
    g.beginPath();
    g.moveTo(inset + cut, inset);
    g.lineTo(w - inset - cut, inset);
    g.lineTo(w - inset, inset + cut);
    g.lineTo(w - inset, h - inset - cut);
    g.lineTo(w - inset - cut, h - inset);
    g.lineTo(inset + cut, h - inset);
    g.lineTo(inset, h - inset - cut);
    g.lineTo(inset, inset + cut);
    g.closePath();
    g.stroke();
    g.lineWidth = s * 0.002;
    g.strokeRect(inset * 2, inset * 2, w - inset * 4, h - inset * 4);
    for (const x of [inset * 2, w - inset * 2])
      for (const y of [inset * 2, h - inset * 2]) {
        g.fillStyle = metal;
        g.beginPath();
        g.arc(x, y, s * 0.012, 0, Math.PI * 2);
        g.fill();
      }
  }
  if (level >= 3) {
    for (let j = 0; j < 12 + level * 5; j++) {
      const a = j * 2.39996 + p * 0.2,
        rad = s * (0.21 + (j % 8) * 0.037 + p * 0.18),
        x = cx + Math.cos(a) * rad,
        y = cy + Math.sin(a) * rad,
        sz = s * (0.004 + (j % 4) * 0.003);
      g.save();
      g.translate(x, y);
      g.rotate(a + p);
      g.fillStyle = level === 5 ? ['#ffbdd6', '#ffe4ac', '#b2f0cc', '#b9dcff', '#e2c2ff'][j % 5] : metal;
      g.beginPath();
      g.moveTo(0, -sz * 2);
      g.lineTo(sz, 0);
      g.lineTo(0, sz * 2);
      g.lineTo(-sz, 0);
      g.closePath();
      g.fill();
      g.restore();
    }
  }
  if (level >= 4) {
    g.translate(cx, cy);
    g.rotate(-p * 0.32);
    g.strokeStyle = metal;
    g.lineWidth = s * 0.0025;
    for (let j = 0; j < 32; j++) {
      const a = (j * Math.PI) / 16;
      g.beginPath();
      g.arc(0, 0, s * 0.37, a, a + 0.08);
      g.stroke();
      g.beginPath();
      g.moveTo(Math.cos(a) * s * 0.35, Math.sin(a) * s * 0.35);
      g.lineTo(Math.cos(a) * s * 0.38, Math.sin(a) * s * 0.38);
      g.stroke();
    }
  }
  g.restore();
}

function cineMetal(g, x, y, x2, y2, tint = '#d2a15c') {
  return cinemaGradient(g, x, y, x2, y2, [
    [0, '#201620'],
    [0.1, '#61472d'],
    [0.21, tint],
    [0.29, '#fff4d2'],
    [0.34, '#a87b42'],
    [0.48, '#392731'],
    [0.59, '#c39a65'],
    [0.68, '#ffe4ac'],
    [0.78, '#8a6035'],
    [0.92, tint],
    [1, '#261820'],
  ]);
}
function cinePath(g, points) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}
function cineFacet(g, x, y, r, angle, level, alpha = 1) {
  const n = 10,
    verts = [],
    faces = [],
    palette =
      level === 5
        ? [
            [240, 153, 204],
            [255, 224, 149],
            [127, 218, 186],
            [139, 197, 250],
            [188, 150, 244],
          ]
        : level === 4
          ? [
              [239, 182, 75],
              [255, 226, 146],
              [180, 109, 34],
            ]
          : level === 3
            ? [
                [238, 62, 79],
                [255, 157, 143],
              ]
            : level === 2
              ? [
                  [65, 187, 122],
                  [170, 255, 187],
                ]
              : level === 1
                ? [
                    [68, 151, 239],
                    [171, 223, 255],
                  ]
                : [
                    [195, 209, 224],
                    [249, 250, 255],
                  ];
  // Brilliant-cut gemstone: table, crown, girdle, pavilion, culet. A true rotating mesh projected with perspective.
  for (const [radius, z, offset] of [
    [0.51, 0.52, 0],
    [1, 0.08, Math.PI / n],
    [0.97, -0.04, Math.PI / n],
    [0.47, -0.52, 0],
  ])
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n + offset;
      verts.push([radius * Math.cos(a), radius * Math.sin(a), z]);
    }
  verts.push([0, 0, -0.9]);
  faces.push(Array.from({ length: n }, (_, i) => i));
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    faces.push(
      [i, n + i, j],
      [j, n + i, n + j],
      [n + i, 2 * n + i, 2 * n + j, n + j],
      [2 * n + i, 3 * n + i, 2 * n + j],
      [2 * n + j, 3 * n + i, 3 * n + j],
      [3 * n + i, 4 * n, 3 * n + j],
    );
  }
  const ca = Math.cos(angle),
    sa = Math.sin(angle),
    cb = Math.cos(0.22 + Math.sin(angle * 0.7) * 0.35),
    sb = Math.sin(0.22 + Math.sin(angle * 0.7) * 0.35),
    v = verts.map(([a, b, c]) => {
      const X = a * ca + c * sa,
        Z = -a * sa + c * ca;
      return [X, b * cb - Z * sb, b * sb + Z * cb];
    }),
    project = ([a, b, c]) => [x + (a * r * 3.4) / (3.4 - c), y + (b * r * 3.4) / (3.4 - c)];
  const f = faces
    .map((ids, i) => ({ ids, i, z: ids.reduce((s, k) => s + v[k][2], 0) / ids.length }))
    .sort((a, b) => a.z - b.z);
  g.save();
  g.globalAlpha = alpha;
  for (const { ids, i } of f) {
    const A = v[ids[0]],
      B = v[ids[1]],
      C = v[ids[2]],
      u = B.map((q, j) => q - A[j]),
      vv = C.map((q, j) => q - A[j]),
      N = [u[1] * vv[2] - u[2] * vv[1], u[2] * vv[0] - u[0] * vv[2], u[0] * vv[1] - u[1] * vv[0]],
      m = Math.hypot(...N) || 1;
    const light = Math.abs((N[0] * -0.43 + N[1] * -0.55 + N[2] * 0.71) / m),
      base = palette[(i + Math.floor(i / 4)) % palette.length],
      spec = Math.pow(light, 8) * 0.64,
      shade = 0.22 + 0.78 * light;
    const rgb = base.map((q) => Math.round(Math.min(255, q * shade + (255 - q * shade) * spec))),
      pts = ids.map((k) => project(v[k]));
    cinePath(g, pts);
    const grad = cinemaGradient(g, pts[0][0], pts[0][1], pts[2][0], pts[2][1], [
      [0, 'rgb(' + rgb.map((q) => Math.min(255, q + 22)).join(',') + ')'],
      [0.48, 'rgb(' + rgb.join(',') + ')'],
      [1, 'rgb(' + rgb.map((q) => Math.round(q * 0.53)).join(',') + ')'],
    ]);
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = 'rgba(255,247,227,' + (0.14 + light * 0.35) + ')';
    g.lineWidth = Math.max(0.5, r * 0.011);
    g.stroke();
  }
  g.restore();
}
function cineRosette(g, x, y, r, p, level, color) {
  g.save();
  g.translate(x, y);
  const metal = level === 5 ? prism(g, -r, -r, r * 2, r * 2) : cineMetal(g, -r, -r, r, r, color);
  for (let k = 0; k < 2; k++) {
    g.save();
    g.rotate((k === 0 ? 1 : -1) * p * 0.48);
    g.strokeStyle = metal;
    g.lineWidth = r * (k === 0 ? 0.043 : 0.016);
    g.beginPath();
    g.arc(0, 0, r * (1 + k * 0.105), 0, Math.PI * 2);
    g.stroke();
    for (let j = 0; j < 32; j++) {
      const a = (j * Math.PI) / 16;
      g.save();
      g.rotate(a);
      g.fillStyle = metal;
      g.fillRect(-r * 0.008, -r * (1.14 + k * 0.07), r * 0.016, r * (j % 4 === 0 ? 0.07 : 0.033));
      g.restore();
    }
    g.restore();
  }
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i * Math.PI) / 4);
    cinePath(g, [
      [0, -r * 1.29],
      [r * 0.115, -r * 1.07],
      [0, -r * 0.94],
      [-r * 0.115, -r * 1.07],
    ]);
    g.fillStyle = metal;
    g.fill();
    g.strokeStyle = '#fff0bf88';
    g.lineWidth = r * 0.008;
    g.stroke();
    g.restore();
  }
  g.restore();
}
function cineShutter(g, w, h, p, level, color, env) {
  const s = Math.min(w, h),
    close = clamp01(p / 0.18),
    open = clamp01((p - 0.31) / 0.3),
    travel = easeInOut(close) * (1 - easeInOut(open)),
    width = w * 0.52 * travel;
  if (width < 1) return;
  g.save();
  g.globalAlpha = Math.min(1, env * 2.5);
  for (const side of [-1, 1]) {
    g.save();
    g.translate(side === -1 ? 0 : w, 0);
    g.scale(side === -1 ? 1 : -1, 1);
    const edge = width,
      bevel = s * 0.027;
    const pts = [
      [0, 0],
      [edge, 0],
      [edge * 0.83, h * 0.24],
      [edge, h * 0.5],
      [edge * 0.83, h * 0.76],
      [edge, h],
      [0, h],
    ];
    cinePath(g, pts);
    g.clip();
    g.fillStyle = cineMetal(g, 0, 0, Math.max(edge, 1), h * 0.23, color);
    g.fillRect(0, 0, edge, h);
    for (let j = 0; j < 5; j++) {
      const y = h * (0.08 + j * 0.19);
      cinePath(g, [
        [0, y],
        [edge * 0.7, y - bevel],
        [edge * 0.83, y],
        [edge * 0.63, y + bevel],
        [0, y + bevel],
      ]);
      g.fillStyle = cinemaGradient(g, 0, y, 0, y + bevel, [
        [0, '#18131c'],
        [0.4, '#30222a'],
        [1, '#f7d69a'],
      ]);
      g.fill();
    }
    g.strokeStyle = '#241722';
    g.lineWidth = bevel;
    cinePath(g, pts);
    g.stroke();
    g.strokeStyle = level === 5 ? prism(g, 0, 0, edge, h) : '#ffe4af';
    g.lineWidth = bevel * 0.27;
    cinePath(g, pts);
    g.stroke();
    for (let i = 0; i < 4; i++) {
      const y = h * (0.1 + i * 0.26),
        x = edge * 0.21,
        rr = s * 0.012;
      g.fillStyle = '#271a22';
      g.beginPath();
      g.arc(x, y, rr * 1.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = cineMetal(g, x - rr, y - rr, x + rr, y + rr, color);
      g.beginPath();
      g.arc(x, y, rr, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#493521';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x - rr * 0.5, y);
      g.lineTo(x + rr * 0.5, y);
      g.stroke();
    }
    g.restore();
  }
  g.restore();
}
function cineDepth(g, w, h, cx, cy, p, level, color, env) {
  const s = Math.min(w, h);
  g.save();
  g.globalAlpha = env * (0.3 + level * 0.08);
  const shades = level === 5 ? ['#f5b9da', '#ffdfa4', '#b2ecc4', '#a6d9ff', '#d2b4f9'] : [color];
  for (let j = 0; j < 24 + level * 5; j++) {
    const a = j * 2.39996,
      depth = (j * 0.173 + p * (0.22 + level * 0.1)) % 1,
      rad = s * (0.1 + depth * depth * 0.92),
      len = s * (0.016 + depth * 0.17),
      x = cx + Math.cos(a) * rad,
      y = cy + Math.sin(a) * rad;
    g.strokeStyle = cinemaGradient(g, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, [
      [0, shades[j % shades.length] + '00'],
      [0.75, shades[j % shades.length]],
      [1, '#fff5e5'],
    ]);
    g.lineWidth = Math.max(0.6, s * (0.001 + depth * 0.004));
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  g.restore();
}
function cineTitle(g, w, h, p, level, kind, upgraded, env) {
  const words =
    kind === 'fever'
      ? [$('machine')?.dataset.bonus || 'FEVER', 'BONUS MODE']
      : upgraded
        ? ['RANK UP', 'CHANCE UPGRADE']
        : [
            ['CHANCE', '運命の兆し'],
            ['CHANCE', '可能性が動き出す'],
            ['GROWTH', '才能の予感'],
            ['EXCITE', '運命が加速する'],
            $('machine')?.dataset.icePrize === 'true'
              ? ['GOLD RUSH', '全能力 ＋10 以上']
              : ['GOLD CHANCE', '黄金の可能性'],
            ['RAINBOW', '最高の期待感'],
          ][level];
  const s = Math.min(w, h),
    y = h * 0.79,
    alpha = env * clamp01((p - 0.24) / 0.16);
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = cinemaGradient(g, 0, y - s * 0.105, 0, y + s * 0.105, [
    [0, '#05030b00'],
    [0.35, '#08050de8'],
    [0.65, '#08050de8'],
    [1, '#05030b00'],
  ]);
  g.fillRect(0, y - s * 0.105, w, s * 0.21);
  g.font = 'italic 900 ' + s * 0.092 + 'px Georgia,serif';
  const size = Math.min(1, (w * 0.86) / g.measureText(words[0]).width);
  g.translate(w / 2, y);
  g.scale(size, 1);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = s * 0.008;
  g.strokeStyle = '#120b17';
  g.strokeText(words[0], 0, -s * 0.025);
  g.fillStyle =
    level === 5
      ? prism(g, -w * 0.4, -s * 0.08, w * 0.8, s * 0.13)
      : cineMetal(g, 0, -s * 0.08, 0, s * 0.04, cueLevels[level].color);
  g.fillText(words[0], 0, -s * 0.025);
  g.restore();
  g.save();
  g.globalAlpha = alpha;
  g.font = '800 ' + s * 0.032 + 'px system-ui';
  g.textAlign = 'center';
  g.fillStyle = '#f1e7d8';
  g.fillText(words[1], w / 2, y + s * 0.077);
  g.restore();
}

function drawCinema(kind, p, upgraded = false, artist = null) {
  const g = cinemaCtx,
    r = cinema.getBoundingClientRect();
  if (!g || !r.width || !r.height) return;
  const d = Math.min(devicePixelRatio || 1, 1.5, artist ? Math.sqrt(1080000 / (r.width * r.height)) : Infinity),
    w = Math.round(r.width * d),
    h = Math.round(r.height * d);
  if (cinema.width !== w || cinema.height !== h) {
    cinema.width = w;
    cinema.height = h;
  }
  g.clearRect(0, 0, w, h);
  if (artist) return artist(g, w, h, p);
  const freeze = kind === 'freeze',
    level =
      kind === 'fever'
        ? 5
        : Math.max(
            0,
            cueLevels.findIndex((c) => c.name === kind),
          ),
    color = cueLevels[level].color,
    cx = w / 2,
    cy = h * 0.52,
    scale = Math.min(w, h);
  if (freeze) {
    g.fillStyle = '#070b12d9';
    g.fillRect(0, 0, w, h);
    const edge = g.createRadialGradient(cx, cy, scale * 0.15, cx, cy, scale * 0.8);
    edge.addColorStop(0, '#6da1bc08');
    edge.addColorStop(1, '#8ab7cf40');
    g.fillStyle = edge;
    g.fillRect(0, 0, w, h);
    return;
  }
  const enter = clamp01(p / 0.26),
    exit = clamp01((1 - p) / 0.24),
    env = Math.min(enter, exit),
    body = clamp01((p - 0.18) / 0.25),
    pulse = Math.sin(Math.PI * clamp01((p - 0.18) / 0.5));
  g.fillStyle = 'rgba(7,5,13,' + (0.08 + env * (0.48 + level * 0.045)) + ')';
  g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(cx, cy, 0, cx, cy, scale * 0.76);
  glow.addColorStop(0, color + '77');
  glow.addColorStop(0.45, color + '22');
  glow.addColorStop(1, color + '00');
  g.globalAlpha = env * 0.75;
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  g.globalAlpha = 1;
  // Moving diagonal light strip. Lower ranks use a narrow sweep; red and above fill more of the display.
  g.save();
  g.translate(cx, cy);
  g.rotate(level === 0 ? -0.08 : level === 1 ? -0.17 : level === 2 ? 0.11 : -0.24);
  const band = h * (0.07 + level * 0.025),
    x = mix(-w * 1.35, w * 1.35, clamp01(p / 0.65));
  g.globalAlpha = env * 0.8;
  g.fillStyle = cinemaGradient(g, x - w * 0.8, -band, x + w * 0.8, band, [
    [0, '#00000000'],
    [0.27, color + '14'],
    [0.49, color + 'cc'],
    [0.51, '#fff6db'],
    [0.55, color + '99'],
    [0.78, color + '11'],
    [1, '#00000000'],
  ]);
  g.fillRect(x - w * 0.8, -band, w * 1.6, 2 * band);
  g.restore();
  // Directional rays follow the same vanishing point, with steadily increasing visual density.
  g.save();
  g.translate(cx, cy);
  g.globalAlpha = env * (0.2 + level * 0.075);
  for (let j = 0; j < 10 + level * 7; j++) {
    const a = j * 2.39996 + p * 0.24,
      rr = scale * (0.14 + (j % 5) * 0.025),
      far = scale * (0.64 + (j % 4) * 0.1);
    g.strokeStyle = level === 5 ? ['#f0a1bd', '#f5d694', '#9be0b3', '#9bc9f1', '#c6a7ef'][j % 5] : color;
    g.lineWidth = Math.max(0.8, scale * (j % 5 === 0 ? 0.003 : 0.0015));
    g.beginPath();
    g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    g.lineTo(Math.cos(a) * far, Math.sin(a) * far);
    g.stroke();
  }
  g.restore();
  if (level === 1) {
    g.save();
    g.globalAlpha = env * 0.42;
    for (let j = 0; j < 9; j++) {
      const yy = h * (0.22 + j * 0.065),
        xx = (((p * 1.7 + j * 0.13) % 1.3) - 0.15) * w;
      g.strokeStyle = cinemaGradient(g, xx - w * 0.24, yy, xx + w * 0.24, yy, [
        [0, '#5ba9ff00'],
        [0.65, '#5ba9ff99'],
        [1, '#d8efff00'],
      ]);
      g.lineWidth = Math.max(1, w * 0.004);
      g.beginPath();
      g.moveTo(xx - w * 0.24, yy + h * 0.035);
      g.lineTo(xx + w * 0.24, yy - h * 0.035);
      g.stroke();
    }
    g.restore();
  }
  if (level === 2) {
    g.save();
    g.translate(cx, cy);
    g.rotate(p * 0.6);
    g.globalAlpha = env * 0.65;
    g.strokeStyle = '#7af1b4';
    g.lineWidth = scale * 0.004;
    for (let j = 0; j < 3; j++) {
      g.beginPath();
      g.ellipse(0, 0, scale * 0.27, scale * 0.13, (j * Math.PI) / 3, 0, Math.PI * 1.35);
      g.stroke();
    }
    g.restore();
  }
  if (level >= 4) {
    const sh = clamp01(p / 0.31) * (1 - clamp01((p - 0.58) / 0.28)),
      sw = w * 0.28 * sh;
    for (const side of [-1, 1]) {
      g.save();
      g.translate(side < 0 ? 0 : w, 0);
      g.scale(side < 0 ? 1 : -1, 1);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(sw, 0);
      g.lineTo(sw * 0.68, h * 0.39);
      g.lineTo(sw, h * 0.5);
      g.lineTo(sw * 0.68, h * 0.61);
      g.lineTo(sw, h);
      g.lineTo(0, h);
      g.closePath();
      g.fillStyle = cinemaGradient(g, 0, 0, Math.max(1, sw), 0, [
        [0, '#170d17'],
        [0.65, '#594020'],
        [0.81, '#f9d58c'],
        [0.88, '#704417'],
        [1, '#ffe9b5'],
      ]);
      g.fill();
      g.strokeStyle = level === 5 ? prism(g, 0, 0, sw, h) : '#ffe7ae';
      g.lineWidth = Math.max(1, w * 0.006);
      g.stroke();
      g.restore();
    }
  }
  if (level === 3) {
    g.save();
    g.globalAlpha = env * 0.9;
    g.strokeStyle = '#ffd3c8';
    g.lineWidth = scale * 0.004;
    for (let j = 0; j < 3; j++) {
      g.beginPath();
      let xx = w * (0.12 + j * 0.34),
        yy = h * 0.13;
      g.moveTo(xx, yy);
      for (let k = 1; k <= 6; k++) {
        xx += Math.sin(k * 5.8 + j * 2) * w * 0.1;
        yy += h * 0.12;
        g.lineTo(xx, yy);
      }
      g.stroke();
    }
    g.restore();
  }
  if (level === 5) {
    g.save();
    g.translate(cx, cy);
    g.rotate(p * 0.7);
    g.globalAlpha = env * 0.65;
    g.strokeStyle = prism(g, -scale * 0.5, -scale * 0.5, scale, scale);
    for (let j = 0; j < 3; j++) {
      g.beginPath();
      g.ellipse(0, 0, scale * (0.22 + j * 0.1), scale * (0.17 + j * 0.075), j * 0.55, 0, Math.PI * 2);
      g.lineWidth = scale * 0.004;
      g.stroke();
    }
    g.restore();
  }
  cineDepth(g, w, h, cx, cy, p, level, color, env);
  cinemaOrnament(g, w, h, level, p, env, color);
  const reveal = clamp01((p - 0.14) / 0.32),
    symbolScale = (((0.72 + 0.28 * reveal + 0.055 * pulse) * scale) / 175) * (0.68 + level * 0.065);
  g.save();
  g.globalAlpha = env * body;
  g.translate(cx, cy);
  g.strokeStyle = level === 5 ? prism(g, -scale * 0.4, -scale * 0.4, scale * 0.8, scale * 0.8) : color;
  g.lineWidth = scale * 0.003;
  const ring = scale * (0.19 + level * 0.018);
  g.beginPath();
  g.arc(0, 0, ring, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([scale * 0.008, scale * 0.014]);
  g.beginPath();
  g.arc(0, 0, ring * 1.12, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  if (level < 4) {
    const r0 = ring * 0.76;
    g.rotate((1 - reveal) * -0.28);
    g.beginPath();
    g.moveTo(0, -r0);
    g.lineTo(r0 * 0.74, 0);
    g.lineTo(0, r0);
    g.lineTo(-r0 * 0.74, 0);
    g.closePath();
    g.fillStyle = color + '35';
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(0, -r0);
    g.lineTo(-r0 * 0.27, 0);
    g.lineTo(0, r0);
    g.lineTo(r0 * 0.27, 0);
    g.closePath();
    g.moveTo(-r0 * 0.74, 0);
    g.lineTo(r0 * 0.74, 0);
    g.stroke();
  }
  g.restore();
  if (level >= 2) {
    g.save();
    g.globalAlpha = env * body;
    cineRosette(g, cx, cy, scale * 0.235, p, level, color);
    g.restore();
  }
  if (level === 4) {
    g.save();
    g.globalAlpha = env * body;
    crown(g, cx, cy, symbolScale * 1.19, level, -0.08 * (1 - reveal));
    g.restore();
  } else if (level === 5) {
    cineFacet(g, cx, cy, scale * 0.205, (p - 0.3) * 2.25, level, env * body);
  } else if (level >= 1) {
    cineFacet(g, cx, cy, scale * (0.105 + level * 0.019), (p - 0.25) * 1.7, level, env * body);
  }
  for (let j = 0; j < 8 + level * 5; j++) {
    const a = j * 2.39996,
      rad = scale * (0.1 + (j % 9) * 0.031 + p * 0.3),
      xx = cx + Math.cos(a) * rad,
      yy = cy + Math.sin(a) * rad,
      sz = scale * (0.006 + (j % 4) * 0.003);
    star(
      g,
      xx,
      yy,
      sz,
      level === 5 ? ['#ffc5dd', '#ffe3a0', '#aef1c9', '#b7dbff', '#e4bbff'][j % 5] : color,
      env * (0.3 + (j % 3) * 0.19),
    );
  }
  if (level >= 4) cineShutter(g, w, h, p, level, color, env);
  cineTitle(g, w, h, p, level, kind, upgraded, env);
  if (upgraded) {
    const u = clamp01(p / 0.3);
    g.globalAlpha = (1 - u) * 0.5;
    g.strokeStyle = level === 5 ? prism(g, 0, 0, w, h) : color;
    g.lineWidth = scale * 0.009;
    g.beginPath();
    g.arc(cx, cy, scale * (0.12 + u * 0.72), 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
  }
}
export function showFX(key, kind = 'gold', p = 0.5, upgraded = false, artist = null) {
  const layer = $('fxlayer');
  if (!key) {
    if (!fxKey) return;
    fxKey = '';
    layer.dataset.show = 'false';
    return;
  }
  if (fxKey !== key) {
    fxKey = key;
    layer.dataset.kind = kind;
    layer.dataset.show = 'true';
  }
  drawCinema(kind, p, upgraded, artist);
}

function examGradient(g, x, y, w, h, stops) {
  const a = g.createLinearGradient(x, y, x + w, y + h);
  stops.forEach(([p, c]) => a.addColorStop(p, c));
  return a;
}
function examPrism(g, x, y, w, h) {
  return examGradient(g, x, y, w, h, [
    [0, '#fa9ca8'],
    [0.2, '#f6d582'],
    [0.4, '#9be5b6'],
    [0.61, '#8bcdf3'],
    [0.81, '#c4a2ee'],
    [1, '#ffd4eb'],
  ]);
}
export function examBoostArt(boost, p) {
  const canvas = $('examBoostCanvas'),
    r = canvas.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const d = Math.min(devicePixelRatio || 1, 1.5),
    w = Math.round(r.width * d),
    h = Math.round(r.height * d);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const g = canvas.getContext('2d'),
    cx = w / 2,
    cy = h * 0.37,
    s = Math.min(w, h),
    c = boost.kind === 'blue' ? '#8cceff' : boost.kind === 'gold' ? '#f8d48b' : '#dfc2ff',
    env = Math.min(1, p * 5, (1 - p) * 6),
    pr = boost.kind === 'rainbow';
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#080710e8';
  g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(cx, cy, 0, cx, cy, s * 0.72);
  glow.addColorStop(0, c + '66');
  glow.addColorStop(0.55, c + '20');
  glow.addColorStop(1, c + '00');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  g.save();
  g.translate(cx, cy);
  g.globalAlpha = env;
  for (let j = 0; j < 28; j++) {
    const a = j * 2.39996 + p * 0.18,
      rad = s * (0.16 + (j % 5) * 0.035),
      far = s * (0.65 + (j % 3) * 0.12);
    g.strokeStyle = pr ? ['#f8b5cf', '#f8d88e', '#b3e4b8', '#a1d5ff', '#d8b2ff'][j % 5] : c;
    g.globalAlpha = env * (0.18 + (j % 4) * 0.1);
    g.lineWidth = s * 0.003;
    g.beginPath();
    g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    g.lineTo(Math.cos(a) * far, Math.sin(a) * far);
    g.stroke();
  }
  g.globalAlpha = env * 0.8;
  g.strokeStyle = pr ? examPrism(g, -s * 0.4, -s * 0.4, s * 0.8, s * 0.8) : c;
  g.lineWidth = s * 0.004;
  g.beginPath();
  g.arc(0, 0, s * 0.27, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([s * 0.013, s * 0.018]);
  g.beginPath();
  g.arc(0, 0, s * 0.31, p * 2, p * 2 + Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  // Open study notebook: curved page edges, ruled lines, spine and a gold-trimmed pen.
  g.globalAlpha = env;
  g.scale(s / 220, s / 220);
  g.rotate(-0.07);
  g.shadowColor = '#000';
  g.shadowBlur = 9;
  g.fillStyle = '#55351e';
  g.beginPath();
  g.moveTo(-76, -38);
  g.quadraticCurveTo(-32, -55, 0, -33);
  g.quadraticCurveTo(32, -55, 76, -38);
  g.lineTo(76, 46);
  g.quadraticCurveTo(35, 34, 0, 53);
  g.quadraticCurveTo(-35, 34, -76, 46);
  g.closePath();
  g.fill();
  g.shadowBlur = 0;
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    g.beginPath();
    g.moveTo(0, -37);
    g.quadraticCurveTo(34, -56, 71, -40);
    g.lineTo(71, 39);
    g.quadraticCurveTo(35, 28, 0, 47);
    g.closePath();
    g.fillStyle = examGradient(g, 0, 0, 71, 0, [
      [0, '#afa5a0'],
      [0.16, '#fff5db'],
      [0.86, '#eee0c2'],
      [1, '#c9b99d'],
    ]);
    g.fill();
    g.strokeStyle = '#b7a38b';
    g.lineWidth = 0.7;
    g.stroke();
    g.strokeStyle = '#9c9db07a';
    for (let y = -26; y < 31; y += 9) {
      g.beginPath();
      g.moveTo(9, y);
      g.quadraticCurveTo(36, y - 10, 62, y - 4);
      g.stroke();
    }
    g.restore();
  }
  g.save();
  g.translate(38, -8);
  g.rotate(0.5);
  g.fillStyle = examGradient(g, -4, 0, 8, 0, [
    [0, '#654d2a'],
    [0.35, '#f8dfad'],
    [0.65, '#a27d43'],
    [1, '#5f4021'],
  ]);
  g.beginPath();
  g.roundRect(-4, -52, 8, 91, 3);
  g.fill();
  g.fillStyle = '#f1dfb8';
  g.beginPath();
  g.moveTo(-4, 39);
  g.lineTo(0, 49);
  g.lineTo(4, 39);
  g.closePath();
  g.fill();
  g.fillStyle = '#30303a';
  g.beginPath();
  g.moveTo(-1.5, 45);
  g.lineTo(0, 49);
  g.lineTo(1.5, 45);
  g.fill();
  g.restore();
  g.restore();
  cineDepth(g, w, h, cx, cy, p, pr ? 5 : boost.kind === 'gold' ? 4 : 1, c, env);
  if (boost.kind !== 'blue') cineRosette(g, cx, cy, s * 0.3, p, pr ? 5 : 4, c);
  for (let j = 0; j < 18; j++) {
    const a = j * 2.4,
      r = s * (0.13 + (j % 8) * 0.04 + p * 0.16);
    star(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r, s * (0.007 + (j % 3) * 0.004), c, env * 0.6);
  }
}

export function jobCinemaArt(p, tier, mode) {
  const c = $('jobCinemaCanvas'),
    r = c.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const d = Math.min(devicePixelRatio || 1, 1.5),
    w = Math.round(r.width * d),
    h = Math.round(r.height * d);
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const g = c.getContext('2d'),
    cx = w / 2,
    cy = h * 0.39,
    s = Math.min(w, h),
    color = mode === 'tease' ? '#f3dfbb' : RC[tier],
    env = Math.min(1, p * 6, (1 - p) * 6);
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#0b0713f5';
  g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(cx, cy, 0, cx, cy, s * 0.72);
  glow.addColorStop(0, color + '88');
  glow.addColorStop(0.6, color + '20');
  glow.addColorStop(1, color + '00');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  g.save();
  g.translate(cx, cy);
  g.globalAlpha = env;
  for (let j = 0; j < 32; j++) {
    const a = j * 2.39996 + p * 0.3;
    g.strokeStyle =
      mode === 'reveal' && tier >= 4 ? ['#ffd3df', '#ffe8a8', '#b8f0c6', '#b3dcff', '#e0c1ff'][j % 5] : color;
    g.globalAlpha = env * (0.15 + (j % 4) * 0.12);
    g.lineWidth = s * 0.003;
    g.beginPath();
    g.moveTo(Math.cos(a) * s * 0.16, Math.sin(a) * s * 0.16);
    g.lineTo(Math.cos(a) * s * 0.85, Math.sin(a) * s * 0.85);
    g.stroke();
  }
  g.globalAlpha = env;
  g.strokeStyle = color;
  g.lineWidth = s * 0.004;
  g.beginPath();
  g.arc(0, 0, s * 0.29, 0, Math.PI * 2);
  g.stroke();
  g.scale(s / 220, s / 220);
  g.rotate(-0.04);
  const door = examGradient(g, -55, -65, 110, 130, [
    [0, '#fff0c0'],
    [0.12, '#795021'],
    [0.4, '#cba46b'],
    [0.7, '#493021'],
    [1, '#f6db9e'],
  ]);
  g.fillStyle = door;
  g.beginPath();
  g.roundRect(-56, -68, 112, 136, 8);
  g.fill();
  g.fillStyle = '#1b1320';
  g.fillRect(-48, -60, 96, 120);
  const open = mode === 'reveal' ? Math.min(1, p * 3) : 0;
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, 1);
    g.translate(open * 45, 0);
    g.fillStyle = examGradient(g, 0, -56, 45, 112, [
      [0, '#926b38'],
      [0.25, '#482e25'],
      [0.6, '#251a27'],
      [1, '#a77b45'],
    ]);
    g.fillRect(0, -56, 45, 112);
    g.strokeStyle = '#c9a970';
    g.lineWidth = 1;
    g.strokeRect(4, -51, 36, 47);
    g.strokeRect(4, 4, 36, 47);
    g.fillStyle = '#f4ce81';
    g.beginPath();
    g.arc(9, 1, 3, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  if (open) {
    g.globalAlpha = env * open;
    g.fillStyle = tier >= 4 ? examPrism(g, -45, -55, 90, 110) : color;
    g.fillRect(-45, -55, 90, 110);
  }
  g.restore();
  cineDepth(g, w, h, cx, cy, p, mode === 'tease' ? 1 : Math.min(5, tier + 1), color, env);
  if (mode === 'reveal' && tier >= 3) {
    cineRosette(g, cx, cy, s * 0.26, p, Math.min(5, tier + 1), color);
    cineFacet(g, cx, cy, s * 0.15, (p - 0.35) * 2, Math.min(5, tier + 1), env * clamp01((p - 0.28) / 0.2));
  }
  for (let j = 0; j < 22; j++) {
    const a = j * 2.4,
      rad = s * (0.15 + (j % 7) * 0.035 + p * 0.2);
    star(g, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, s * (0.006 + (j % 3) * 0.004), color, env * 0.75);
  }
}
