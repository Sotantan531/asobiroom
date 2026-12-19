import { base } from './rules.js?v=20261220';
import { name } from './notation.js?v=20261220';

export const row = 1.095;
export const point = (i) => [(i % 9) - 4, (Math.floor(i / 9) - 4) * row];
export const radius = 4.84;
export const outline = [
  [0, -0.491],
  [0.337, -0.324],
  [0.409, 0.479],
  [-0.409, 0.479],
  [-0.337, -0.324],
];
export const dimensions = { K: 1, R: 0.978, B: 0.965, G: 0.938, S: 0.922, N: 0.887, L: 0.863, P: 0.827 };
export const thickness = 0.119,
  taper = 0.062;
export const seat = -Math.atan(taper);
export const half = thickness * Math.cos(seat);
export const faces = ['', 'O', 'K', 'R', 'B', 'G', 'S', 'N', 'L', 'P', '+R', '+B', '+S', '+N', '+L', '+P'];
export const front = (p) => (p.t === 'K' && p.s === 1 ? 'O' : base(p.t));
export function uvIndex(code) {
  return Math.max(0, faces.indexOf(code));
}
export function surface(width, height, fn) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  fn(c.getContext('2d', { willReadFrequently: true }), width, height);
  return c;
}
// Maple end grain, sampled at the output resolution. The fine longitudinal
// fibres remain continuous across the lacquer lines and the star points.
function grain(a, w, h, seed, chip) {
  const g = a.createImageData(w, h),
    data = g.data;
  const streak = new Float32Array(4096),
    phase = seed * 0.001;
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return seed / 2147483648;
  }
  for (let i = 0; i < streak.length; i++) {
    streak[i] = (noise() + Math.sin(i * 0.042)) * (chip ? 2.9 : 3.9) + Math.sin(i * 0.189) * 1.67;
  }
  let i = 0;
  for (let y = 0; y < h; y++) {
    const v = y / h - 0.5;
    const curl = 8 * Math.sin(v * 2 + phase);
    const flare = (chip ? 10 : 6) * v;
    let j = 0;
    for (let x = 0; x < w; x++) {
      if (x % 20 === 0) j = Math.sin(x * 0.014 - v * 5.5);
      const t = x + v * (x * 0.005 + 3) + curl * 0.08 + j * (chip ? 0.42 : 1.35);
      const f = streak[(t + 32) & 4095] + noise() * (chip ? 1.5 : 2.6) - flare;
      data[i++] = (chip ? 248 : 225) + f;
      data[i++] = (chip ? 202 : 167) + 1.16 * f;
      data[i++] = (chip ? 122 : 91) + f * 1.3;
      data[i++] = 255;
    }
  }
  a.putImageData(g, 0, 0);
}
export function makeBoard(a, w, h) {
  grain(a, w, h, 326, false);
  const grainshade = a.createLinearGradient(0, 0, w, h);
  for (const [t, c] of [
    [0, '#fff9b84d'],
    [0.45, '#fff1ba1f'],
    [1, '#6e230934'],
  ])
    grainshade.addColorStop(t, c);
  a.fillStyle = grainshade;
  a.fillRect(0, 0, w, h);
  a.save();
  a.translate(w / 2, h / 2);
  a.scale(w / (2 * radius), h / (2 * radius));
  a.strokeStyle = '#3a210e';
  a.lineWidth = 0.021;
  a.beginPath();
  for (let k = -4.5; k <= 4.5; k++) {
    a.moveTo(k, -4.5);
    a.lineTo(k, 4.5);
    a.moveTo(-4.5, k);
    a.lineTo(4.5, k);
  }
  a.stroke();
  a.lineWidth = 0.028;
  a.strokeRect(-4.5, -4.5, 9, 9);
  a.fillStyle = '#231709';
  for (const x of [-1.5, 1.5])
    for (const z of [-1.5, 1.5]) {
      a.beginPath();
      a.arc(x, z, 0.057, 0, Math.PI * 2);
      a.fill();
    }
  a.restore();
}
export const typeface =
  '"YuMincho","Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP","Noto Sans CJK JP",serif';
export function atlas(single) {
  // Four by four tiles with a padded gutter for mipmapping.
  return surface(1024, 1152, (a) => {
    const paper = surface(256, 288, (p, w, h) => grain(p, w, h, 180, true));
    for (let i = 0; i < faces.length; i++) {
      a.save();
      a.translate((i % 4) * 256, Math.floor(i / 4) * 288);
      const t = faces[i];
      a.drawImage(paper, 0, 0);
      if (t) {
        const word = t === 'O' ? name('K', 1, single) : name(t, -1, single);
        const promoted = t.startsWith('+');
        a.translate(128, word.length === 1 ? 155 : 161);
        a.fillStyle = promoted ? '#9e1a12' : '#211208';
        a.strokeStyle = promoted ? '#ae1c14' : '#26150b';
        a.lineWidth = 1.86;
        a.textAlign = 'center';
        a.textBaseline = 'middle';
        a.scale(word.length === 1 ? 1 : 1.095, 1);
        for (let j = 0; j < word.length; j++) {
          const large = word.length === 1;
          a.font = '900 ' + (large ? 167 : j === 0 ? 112 : 103) + 'px ' + typeface;
          const y = large ? 0 : (j - 0.5) * 111;
          a.fillText(word[j], 0, y);
          a.strokeText(word[j], 0, y);
        }
      }
      a.restore();
    }
  });
}
