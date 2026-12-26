// Reproducible, hand-directed material atlas. Paint in greyscale; each model
// supplies the albedo, ambient contact gradients and surface response.
import { rng, clamp } from '../../src/mini/feature/sim/base';
const R = rng(30342);
const n = 384,
  inset = 8,
  width = n - inset * 2;
const canvas = document.querySelector('canvas')!;
canvas.width = canvas.height = n * 4;
const c = canvas.getContext('2d', { willReadFrequently: true })!;
const grey = (g: number, a: number) => 'rgba(' + [g, g, g, a].join(',') + ')';
const PI = Math.PI;
function randomNoise(size: number) {
  const a = Array.from({ length: size * size }, () => R() - 0.5);
  const mod = (x: number) => (x + size * 4) % size;
  return (x: number, y: number) => {
    x *= size;
    y *= size;
    const u = Math.floor(x),
      v = Math.floor(y);
    const i = mod(u),
      j = mod(v) * size,
      k = mod(u + 1),
      l = mod(v + 1) * size;
    const dx = x - u,
      dy = y - v;
    return (1 - dy) * ((1 - dx) * a[j + i] + dx * a[j + k]) + dy * ((1 - dx) * a[l + i] + dx * a[l + k]);
  };
}
const noises = Array.from({ length: 7 }, (_, i) => randomNoise(2 ** (i + 1)));
const fb = (x: number, y: number) => noises.reduce((s, f, i) => s + (f(x, y) * 1.0) / (1 + i * 0.48), 0);
function drawPixels(tone: (x: number, y: number) => number) {
  const img = c.createImageData(width, width);
  for (let i = 0; i < width * width; i++) {
    const x = (i % width) / width,
      y = Math.floor(i / width) / width;
    const g = clamp(tone(x, y), 0, 255);
    img.data[i * 4] = g;
    img.data[i * 4 + 1] = g;
    img.data[i * 4 + 2] = g;
    img.data[i * 4 + 3] = 255;
  }
  c.putImageData(img, ox, oy);
}
function stroke(color: string, sw: number, pts: [number, number][], fill = false) {
  c.beginPath();
  c.strokeStyle = c.fillStyle = color;
  c.lineWidth = sw;
  for (const [x, y] of pts) c.lineTo(x, y);
  fill ? c.fill() : c.stroke();
}
function spot(x: number, y: number, rx: number, ry: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, PI * 2);
  c.fill();
}
const grain = (x: number, y: number) => {
  const t = y + 0.008 * Math.sin(x * PI * 2 + y * 24) + 0.02 * noises[0](x, y * 2);
  return 206 + fb(x * 0.6, t * 4) * 62 + Math.sin(t * 287 + noises[2](x, t * 2) * 10) * 10 + R() * 13;
};
let ox = 0,
  oy = 0;
for (let i = 0; i < 16; i++) {
  ox = (i % 4) * n + inset;
  oy = Math.floor(i / 4) * n + inset;
  c.save();
  c.translate(ox, oy);
  c.scale(width, width);
  c.rect(0, 0, 1, 1);
  c.clip();
  if (i === 0) drawPixels(() => 255);
  if (i === 1 || i === 2 || i === 3) {
    drawPixels((x, y) => grain(x, y) + (i === 3 ? fb(x * 1.4, y * 5) * 48 : 0));
    for (let k = 0; k < 280; k++) {
      const y = R(),
        start = R() * 1.4 - 0.3,
        len = 0.02 + R() * 0.42;
      const thickness = 0.0006 + R() * 0.003;
      const path: [number, number][] = [];
      for (let step = 0; step <= 12; step++) {
        const u = step / 12;
        path.push([start + len * u, y + Math.sin(u * 4 + y * 10) * 0.004 + R() * 0.002]);
      }
      stroke(grey(255, R() * 0.55), thickness, path);
      stroke(
        grey(40, R() * 0.31),
        thickness,
        path.map(([x, y]) => [x, y + thickness]),
      );
    }
    for (let k = 0; k < (i === 3 ? 32 : 4); k++) {
      c.save();
      c.translate(0.1 + R() * 0.8, 0.07 + R() * 0.86);
      c.rotate((R() - 0.5) * 0.25);
      const r = 0.028 + R() * 0.08;
      for (let j = 0; j < 7; j++) {
        const rx = r * (1 - j * 0.135);
        spot(0, 0, rx, rx * (i === 3 ? 0.31 : 0.23), grey(j % 2 ? 245 : 35, 0.2));
      }
      c.restore();
    }
    if (i === 2) {
      for (let x = 0; x < 4; x++) {
        const y = x * 0.25;
        stroke(grey(0, 0.5), 0.024, [
          [0, y],
          [1, y],
        ]);
        stroke(grey(64, 0.67), 0.012, [
          [0, y],
          [1, y],
        ]);
        stroke(grey(255, 0.78), 0.006, [
          [0, y + 0.014],
          [1, y + 0.014],
        ]);
      }
    }
  }
  if (i === 4) {
    drawPixels((x, y) => {
      const t = 2 * PI * (x * 8 + y * 1.7);
      return (
        196 +
        44 * Math.cos(t) +
        12 * Math.sin(2 * t) +
        15 * Math.sin(t * 8) +
        22 * Math.cos(y * 2 * PI) +
        R() * 14
      );
    });
  }
  if (i === 5 || i === 6 || i === 7) {
    drawPixels((x, y) => 209 + fb(x * 1.3, y * 1.3) * (i === 6 ? 83 : 56) + (R() - 0.35) * 35);
    for (let k = 0; k < 3800; k++) {
      const r = (R() ** 4 * 0.009 + 0.0013) * (i === 7 ? 0.45 : 1),
        x = R(),
        y = R();
      const a = 0.09 + R() * 0.28;
      spot(x, y + r * 0.36, r, r * 0.62, grey(255, a));
      spot(x, y, r, r * 0.66, grey(20, a));
    }
    if (i !== 7) {
      for (let k = 0; k < (i === 6 ? 21 : 7); k++) {
        let x = R(),
          y = R(),
          a = R() * 2 * PI;
        const p: [number, number][] = [[x, y]];
        for (let s = 0; s < 12; s++) {
          a += (R() - 0.5) * 1.7;
          x += Math.cos(a) * 0.023;
          y += Math.sin(a) * 0.023;
          p.push([x, y]);
        }
        stroke(
          grey(250, 0.48),
          0.005,
          p.map(([x, y]) => [x, y + 0.004]),
        );
        stroke(grey(20, 0.42), 0.004, p);
        stroke(grey(12, 0.44), 0.0019, p);
      }
    }
  }
  if (i === 8) {
    drawPixels((x, y) => 210 + 40 * Math.sin(y * PI) + fb(x * 5, y) * 18 + R() * 8);
    for (let k = 0; k < 69; k++) {
      const y = R(),
        x = R(),
        v = R() * 0.2;
      stroke(grey(33, 0.14), 0.002, [
        [x, y],
        [x + v, y + 0.007],
      ]);
    }
  }
  if (i === 9) {
    drawPixels((x, y) => 169 + Math.sin(x * PI) * 53 + fb(x, y * 2) * 31 + R() * 18);
    for (let side = -1; side <= 1; side += 2)
      for (let k = 0; k < 35; k++) {
        const y = k / 32 - 0.03;
        const x = 0.5 + side * 0.56;
        stroke(grey(54, 0.23), 0.014, [
          [0.5, y],
          [0.5 + side * 0.29, y - 0.033],
          [x, y - 0.075],
        ]);
        stroke(grey(255, 0.5), 0.007, [
          [0.5, y - 0.006],
          [x, y - 0.08],
        ]);
      }
    stroke(grey(48, 0.31), 0.047, [
      [0.5, 0],
      [0.5, 1],
    ]);
    stroke(grey(249, 0.9), 0.021, [
      [0.49, 0],
      [0.49, 1],
    ]);
  }
  if (i === 10) {
    drawPixels((x, y) => 208 + fb(x * 4, y * 2) * 63 + R() * 24);
    for (let y = 0; y < 14; y++)
      for (let j = 0; j < 60; j++) {
        const x = R(),
          v = y * 0.073 + R() * 0.1;
        c.save();
        c.translate(x, v);
        c.rotate(R() * PI);
        spot(0, 0, 0.044, 0.014, grey(69, 0.18));
        spot(0.005, -0.007, 0.035, 0.013, grey(250, 0.32));
        c.restore();
      }
  }
  if (i === 11) {
    drawPixels((x, y) => 179 + fb(x * 7, y) * 48 + R() * 22);
    for (let y = 0; y < 4; y++)
      for (let j = 0; j < 105; j++) {
        const x = j / 104,
          v = y * 0.25 + R() * 0.07,
          l = 0.27 + R() * 0.13;
        const dx = (R() - 0.5) * 0.065;
        stroke(grey(19, 0.55), 0.017, [
          [x, v],
          [x + dx, v + l],
        ]);
        stroke(grey(170 + 85 * R(), 0.9), 0.012, [
          [x, v],
          [x + dx, v + l - 0.012],
        ]);
        stroke(grey(255, 0.45), 0.003, [
          [x, v],
          [x + dx, v + l - 0.021],
        ]);
      }
  }
  if (i === 12) {
    drawPixels((x, y) => 219 + Math.cos(x * PI * 10) * 19 + Math.sin((x + y) * PI * 8) * 9 + R() * 15);
  }
  if (i === 13) {
    drawPixels((x, y) => 205 + fb(x, y) * 42 + R() * 20);
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 2; x++) {
        const dx = x * 0.5,
          dy = y * 0.5;
        c.save();
        c.translate(dx, dy);
        c.scale(0.5, 0.5);
        const p: [[number, number], ...[number, number][]] = [
          [0.04, 0.93],
          [0.04, 0.06],
          [0.93, 0.06],
          [0.93, 0.94],
          [0.26, 0.94],
          [0.26, 0.28],
          [0.71, 0.28],
          [0.71, 0.71],
          [0.48, 0.71],
          [0.48, 0.48],
        ];
        stroke(
          grey(245, 0.88),
          0.113,
          p.map(([x, y]) => [x, y + 0.03]),
        );
        stroke(grey(52, 0.69), 0.11, p);
        stroke(grey(20, 0.38), 0.04, p);
        c.restore();
      }
  }
  if (i === 14) {
    drawPixels((x, y) => 182 + fb(x * 0.5, y * 2) * 89 + Math.sin(27 * y + fb(x, y) * 8) * 28 + R() * 16);
  }
  if (i === 15) drawPixels((x, y) => 210 + fb(x, y) * 41 + R() * 12);
  c.restore();
  const img = c.getImageData(ox, oy, width, width);
  for (const dx of [-1, 0, 1])
    for (const dy of [-1, 0, 1]) {
      if (dx === 0 && dy === 0) continue;
      const a = dx === -1 ? width - inset : 0,
        b = dy === -1 ? width - inset : 0;
      c.putImageData(img, ox + dx * width, oy + dy * width, a, b, dx ? inset : width, dy ? inset : width);
    }
}
document.body.dataset.ready = 'true';
