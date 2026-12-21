import { discAxis, section } from './lens.js?v=1';
import { spot, smooth, half } from './motion.js?v=20261220';
const tau = Math.PI * 2;
function star(a, x, y, r, tilt = 0) {
  a.save();
  a.translate(x, y);
  a.rotate(tilt);
  a.beginPath();
  a.moveTo(0, -r);
  a.quadraticCurveTo(0, 0, r, 0);
  a.quadraticCurveTo(0, 0, 0, r);
  a.quadraticCurveTo(0, 0, -r, 0);
  a.quadraticCurveTo(0, 0, 0, -r);
  a.fill();
  a.restore();
}
export function highlights(canvas) {
  const a = canvas.getContext('2d');
  let width, height;
  return function draw(view, ui, seq, t, finish) {
    const { w, h, xy, s, scale } = view;
    if (w !== width || h !== height) {
      width = w;
      height = h;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      a.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    a.clearRect(0, 0, w, h);
    function ring(i, r, stroke, color, y = 0, fill) {
      const [x, z] = spot(i);
      const disc = section(view, discAxis(view, x, z, y), 0, r);
      a.beginPath();
      a.ellipse(disc.x, disc.y, disc.major, disc.minor, disc.angle, 0, tau);
      if (fill) {
        a.fillStyle = fill;
        a.fill();
      }
      a.strokeStyle = color;
      a.lineWidth = stroke;
      a.stroke();
    }
    if (ui.last >= 0 && !seq) {
      // A lacquered gold button is legible on either face.
      ring(ui.last, 0.085, 1.3, '#603500', 2 * half, '#ffcd62');
    }
    if (ui.hints)
      for (const i of ui.legal) {
        if (i === ui.target) continue;
        ring(i, 0.148, Math.max(1.2, scale * 0.026), '#ffde89', 0, '#08291f77');
        ring(i, 0.048, 1, '#fff6cd', 0, '#ffe48c');
      }
    if (ui.target >= 0) {
      const [x, z] = spot(ui.target),
        r = 0.455;
      const valid = ui.legal.includes(ui.target);
      a.beginPath();
      for (const [u, v] of [
        [-r, -r],
        [r, -r],
        [r, r],
        [-r, r],
      ])
        a.lineTo(...xy(x + u, z + v));
      a.closePath();
      a.lineWidth = 2.3;
      a.fillStyle = valid ? '#ffe19940' : '#cbebe51e';
      a.fill();
      a.strokeStyle = valid ? '#ffde87' : '#fff';
      a.stroke();
      if (valid) {
        ring(ui.target, 0.373, 1.4, '#ffe7a6', 0.08, ui.side === 1 ? '#0d171ac0' : '#fff9eee6');
        if (ui.hints) for (const i of ui.captured) ring(i, 0.36, 2, '#f4a52e', 2 * half);
      }
    }
    if (seq && !seq.reduced) {
      const u = (t - seq.drop) / 260;
      if (u >= 0 && u < 1) {
        a.globalAlpha = 1 - u;
        ring(seq.i, 0.39 + 0.56 * (1 - (1 - u) ** 2), 2.3, '#ffdd82');
        ring(seq.i, 0.39 + 0.4 * u, 1.4, '#fff7cb');
        a.globalAlpha = 1;
      }
      for (const beat of seq.landings) {
        const land = (t - beat.at) / 190;
        for (const { j, start, dx, dz } of beat.items) {
          const wave = (t - start) / 250;
          if (wave >= 0 && wave < 1) {
            const [x, z] = spot(j);
            a.globalAlpha = 0.74 * Math.sin(Math.PI * wave);
            const v = 1 - smooth(wave);
            a.beginPath();
            a.moveTo(...xy(x - dx * (0.76 * v + 0.22), z - dz * (0.76 * v + 0.22)));
            a.lineTo(...xy(x - dx * 0.44 * v, z - dz * 0.44 * v));
            a.strokeStyle = '#ffe6a3';
            a.lineWidth = scale * 0.053;
            a.lineCap = 'round';
            a.stroke();
          }
          if (land >= 0 && land < 1) {
            a.globalAlpha = 1 - land;
            ring(j, 0.413 + 0.205 * land, 2, '#ffdf80', 0.09);
            if (seq.accent) {
              const [x, y] = xy(...spot(j), 0.18);
              for (let k = 0; k < 4; k++) {
                const r = scale * (0.37 + 0.35 * land),
                  theta = k * 1.57 + j;
                a.fillStyle = '#fff6af';
                star(a, x + Math.cos(theta) * r, y + s * Math.sin(theta) * r, scale * 0.12 * (1 - land), land);
              }
            }
          }
        }
      }
      a.globalAlpha = 1;
      if (seq.corner && t > seq.drop) {
        const v = (t - seq.drop) / (seq.duration - seq.drop);
        const [x, y] = xy(...spot(seq.i), 0.25);
        a.globalAlpha = Math.max(0, 1 - v);
        a.fillStyle = '#fff2a8';
        for (let k = 0; k < 16; k++) {
          const theta = k * 0.3927,
            r = (0.48 + (k % 3) * 0.25 + v * 0.85) * scale;
          star(a, x + Math.cos(theta) * r, y + s * Math.sin(theta) * r, scale * 0.137, v);
        }
        a.globalAlpha = 1;
      }
    }
    if (finish && finish < 1) {
      const p = smooth(finish);
      a.globalAlpha = Math.sin(finish * Math.PI);
      for (let i = 0; i < 40; i++) {
        const angle = (i * tau) / 40,
          cos = Math.cos(angle),
          sin = Math.sin(angle);
        const size = (4.03 + p * 0.62) / Math.max(Math.abs(cos), Math.abs(sin));
        const [x, y] = xy(cos * size, sin * size, 0.15);
        a.fillStyle = i % 2 ? '#fff9cc' : '#ffb635';
        star(a, x, y, scale * (0.064 + 0.09 * Math.sin(angle * 6 + 4 * p) ** 2), p * 2);
      }
      a.globalAlpha = 1;
    }
  };
}
