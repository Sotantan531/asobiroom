import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { denominations } from './money.js?v=20261220';
export { denominations };
export { T };
const mat = (color, metalness = 0, roughness = 0.58) =>
  new T.MeshStandardMaterial({ color, metalness, roughness });
function mesh(g, geo, m, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  g.add(o);
  return o;
}
const box = (g, w, h, d, c, x = 0, y = 0, z = 0, m = 0) => mesh(g, new T.BoxGeometry(w, h, d), mat(c, m), x, y, z);
const ball = (g, r, c, x = 0, y = 0, z = 0, s = [1, 1, 1], m = 0) => {
  const o = mesh(g, new T.SphereGeometry(r, 24, 16), mat(c, m), x, y, z);
  o.scale.set(...s);
  return o;
};
const cyl = (g, r1, r2, h, c, x = 0, y = 0, z = 0, m = 0) =>
  mesh(g, new T.CylinderGeometry(r1, r2, h, 32), mat(c, m), x, y, z);
const tor = (g, r, t, c, x = 0, y = 0, z = 0, m = 0) =>
  mesh(g, new T.TorusGeometry(r, t, 12, 48), mat(c, m), x, y, z);
function print(g, w, h, d, bg, title, sub = '', kind = 'paper', x = 0, y = 0, z = 0) {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 480;
  const a = c.getContext('2d');
  a.fillStyle = bg;
  a.fillRect(0, 0, 768, 480);
  a.strokeStyle = '#9f8157';
  a.lineWidth = 7;
  a.strokeRect(18, 18, 732, 444);
  a.lineWidth = 2;
  a.strokeRect(29, 29, 710, 422);
  if (kind === 'cash') {
    for (let i = 0; i < 11; i++) {
      a.beginPath();
      a.ellipse(620, 240, 80 + i * 3, 135 + i * 2, i * 0.15, 0, Math.PI * 2);
      a.stroke();
    }
    a.fillStyle = '#796b52';
    a.beginPath();
    a.arc(620, 207, 43, 0, Math.PI * 2);
    a.fill();
    a.beginPath();
    a.ellipse(620, 287, 65, 47, 0, 0, Math.PI * 2);
    a.fill();
    a.fillStyle = '#6c614e';
    a.font = '24px serif';
    a.fillText('見本 • ASOBIROOM', 55, 90);
  }
  if (kind === 'portrait') {
    a.fillStyle = '#d5e1df';
    a.fillRect(40, 40, 688, 330);
    a.fillStyle = '#38485c';
    a.beginPath();
    a.ellipse(384, 340, 155, 100, 0, 0, Math.PI * 2);
    a.fill();
    a.fillStyle = '#e6b798';
    a.beginPath();
    a.ellipse(384, 178, 100, 120, 0, 0, Math.PI * 2);
    a.fill();
    a.fillStyle = '#34312e';
    a.fillRect(293, 87, 182, 38);
    a.fillRect(330, 165, 15, 10);
    a.fillRect(423, 165, 15, 10);
    a.beginPath();
    a.arc(384, 210, 35, 0, Math.PI);
    a.stroke();
  }
  a.textAlign = kind === 'cash' ? 'left' : 'center';
  a.fillStyle = '#4d3b2b';
  a.font = 'bold ' + (title.length > 12 ? 35 : 49) + 'px sans-serif';
  a.fillText(title, kind === 'cash' ? 55 : 384, kind === 'portrait' ? 410 : 230, kind === 'cash' ? 455 : 665);
  a.font = '25px sans-serif';
  a.fillText(sub, kind === 'cash' ? 55 : 384, kind === 'portrait' ? 447 : 315, kind === 'cash' ? 455 : 665);
  const tx = new T.CanvasTexture(c);
  tx.colorSpace = T.SRGBColorSpace;
  const surface = new T.MeshStandardMaterial({ map: tx, roughness: 0.8 });
  const side = mat(bg);
  return mesh(g, new T.BoxGeometry(w, h, d), [side, side, side, side, surface, side], x, y, z);
}
const artCache = new Map();
function texture(w, h, paint, key = null) {
  let c = key && artCache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    const ratio = Math.min(1, 1024 / Math.max(w, h));
    c.width = Math.round(w * ratio);
    c.height = Math.round(h * ratio);
    const a = c.getContext('2d');
    if (!a) throw Error('Canvas 2D unavailable');
    a.scale(c.width / w, c.height / h);
    paint(a, w, h);
    if (key) {
      if (artCache.size >= 16) artCache.delete(artCache.keys().next().value);
      artCache.set(key, c);
    }
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 2;
  return t;
}
function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function grain(a, w, h, seed = 4) {
  const r = rng(seed);
  for (let pass = 0; pass < 2; pass++) {
    a.fillStyle = pass ? 'rgba(95,73,48,.045)' : 'rgba(255,255,255,.12)';
    a.beginPath();
    for (let i = 0; i < 1600; i++) a.rect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2);
    a.fill();
  }
}
function path(a, pts, fill, stroke, width = 2) {
  a.beginPath();
  pts.forEach(([x, y], i) => (i ? a.lineTo(x, y) : a.moveTo(x, y)));
  if (fill) {
    a.closePath();
    a.fillStyle = fill;
    a.fill();
  }
  if (stroke) {
    a.strokeStyle = stroke;
    a.lineWidth = width;
    a.stroke();
  }
}
function blossom(a, x, y, r, c) {
  a.save();
  a.translate(x, y);
  a.fillStyle = c;
  for (let i = 0; i < 5; i++) {
    let t = (i * Math.PI * 2) / 5 - Math.PI / 2;
    a.beginPath();
    a.arc(Math.cos(t) * r * 0.51, Math.sin(t) * r * 0.51, r * 0.51, 0, Math.PI * 2);
    a.fill();
  }
  a.strokeStyle = '#fffaf0';
  a.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    let t = (i * Math.PI * 2) / 5;
    a.beginPath();
    a.moveTo(0, 0);
    a.lineTo(Math.cos(t) * r * 0.48, Math.sin(t) * r * 0.48);
    a.stroke();
  }
  a.restore();
}
// A rising sun, snowcap, textile waves and a spray of plum printed on washi.
function envelopeArt(gold = false) {
  return texture(
    900,
    1500,
    (a, w, h) => {
      const ink = '#134b50',
        red = '#ba1e21';
      const goldLeaf = a.createLinearGradient(0, 0, 850, 0);
      for (const [t, c] of [
        [0, '#a96a1b'],
        [0.38, '#f3c96a'],
        [0.6, '#c48223'],
        [0.74, '#f6ce6a'],
        [1, '#ba7325'],
      ])
        goldLeaf.addColorStop(t, c);
      a.fillStyle = gold ? goldLeaf : '#fff8df';
      a.fillRect(0, 0, w, h);
      a.lineCap = 'round';
      a.strokeStyle = gold ? '#fff5c0' : goldLeaf;
      a.lineWidth = 7;
      a.strokeRect(25, 25, w - 50, h - 50);
      a.fillStyle = '#d2251e';
      a.beginPath();
      a.arc(616, 1020, 197, 0, 2 * Math.PI);
      a.fill();
      for (let i = 0; i < 19; i++) {
        const angle = 0.92 * Math.PI + 0.058 * i * Math.PI;
        path(
          a,
          [
            [616 + 218 * Math.cos(angle), 1020 + 218 * Math.sin(angle)],
            [616 + 260 * Math.cos(angle), 1020 + 260 * Math.sin(angle)],
          ],
          null,
          goldLeaf,
          9,
        );
      }
      path(
        a,
        [
          [0, 1205],
          [224, 1107],
          [390, 918],
          [524, 918],
          [712, 1098],
          [900, 1190],
          [900, h],
          [0, h],
        ],
        ink,
      );
      path(
        a,
        [
          [235, 1095],
          [390, 918],
          [524, 918],
          [700, 1087],
          [564, 1020],
          [538, 1065],
          [465, 1006],
          [411, 1067],
          [382, 1025],
        ],
        '#fff4da',
      );
      path(
        a,
        [
          [0, 1140],
          [184, 1190],
          [420, 1230],
          [900, 1070],
          [900, h],
          [0, h],
        ],
        '#14324a',
        goldLeaf,
        10,
      );
      a.save();
      a.clip();
      for (let y = 1115; y <= 1600; y += 68)
        for (let x = -80 + (y % 136 ? 0 : 80); x < 1060; x += 160) {
          for (let r = 79; r > 0; r -= 15) {
            a.beginPath();
            a.arc(x, y, r, Math.PI, 2 * Math.PI);
            a.fillStyle = '#1c4c5c';
            a.fill();
            a.strokeStyle = goldLeaf;
            a.lineWidth = 3.4;
            a.stroke();
          }
        }
      a.restore();
      for (const [x, y, len] of [
        [128, 913, 203],
        [72, 957, 151],
        [767, 894, 81],
        [706, 1090, 178],
      ]) {
        a.strokeStyle = gold ? '#fff4cc' : goldLeaf;
        a.lineWidth = 14;
        a.beginPath();
        a.moveTo(x, y);
        a.lineTo(x + len, y);
        a.stroke();
      }
      for (const [x, y, r, c] of [
        [815, 328, 126, red],
        [676, 265, 77, '#d98829'],
        [747, 498, 66, '#e46552'],
        [124, 1073, 90, '#dc3d31'],
        [26, 969, 83, '#eba333'],
      ])
        blossom(a, x, y, r, c);
      a.fillStyle = ink;
      a.font = 'bold 47px serif';
      a.fillText('謹 賀 新 年', 93, 367);
      a.fillStyle = red;
      a.font = 'bold 176px serif';
      a.fillText('お年玉', 72, 566);
      a.fillStyle = ink;
      a.font = 'bold 29px sans-serif';
      a.fillText('A S O B I R O O M', 96, 643);
      grain(a, w, h, 777);
    },
    'envelope-front-' + gold,
  );
}

// Two sliding halves of the mizuhiki. Catmull-Rom curves keep the strands
// raised clear of the curved paper and weave the two loops at the knot.
function tieRibbon(g) {
  const halves = [];
  const lacquer = mat('#b80f16', 0.2, 0.32),
    gold = mat('#e4a532', 0.64, 0.28);
  for (const side of [-1, 1]) {
    const half = new T.Group();
    half.position.set(0, -0.005, 0.13);
    halves.push(half);
    g.add(half);
    for (let i = -1; i <= 1; i++) {
      const lift = 0.02 * i;
      const loop = [
        [0.75, lift, -0.05],
        [0.5, lift, -0.022],
        [0.21, lift, 0],
        [0.016, lift, 0.018 * side],
        [0.19, 0.126 + lift, 0.053],
        [0.32, 0.103 + lift, 0.045],
        [0.29, 0.025 + lift, 0.047],
        [0.14, 0.01 + lift, 0.053],
        [0.003, lift, 0.066],
        [0.082, -0.112 + lift, 0.076],
        [0.21, -0.255 + lift, 0.05],
        [0.275, -0.274 + lift, 0.026],
      ].map(([x, y, z]) => new T.Vector3(side * x, y, z));
      mesh(half, new T.TubeGeometry(new T.CatmullRomCurve3(loop), 72, 0.011, 8, false), i === 0 ? gold : lacquer);
    }
    const loop = mesh(half, new T.TorusGeometry(0.052, 0.015, 8, 24), gold);
    loop.position.set(side * 0.022, 0, 0.07);
    loop.rotation.y = 1.34 * side;
  }
  g.userData.ribbon = halves;
}
function sheetGeo(w, h, curve = 0.045, nx = 12, ny = 16) {
  const geo = new T.PlaneGeometry(w, h, nx, ny),
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) / (w / 2),
      y = p.getY(i) / (h / 2);
    p.setZ(i, curve * (1 - x * x) * (0.45 + 0.55 * (1 - y * y)) + 0.012 * Math.sin(y * 3.14) * x);
  }
  geo.computeVertexNormals();
  return geo;
}
function surface(g, w, h, tx, color, z, curve = 0.04, side = T.FrontSide) {
  let m = new T.MeshStandardMaterial({ map: tx || null, color: tx ? '#ffffff' : color, side, roughness: 0.84 });
  return mesh(g, sheetGeo(w, h, curve), m, 0, 0, z);
}
function paperFold(g, pts, width, c) {
  const geom = new T.BufferGeometry(),
    v = [],
    uv = [],
    idx = [];
  for (let i = 0; i < pts.length; i++) {
    const [x, y, z] = pts[i];
    v.push(x - width / 2, y, z, x + width / 2, y, z);
    uv.push(0, i / (pts.length - 1), 1, i / (pts.length - 1));
    if (i) {
      let b = (i - 1) * 2;
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  geom.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geom.setIndex(idx);
  geom.computeVertexNormals();
  return mesh(g, geom, new T.MeshStandardMaterial({ color: c, side: T.DoubleSide, roughness: 0.89 }));
}
function faceBox(g, w, h, d, front, back, color, x = 0, y = 0, z = 0) {
  const geo = new T.BoxGeometry(w, h, d);
  geo.groups.splice(0, 4, { start: 0, count: geo.groups[4].start, materialIndex: 0 });
  const side = mat(color, 0, 0.85),
    f = new T.MeshStandardMaterial({ map: front, roughness: 0.83 }),
    b = back ? new T.MeshStandardMaterial({ map: back, roughness: 0.86 }) : side;
  return mesh(g, geo, [side, side, side, side, f, b], x, y, z);
}
export function envelope(gold = false) {
  const g = new T.Group(),
    c = gold ? '#e5c58b' : '#f8f5eb',
    w = 1.46,
    h = 2.45,
    depth = 0.13;
  const front = envelopeArt(gold),
    back = texture(
      900,
      1500,
      (a, w, h) => {
        a.fillStyle = c;
        a.fillRect(0, 0, w, h);
        grain(a, w, h, 931);
        a.strokeStyle = '#d0c5ae';
        a.lineWidth = 4;
        path(
          a,
          [
            [0, 0],
            [450, 260],
            [900, 0],
          ],
          null,
          '#d0c5ae',
          4,
        );
        path(
          a,
          [
            [0, h],
            [450, h - 230],
            [900, h],
          ],
          null,
          '#d0c5ae',
          4,
        );
        a.fillStyle = '#233e40';
        a.textAlign = 'center';
        a.font = '26px serif';
        a.fillText('ASOBIROOM', 450, 1340);
      },
      'envelope-back-' + gold,
    );
  surface(g, w, h, front, c, depth / 2, 0.045);
  const rear = surface(g, w, h, back, c, -depth / 2, 0.025);
  rear.rotation.y = Math.PI;
  // Actual folded gussets, open mouth; no solid block inside.
  for (let side of [-1, 1]) {
    const v = [],
      idx = [];
    for (let i = 0; i <= 20; i++) {
      let y = -h / 2 + (i * h) / 20,
        dx = 0.024 * Math.sin((i * Math.PI) / 20);
      v.push((side * w) / 2, y, -depth / 2, side * (w / 2 - dx), y, 0, (side * w) / 2, y, depth / 2);
      if (i) {
        let b = (i - 1) * 3;
        idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5);
      }
    }
    let geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    mesh(g, geo, new T.MeshStandardMaterial({ color: c, side: T.DoubleSide, roughness: 0.9 }));
  }
  box(g, w, 0.025, depth, c, 0, -h / 2, 0);
  box(g, w - 0.035, 0.023, 0.045, '#c7b89e', 0, h / 2 - 0.015, -0.045);
  const flap = new T.Group();
  flap.position.set(0, h / 2, 0.127);
  g.add(flap);
  const shape = new T.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.quadraticCurveTo(0.67, -0.13, 0.55, -0.215);
  shape.quadraticCurveTo(0, -0.405, -0.55, -0.215);
  shape.quadraticCurveTo(-0.67, -0.13, -w / 2, 0);
  shape.closePath();
  mesh(
    flap,
    new T.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 16 }),
    mat(gold ? '#edab40' : '#cf2128', 0.09, 0.65),
  );
  const edge = new T.CatmullRomCurve3(
    [
      [-0.701, -0.009],
      [-0.52, -0.196],
      [0, -0.282],
      [0.52, -0.196],
      [0.701, -0.009],
    ].map(([x, y]) => new T.Vector3(x, y, 0.015)),
  );
  mesh(flap, new T.TubeGeometry(edge, 36, 0.011, 6, false), mat('#efbc4d', 0.5, 0.33));
  const seal = cyl(flap, 0.111, 0.111, 0.021, '#dda134', 0, -0.205, 0.021, 0.52);
  seal.rotation.x = Math.PI / 2;
  tor(flap, 0.077, 0.009, '#ffec98', 0, -0.205, 0.037, 0.45);
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 0.4;
    ball(flap, 0.023, '#a3201e', 0.035 * Math.sin(angle), -0.205 + 0.035 * Math.cos(angle), 0.036, [1, 1, 0.4]);
  }
  tieRibbon(g);
  g.userData.flap = flap;
  return g;
}
const bankStyles = {
  500: ['#ddd4c0', '#776b54', '五百円'],
  1000: ['#dce6e6', '#4d6980', '千円'],
  2000: ['#e1e7cc', '#6b8055', '弐千円'],
  5000: ['#e8dce6', '#765775', '五千円'],
  10000: ['#e8ddc4', '#826d49', '壱万円'],
};
function noteArt(d, back = false) {
  return texture(
    1400,
    658,
    (a, w, h) => {
      a.scale(1.4, 1.4);
      w = 1000;
      h = 470;
      const [bg, ink, kanji] = bankStyles[d] || bankStyles[1000];
      a.fillStyle = bg;
      a.fillRect(0, 0, w, h);
      grain(a, w, h, d);
      a.strokeStyle = ink;
      a.lineWidth = 5;
      a.strokeRect(22, 20, 956, 430);
      a.lineWidth = 1.5;
      a.strokeRect(35, 33, 930, 404);
      // Original ornamental engraving, not a scan of legal tender.
      a.globalAlpha = 0.36;
      for (let i = 0; i < 34; i++) {
        a.beginPath();
        for (let x = 43; x <= 957; x += 5) {
          const y = 54 + i * 11 + 5 * Math.sin(x * 0.045 + i * 0.62) + 3 * Math.sin(x * 0.012 - i * 0.4);
          x === 43 ? a.moveTo(x, y) : a.lineTo(x, y);
        }
        a.stroke();
      }
      a.globalAlpha = 1;
      const ovalX = back ? 500 : 743;
      a.fillStyle = bg;
      a.beginPath();
      a.ellipse(ovalX, 237, 147, 173, 0, 0, Math.PI * 2);
      a.fill();
      for (let i = 0; i < 17; i++) {
        a.beginPath();
        a.ellipse(ovalX, 235, 137 + i * 0.65, 155 + i * 0.58, i * 0.15, 0, Math.PI * 2);
        a.lineWidth = 0.7;
        a.stroke();
      }
      if (back) {
        a.fillStyle = ink;
        path(
          a,
          [
            [355, 316],
            [432, 180],
            [486, 245],
            [552, 132],
            [650, 316],
          ],
          ink,
        );
        path(
          a,
          [
            [400, 316],
            [486, 255],
            [555, 211],
            [609, 316],
          ],
          bg,
        );
        a.fillStyle = bg;
        a.fillRect(390, 326, 220, 9);
      } else if (d === 2000) {
        a.fillStyle = ink;
        for (let i = 0; i < 3; i++) {
          a.fillRect(650 + i * 60, 170, 12, 135);
          path(
            a,
            [
              [635 + i * 60, 167],
              [656 + i * 60, 143],
              [682 + i * 60, 167],
            ],
            ink,
          );
        }
        a.fillRect(630, 183, 205, 11);
        a.fillRect(645, 305, 190, 13);
      } else {
        a.fillStyle = ink;
        a.beginPath();
        a.ellipse(743, 194, 46, 66, -0.1, 0, Math.PI * 2);
        a.fill();
        a.beginPath();
        a.ellipse(743, 303, 81, 53, 0, 0, Math.PI * 2);
        a.fill();
        a.fillStyle = bg;
        a.beginPath();
        a.ellipse(752, 199, 29, 48, -0.12, 0, Math.PI * 2);
        a.fill();
        a.strokeStyle = ink;
        a.lineWidth = 2;
        for (let i = 0; i < 22; i++) {
          a.beginPath();
          a.moveTo(715 + i * 2, 153 + Math.abs(i - 11));
          a.quadraticCurveTo(700 + i * 4, 187, 720 + i * 2, 218);
          a.stroke();
        }
        a.fillStyle = ink;
        a.fillRect(747, 191, 13, 3);
        a.beginPath();
        a.arc(752, 218, 9, 0, 0.9);
        a.stroke();
        path(
          a,
          [
            [712, 265],
            [743, 306],
            [778, 265],
            [801, 342],
            [684, 342],
          ],
          ink,
        );
        path(
          a,
          [
            [728, 260],
            [743, 306],
            [761, 260],
          ],
          bg,
        );
      }
      a.fillStyle = ink;
      a.textAlign = 'left';
      a.font = 'bold 57px sans-serif';
      a.fillText(String(d), 48, 95);
      a.fillStyle = bg;
      a.fillRect(39, 40, 179, 65);
      a.fillStyle = ink;
      a.fillText(String(d), 48, 95);
      a.textAlign = 'right';
      a.fillText(String(d), 946, 408);
      a.textAlign = 'left';
      a.font = 'bold 78px serif';
      a.fillText(kanji, 63, 262);
      a.font = '25px serif';
      a.fillText('遊戯用紙幣', 70, 141);
      a.font = '22px sans-serif';
      a.fillText('ASOBIROOM  •  GAME ONLY', 63, 385);
      a.fillStyle = '#b96c60';
      a.strokeStyle = '#b96c60';
      a.strokeRect(460, 300, 62, 62);
      a.font = 'bold 24px serif';
      a.fillText('遊戯', 467, 339);
      a.save();
      a.translate(460, 230);
      a.rotate(-0.3);
      a.globalAlpha = 0.65;
      a.font = 'bold 39px sans-serif';
      a.fillText('見本・遊戯用', -95, 0);
      a.restore();
    },
    'note-' + d + '-' + back,
  );
}
export function moneyArtwork(item) {
  const t =
    item.model === 'cash' ? noteArt(item.denom || 1000) : coinArt(item.model === 'coins' ? 1 : item.amount, true);
  const canvas = t.image;
  t.dispose();
  return canvas;
}
function cashModel(g, item) {
  const all = denominations(item),
    n = all.length,
    cache = new Map(),
    get = (d) => {
      if (!cache.has(d)) cache.set(d, [noteArt(d), noteArt(d, true)]);
      return cache.get(d);
    };
  function note(p, d) {
    const [f, b] = get(d),
      w = ({ 500: 143, 1000: 150, 2000: 154, 5000: 156, 10000: 160 }[d] / 76) * 1.2,
      h = 1.2,
      thickness = 0.012;
    const geo = new T.BoxGeometry(w, h, thickness, 16, 8, 1),
      pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / (w / 2),
        y = pos.getY(i) / (h / 2);
      pos.setZ(i, pos.getZ(i) + 0.024 * (1 - x * x) * (0.75 + 0.25 * (1 - y * y)));
    }
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    const face = geo.groups[4].start;
    geo.groups.splice(0, 4, { start: 0, count: face, materialIndex: 0 });
    const edge = new T.MeshBasicMaterial({ color: bankStyles[d][0], toneMapped: false }),
      front = new T.MeshBasicMaterial({ map: f, toneMapped: false }),
      rear = new T.MeshBasicMaterial({ map: b, toneMapped: false });
    const noteMesh = mesh(p, geo, [edge, edge, edge, edge, front, rear]);
    noteMesh.frustumCulled = false;
    noteMesh.castShadow = false;
    noteMesh.receiveShadow = false;
  }
  if (n < 10) {
    for (let i = 0; i < n; i++) {
      const p = new T.Group(),
        d = all[i];
      note(p, d);
      g.add(p);
      const cols = n > 5 ? Math.ceil(n / 2) : n,
        rows = n > 5 ? 2 : 1,
        row = Math.floor(i / cols),
        inRow = Math.min(cols, n - row * cols),
        k = (i % cols) - (inRow - 1) / 2;
      p.position.set(
        k * (n > 5 ? 0.68 : 0.72),
        (rows - 1) * 0.65 - row * 1.3 - Math.abs(k) * 0.035,
        (i % cols) * 0.065 + row * 0.035,
      );
      p.rotation.z = -k * 0.045;
      p.userData.fan = { pos: p.position.clone(), rot: p.rotation.z };
    }
  } else {
    const bundles = Math.min(12, Math.ceil(n / 100));
    for (let i = 0; i < bundles; i++) {
      const stackNotes = Math.min(100, n - i * 100);
      const p = new T.Group();
      g.add(p);
      p.position.set(
        ((i % 3) - (Math.min(3, bundles) - 1) / 2) * 0.88,
        Math.floor(i / 3) * 0.26 - 0.25,
        -Math.floor(i / 3) * 0.48,
      );
      p.rotation.y = 0.12 * ((i % 3) - 1);
      const depth = 0.07 + (0.19 * stackNotes) / 100;
      box(p, 2.5, 1.17, depth, bankStyles[10000][0]);
      const layers = new T.InstancedMesh(new T.BoxGeometry(2.51, 0.004, depth / 20), mat('#a39b83'), 17),
        mx = new T.Matrix4();
      for (let j = 0; j < 17; j++) {
        mx.makeTranslation(0, -0.58 + (j + 1) * 0.064, 0);
        layers.setMatrixAt(j, mx);
      }
      p.add(layers);
      note(p, 10000);
      p.children.at(-1).position.z += depth / 2 + 0.01;
      const band = box(p, 0.36, 1.2, depth + 0.025, '#e5dbc3', -0.27, 0, 0);
      labelFace(p, 0.32, 0.35, String(stackNotes), '遊戯用', '#eee5d0', -0.27, 0, depth / 2 + 0.025);
      p.userData.fan = { pos: p.position.clone(), rot: 0 };
    }
  }
  g.userData.noteCount = n;
}
function coinArt(d, reverse = false) {
  return texture(
    512,
    512,
    (a, w, h) => {
      const bg = d === 10 ? '#b77950' : d === 500 ? '#cbb477' : '#bcc4c7',
        ink = d === 10 ? '#71452c' : '#687477';
      a.fillStyle = bg;
      a.fillRect(0, 0, w, h);
      if (d === 500) {
        a.fillStyle = '#b7bec2';
        a.beginPath();
        a.arc(256, 256, 183, 0, Math.PI * 2);
        a.fill();
      }
      const gr = a.createRadialGradient(180, 160, 15, 256, 256, 270);
      gr.addColorStop(0, '#ffffff66');
      gr.addColorStop(1, '#42371b44');
      a.fillStyle = gr;
      a.fillRect(0, 0, w, h);
      a.strokeStyle = ink;
      a.lineWidth = 5;
      for (let r of [225, 211]) {
        a.beginPath();
        a.arc(256, 256, r, 0, Math.PI * 2);
        a.stroke();
      }
      a.fillStyle = ink;
      a.textAlign = 'center';
      a.font = 'bold ' + (d === 500 ? 142 : 150) + 'px serif';
      if (reverse) {
        a.fillText(String(d), 256, 292);
        a.font = '28px serif';
        a.fillText('遊戯用', 256, 365);
      } else {
        a.font = 'bold 48px serif';
        a.fillText('遊戯用', 256, 115);
        a.fillText(d === 1 ? '一円' : d === 10 ? '十円' : d === 100 ? '百円' : '五百円', 256, 426);
        a.strokeStyle = ink;
        a.lineWidth = 5;
        for (let i = 0; i < 7; i++) {
          let x = 143 + i * 38;
          a.beginPath();
          a.moveTo(x, 329);
          a.quadraticCurveTo(x + 35, 240, x, 160);
          a.stroke();
          for (let j = 0; j < 3; j++) {
            a.beginPath();
            a.ellipse(x + 12, 190 + j * 39, 14, 23, 0.75, 0, Math.PI * 2);
            a.stroke();
          }
        }
        a.fillStyle = ink;
        a.font = 'bold 72px serif';
        a.fillText(String(d), 256, 280);
      }
      grain(a, w, h, d);
    },
    'coin-' + d + '-' + reverse,
  );
}
function coinModel(g, item) {
  const d = item.model === 'coins' ? 1 : item.amount,
    n = item.model === 'coins' ? 24 : 1,
    c = d === 10 ? '#b87a54' : d === 500 ? '#c4ad70' : '#b8c2c6',
    f = coinArt(d),
    b = coinArt(d, true),
    rad = ({ 1: 20, 10: 23.5, 100: 22.6, 500: 26.5 }[d] || 23) * 0.03,
    depth = ({ 1: 1.5, 10: 1.5, 100: 1.7, 500: 1.8 }[d] || 1.5) * 0.06;
  const fm = new T.MeshBasicMaterial({ map: f, toneMapped: false }),
    bm = new T.MeshBasicMaterial({ map: b, toneMapped: false }),
    side = mat(c, 0.78, 0.34);
  // Profiled metal edge with reeding baked into the indexed side mesh.
  const v = [],
    uv = [],
    ix = [],
    N = 288,
    rings = [
      [-depth / 2, rad - 0.025],
      [-depth / 2 + 0.012, rad - 0.006],
      [-depth / 2 + 0.017, rad],
      [depth / 2 - 0.017, rad],
      [depth / 2 - 0.012, rad - 0.006],
      [depth / 2, rad - 0.025],
    ];
  for (let j = 0; j < rings.length; j++) {
    let [z, R] = rings[j];
    for (let i = 0; i <= N; i++) {
      let t = (i / N) * Math.PI * 2,
        cut = (d === 100 || d === 500) && (j === 2 || j === 3) ? 0.007 * (0.5 + 0.5 * Math.cos(t * 96)) : 0;
      v.push((R - cut) * Math.cos(t), (R - cut) * Math.sin(t), z);
      uv.push(i / N, j / (rings.length - 1));
      if (i && j) {
        let a = (j - 1) * (N + 1) + i - 1;
        ix.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1);
      }
    }
  }
  const ge = new T.BufferGeometry();
  ge.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  ge.setIndex(ix);
  ge.computeVertexNormals();
  side.side = T.DoubleSide;
  if (n > 1) {
    stackCoins(g, n, ge, rad, depth, side, bm, fm);
    return;
  }
  const p = new T.Group();
  g.add(p);
  mesh(p, ge, side);
  mesh(p, new T.CircleGeometry(rad - 0.024, 96), bm, 0, 0, depth / 2 + 0.002);
  mesh(p, new T.CircleGeometry(rad - 0.024, 96), fm, 0, 0, -depth / 2 - 0.002).rotation.y = Math.PI;
  if (d === 500) {
    tor(p, rad * 0.78, 0.008, '#b9bfc0', 0, 0, depth / 2 + 0.004, 0.72);
  }
}
function rounded(g, w, h, d, r, c, x = 0, y = 0, z = 0, m = 0) {
  r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001);
  const p = new T.Shape(),
    l = -w / 2,
    b = -h / 2,
    R = w / 2,
    U = h / 2;
  p.moveTo(l + r, b);
  p.lineTo(R - r, b);
  p.quadraticCurveTo(R, b, R, b + r);
  p.lineTo(R, U - r);
  p.quadraticCurveTo(R, U, R - r, U);
  p.lineTo(l + r, U);
  p.quadraticCurveTo(l, U, l, U - r);
  p.lineTo(l, b + r);
  p.quadraticCurveTo(l, b, l + r, b);
  const geo = new T.ExtrudeGeometry(p, { depth: d, bevelEnabled: false, curveSegments: 10 });
  geo.translate(0, 0, -d / 2);
  return mesh(g, geo, mat(c, m), x, y, z);
}
function tube(g, pts, r, c, m = 0) {
  return mesh(
    g,
    new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((v) => new T.Vector3(...v))), 24, r, 10, false),
    mat(c, m),
  );
}
function labelFace(g, w, h, title, sub, bg, x = 0, y = 0, z = 0) {
  const tx = texture(640, 360, (a, w, h) => {
    a.fillStyle = bg;
    a.fillRect(0, 0, w, h);
    grain(a, w, h);
    a.textAlign = 'center';
    a.fillStyle = '#342d2b';
    a.font = 'bold 54px sans-serif';
    a.fillText(title, w / 2, 150, w - 40);
    a.font = '25px sans-serif';
    a.fillText(sub, w / 2, 235, w - 40);
    a.strokeStyle = '#bca16d';
    a.lineWidth = 4;
    a.strokeRect(13, 13, w - 26, h - 26);
  });
  return faceBox(g, w, h, 0.012, tx, null, bg, x, y, z);
}
function richerPaper(g, item) {
  let k = item.model,
    n = item.name,
    bg =
      k === 'postcard'
        ? '#fffbf0'
        : k === 'ticket'
          ? '#f9e1a3'
          : k === 'card'
            ? '#d4e9e2'
            : k === 'gamebox'
              ? '#b7d0d5'
              : '#fff9ed';
  let w = k === 'postcard' ? 1.28 : k === 'card' ? 1.94 : 2.1,
    h = k === 'postcard' ? 1.9 : k === 'card' ? 1.2 : 1.38,
    d = k === 'gamebox' ? 0.15 : 0.018;
  const tx = texture(800, 510, (a, w, h) => {
    a.fillStyle = bg;
    a.fillRect(0, 0, w, h);
    grain(a, w, h, item.id);
    a.strokeStyle = '#a98c58';
    a.lineWidth = 3;
    a.strokeRect(24, 23, w - 48, h - 46);
    a.fillStyle = '#443b31';
    a.textAlign = 'center';
    a.font = 'bold 42px sans-serif';
    a.fillText(n, w / 2, 125, w - 100);
    if (k === 'postcard') {
      a.fillStyle = '#b32d2e';
      a.font = 'bold 56px serif';
      a.fillText('謹賀新年', w / 2, 230);
      for (let i = 0; i < 4; i++) blossom(a, 100 + i * 190, 330, 32, i % 2 ? '#bfa351' : '#b83830');
    } else if (k === 'ticket') {
      a.fillStyle = '#ba9b56';
      a.fillRect(45, 42, 100, 12);
      a.fillRect(655, 42, 100, 12);
      a.strokeStyle = '#9f8250';
      a.setLineDash([5, 7]);
      a.beginPath();
      a.moveTo(650, 43);
      a.lineTo(650, 465);
      a.stroke();
      a.setLineDash([]);
      a.fillStyle = '#725c3c';
      a.font = '25px serif';
      a.fillText('特別引換券', w / 2, 285);
      for (let i = 0; i < 27; i++) {
        a.fillRect(82 + i * 8, 345, 2 + (i % 3), 53);
      }
    } else if (k === 'card') {
      a.fillStyle = '#7ca4a8';
      a.fillRect(25, 300, 750, 52);
      a.fillStyle = '#fff';
      a.font = '23px sans-serif';
      a.fillText('ASOBIROOM / GAME ITEM', w / 2, 335);
    } else {
      a.textAlign = 'left';
      a.strokeStyle = '#928477';
      a.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        a.beginPath();
        a.moveTo(82, 178 + i * 32);
        a.lineTo(710 - (i % 3) * 55, 178 + i * 32);
        a.stroke();
      }
      a.fillStyle = '#ad4842';
      a.strokeStyle = '#ad4842';
      a.strokeRect(615, 368, 65, 65);
      a.font = '22px serif';
      a.fillText('見本', 620, 410);
    }
  });
  faceBox(g, w, h, d, tx, null, bg);
  if (k === 'gamebox') rounded(g, w + 0.04, h + 0.04, 0.055, 0.04, '#516f78', 0, 0, -0.08, 0.15);
}
function loft(g, rings, c, m = 0, steps = 48) {
  const v = [],
    uv = [],
    ix = [];
  for (let j = 0; j < rings.length; j++) {
    let [y, rx, rz, cx = 0, cz = 0] = rings[j];
    for (let i = 0; i <= steps; i++) {
      let a = (i / steps) * Math.PI * 2;
      v.push(cx + rx * Math.cos(a), y, cz + rz * Math.sin(a));
      uv.push(i / steps, j / (rings.length - 1));
      if (j && i) {
        let b = (j - 1) * (steps + 1) + i - 1;
        ix.push(b, b + steps + 1, b + 1, b + 1, b + steps + 1, b + steps + 2);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  return mesh(g, geo, mat(c, m));
}
function sculpt(g, rx, ry, rz, c, fn, metal = 0) {
  const geo = new T.SphereGeometry(1, 52, 32),
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      q = fn(x, y, z);
    p.setXYZ(i, x * rx * q, y * ry * q, z * rz * q);
  }
  geo.computeVertexNormals();
  return mesh(g, geo, mat(c, metal));
}
function form(g, pts, depth, c, bevel = 0.035, m = 0) {
  const sh = new T.Shape();
  for (let i = 0; i < pts.length; i++) {
    let p = pts[i];
    i ? sh.lineTo(...p) : sh.moveTo(...p);
  }
  sh.closePath();
  const ge = new T.ExtrudeGeometry(sh, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 12,
  });
  ge.translate(0, 0, -depth / 2);
  return mesh(g, ge, mat(c, m));
}
function cloth(g, pts, widths, c) {
  const v = [],
    uv = [],
    idx = [];
  for (let j = 0; j < pts.length; j++) {
    const [x, y, z] = pts[j];
    for (let i = 0; i <= 24; i++) {
      let a = (i / 24) * 2 * Math.PI;
      v.push(x + widths[j] * Math.cos(a), y, z + widths[j] * 0.48 * Math.sin(a));
      uv.push(i / 24, j / (pts.length - 1));
      if (j && i) {
        let b = (j - 1) * 25 + i - 1;
        idx.push(b, b + 25, b + 1, b + 1, b + 25, b + 26);
      }
    }
  }
  const ge = new T.BufferGeometry();
  ge.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  ge.setIndex(idx);
  ge.computeVertexNormals();
  let material = new T.MeshStandardMaterial({ color: c, roughness: 0.94, side: T.DoubleSide });
  return mesh(g, ge, material);
}
function personModel(g, item, cat = false) {
  const bronze = item.id === 76,
    c = cat ? '#d7ad4d' : bronze ? '#a58351' : '#384754',
    skin = bronze ? c : '#dbb39b',
    shirt = bronze ? c : '#e7e1d6',
    metal = bronze || cat ? 0.65 : 0;
  if (cat) {
    loft(
      g,
      [
        [-0.9, 0.05, 0.05],
        [-0.82, 0.48, 0.39],
        [-0.5, 0.57, 0.44],
        [-0.05, 0.5, 0.4],
        [0.3, 0.33, 0.28],
        [0.45, 0.05, 0.05],
      ],
      c,
      metal,
    );
    loft(
      g,
      [
        [0.26, 0.05, 0.05],
        [0.4, 0.43, 0.34],
        [0.68, 0.53, 0.41],
        [0.94, 0.43, 0.34],
        [1.03, 0.1, 0.08],
        [1.05, 0.01, 0.01],
      ],
      c,
      metal,
    );
    for (let side of [-1, 1]) {
      form(
        g,
        [
          [side * 0.18, 0.83],
          [side * 0.48, 1.27],
          [side * 0.55, 0.83],
        ],
        0.12,
        c,
        0.06,
        metal,
      );
      ball(g, 0.055, '#483827', side * 0.18, 0.7, 0.37);
      tube(
        g,
        [
          [side * 0.13, 0.59, 0.37],
          [side * 0.26, 0.55, 0.37],
          [side * 0.35, 0.59, 0.31],
        ],
        0.012,
        '#654629',
      );
    }
    ball(g, 0.067, '#b53b35', 0, 0.55, 0.39, [1, 0.7, 0.6]);
    tube(
      g,
      [
        [0.37, -0.17, 0.1],
        [0.65, 0.18, 0.1],
        [0.64, 0.67, 0.12],
      ],
      0.15,
      c,
      metal,
    );
    ball(g, 0.16, c, 0.64, 0.73, 0.12, [0.9, 1.3, 0.85], metal);
    tube(
      g,
      [
        [-0.34, -0.25, 0.23],
        [-0.47, -0.58, 0.32],
        [-0.2, -0.66, 0.41],
      ],
      0.15,
      c,
      metal,
    );
    let coin = cyl(g, 0.23, 0.23, 0.04, '#b58431', -0.1, -0.26, 0.43, 0.72);
    coin.rotation.x = Math.PI / 2;
    tor(g, 0.19, 0.017, '#ffdf7e', -0.1, -0.26, 0.457, 0.76);
    tube(
      g,
      [
        [0, 0.28, -0.31],
        [0.384, 0.28, 0],
        [0, 0.275, 0.334],
        [-0.384, 0.28, 0],
        [0, 0.28, -0.31],
      ],
      0.047,
      '#c92728',
    );
    ball(g, 0.102, '#f4c960', 0, 0.226, 0.39, [1, 1, 0.85], 0.63);
    for (const side of [-1, 1]) {
      ball(g, 0.045, '#b6352c', side * 0.337, 0.66, 0.311, [1.25, 0.72, 0.46]);
      const inner = form(
        g,
        [
          [side * 0.24, 0.9],
          [side * 0.466, 1.19],
          [side * 0.501, 0.907],
        ],
        0.013,
        '#d65c41',
        0.011,
      );
      inner.position.z = 0.125;
      for (let i = 0; i < 2; i++)
        tube(
          g,
          [
            [side * 0.296, 0.572 + i * 0.036, 0.36],
            [side * 0.416, 0.535 + i * 0.085, 0.34],
            [side * 0.57, 0.514 + i * 0.123, 0.315],
          ],
          0.01,
          '#633620',
        );
      ball(g, 0.147, c, side * 0.238, -0.766, 0.26, [1.22, 0.74, 0.88], metal);
    }
    return;
  }
  loft(
    g,
    [
      [-0.27, 0.23, 0.15],
      [-0.12, 0.3, 0.18],
      [0.2, 0.32, 0.18],
      [0.39, 0.39, 0.19],
      [0.48, 0.31, 0.15],
      [0.54, 0.15, 0.12],
    ],
    c,
    metal,
  );
  loft(
    g,
    [
      [0.46, 0.105, 0.1],
      [0.61, 0.12, 0.1],
      [0.66, 0.14, 0.11],
    ],
    skin,
    metal,
  );
  loft(
    g,
    [
      [0.62, 0.03, 0.03],
      [0.65, 0.12, 0.12],
      [0.75, 0.19, 0.16],
      [0.91, 0.22, 0.18],
      [1.05, 0.2, 0.16],
      [1.14, 0.11, 0.1],
      [1.16, 0.015, 0.015],
    ],
    skin,
    metal,
  );
  let hair = sculpt(g, 0.22, 0.15, 0.18, bronze ? c : '#3c3532', (x, y, z) => 1 + 0.035 * Math.sin(x * 17), metal);
  hair.position.y = 1.06;
  for (let side of [-1, 1]) {
    ball(g, 0.055, skin, side * 0.205, 0.87, 0, [0.65, 1, 0.65], metal);
    ball(g, 0.027, bronze ? c : '#333034', side * 0.08, 0.91, 0.162, [1, 0.7, 0.4], metal);
    cloth(
      g,
      [
        [side * 0.32, 0.4, 0],
        [side * 0.43, 0.24, 0],
        [side * 0.46, -0.1, 0.01],
        [side * 0.43, -0.33, 0.05],
      ],
      [0.115, 0.105, 0.083, 0.073],
      c,
    );
    ball(g, 0.085, skin, side * 0.43, -0.36, 0.05, [0.8, 1.1, 0.65], metal);
    cloth(
      g,
      [
        [side * 0.15, -0.2, 0],
        [side * 0.15, -0.48, 0],
        [side * 0.15, -0.8, 0],
        [side * 0.15, -1.02, 0],
      ],
      [0.15, 0.13, 0.105, 0.085],
      c,
    );
    let shoe = rounded(g, 0.21, 0.14, 0.38, 0.06, bronze ? c : '#312f2b', side * 0.15, -1.07, 0.08, metal);
  }
  form(
    g,
    [
      [-0.16, 0.48],
      [0, 0.12],
      [0.16, 0.48],
    ],
    0.01,
    shirt,
    0.002,
    metal,
  ).position.z = 0.179;
  form(
    g,
    [
      [0, 0.43],
      [-0.055, 0.34],
      [0, 0.09],
      [0.055, 0.34],
    ],
    0.012,
    bronze ? c : '#a34a44',
    0.003,
    metal,
  ).position.z = 0.192;
  if (bronze) rounded(g, 1, 0.15, 0.7, 0.025, '#70624c', 0, -1.22, 0, 0.4);
  const principal = item.id === 95 || bronze;
  const features = bronze ? '#7a5932' : '#422928';
  ball(g, 0.036, skin, 0, 0.846, 0.177, [0.78, 1.27, 0.74], metal);
  tube(
    g,
    [
      [-0.067, 0.786, 0.157],
      [0, 0.77, 0.169],
      [0.067, 0.786, 0.157],
    ],
    0.008,
    features,
    metal,
  );
  for (const side of [-1, 1]) {
    tube(
      g,
      [
        [side * 0.045, 0.959, 0.176],
        [side * 0.095, 0.968, 0.161],
        [side * 0.132, 0.958, 0.148],
      ],
      0.011,
      features,
      metal,
    );
    if (principal) tor(g, 0.069, 0.009, features, side * 0.084, 0.908, 0.19, 0.55);
    const lapel = form(
      g,
      [
        [side * 0.145, 0.47],
        [side * 0.23, 0.4],
        [side * 0.168, 0.35],
        [side * 0.223, 0.29],
        [side * 0.015, 0.037],
      ],
      0.013,
      bronze ? '#94733a' : '#2a3a49',
      0.007,
      metal,
    );
    lapel.position.z = 0.193;
  }
  if (principal) {
    tube(
      g,
      [
        [-0.02, 0.922, 0.188],
        [0, 0.929, 0.192],
        [0.02, 0.922, 0.188],
      ],
      0.008,
      features,
      0.55,
    );
    ball(g, 0.038, '#d8b05c', 0.202, 0.37, 0.22, [1, 1, 0.26], 0.59);
    hair.material.color.set(bronze ? c : '#82736c');
  }
  for (let i = 0; i < 2; i++) ball(g, 0.018, '#b68d40', 0, 0.012 - i * 0.114, 0.187, [1, 1, 0.52], 0.68);
}
function goldBar(g) {
  const v = [],
    ix = [],
    rings = [
      [-0.105, 1.1, 0.53],
      [-0.087, 1.13, 0.56],
      [0.08, 1.02, 0.47],
      [0.105, 0.995, 0.445],
    ];
  for (const [y, x, z] of rings) {
    v.push(-x, y, -z, x, y, -z, x, y, z, -x, y, z);
  }
  for (let j = 0; j < 3; j++)
    for (let k = 0; k < 4; k++) {
      let a = j * 4 + k,
        b = j * 4 + ((k + 1) % 4);
      ix.push(a, b, b + 4, a, b + 4, a + 4);
    }
  ix.push(0, 2, 1, 0, 3, 2, 12, 13, 14, 12, 14, 15);
  const ge = new T.BufferGeometry();
  ge.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  ge.setIndex(ix);
  const flat = ge.toNonIndexed();
  flat.computeVertexNormals();
  ge.dispose();
  mesh(
    g,
    flat,
    new T.MeshStandardMaterial({ color: '#dcb34b', metalness: 0.87, roughness: 0.28, side: T.DoubleSide }),
  );
  const tx = texture(
    800,
    360,
    (a, w, h) => {
      a.fillStyle = '#dcb34b';
      a.fillRect(0, 0, w, h);
      a.fillStyle = '#80611f';
      a.textAlign = 'center';
      a.font = 'bold 49px serif';
      a.fillText('ASOBIROOM', 400, 100);
      a.font = 'bold 65px serif';
      a.fillText('FINE GOLD', 400, 190);
      a.font = '40px serif';
      a.fillText('999.9   /   1 kg', 400, 257);
    },
    'gold-bar',
  );
  const top = mesh(
    g,
    new T.PlaneGeometry(1.97, 0.87),
    new T.MeshStandardMaterial({ map: tx, bumpMap: tx, bumpScale: 0.009, metalness: 0.8, roughness: 0.32 }),
    0,
    0.108,
    0,
  );
  top.rotation.x = -Math.PI / 2;
  g.rotation.x = 0.57;
  g.rotation.y = -0.2;
}
function acornModel(g) {
  const p = [
    [0, -0.94],
    [0.06, -0.9],
    [0.2, -0.8],
    [0.33, -0.62],
    [0.4, -0.36],
    [0.42, -0.1],
    [0.4, 0.14],
    [0.35, 0.32],
    [0.15, 0.42],
    [0, 0.43],
  ].map(([x, y]) => new T.Vector2(x, y));
  const o = mesh(
    g,
    new T.LatheGeometry(p, 48),
    new T.MeshPhysicalMaterial({ color: '#92532b', roughness: 0.42, clearcoat: 0.24 }),
  );
  const cap = loft(
    g,
    [
      [0.1, 0.43, 0.43],
      [0.22, 0.45, 0.45],
      [0.37, 0.39, 0.39],
      [0.49, 0.25, 0.25],
      [0.53, 0.06, 0.06],
    ],
    '#ad9576',
  );
  const rr = rng(92),
    geo = new T.SphereGeometry(0.055, 10, 7),
    ma = mat('#a68b6b'),
    inst = new T.InstancedMesh(geo, ma, 96),
    obj = new T.Object3D();
  for (let i = 0; i < 96; i++) {
    let row = Math.floor(i / 24),
      t = (((i % 24) + 0.5 * (row % 2)) * Math.PI) / 12,
      y = 0.14 + row * 0.095,
      rad = [0.438, 0.44, 0.4, 0.3][row];
    obj.position.set(Math.cos(t) * rad, y, Math.sin(t) * rad);
    obj.scale.set(1, 1.15, 0.65);
    obj.rotation.y = -t;
    obj.updateMatrix();
    inst.setMatrixAt(i, obj.matrix);
  }
  g.add(inst);
  tube(
    g,
    [
      [0, 0.48, 0],
      [0.025, 0.65, 0.01],
      [0.09, 0.72, 0],
    ],
    0.044,
    '#796044',
  );
}
function spinyLobster(g) {
  const shell = '#87352b',
    joint = '#bd694d';
  loft(
    g,
    [
      [-0.28, 0.25, 0.19],
      [-0.12, 0.34, 0.24],
      [0.15, 0.39, 0.27],
      [0.47, 0.36, 0.23],
      [0.7, 0.24, 0.18],
      [0.79, 0.13, 0.11],
    ],
    shell,
  );
  for (let i = 0; i < 6; i++) {
    let y = -0.3 - i * 0.18,
      r = 0.31 - i * 0.021;
    const seg = loft(
      g,
      [
        [y - 0.14, r * 0.78, r * 0.6],
        [y - 0.075, r, r * 0.72],
        [y + 0.07, r * 0.98, r * 0.73],
      ],
      i % 2 ? shell : '#a94b39',
    );
  }
  for (let j = -2; j <= 2; j++) {
    const p = form(
      g,
      [
        [j * 0.09 - 0.08, -1.26],
        [j * 0.12 - 0.13, -1.54],
        [j * 0.12 + 0.1, -1.61],
        [j * 0.09 + 0.08, -1.26],
      ],
      0.034,
      shell,
      0.012,
    );
    p.rotation.x = 0.1;
  }
  for (let sign of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      let y = 0.39 - i * 0.16;
      tube(
        g,
        [
          [sign * 0.24, y, 0.02],
          [sign * (0.53 + i * 0.018), y - 0.1, 0.09],
          [sign * (0.63 + i * 0.018), y - 0.36, 0.11],
          [sign * (0.78 + i * 0.018), y - 0.43, 0.07],
        ],
        0.03,
        joint,
      );
    }
    tube(
      g,
      [
        [sign * 0.15, 0.68, 0.12],
        [sign * 0.34, 0.92, 0.12],
        [sign * 0.72, 1.38, 0.06],
        [sign * 1.08, 1.88, -0.08],
      ],
      0.033,
      shell,
    );
    tube(
      g,
      [
        [sign * 0.075, 0.68, 0.12],
        [sign * 0.1, 1.1, 0.1],
        [sign * 0.27, 1.47, 0],
      ],
      0.012,
      joint,
    );
    ball(g, 0.06, '#24221e', sign * 0.15, 0.65, 0.16);
    for (let i = 0; i < 7; i++) {
      const q = mesh(
        g,
        new T.ConeGeometry(0.043, 0.11, 7),
        mat(joint),
        sign * (0.29 + 0.026 * Math.sin(i)),
        0.54 - i * 0.1,
        0.18,
      );
      q.rotation.x = Math.PI / 2;
    }
  }
}

function detailMap(kind) {
  return texture(
    384,
    384,
    (a, w, h) => {
      const rr = rng(391 + kind.length);
      a.fillStyle = '#b5b5b5';
      a.fillRect(0, 0, w, h);
      for (let i = 0; i < 1800; i++) {
        let x = rr() * w,
          y = rr() * h;
        const v = rr() > 0.5 ? 210 : 105;
        a.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.19)';
        if (kind === 'wood') a.fillRect(x, y, 7 + rr() * 45, 0.7);
        else if (kind === 'fabric') a.fillRect(x, y, 2, 4);
        else {
          a.beginPath();
          a.ellipse(x, y, 1 + rr() * 2, 1 + rr(), 0, 0, 6.29);
          a.fill();
        }
      }
      if (kind === 'fabric') {
        a.strokeStyle = '#77777748';
        a.lineWidth = 0.6;
        for (let i = 0; i < 384; i += 6) {
          a.beginPath();
          a.moveTo(i, 0);
          a.lineTo(i, 384);
          a.moveTo(0, i);
          a.lineTo(384, i);
          a.stroke();
        }
      }
    },
    'detail-' + kind,
  );
}
function refineMaterials(g, item) {
  const k = item.model,
    finish = {
      acorn: ['wood', 0.018, 0.48],
      stone: ['stone', 0.04, 0.92],
      peel: ['peel', 0.027, 0.7],
      stick: ['wood', 0.013, 0.71],
      mochi: ['paper', 0.006, 0.73],
      dumpling: ['paper', 0.009, 0.64],
      sock: ['fabric', 0.02, 0.97],
      tissue: ['paper', 0.009, 0.85],
      beef: ['organic', 0.012, 0.48],
      lobster: ['organic', 0.018, 0.47],
      pig: ['ceramic', 0.005, 0.26],
      teeth: ['ceramic', 0.004, 0.38],
      person: ['fabric', 0.008, 0.65],
      ring: ['rubber', 0.005, 0.82],
      island: ['stone', 0.018, 0.85],
      fossil: ['stone', 0.023, 0.83],
    }[k];
  const seen = new Set();
  let bump = finish ? detailMap(finish[0]) : null;
  g.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (seen.has(m)) continue;
      seen.add(m);
      if (!m.isMeshStandardMaterial) continue;
      if (finish && !m.map && !m.bumpMap && m.metalness < 0.4) {
        m.bumpMap = bump;
        m.bumpScale = finish[1];
        m.roughness = finish[2];
      }
      if (m.metalness > 0.4) {
        m.roughness = Math.max(0.2, Math.min(0.47, m.roughness));
        m.envMapIntensity = 1.15;
      }
    }
  });
  if (bump && ![...seen].some((m) => m.bumpMap === bump)) bump.dispose();
}
function detailedReceipt(g, item) {
  const id = item.id,
    n = item.name;
  let w = 1.52,
    h = 2.65;
  if ([33, 53].includes(id)) {
    w = 0.94;
    h = 2.55;
  }
  if ([73, 89].includes(id)) {
    w = 1.8;
    h = 2.45;
  }
  const tx = texture(
    560,
    980,
    (a, w, h) => {
      a.fillStyle = '#fffaf0';
      a.fillRect(0, 0, w, h);
      grain(a, w, h, id);
      a.fillStyle = '#4b453b';
      a.textAlign = 'center';
      a.font = 'bold 39px serif';
      a.fillText(n, w / 2, 95, w - 45);
      a.font = '20px sans-serif';
      a.fillText(
        id === 11 ? 'ASOBIROOM STORE / 1月1日' : id === 33 || id === 53 ? '新春御神籤' : '謹呈  •  遊戯用',
        w / 2,
        135,
      );
      if (id === 11) {
        a.textAlign = 'left';
        for (let i = 0; i < 7; i++) {
          a.font = '25px monospace';
          a.fillText(['牛乳', 'おもち', 'みかん', 'お茶', 'おせち', 'お菓子', '消費税'][i], 44, 230 + i * 53);
          a.textAlign = 'right';
          a.fillText(['198', '348', '398', '128', '2980', '158', '421'][i], 510, 230 + i * 53);
          a.textAlign = 'left';
        }
        a.strokeStyle = '#6c655a';
        a.setLineDash([8, 5]);
        a.beginPath();
        a.moveTo(35, 630);
        a.lineTo(525, 630);
        a.stroke();
        a.setLineDash([]);
        a.font = 'bold 36px sans-serif';
        a.fillText('合計  ¥4,631', 44, 700);
        for (let i = 0; i < 66; i++) a.fillRect(75 + i * 6, 810, 2 + (i % 3), 71);
      } else if (id === 33 || id === 53) {
        a.fillStyle = '#a73d35';
        a.font = 'bold 130px serif';
        a.fillText(id === 33 ? '凶' : '大吉', w / 2, 340);
        a.fillStyle = '#595147';
        a.font = '27px serif';
        ['願望', '待人', '学業', '旅行', '健康'].forEach((v, i) => {
          a.fillText(v, w / 2, 450 + i * 68);
        });
      } else {
        a.strokeStyle = '#a6a096';
        a.lineWidth = 1.3;
        for (let i = 0; i < 13; i++) {
          a.beginPath();
          a.moveTo(45, 225 + i * 43);
          a.lineTo(515, 225 + i * 43);
          a.stroke();
        }
        a.fillStyle = '#a73d35';
        a.strokeStyle = '#a73d35';
        a.strokeRect(414, 806, 65, 65);
        a.font = '24px serif';
        a.fillText('見本', 446, 848);
      }
    },
    'document-' + id,
  );
  const geo = sheetGeo(w, h, 0.052, 16, 24),
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let y = p.getY(i);
    p.setZ(i, p.getZ(i) + 0.025 * Math.sin(y * 8) + 0.045 * Math.pow(Math.abs(y) / (h / 2), 4));
  }
  geo.computeVertexNormals();
  mesh(g, geo, new T.MeshStandardMaterial({ map: tx, side: T.DoubleSide, roughness: 0.87 }));
}
function modernCar(g) {
  const red = '#a82932',
    glass = '#27363d',
    black = '#262a29';
  const sections = [
    [-1.28, 0.18, 0.1, -0.12],
    [-1.12, 0.47, 0.16, -0.12],
    [-0.85, 0.57, 0.2, -0.1],
    [-0.45, 0.59, 0.25, -0.06],
    [0, 0.6, 0.29, -0.03],
    [0.48, 0.58, 0.23, -0.08],
    [0.9, 0.55, 0.17, -0.12],
    [1.19, 0.39, 0.13, -0.14],
    [1.3, 0.12, 0.06, -0.14],
  ];
  const v = [],
    ix = [],
    N = 32;
  for (let j = 0; j < sections.length; j++) {
    const [x, rz, ry, y] = sections[j];
    for (let i = 0; i <= N; i++) {
      let a = (i / N) * 6.283185;
      v.push(x, y + ry * Math.cos(a), rz * Math.sin(a));
      if (j && i) {
        let b = (j - 1) * (N + 1) + i - 1;
        ix.push(b, b + 1, b + N + 1, b + 1, b + N + 2, b + N + 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  mesh(
    g,
    geo,
    new T.MeshPhysicalMaterial({ color: red, metalness: 0.45, roughness: 0.25, clearcoat: 1, side: T.DoubleSide }),
  );
  const cabin = sculpt(g, 0.68, 0.31, 0.43, glass, (x, y, z) => 1 + 0.09 * x);
  cabin.position.set(-0.18, 0.2, 0);
  cabin.material.roughness = 0.21;
  cabin.material.metalness = 0.25;
  const roof = sculpt(g, 0.41, 0.075, 0.36, red, (x, y, z) => 1 + 0.05 * x, 0.45);
  roof.position.set(-0.23, 0.45, 0);
  for (let x of [-0.83, 0.81])
    for (let z of [-0.53, 0.53]) {
      let wheel = mesh(g, new T.TorusGeometry(0.235, 0.08, 16, 48), mat('#202325', 0, 0.88), x, -0.2, z);
      let hub = cyl(g, 0.173, 0.173, 0.105, '#879197', x, -0.2, z, 0.75);
      hub.rotation.x = Math.PI / 2;
      for (let i = 0; i < 5; i++) {
        const a = (i * 6.283) / 5,
          b = box(g, 0.035, 0.29, 0.025, '#c8cdd0', x, -0.2, z + Math.sign(z) * 0.06, 0.65);
        b.rotation.z = a;
      }
      let center = cyl(g, 0.06, 0.06, 0.12, '#51595e', x, -0.2, z, 0.5);
      center.rotation.x = Math.PI / 2;
    }
  for (let z of [-0.32, 0.32]) {
    const lamp = sculpt(g, 0.17, 0.045, 0.14, '#fff3d8', (x, y, z) => 1, 0.15);
    lamp.position.set(1.08, 0.01, z);
    const tail = sculpt(g, 0.06, 0.05, 0.2, '#e34939', (x, y, z) => 1, 0.2);
    tail.position.set(-1.17, 0.03, z);
  }
  for (let z of [-0.42, 0.42]) {
    let pipe = cyl(g, 0.05, 0.05, 0.12, '#8b9194', -1.14, -0.23, z, 0.85);
    pipe.rotation.z = Math.PI / 2;
  }
  g.rotation.y = -0.38;
  g.rotation.x = 0.12;
}
function jetModel(g) {
  const p = [
    [0, -1.75],
    [0.055, -1.72],
    [0.17, -1.54],
    [0.24, -1.2],
    [0.255, -0.7],
    [0.255, 0.7],
    [0.24, 1.06],
    [0.18, 1.39],
    [0.07, 1.65],
    [0, 1.75],
  ].map(([x, y]) => new T.Vector2(x, y));
  let body = mesh(
    g,
    new T.LatheGeometry(p, 48),
    new T.MeshPhysicalMaterial({ color: '#e9e9e1', roughness: 0.32, clearcoat: 0.65, metalness: 0.12 }),
  );
  body.rotation.z = Math.PI / 2;
  const wing = (side, tail = false) => {
    const sh = new T.Shape(),
      pts = tail
        ? [
            [-1.05, 0],
            [-0.8, 0],
            [-1.35, 0.64],
            [-1.57, 0.64],
          ]
        : [
            [-0.28, 0],
            [0.52, 0],
            [-0.72, 1.52],
            [-1.05, 1.52],
          ];
    pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y * side) : sh.moveTo(x, y * side)));
    sh.closePath();
    let o = mesh(
      g,
      new T.ExtrudeGeometry(sh, {
        depth: 0.055,
        bevelEnabled: true,
        bevelSize: 0.025,
        bevelThickness: 0.018,
        bevelSegments: 2,
      }),
      mat('#e5e6e1', 0.12, 0.37),
      0,
      -0.08,
      0,
    );
    o.rotation.x = Math.PI / 2;
  };
  for (let sign of [-1, 1]) {
    wing(sign);
    wing(sign, true);
    let e = mesh(
      g,
      new T.LatheGeometry(
        [
          [0.12, -0.24],
          [0.19, -0.19],
          [0.2, 0.16],
          [0.15, 0.28],
          [0.1, 0.28],
        ].map(([x, y]) => new T.Vector2(x, y)),
        40,
      ),
      mat('#d4d8d5', 0.45, 0.33),
      -0.73,
      -0.13,
      sign * 0.38,
    );
    e.rotation.z = Math.PI / 2;
    let fan = cyl(g, 0.115, 0.115, 0.025, '#353b3c', -0.45, -0.13, sign * 0.38, 0.35);
    fan.rotation.z = Math.PI / 2;
    for (let j = 0; j < 12; j++) {
      let a = (j * Math.PI * 2) / 12;
      const blade = box(
        g,
        0.022,
        0.1,
        0.02,
        '#9da2a0',
        -0.43,
        -0.13 + Math.cos(a) * 0.05,
        sign * 0.38 + Math.sin(a) * 0.05,
        0.6,
      );
      blade.rotation.x = a;
    }
    for (let j = 0; j < 11; j++) {
      const o = sculpt(g, 0.043, 0.054, 0.013, '#3a515c', () => 1, 0.1);
      o.position.set(-0.9 + j * 0.15, 0.04, sign * 0.244);
    }
  }
  let tail = form(
    g,
    [
      [-1.34, 0.13],
      [-0.93, 0.13],
      [-1.26, 0.79],
      [-1.48, 0.84],
    ],
    0.05,
    '#d9dcd7',
    0.025,
  );
  const cockpit = sculpt(g, 0.19, 0.069, 0.2, '#3a5059', () => 1, 0.15);
  cockpit.position.set(1.26, 0.11, 0);
  g.rotation.y = -0.4;
  g.rotation.x = 0.14;
}
function fossilModel(g) {
  const bone = '#e3d3b0';
  const slab = sculpt(g, 1.36, 0.23, 0.69, '#8e7760', (x, y, z) => 1 + 0.12 * Math.sin(5 * x + 8 * z));
  slab.position.y = -0.45;
  let pts = [];
  for (let i = 0; i < 17; i++) {
    let x = -1.1 + i * 0.13,
      y = 0.17 + 0.24 * Math.sin(i * 0.19);
    pts.push([x, y, 0]);
    const vertebra = ball(g, 0.075, bone, x, y, 0, [1.1, 0.8, 0.9]);
    if (i > 3 && i < 12)
      for (let side of [-1, 1])
        tube(
          g,
          [
            [x, y, 0],
            [x + 0.055, y - 0.15, side * 0.2],
            [x + 0.1, y - 0.29, side * 0.24],
            [x + 0.13, y - 0.32, side * 0.04],
          ],
          0.027,
          bone,
        );
  }
  tube(g, pts, 0.047, bone);
  const skull = sculpt(g, 0.31, 0.19, 0.17, bone, (x, y, z) => 1 + 0.11 * Math.sin(x * 8));
  skull.position.set(1.12, 0.52, 0);
  for (let sign of [-1, 1]) ball(g, 0.075, '#524838', 1.04, 0.55, sign * 0.15, [1, 0.8, 0.2]);
  tube(
    g,
    [
      [0.95, 0.45, 0.03],
      [1.36, 0.4, 0.03],
      [1.4, 0.49, 0.03],
    ],
    0.045,
    bone,
  );
  for (let i = 0; i < 6; i++) {
    let t = mesh(g, new T.ConeGeometry(0.023, 0.07, 7), mat(bone), 1.0 + i * 0.065, 0.4, 0.05);
    t.rotation.z = Math.PI;
  }
  for (let sign of [-1, 1]) {
    tube(
      g,
      [
        [0.12, 0.42, 0],
        [0.03, 0.03, sign * 0.14],
        [-0.2, -0.17, sign * 0.24],
        [0.1, -0.3, sign * 0.32],
      ],
      0.063,
      bone,
    );
    tube(
      g,
      [
        [0.52, 0.45, 0],
        [0.65, 0.25, sign * 0.13],
        [0.51, 0.15, sign * 0.18],
      ],
      0.032,
      bone,
    );
  }
  g.rotation.x = 0.35;
}

function pigBank(g) {
  const rose = '#f68c93',
    dark = '#7e3b4c';
  const body = sculpt(g, 0.83, 0.65, 0.62, '#ffa8ad', (x, y, z) => 1 + 0.045 * z - 0.03 * y);
  body.material.roughness = 0.24;
  const nose = sculpt(g, 0.31, 0.191, 0.147, rose, (_, y) => 1 - 0.08 * y);
  nose.position.set(0, -0.053, 0.613);
  for (const side of [-1, 1]) {
    const ear = loft(
      g,
      [
        [0.32, 0.125, 0.071],
        [0.43, 0.171, 0.1],
        [0.54, 0.154, 0.087],
        [0.74, 0.082, 0.05],
        [0.79, 0.018, 0.005],
      ],
      rose,
    );
    ear.position.set(side * 0.262, 0.03, 0.063);
    ear.rotation.z = -side * 0.226;
    const fold = sculpt(g, 0.089, 0.131, 0.027, '#ce6470', (_, y) => 1 - 0.26 * y);
    fold.rotation.z = ear.rotation.z;
    fold.position.set(side * 0.397, 0.602, 0.151);
    const eye = ball(g, 0.061, '#381f30', side * 0.311, 0.142, 0.586, [1, 1.18, 0.61]);
    eye.material.roughness = 0.18;
    ball(g, 0.017, '#fff6ec', side * 0.311 - 0.012, 0.169, 0.618);
    ball(g, 0.049, dark, side * 0.113, -0.053, 0.748, [0.82, 1.21, 0.39]);
    ball(g, 0.069, '#eb7d82', side * 0.47, -0.015, 0.544, [1.4, 0.65, 0.31]).rotation.y = side * 0.5;
    for (const back of [-1, 1]) {
      const leg = loft(
        g,
        [
          [-0.68, 0.118, 0.122],
          [-0.665, 0.138, 0.14],
          [-0.57, 0.147, 0.15],
          [-0.4, 0.132, 0.141],
          [-0.3, 0.082, 0.107],
        ],
        rose,
      );
      leg.position.set(side * 0.404, 0, back * 0.27);
      cyl(g, 0.121, 0.103, 0.042, '#a3495c', side * 0.403, -0.689, back * 0.27);
    }
  }
  const slot = rounded(g, 0.387, 0.074, 0.012, 0.033, dark, 0, 0.637, -0.1);
  slot.rotation.x = -1.41;
  const tail = Array.from({ length: 23 }, (_, i) => {
    const a = (i / 22) * Math.PI * 3;
    return [0.136 * Math.cos(a), 0.132 + 0.132 * Math.sin(a), -0.56 - 0.017 * i];
  });
  tube(g, tail, 0.034, rose);
  ball(g, 0.034, rose, ...tail.at(-1));
  g.rotation.set(0.16, -0.27, -0.03);
}

function dentures(g) {
  const gum = '#e98389';
  const row = Array.from({ length: 27 }, (_, i) => {
    const t = (i / 26 - 0.5) * 3.68;
    return [0.74 * Math.sin(t), 0.105 + 0.046 * Math.cos(t), 0.875 * Math.cos(t) - 0.25];
  });
  tube(g, row, 0.163, gum);
  for (const end of [row[0], row.at(-1)]) ball(g, 0.163, gum, ...end);
  for (let i = 0; i < 14; i++) {
    const t = (i - 6.5) * 0.27;
    const w = Math.abs(t) < 0.48 ? 0.198 : Math.abs(t) < 1.02 ? 0.181 : 0.21;
    const h = 0.221 + 0.089 * Math.cos(t) ** 2;
    const tooth = loft(
      g,
      [
        [-h, 0.34 * w, 0.06],
        [-h + 0.022, 0.47 * w, 0.091],
        [-h + 0.087, 0.51 * w, 0.111],
        [-0.046, 0.47 * w, 0.135],
        [0.04, 0.38 * w, 0.096],
        [0.06, 0.28 * w, 0.068],
      ],
      '#fff8e0',
      0,
      18,
    );
    tooth.position.set(0.783 * Math.sin(t), 0.102, 0.929 * Math.cos(t) - 0.25);
    tooth.rotation.y = t;
    tooth.material.roughness = 0.28;
    ball(g, 0.07, '#fff8e0', tooth.position.x, 0.117 - h, tooth.position.z, [1, 0.29, 0.87]);
  }
  g.rotation.set(-0.64, -0.21, 0.14);
}

function smartKey(g) {
  const black = '#212436',
    chrome = '#9aa6b3';
  const rim = rounded(g, 1.08, 1.85, 0.32, 0.245, chrome, 0, 0, 0, 0.75);
  rim.material.roughness = 0.22;
  rounded(g, 0.984, 1.73, 0.34, 0.214, black, 0, 0, 0.006);
  for (let i = -1; i <= 1; i++) {
    const z = 0.217,
      y = i * 0.452 + 0.09;
    rounded(g, 0.776, 0.398, 0.082, 0.103, '#3c3e49', 0, y, 0.158, 0.38);
    if (i >= 0) {
      rounded(g, 0.25, 0.174, 0.018, 0.026, '#fff2d4', 0, y - 0.047, z, 0.13);
      const start = i === 1 ? -0.096 : 0.014;
      const arc = Array.from({ length: 17 }, (_, j) => {
        const a = (j * Math.PI) / 16;
        return [start + 0.096 * (1 + Math.cos(a)), y + 0.029 + 0.118 * Math.sin(a), z];
      });
      tube(g, arc, 0.021, '#fff2d4');
      ball(g, 0.027, black, 0, y - 0.04, z + 0.023);
    } else {
      const vehicle = form(
        g,
        [
          [-0.2, -0.043],
          [-0.187, 0.016],
          [-0.113, 0.038],
          [-0.078, 0.096],
          [0.084, 0.096],
          [0.133, 0.04],
          [0.196, 0.013],
          [0.2, -0.043],
        ],
        0.008,
        '#fff2d4',
        0.006,
      );
      vehicle.position.set(0, y, z);
      for (const s of [-1, 1]) ball(g, 0.042, '#fff2d4', s * 0.126, y - 0.053, z, [1, 1, 0.4]);
    }
  }
  ball(g, 0.026, '#dc483a', 0, -0.664, 0.202);
  const loop = tor(g, 0.159, 0.037, chrome, 0, -0.918, 0, 0.77);
  loop.rotation.y = 0.54;
  const ring = tor(g, 0.29, 0.034, chrome, 0.067, -1.309, -0.02, 0.82);
  ring.rotation.y = -0.64;
  g.rotation.set(-0.09, 0.29, -0.32);
}

function marbledSteak(g) {
  const plate = rounded(g, 2.21, 1.54, 0.09, 0.132, '#29222c', 0, 0, -0.184, 0.32);
  plate.material.roughness = 0.28;
  rounded(g, 2.12, 1.45, 0.09, 0.106, '#755137', 0, 0, -0.13, 0.48);
  rounded(g, 2.06, 1.389, 0.092, 0.099, '#261c24', 0, 0, -0.11, 0.16);
  const contour = [
    [-0.92, -0.13],
    [-0.84, -0.328],
    [-0.61, -0.444],
    [-0.1, -0.514],
    [0.324, -0.471],
    [0.69, -0.322],
    [0.881, -0.13],
    [0.82, 0.143],
    [0.614, 0.295],
    [0.34, 0.324],
    [0.032, 0.244],
    [-0.403, 0.388],
    [-0.772, 0.362],
    [-0.908, 0.197],
  ];
  const steak = form(g, contour, 0.184, '#ffd4b6', 0.038);
  steak.position.z = 0.064;
  const cap = form(g, contour, 0.018, '#bd392c', 0.014);
  cap.position.z = 0.195;
  cap.scale.set(0.98, 0.97, 1);
  const art = texture(900, 490, (a, w, h) => {
    const rand = rng(693);
    const color = a.createLinearGradient(0, 0, w, h);
    color.addColorStop(0, '#ac1528');
    color.addColorStop(0.5, '#d44843');
    color.addColorStop(1, '#8d1123');
    a.fillStyle = color;
    a.fillRect(0, 0, w, h);
    a.lineCap = 'round';
    for (let i = 0; i < 120; i++) {
      const x = rand() * w,
        y = rand() * h;
      a.strokeStyle = i % 7 ? '#ffe0c3be' : '#fff1dd';
      a.lineWidth = rand() * 4.3 + 1;
      a.beginPath();
      a.moveTo(x, y);
      for (let j = 1; j <= 6; j++)
        a.lineTo(x + j * 14 + rand() * 11, y + Math.sin(x * 0.012 + j * 0.47) * 27 + j * 7 + rand() * 10);
      a.stroke();
    }
    for (let i = 0; i < 7; i++) {
      const x = i * 141 - 60;
      a.lineWidth = 6 + rand() * 9;
      a.strokeStyle = '#ffe2cc';
      a.beginPath();
      a.moveTo(x, -10);
      a.bezierCurveTo(x + 40, 45, x + 150, 170, x + 50, 370);
      a.lineTo(x + 170, h);
      a.stroke();
    }
    grain(a, w, h);
  });
  const uv = cap.geometry.attributes.uv;
  const pos = cap.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 0.99) / 1.94, (pos.getY(i) + 0.58) / 1.03);
  cap.material.map = art;
  cap.material.color.set('#fff7f0');
  cap.material.roughness = 0.47;
  for (let i = 0; i < 7; i++) {
    const a = i * 0.29 - 0.26,
      leaf = ball(
        g,
        0.125,
        i % 2 ? '#527b45' : '#72aa61',
        0.68 + 0.14 * Math.cos(a),
        0.4 + 0.14 * Math.sin(a),
        0.094,
        [1, 0.32, 0.16],
      );
    leaf.rotation.z = a;
  }
  g.rotation.set(-0.24, 0.12, -0.12);
}

function island(g) {
  const sand = sculpt(g, 1.095, 0.347, 0.908, '#efc278', (x, y, z) => 1 + 0.045 * Math.sin(z * 9 + x * 8));
  sand.position.y = -0.447;
  const sea = sculpt(g, 1.42, 0.214, 1.14, '#2696ae', (x, y, z) => 1 + 0.018 * Math.cos(x * 16 + z * 4));
  sea.position.y = -0.62;
  sea.material.metalness = 0.2;
  const surf = tor(g, 1.131, 0.025, '#bbf7ed', 0, -0.484, 0);
  surf.rotation.x = Math.PI / 2;
  surf.scale.y = 0.818;
  loft(
    g,
    Array.from({ length: 13 }, (_, j) => {
      const t = j / 12,
        r = 0.087 - 0.035 * t + (j % 2) * 0.011;
      return [1.37 * t - 0.2, r, r, -0.25 + 0.37 * t * t, 0.02];
    }),
    '#88522e',
    0,
    24,
  );
  for (let i = 0; i < 8; i++) {
    const geo = new T.PlaneGeometry(1, 1, 22, 6),
      p = geo.attributes.position;
    const a = i * 0.785,
      length = i % 2 ? 0.77 : 0.91;
    for (let j = 0; j < p.count; j++) {
      const t = p.getX(j) + 0.5,
        s = p.getY(j) * 2;
      const l = length * t;
      const side = Math.pow(Math.sin(t * Math.PI), 0.68) * s * 0.158 * (0.88 + 0.15 * Math.cos(60 * t));
      p.setXYZ(
        j,
        0.118 + l * Math.cos(a) - side * Math.sin(a),
        1.127 + (0.25 + 0.085 * (i % 2)) * Math.sin(Math.PI * t) - t * (i % 2 ? 0.17 : 0.38) - 0.062 * Math.abs(s),
        0.02 + l * Math.sin(a) + side * Math.cos(a),
      );
    }
    geo.computeVertexNormals();
    mesh(
      g,
      geo,
      new T.MeshStandardMaterial({ color: i % 2 ? '#3c873a' : '#7cb53d', side: T.DoubleSide, roughness: 0.63 }),
    );
  }
  for (let i = 0; i < 3; i++)
    ball(g, 0.099, '#663c2c', 0.122 + Math.cos(i * 2.09) * 0.11, 1.056 - i * 0.033, Math.sin(i * 2.09) * 0.11);
  for (let i = 0; i < 4; i++)
    ball(
      g,
      0.12 - i * 0.011,
      '#8e7a68',
      0.52 + i * 0.118,
      -0.234 - i * 0.046,
      -0.15 + 0.19 * (i % 2),
      [1, 0.71, 0.9],
    );
  g.rotation.x = 0.22;
}
function earth(g) {
  const world = texture(
    1024,
    512,
    (a, w, h) => {
      const r = rng(991);
      const ocean = a.createLinearGradient(0, 0, 0, h);
      for (const [at, c] of [
        [0, '#77cce9'],
        [0.23, '#0d5497'],
        [0.62, '#154c89'],
        [0.87, '#173368'],
        [1, '#a6dcf0'],
      ])
        ocean.addColorStop(at, c);
      a.fillStyle = ocean;
      a.fillRect(0, 0, w, h);
      // Original small globe, coastlines drawn in longitude and latitude.
      const land = [
        [
          [-168, 65],
          [-159, 71],
          [-116, 68],
          [-92, 73],
          [-96, 61],
          [-82, 57],
          [-80, 66],
          [-60, 53],
          [-67, 48],
          [-52, 47],
          [-74, 41],
          [-81, 32],
          [-80, 25],
          [-88, 30],
          [-96, 27],
          [-95, 18],
          [-87, 21],
          [-82, 10],
          [-77, 8],
          [-89, 14],
          [-102, 18],
          [-111, 26],
          [-116, 33],
          [-123, 39],
          [-125, 50],
          [-132, 54],
          [-142, 60],
          [-158, 57],
          [-142, 64],
        ],
        [
          [-81, 5],
          [-71, 12],
          [-62, 9],
          [-47, 1],
          [-35, -7],
          [-38, -16],
          [-46, -24],
          [-52, -33],
          [-62, -41],
          [-66, -54],
          [-74, -53],
          [-71, -33],
          [-75, -16],
          [-81, -5],
        ],
        [
          [-55, 60],
          [-63, 72],
          [-72, 79],
          [-42, 84],
          [-12, 80],
          [-26, 70],
          [-42, 62],
        ],
        [
          [-17, 16],
          [-9, 30],
          [2, 36],
          [10, 37],
          [19, 32],
          [29, 31],
          [37, 21],
          [44, 11],
          [51, 12],
          [48, 3],
          [41, -3],
          [37, -13],
          [40, -17],
          [32, -27],
          [22, -35],
          [15, -28],
          [11, -11],
          [13, 1],
          [8, 6],
          [-5, 5],
          [-14, 11],
        ],
        [
          [-9, 37],
          [-10, 43],
          [-1, 45],
          [-6, 49],
          [6, 54],
          [14, 56],
          [8, 58],
          [5, 64],
          [23, 71],
          [32, 70],
          [37, 66],
          [58, 70],
          [83, 72],
          [101, 77],
          [120, 73],
          [146, 72],
          [160, 68],
          [179, 65],
          [170, 61],
          [162, 60],
          [158, 51],
          [154, 57],
          [144, 58],
          [139, 54],
          [142, 49],
          [135, 43],
          [126, 39],
          [129, 36],
          [126, 34],
          [122, 39],
          [119, 35],
          [122, 30],
          [115, 23],
          [107, 21],
          [110, 12],
          [105, 9],
          [101, 15],
          [104, 4],
          [99, 9],
          [96, 18],
          [89, 22],
          [80, 13],
          [77, 7],
          [72, 18],
          [68, 23],
          [58, 24],
          [55, 17],
          [45, 13],
          [36, 29],
          [28, 39],
          [22, 38],
          [14, 44],
          [16, 38],
          [8, 44],
          [0, 38],
        ],
        [
          [112, -22],
          [119, -18],
          [129, -13],
          [137, -16],
          [142, -11],
          [149, -22],
          [154, -26],
          [150, -35],
          [141, -38],
          [132, -32],
          [115, -35],
        ],
        [
          [130, -1],
          [140, -2],
          [150, -5],
          [146, -9],
          [136, -5],
        ],
        [
          [95, 5],
          [105, 0],
          [118, -4],
          [124, 0],
          [120, 6],
          [112, 8],
          [105, -4],
          [119, -9],
          [107, -8],
        ],
        [
          [130, 31],
          [135, 34],
          [140, 36],
          [141, 40],
          [146, 43],
          [142, 45],
          [139, 41],
          [138, 37],
          [133, 36],
          [129, 34],
        ],
        [
          [-6, 50],
          [-5, 57],
          [1, 52],
        ],
        [
          [48, -14],
          [45, -26],
          [50, -19],
        ],
        [
          [120, 17],
          [124, 12],
          [126, 5],
          [122, 8],
        ],
        [
          [179, -37],
          [173, -43],
          [166, -47],
          [174, -39],
        ],
        [
          [-180, -71],
          [-100, -74],
          [-60, -66],
          [15, -72],
          [84, -66],
          [150, -72],
          [180, -72],
          [180, -90],
          [-180, -90],
        ],
      ];
      for (const shape of land) {
        a.beginPath();
        for (let i = 0; i < shape.length; i++) {
          const [x, y] = shape[i],
            [nx, ny] = shape[(i + 1) % shape.length];
          const steps = Math.ceil(Math.hypot(nx - x, ny - y) * 1.36);
          for (let j = 0; j < steps; j++) {
            const longitude = x + ((nx - x) * j) / steps + r() * 1.45 - 0.72;
            const latitude = y + ((ny - y) * j) / steps + r() * 1.15 - 0.575;
            a.lineTo(((longitude + 180) * w) / 360, ((90 - latitude) * h) / 180);
          }
        }
        a.closePath();
        a.strokeStyle = '#5ddac999';
        a.lineWidth = 4;
        a.stroke();
        const terrain = a.createLinearGradient(0, 0, 0, h);
        for (const [t, c] of [
          [0, '#ebf5e9'],
          [0.137, '#e4ece0'],
          [0.2, '#8d9f5f'],
          [0.317, '#4f8640'],
          [0.359, '#c9aa69'],
          [0.44, '#6d9947'],
          [0.5, '#3b8054'],
          [0.66, '#ba8c52'],
          [0.81, '#69a26d'],
          [0.85, '#fff'],
        ])
          terrain.addColorStop(t, c);
        a.fillStyle = terrain;
        a.fill();
      }
      for (let i = 0; i < 185; i++) {
        const x = r() * w,
          y = r() * h;
        for (let k = 0; k < 21; k++) {
          a.beginPath();
          a.ellipse(
            x + k * 2 + r() * 7,
            y + Math.sin(k * 0.16 + x * 0.07) * 9 + r() * 6,
            2 + r() * 5,
            1 + r() * 2.4,
            -0.24,
            0,
            Math.PI * 2,
          );
          a.fillStyle = 'rgba(255,255,255,' + (0.075 + 0.19 * r()) + ')';
          a.fill();
        }
      }
    },
    'prize-globe',
  );
  const globe = mesh(
    g,
    new T.SphereGeometry(0.89, 64, 40),
    new T.MeshStandardMaterial({ map: world, roughness: 0.47 }),
  );
  globe.geometry.rotateY(2.52);
  globe.geometry.rotateX(0.36);
  mesh(
    g,
    new T.SphereGeometry(0.915, 64, 40),
    new T.MeshBasicMaterial({
      color: '#68dfff',
      transparent: true,
      opacity: 0.35,
      side: T.BackSide,
      depthWrite: false,
    }),
  );
}

function stackCoins(g, count, ge, rad, depth, side, front, back) {
  const edge = new T.InstancedMesh(ge, side, count);
  const disk = new T.CircleGeometry(rad - 0.024, 96);
  const heads = new T.InstancedMesh(disk, front, count);
  const tails = new T.InstancedMesh(disk, back, count);
  const tmp = new T.Object3D(),
    mx = new T.Matrix4();
  const up = new T.Matrix4().makeTranslation(0, 0, depth / 2 + 0.002);
  const down = new T.Matrix4()
    .makeTranslation(0, 0, -depth / 2 - 0.002)
    .multiply(new T.Matrix4().makeRotationY(Math.PI));
  // Each coin has an actual profile, two faces, and its own thickness.
  for (let i = 0; i < count; i++) {
    const stack = i < 10 ? 0 : i < 17 ? 1 : 2;
    const layer = i - [0, 10, 17][stack];
    tmp.position.set(
      [-0.07, -0.76, 0.732][stack] + 0.01 * Math.sin(i),
      layer * (depth + 0.005),
      [-0.66, 0.591, 0.49][stack],
    );
    tmp.rotation.set(-Math.PI / 2, 0, i * 0.47);
    tmp.updateMatrix();
    edge.setMatrixAt(i, tmp.matrix);
    heads.setMatrixAt(i, mx.multiplyMatrices(tmp.matrix, up));
    tails.setMatrixAt(i, mx.multiplyMatrices(tmp.matrix, down));
  }
  g.add(edge, heads, tails);
  g.rotation.set(0.53, 0.07, 0);
}

export function model(item) {
  const g = new T.Group(),
    n = item.name,
    k = item.model;
  const paper = (bg = '#fff0d0', sub = 'ASOBIROOM') => print(g, 2, 1.3, 0.055, bg, n, sub);
  const gold = '#d9ad45',
    white = '#fff5e5',
    red = '#b93636',
    black = '#222b36';
  switch (k) {
    case 'empty':
      g.add(envelope());
      break;
    case 'envelope': {
      const bag = envelope(item.id === 80);
      if (item.id === 20) {
        bag.userData.flap.rotation.x = -3.22;
        for (const half of bag.userData.ribbon) half.visible = false;
        bag.rotation.set(-0.22, 0.13, 0.15);
      }
      g.add(bag);
      break;
    }
    case 'cash':
      cashModel(g, item);
      break;
    case 'coin':
    case 'coins':
      coinModel(g, item);
      break;
    case 'paper':
      detailedReceipt(g, item);
      break;
    case 'ticket':
    case 'postcard':
    case 'card':
    case 'gamebox':
      richerPaper(g, item);
      break;
    case 'portrait':
      print(g, 1.65, 2.05, 0.055, '#fff7e9', 'おじさん', '非売品', 'portrait');
      break;
    case 'acorn':
      acornModel(g);
      break;
    case 'tissue': {
      rounded(g, 1.72, 0.73, 1.03, 0.08, item.id === 58 ? '#bc9551' : '#a9c8d6');
      labelFace(g, 1.48, 0.55, item.id === 58 ? 'PREMIUM' : 'TISSUE', 'やわらかな肌ざわり', '#f4f0e5', 0, 0, 0.53);
      box(g, 0.67, 0.015, 0.18, black, 0, 0.37);
      const sh = new T.PlaneGeometry(0.76, 0.73, 16, 16),
        p = sh.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i);
        p.setZ(i, 0.07 * Math.sin(x * 20 + y * 12));
      }
      sh.computeVertexNormals();
      const m = new T.MeshStandardMaterial({ color: white, side: T.DoubleSide, roughness: 0.93 });
      mesh(g, sh, m, 0, 0.69, 0).rotation.x = -0.33;
      break;
    }
    case 'ring':
      tor(g, 0.72, 0.065, '#c18e46');
      break;
    case 'peel': {
      for (let i = 0; i < 5; i++) {
        const t = (i * 2 * Math.PI) / 5,
          v = [],
          uv = [],
          ix = [];
        for (let j = 0; j <= 22; j++) {
          let u = j / 22,
            r = 0.13 + u * 0.83,
            z = 0.24 * Math.sin(u * Math.PI) + 0.16 * u;
          for (let k = 0; k <= 12; k++) {
            let f = k / 12 - 0.5,
              a = t + f * 0.95 * Math.sin(u * Math.PI * 0.92);
            v.push(Math.cos(a) * r, Math.sin(a) * r, z + 0.045 * Math.cos(f * Math.PI));
            uv.push(k / 12, u);
            if (j && k) {
              let b = (j - 1) * 13 + k - 1;
              ix.push(b, b + 1, b + 13, b + 1, b + 14, b + 13);
            }
          }
        }
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
        geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
        geo.setIndex(ix);
        geo.computeVertexNormals();
        const m = new T.MeshStandardMaterial({ color: '#e18b28', side: T.DoubleSide, roughness: 0.85 });
        mesh(g, geo, m);
      }
      break;
    }
    case 'stick': {
      if (item.id === 32) {
        rounded(g, 0.29, 1.85, 0.065, 0.14, '#cba77a').rotation.z = 0.35;
        labelFace(g, 0.21, 0.47, '当たり', 'もう一本', '#d9b98c', 0, 0.1, 0.045).rotation.z = 0.35;
      } else {
        let o = loft(
          g,
          [
            [-0.94, 0.008, 0.008],
            [-0.7, 0.033, 0.033],
            [0.72, 0.034, 0.034],
            [0.94, 0.003, 0.003],
          ],
          '#cfae77',
        );
        o.rotation.z = 0.35;
      }
      break;
    }
    case 'stone':
      sculpt(
        g,
        0.91,
        0.57,
        0.67,
        '#898a83',
        (x, y, z) => 1 + 0.16 * Math.sin(5 * x + 2 * z) * Math.cos(4 * y) + 0.07 * Math.sin(14 * z + 9 * y),
      );
      break;
    case 'snack': {
      const can = new T.Group();
      can.rotation.z = 0.21;
      g.add(can);
      const ink = texture(
        1024,
        896,
        (a, w, h) => {
          a.fillStyle = '#ffbd23';
          a.fillRect(0, 0, w, h);
          a.translate(w / 2, 520);
          a.fillStyle = '#ffdc47';
          for (let i = 0; i < 26; i++) {
            a.rotate(Math.PI / 13);
            a.beginPath();
            a.moveTo(0, 0);
            a.lineTo(-57, 740);
            a.lineTo(57, 740);
            a.fill();
          }
          a.translate(-w / 2, -520);
          a.fillStyle = '#d63220';
          a.fillRect(0, 0, w, 345);
          a.fillRect(0, 780, w, 116);
          a.fillStyle = '#f58918';
          a.fillRect(0, 54, w, 12);
          a.fillRect(0, 358, w, 14);
          a.fillStyle = '#fff7d8';
          a.textAlign = 'center';
          a.font = '1000 88px sans-serif';
          a.fillText('コーン', w / 2, 196, 285);
          a.font = '1000 72px sans-serif';
          a.fillText('スナック', w / 2, 285, 294);
          a.save();
          a.translate(w / 2, 563);
          a.rotate(0.29);
          a.fillStyle = '#d67124';
          a.beginPath();
          a.ellipse(0, 0, 91, 154, 0, 0, 2 * Math.PI);
          a.fill();
          for (let i = -3; i <= 3; i++)
            for (let j = -2; j <= 2; j++) {
              if (i * i * 0.12 + j * j * 0.24 > 1.57) continue;
              a.fillStyle = '#fff884';
              a.beginPath();
              a.ellipse(j * 33, i * 37, 16, 19, 0, 0, Math.PI * 2);
              a.fill();
            }
          for (let side of [-1, 1]) {
            a.fillStyle = side > 0 ? '#45813e' : '#6caf4c';
            a.beginPath();
            a.moveTo(0, 165);
            a.quadraticCurveTo(side * 114, 100, side * 117, -28);
            a.quadraticCurveTo(0, 35, -side * 32, 134);
            a.fill();
          }
          a.restore();
          grain(a, w, h, 12);
        },
        'corn-can',
      );
      mesh(
        can,
        new T.CylinderGeometry(0.35, 0.35, 1.83, 48, 1, true, -Math.PI),
        new T.MeshStandardMaterial({ map: ink, roughness: 0.42 }),
      );
      for (const side of [-1, 1]) {
        cyl(can, 0.35, 0.35, 0.043, '#cebea7', 0, 0.929 * side, 0, 0.7);
        tor(can, 0.34, 0.019, '#d9d1bf', 0, 0.953 * side, 0, 0.69).rotation.x = Math.PI / 2;
        tor(can, 0.244, 0.007, '#bba988', 0, 0.951 * side, 0, 0.51).rotation.x = Math.PI / 2;
      }
      break;
    }
    case 'mochi': {
      loft(
        g,
        [
          [-0.34, 0.05, 0.04],
          [-0.31, 0.57, 0.49],
          [-0.23, 0.72, 0.6],
          [0.12, 0.72, 0.6],
          [0.27, 0.62, 0.53],
          [0.33, 0.26, 0.25],
          [0.34, 0.01, 0.01],
        ],
        '#fff2db',
      );
      break;
    }
    case 'dumpling': {
      const ge = new T.SphereGeometry(1, 64, 32),
        p = ge.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        const pleat = 0.055 * Math.cos(x * 39) * Math.max(0, y) ** 2;
        p.setXYZ(i, x * 0.91, y * 0.43 + pleat, z * 0.39 * (1 - 0.32 * Math.max(0, y)));
      }
      ge.computeVertexNormals();
      mesh(g, ge, mat('#e7c59c'));
      tube(
        g,
        Array.from({ length: 21 }, (_, i) => {
          let x = -0.86 + i * 0.086;
          return [x, 0.39 * Math.sqrt(Math.max(0, 1 - (x / 0.91) ** 2)) + 0.035 * Math.cos(i * Math.PI), 0.02];
        }),
        0.025,
        '#f5dbb6',
      );
      break;
    }
    case 'battery': {
      cyl(g, 0.33, 0.33, 1.62, '#24343d', 0, 0, 0, 0.55);
      cyl(g, 0.336, 0.336, 0.39, gold, 0, 0.6, 0, 0.65);
      cyl(g, 0.27, 0.27, 0.045, '#cbd2d0', 0, -0.83, 0, 0.85);
      cyl(g, 0.16, 0.16, 0.1, '#bdc3c7', 0, 0.86, 0, 0.85);
      const ink = texture(
        256,
        512,
        (a, w, h) => {
          a.fillStyle = '#24343d';
          a.fillRect(0, 0, w, h);
          a.fillStyle = '#ffd473';
          a.fillRect(0, 399, w, 12);
          a.textAlign = 'center';
          a.font = 'bold 156px sans-serif';
          a.fillText('+', w / 2, 128);
          a.fillStyle = '#fffade';
          a.font = 'bold 172px sans-serif';
          a.fillText('AA', w / 2, 295, 234);
          a.font = 'bold 68px sans-serif';
          a.fillText('1.5 V', w / 2, 380);
          a.fillStyle = '#ffd473';
          a.fillRect(74, 469, 108, 13);
        },
        'battery',
      );
      mesh(
        g,
        new T.CylinderGeometry(0.332, 0.332, 1.16, 36, 1, true, -0.9, 1.8),
        new T.MeshStandardMaterial({ map: ink, roughness: 0.39 }),
        0,
        -0.19,
      );
      break;
    }
    case 'sock': {
      cloth(
        g,
        [
          [0.38, -0.65, 0],
          [0.22, -0.64, 0],
          [0.02, -0.58, 0],
          [-0.18, -0.43, 0],
          [-0.24, -0.12, 0],
          [-0.23, 0.4, 0],
          [-0.23, 0.84, 0],
        ],
        [0.04, 0.29, 0.36, 0.32, 0.28, 0.27, 0.28],
        '#718398',
      );
      let cuff = loft(
        g,
        [
          [0.73, 0.27, 0.14, -0.23],
          [0.76, 0.29, 0.16, -0.23],
          [0.89, 0.29, 0.16, -0.23],
        ],
        '#d2d1c9',
      );
      for (let i = 0; i < 32; i++) {
        let t = (i * Math.PI) / 16;
        tube(
          g,
          [
            [-0.23 + Math.cos(t) * 0.29, 0.75, Math.sin(t) * 0.16],
            [-0.23 + Math.cos(t) * 0.29, 0.88, Math.sin(t) * 0.16],
          ],
          0.009,
          '#b8b9b5',
        );
      }
      break;
    }
    case 'pig':
      pigBank(g);
      break;
    case 'key': {
      if (item.id === 72) {
        smartKey(g);
        break;
      }
      tor(g, 0.32, 0.085, '#c5a34e', 0, 0.65, 0, 0.75);
      form(
        g,
        [
          [-0.09, 0.4],
          [0.09, 0.4],
          [0.09, -0.28],
          [0.27, -0.28],
          [0.27, -0.43],
          [0.12, -0.43],
          [0.12, -0.53],
          [0.25, -0.53],
          [0.25, -0.69],
          [-0.09, -0.69],
        ],
        0.095,
        '#c5a34e',
        0.025,
        0.75,
      );
      break;
    }
    case 'lobster':
      spinyLobster(g);
      break;
    case 'console': {
      rounded(g, 1.95, 0.98, 0.23, 0.11, '#25333d');
      rounded(g, 1.27, 0.85, 0.03, 0.05, '#16232c', 0, 0, 0.13);
      const tx = texture(600, 360, (a, w, h) => {
        a.fillStyle = '#273e58';
        a.fillRect(0, 0, w, h);
        a.fillStyle = '#a8c4d4';
        a.fillRect(0, 248, w, 112);
        a.fillStyle = '#e5c377';
        a.beginPath();
        a.arc(465, 82, 35, 0, 7);
        a.fill();
        a.fillStyle = '#fff';
        a.font = 'bold 34px sans-serif';
        a.fillText('NEW GAME', 42, 80);
      });
      faceBox(g, 1.13, 0.69, 0.012, tx, null, '#222', 0, 0, 0.153);
      for (let x of [-0.81, 0.81]) {
        rounded(g, 0.34, 0.94, 0.25, 0.12, x < 0 ? '#5ca9bc' : '#d76457', x, 0, 0);
        ball(g, 0.1, '#17232c', x, 0.19, 0.15, [1, 1, 0.4]);
        for (let j = 0; j < 4; j++) {
          let a = (j * Math.PI) / 2;
          ball(g, 0.036, '#29323a', x + Math.cos(a) * 0.075, -0.15 + Math.sin(a) * 0.075, 0.153, [1, 1, 0.6]);
        }
      }
      break;
    }
    case 'phone': {
      rounded(g, 0.96, 1.85, 0.13, 0.1, '#abb7c1', 0, 0, 0, 0.68);
      const screen = texture(480, 920, (a, w, h) => {
        let gr = a.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, '#14283c');
        gr.addColorStop(0.6, '#7295a6');
        gr.addColorStop(1, '#ccab9e');
        a.fillStyle = gr;
        a.fillRect(0, 0, w, h);
        a.fillStyle = 'white';
        a.textAlign = 'center';
        a.font = '60px sans-serif';
        a.fillText('01:01', w / 2, 210);
        a.font = '23px sans-serif';
        a.fillText('1月1日', w / 2, 270);
        for (let i = 0; i < 12; i++) {
          a.fillStyle = ['#f2cc84', '#80b5a6', '#8cb0d8', '#f1eee1'][i % 4];
          a.beginPath();
          a.roundRect(48 + (i % 4) * 108, 440 + Math.floor(i / 4) * 108, 62, 62, 14);
          a.fill();
        }
      });
      faceBox(g, 0.85, 1.68, 0.011, screen, null, '#202733', 0, 0, 0.075);
      rounded(g, 0.23, 0.055, 0.01, 0.025, '#15191e', 0, 0.77, 0.09);
      rounded(g, 0.43, 0.48, 0.09, 0.08, '#c8d1d4', -0.2, 0.57, -0.1, 0.55);
      for (let i = 0; i < 3; i++) {
        ball(g, 0.11, '#171f27', -0.31 + (i % 2) * 0.19, 0.7 - Math.floor(i / 2) * 0.2, -0.165, [1, 1, 0.3], 0.6);
        tor(g, 0.105, 0.015, '#bfc8d0', -0.31 + (i % 2) * 0.19, 0.7 - Math.floor(i / 2) * 0.2, -0.17, 0.65);
      }
      break;
    }
    case 'teeth':
      dentures(g);
      break;
    case 'beef':
      marbledSteak(g);
      break;
    case 'diamond': {
      const vs = [],
        faces = [],
        n = 12;
      for (let i = 0; i < n; i++) {
        let a = (i * Math.PI * 2) / n;
        vs.push(0.72 * Math.cos(a), 0, 0.72 * Math.sin(a));
        vs.push(0.43 * Math.cos(a + 0.13), 0.39, 0.43 * Math.sin(a + 0.13));
      }
      vs.push(0, -0.92, 0, 0, 0.39, 0);
      for (let i = 0; i < n; i++) {
        let a = 2 * i,
          b = 2 * ((i + 1) % n);
        faces.push(a, b, 2 * n, a, a + 1, b, a + 1, b + 1, b, a + 1, 2 * n + 1, b + 1);
      }
      const ge = new T.BufferGeometry();
      ge.setAttribute('position', new T.Float32BufferAttribute(vs, 3));
      ge.setIndex(faces);
      ge.computeVertexNormals();
      mesh(
        g,
        ge,
        new T.MeshPhysicalMaterial({
          color: '#c2effb',
          metalness: 0.18,
          roughness: 0.1,
          clearcoat: 1,
          flatShading: true,
          side: T.DoubleSide,
        }),
      );
      break;
    }
    case 'cat':
    case 'person':
      personModel(g, item, k === 'cat');
      break;
    case 'gold':
      goldBar(g);
      break;
    case 'car':
      modernCar(g);
      break;
    case 'plane':
      jetModel(g);
      break;
    case 'island':
      island(g);
      break;
    case 'fossil':
      fossilModel(g);
      break;
    case 'store': {
      box(g, 1.95, 1.26, 1.12, '#eae6d8');
      box(g, 2.03, 0.14, 1.2, '#e6e0d3', 0, 0.66);
      box(g, 2.01, 0.085, 1.16, '#3f9876', 0, 0.52);
      box(g, 2.01, 0.055, 1.16, '#d0a04d', 0, 0.44);
      for (let x of [-0.64, 0, 0.64]) {
        box(g, 0.56, 0.75, 0.035, '#7aadb5', x, -0.15, 0.575, 0.22);
        box(g, 0.04, 0.76, 0.065, '#dce2df', x - 0.29, -0.15, 0.6);
        for (let y of [-0.36, -0.12, 0.1]) {
          box(g, 0.49, 0.03, 0.02, '#f4ddaa', x, y, 0.604);
          for (let j = 0; j < 6; j++)
            box(g, 0.045, 0.1, 0.02, ['#d7b052', '#a4c9bd', '#da9690'][j % 3], x - 0.2 + j * 0.08, y + 0.06, 0.6);
        }
      }
      labelFace(g, 1.29, 0.25, 'CONVENIENCE', 'OPEN', '#f4f0e4', 0, 0.62, 0.626);
      g.rotation.set(0.11, -0.32, 0);
      box(g, 1.98, 0.12, 1.26, '#929391', 0, -0.69);
      break;
    }
    case 'machine': {
      const base = rounded(g, 1.65, 0.28, 1.12, 0.13, '#33434c', 0, -0.76, 0, 0.5);
      for (let i = 0; i < 3; i++) {
        let a = tor(g, 0.73 - i * 0.1, 0.065, '#a4c8d2', 0, 0.12, 0, 0.72);
        a.rotation.y = i * 0.45;
        let b = tor(g, 0.73 - i * 0.1, 0.019, '#84e3dc', 0, 0.12, 0.025, 0.28);
        b.rotation.y = i * 0.45;
      }
      for (let i = 0; i < 12; i++) {
        let a = (i * Math.PI) / 6;
        ball(g, 0.047, '#eac470', 0.73 * Math.cos(a), 0.12 + 0.73 * Math.sin(a), 0.045, [1, 1, 0.65], 0.35);
      }
      break;
    }
    case 'oil': {
      rounded(g, 1.95, 0.15, 1.28, 0.08, '#a8987a', 0, -0.8);
      for (let z of [-0.26, 0.26]) {
        tube(
          g,
          [
            [-0.49, -0.7, z],
            [-0.1, 0.43, z],
            [0.25, -0.7, z],
          ],
          0.047,
          '#41464a',
          0.5,
        );
        tube(
          g,
          [
            [-0.5, -0.7, z],
            [0.25, -0.7, z],
          ],
          0.047,
          '#41464a',
          0.5,
        );
        tube(
          g,
          [
            [-0.34, -0.24, z],
            [0.1, -0.24, z],
          ],
          0.032,
          '#606261',
          0.4,
        );
      }
      const arm = box(g, 1.63, 0.14, 0.3, '#62605b', 0.04, 0.49, 0, 0.55);
      arm.rotation.z = 0.16;
      let head = form(
        g,
        [
          [0.61, 0.53],
          [0.83, 0.68],
          [0.96, 0.54],
          [0.95, 0.15],
          [0.78, 0.08],
          [0.62, 0.28],
        ],
        0.24,
        '#555a5a',
        0.045,
        0.5,
      );
      tube(
        g,
        [
          [0.92, 0.4, 0.02],
          [0.92, -0.55, 0.02],
        ],
        0.015,
        '#343b3b',
        0.4,
      );
      cyl(g, 0.08, 0.08, 0.26, '#797f7c', 0.92, -0.66, 0, 0.7);
      break;
    }
    case 'potion': {
      const p = [
        [0, -0.82],
        [0.22, -0.82],
        [0.42, -0.72],
        [0.59, -0.38],
        [0.6, -0.12],
        [0.48, 0.23],
        [0.26, 0.44],
        [0.2, 0.55],
        [0.2, 0.75],
        [0.26, 0.78],
        [0.26, 0.86],
        [0.18, 0.88],
      ].map(([x, y]) => new T.Vector2(x, y));
      const o = mesh(
        g,
        new T.LatheGeometry(p, 64),
        new T.MeshPhysicalMaterial({
          color: '#4ec9ae',
          metalness: 0.13,
          roughness: 0.18,
          clearcoat: 1,
          transparent: true,
          opacity: 0.88,
          side: T.DoubleSide,
        }),
      );
      cyl(g, 0.2, 0.2, 0.19, '#b98f55', 0, 0.85);
      tor(g, 0.23, 0.026, '#d3af65', 0, 0.76, 0, 0.65).rotation.x = Math.PI / 2;
      labelFace(g, 0.73, 0.42, '不老不死', 'ELIXIR', '#e8dfbf', 0, -0.15, 0.613);
      break;
    }
    case 'earth':
      earth(g);
      break;
    case 'universe': {
      const r = rng(88),
        positions = [],
        cols = [];
      for (let i = 0; i < 4600; i++) {
        let rad = 0.04 + Math.pow(r(), 0.7) * 1.15,
          a = ((i % 4) * Math.PI) / 2 + rad * 5.5 + (r() - 0.5) * 0.7;
        positions.push(Math.cos(a) * rad, (r() - 0.5) * (0.18 + 0.08 * rad), Math.sin(a) * rad);
        let c = new T.Color(i % 7 === 0 ? '#f3d3a0' : i % 3 === 0 ? '#c1b4ff' : '#92b7df');
        cols.push(c.r, c.g, c.b);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
      const points = new T.Points(
        geo,
        new T.PointsMaterial({
          size: 0.034,
          vertexColors: true,
          transparent: true,
          opacity: 0.96,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
      points.rotation.x = 0.8;
      g.add(points);
      ball(g, 0.12, '#f4d1a1');
      break;
    }
    default:
      paper();
  }
  refineMaterials(g, item);
  const bounds = new T.Box3().setFromObject(g),
    size = bounds.getSize(new T.Vector3()),
    center = bounds.getCenter(new T.Vector3());
  g.position.sub(center);
  const wrap = new T.Group();
  wrap.add(g);
  g.scale.setScalar((k === 'cash' ? 3.25 : 2.65) / Math.max(size.x, size.y, size.z, 1));
  g.position.copy(center).multiplyScalar(-g.scale.x);
  wrap.userData.noteCount = g.userData.noteCount;
  wrap.userData.fanParts = g.children.filter((x) => x.userData.fan);
  if (['cash', 'coin', 'coins'].includes(k)) {
    wrap.traverse((o) => {
      if (o.isMesh) {
        o.frustumCulled = false;
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
  }
  return wrap;
}

// Original Japanese New Year interior, rendered to a static backdrop separately from rewards.
export function newYearRoom() {
  const sc = new T.Scene();
  sc.background = new T.Color('#c8bba3');
  const cam = new T.PerspectiveCamera(48, 1, 0.1, 60);
  cam.position.set(0, 2.42, 5.0);
  cam.lookAt(0, 1.28, -3.25);
  const tex = (kind) =>
    texture(
      512,
      512,
      (a, w, h) => {
        const rr = rng(kind === 'tatami' ? 87 : 19);
        a.fillStyle = kind === 'tatami' ? '#b2a477' : kind === 'wood' ? '#855c3e' : '#e8ddc6';
        a.fillRect(0, 0, w, h);
        if (kind === 'tatami') {
          for (let y = 0; y < h; y += 3) {
            a.strokeStyle = y % 9 ? '#d0c29a88' : '#635f4270';
            a.beginPath();
            a.moveTo(0, y);
            a.lineTo(w, y + 0.3);
            a.stroke();
          }
          for (let x = 0; x < w; x += 6) {
            a.strokeStyle = '#6e744233';
            a.beginPath();
            a.moveTo(x, 0);
            a.lineTo(x, h);
            a.stroke();
          }
        } else if (kind === 'wood') {
          for (let i = 0; i < 160; i++) {
            let y = rr() * h;
            a.strokeStyle = i % 2 ? '#b89a7144' : '#422b2440';
            a.beginPath();
            a.moveTo(0, y);
            for (let x = 0; x <= w; x += 16) a.lineTo(x, y + Math.sin(x * 0.021 + i) * (0.9 + rr() * 3));
            a.stroke();
          }
        } else {
          for (let i = 0; i < 400; i++) {
            a.fillStyle = '#a2947920';
            a.fillRect(rr() * w, rr() * h, 1 + rr() * 2, 1 + rr() * 5);
          }
        }
      },
      'room-' + kind,
    );
  const wood = tex('wood'),
    tatami = tex('tatami'),
    paper = tex('paper'),
    woodM = new T.MeshStandardMaterial({ map: wood, roughness: 0.68, bumpMap: wood, bumpScale: 0.015 }),
    tatamiM = new T.MeshStandardMaterial({ map: tatami, bumpMap: tatami, bumpScale: 0.012, roughness: 1 }),
    plaster = new T.MeshStandardMaterial({ map: paper, roughness: 0.95 });
  const b = (w, h, d, x, y, z, m = woodM) => mesh(sc, new T.BoxGeometry(w, h, d), m, x, y, z);
  const dark = mat('#493126'),
    edge = mat('#4f6149'),
    cream = mat('#d2c7af'),
    lacquer = mat('#5b2421', 0.18, 0.26);
  b(12, 0.2, 12, 0, -0.17, -2, dark);
  for (let x = -5; x < 6; x += 2)
    for (let z = -6; z < 5; z += 3) {
      b(1.97, 0.035, 2.96, x, -0.045, z, tatamiM);
      for (let zz of [-1.48, 1.48]) b(1.97, 0.04, 0.055, x, -0.019, z + zz, edge);
      for (let xx of [-0.98, 0.98]) b(0.05, 0.04, 2.96, x + xx, -0.018, z, edge);
    }
  b(12, 4.4, 0.2, 0, 2.2, -6.2, plaster);
  b(0.18, 4.4, 12, -6, 2.2, -0.2, plaster);
  b(0.18, 4.4, 12, 6, 2.2, -0.2, plaster);
  b(12, 0.15, 12, 0, 4.4, -0.2, plaster);
  for (let x of [-5.8, -2.1, 2.1, 5.8]) b(0.15, 4.4, 0.22, x, 2.2, -5.98, dark);
  for (let y of [0.12, 3.48, 4.28]) b(12, 0.16, 0.22, 0, y, -5.98, woodM);
  // Shoji, light through washi. Recessed panels and real timber lattice.
  const shoji = new T.MeshBasicMaterial({ map: paper, color: '#e5d7b4' });
  for (let panel = 0; panel < 4; panel++) {
    let x = -5.4 + panel * 1.15;
    b(1.1, 3.12, 0.055, x, 0.12 + 1.56, -5.91, shoji);
    for (let j = 0; j <= 4; j++) b(0.026, 3.12, 0.065, x - 0.55 + j * 0.275, 1.68, -5.85, woodM);
    for (let j = 0; j <= 8; j++) b(1.1, 0.034, 0.07, x, 0.12 + j * 0.39, -5.84, woodM);
    for (let xx of [-0.55, 0.55]) b(0.065, 3.16, 0.08, x + xx, 1.68, -5.8, woodM);
  }
  // Tokonoma with recessed shelf and ink-painted scroll.
  b(3.4, 0.21, 1.5, 3.7, 0.1, -5.22, woodM);
  b(3.4, 3.28, 0.04, 3.7, 1.87, -6.06, mat('#a69980'));
  b(0.13, 3.28, 1.15, 2.0, 1.87, -5.45, dark);
  const scroll = texture(
    400,
    950,
    (a, w, h) => {
      a.fillStyle = '#b5a383';
      a.fillRect(0, 0, w, h);
      a.fillStyle = '#f4ebd5';
      a.fillRect(32, 96, 336, 754);
      a.strokeStyle = '#a28f6d';
      a.lineWidth = 2;
      a.strokeRect(45, 110, 310, 725);
      a.fillStyle = '#2d3129';
      a.textAlign = 'center';
      a.font = 'bold 96px serif';
      a.fillText('謹', 200, 305);
      a.fillText('賀', 200, 438);
      a.fillText('新', 200, 571);
      a.fillText('年', 200, 704);
      a.fillStyle = '#a84733';
      a.fillRect(269, 733, 42, 40);
      grain(a, w, h, 55);
    },
    'room-scroll',
  );
  faceBox(sc, 0.82, 2.1, 0.022, scroll, null, '#a89a7a', 3.35, 2.38, -5.96);
  for (let y of [1.31, 3.45]) {
    let rod = cyl(sc, 0.04, 0.04, 1.01, '#503a28', 3.35, y, -5.92);
    rod.rotation.z = Math.PI / 2;
  }
  // Kagami mochi, lacquer stand, paper shide and orange.
  const mochi = new T.Group();
  sc.add(mochi);
  mochi.position.set(2.95, 0.25, -5.1);
  rounded(mochi, 0.8, 0.13, 0.71, 0.045, '#54322b', 0, 0.065, 0);
  rounded(mochi, 0.94, 0.09, 0.82, 0.035, '#7b3c2b', 0, 0.17, 0);
  const sheet = mesh(
    mochi,
    new T.PlaneGeometry(0.7, 0.64),
    new T.MeshStandardMaterial({ color: '#f6eddb', side: T.DoubleSide, roughness: 0.95 }),
    0,
    0.225,
    0,
  );
  sheet.rotation.x = -Math.PI / 2;
  let lower = sculpt(mochi, 0.365, 0.135, 0.33, '#f3ead9', (x, y, z) => 1 + 0.012 * Math.sin(x * 18 + z * 12));
  lower.position.y = 0.35;
  let upper = sculpt(mochi, 0.26, 0.12, 0.24, '#f6eee0', (x, y, z) => 1 + 0.014 * Math.sin(z * 14 + y * 10));
  upper.position.y = 0.54;
  let fruit = sculpt(
    mochi,
    0.14,
    0.12,
    0.135,
    '#da842d',
    (x, y, z) => 1 + 0.035 * Math.sin(31 * x) * Math.cos(24 * z),
  );
  fruit.position.y = 0.77;
  const leaf = form(
    mochi,
    [
      [0, 0],
      [0.22, 0.05],
      [0.32, 0.12],
      [0.15, 0.12],
      [0.02, 0.025],
    ],
    0.004,
    '#51623a',
    0.003,
  );
  leaf.position.set(0, 0.88, 0);
  leaf.rotation.x = -0.4;
  // Seasonal pine and red nandina in a ceramic vase.
  const vase = new T.Group();
  sc.add(vase);
  vase.position.set(3.95, 0.22, -5.15);
  const profile = [
    [0, 0],
    [0.16, 0.01],
    [0.27, 0.12],
    [0.29, 0.36],
    [0.22, 0.52],
    [0.1, 0.62],
    [0.11, 0.72],
    [0.14, 0.73],
    [0.13, 0.76],
  ].map(([x, y]) => new T.Vector2(x, y));
  mesh(
    vase,
    new T.LatheGeometry(profile, 40),
    new T.MeshPhysicalMaterial({ color: '#3d5352', roughness: 0.28, clearcoat: 0.65 }),
  );
  // Straight needles and berries are identical apart from their local transforms.
  const needles = new T.InstancedMesh(
    new T.CylinderGeometry(0.001, 0.008, 1, 10, 1, true),
    mat('#46603f'),
    6 * 7 * 4,
  );
  const berries = new T.InstancedMesh(new T.SphereGeometry(0.031, 16, 12), mat('#ab3f2c'), 3 * 7);
  vase.add(needles, berries);
  const needle = new T.Object3D(),
    direction = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  const rr = rng(189);
  let needleIndex = 0,
    berryIndex = 0;
  for (let i = 0; i < 6; i++) {
    const x = (rr() - 0.5) * 0.8,
      z = (rr() - 0.5) * 0.35,
      h = 0.85 + rr() * 0.62;
    tube(
      vase,
      [
        [0, 0.64, 0],
        [x * 0.6, h * 0.8, z],
        [x, h, z],
      ],
      0.018,
      '#65523a',
    );
    for (let j = 0; j < 7; j++) {
      const t = 0.65 + j * 0.055,
        xx = x * t,
        yy = 0.64 + (h - 0.64) * t,
        zz = z * t;
      for (let k = 0; k < 4; k++) {
        const ang = rr() * Math.PI * 2;
        direction.set(Math.cos(ang) * 0.12, 0.1 + rr() * 0.1, Math.sin(ang) * 0.12);
        needle.position.set(xx, yy, zz).addScaledVector(direction, 0.5);
        needle.scale.y = direction.length();
        needle.quaternion.setFromUnitVectors(up, direction.normalize());
        needle.updateMatrix();
        needles.setMatrixAt(needleIndex++, needle.matrix);
      }
      if (i % 2 === 0)
        berries.setMatrixAt(berryIndex++, new T.Matrix4().makeTranslation(xx + 0.02, yy + 0.05, zz));
    }
  }
  // Low table and kotatsu blanket with a woven indigo pattern.
  const quilt = texture(
    512,
    512,
    (a, w, h) => {
      a.fillStyle = '#59646a';
      a.fillRect(0, 0, w, h);
      a.strokeStyle = '#a4a6a0';
      a.lineWidth = 1;
      for (let i = -512; i < 1024; i += 42) {
        a.beginPath();
        a.moveTo(i, 0);
        a.lineTo(i + 512, 512);
        a.stroke();
        a.beginPath();
        a.moveTo(i, 0);
        a.lineTo(i - 512, 512);
        a.stroke();
      }
      grain(a, w, h, 88);
    },
    'room-quilt',
  );
  const clothGeo = new T.PlaneGeometry(4.9, 1.02, 48, 20),
    pp = clothGeo.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const x = pp.getX(i),
      y = pp.getY(i);
    pp.setZ(i, 0.12 * Math.cos(x * 15) * (1 - y * y * 0.35) + 0.08 * Math.sin(x * 8 + y * 3));
  }
  clothGeo.computeVertexNormals();
  const quiltMat = new T.MeshStandardMaterial({
    map: quilt,
    bumpMap: quilt,
    bumpScale: 0.022,
    roughness: 1,
    side: T.DoubleSide,
  });
  mesh(sc, clothGeo, quiltMat, 0, 0.54, -1.82);
  for (const side of [-1, 1]) {
    const sideGeo = new T.PlaneGeometry(2.5, 1.02, 24, 16),
      sp = sideGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) sp.setZ(i, 0.075 * Math.cos(sp.getX(i) * 15));
    sideGeo.computeVertexNormals();
    mesh(sc, sideGeo, quiltMat, side * 2.43, 0.54, -3.1).rotation.y = (side * Math.PI) / 2;
  }
  b(4.7, 0.17, 2.5, 0, 1.09, -3.1, woodM);
  // Lacquer osechi boxes, mandarins and tea to either side.
  for (let i = 0; i < 2; i++) b(0.88, 0.23, 0.75, -1.6, 1.3 + i * 0.24, -3.12, lacquer);
  b(0.92, 0.06, 0.79, -1.6, 1.7, -3.12, woodM);
  const bowl = new T.Group();
  sc.add(bowl);
  bowl.position.set(1.62, 1.2, -3.0);
  const bp = [
    [0, 0.01],
    [0.16, 0.01],
    [0.26, 0.05],
    [0.36, 0.17],
    [0.41, 0.25],
    [0.39, 0.26],
    [0.35, 0.2],
    [0.25, 0.09],
    [0.06, 0.06],
  ].map(([x, y]) => new T.Vector2(x, y));
  mesh(bowl, new T.LatheGeometry(bp, 48), lacquer);
  for (let i = 0; i < 4; i++) {
    let a = i * Math.PI * 0.67;
    const m = sculpt(bowl, 0.15, 0.13, 0.14, '#dc8b30', (x, y, z) => 1 + 0.025 * Math.sin(20 * x + 12 * z));
    m.position.set(Math.cos(a) * 0.17, 0.27 + (i === 3 ? 0.12 : 0), Math.sin(a) * 0.14);
  }
  sc.add(new T.HemisphereLight('#f6ead2', '#9d9378', 1.55));
  const sun = new T.DirectionalLight('#ffebc5', 2.1);
  sun.position.set(-5, 5, 1);
  sc.add(sun);
  const fill = new T.DirectionalLight('#d9d7cc', 0.65);
  fill.position.set(4, 3, 5);
  sc.add(fill);
  return { scene: sc, camera: cam };
}

export function dispose(g) {
  const materials = new Set(),
    textures = new Set(),
    geometries = new Set();
  g.traverse((o) => {
    if (o.isMesh || o.isPoints) {
      if (o.isInstancedMesh) o.dispose();
      geometries.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
    }
  });
  for (const m of materials) {
    if (m.map) textures.add(m.map);
    if (m.bumpMap) textures.add(m.bumpMap);
    m.dispose();
  }
  for (const t of textures) t.dispose();
  for (const geo of geometries) geo.dispose();
}
