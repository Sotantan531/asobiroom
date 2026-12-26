import { columns, rows, tileW, tileH } from './atlas.js';
import { radius, tilt, visible } from './transport.js';

// CPU fallback. The soft atlas gives a short vertical shutter exposure at
// reduced resolution. Overscan is isolated per face to prevent symbol bleed.
export function blur(sheet) {
  const tape = document.createElement('canvas'),
    w = tileW / 2,
    h = tileH / 4;
  tape.width = columns * w;
  tape.height = rows * h;
  const g = tape.getContext('2d');
  g.globalCompositeOperation = 'lighter';
  for (let row = 0; row < rows; row++) {
    g.save();
    g.beginPath();
    g.rect(0, row * h, tape.width, h);
    g.clip();
    for (let i = -6; i <= 6; i++) {
      g.globalAlpha = (7 - Math.abs(i)) / 49;
      g.drawImage(sheet, 0, row * tileH, sheet.width, tileH, 0, row * h + i, tape.width, h);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-in';
    const fringe = g.createLinearGradient(0, row * h, 0, (row + 1) * h);
    for (const [t, c] of [
      [0, '#0000'],
      [0.055, '#000'],
      [0.945, '#000'],
      [1, '#0000'],
    ])
      fringe.addColorStop(t, c);
    g.fillStyle = fringe;
    g.fillRect(0, row * h, tape.width, h);
    g.restore();
  }
  return tape;
}
export function raster(canvas, atlas, soft, source) {
  const ctx = canvas.getContext('2d', { alpha: false });

  let pitch = 1;
  function paint() {
    const h = canvas.height,
      w = canvas.width;
    ctx.fillStyle = '#fff8e2';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3; i++) {
      const x0 = Math.round((i * w) / 3),
        x1 = Math.round(((i + 1) * w) / 3),
        moving = source.smear[i] > 0.33;
      const sheet = moving ? soft : atlas,
        unitW = sheet.width / columns,
        unitH = sheet.height / rows;
      const steps = moving ? 6 : 12;
      for (let j = -2; j <= 2; j++) {
        const id = source.cells[i * visible + 2 + j];
        const u = (id % columns) * unitW,
          v = Math.floor(id / columns) * unitH;
        const from = (source.shift[i] + j - 0.5) * pitch;
        if (from >= tilt || from + pitch <= -tilt) continue;
        let top = Math.round(h * 0.5 * (1 + radius * Math.sin(from)));
        for (let k = 1; k <= steps; k++) {
          const angle = from + (pitch * k) / steps;
          const y = Math.round(h * 0.5 * (1 + radius * Math.sin(angle)));
          if (y > top && y > 0 && top < h)
            ctx.drawImage(sheet, u, v + ((k - 1) * unitH) / steps, unitW, unitH / steps, x0, top, x1 - x0, y - top);
          top = y;
        }
      }
    }
  }
  return {
    paint,
    size(w, h, p) {
      canvas.width = w;
      canvas.height = h;
      pitch = p;
    },
  };
}
