import { TAU, smooth, vec, sequence } from './engine.js?v=20261220';
import { flightAt } from './flight.js?v=20261220';

// Only marks events that already happened. No impact point is computed or
// displayed by this layer while the player is aiming.
export function makeInk(canvas, quiet) {
  const c = canvas.getContext('2d');
  let w = 0,
    h = 0,
    dirty = false;
  const v = vec(),
    random = sequence(3001);
  const leaf = Array.from({ length: 49 }, (_, i) => [
    random() * TAU,
    0.3 + random() * 0.9,
    1 + random() * 3.5,
    random() * 0.1,
    i % 3,
  ]);
  const etch = Array.from({ length: 96 }, () => 0.956 + random() * 0.087);
  const wash = ['#f7d378', '#fff9da', '#de5e32'];
  function resize(width, height) {
    const dpr = Math.min(1.7, window.devicePixelRatio || 1);
    w = width;
    h = height;
    canvas.width = Math.ceil(w * dpr);
    canvas.height = Math.ceil(h * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    dirty = false;
  }
  function point(p, camera) {
    v.set(p.x, p.y, p.z).project(camera);
    return [(v.x + 1) * w * 0.5, (1 - v.y) * h * 0.5, v.z];
  }
  function stroke(r, opacity, end, width, color, start = -0.6) {
    c.globalAlpha = opacity;
    c.fillStyle = color;
    c.beginPath();
    const n = Math.min(94, Math.round(94 * end));
    for (let k = 0; k <= 2 * n; k++) {
      const j = k <= n ? k : 2 * n - k;
      const a = start + (j * TAU) / 96,
        half = width * (1 - j / 98);
      const d = r + etch[j] * width * 0.56 + (k <= n ? half * etch[j] : -half * etch[j]);
      c.lineTo(d * Math.cos(a), d * Math.sin(a));
    }
    c.fill();
  }
  function draw(camera, state, age, flight, impact) {
    if (dirty) c.clearRect(0, 0, w, h);
    dirty = false;
    if (quiet || !flight) return;
    const span = Math.min(w, h);
    if (state === 'flight' && !flight.early) {
      const t = flight.age;
      const strength = flight.clean ? 1 : 0.34;
      if (t < 0.19) {
        const flash = 1 - smooth(t / 0.19);
        c.save();
        c.translate(w * 0.5, h * 0.5);
        stroke(
          span * (0.044 + 0.41 * (1 - flash)),
          flash * 0.85 * strength,
          1,
          4,
          flight.clean ? '#ffe08a' : '#fffae7',
        );
        c.restore();
        dirty = true;
      }
      const fade = Math.min(smooth(t / 0.14), smooth((flight.shot.time - t) / 0.06));
      if (!fade) return;
      c.save();
      c.lineCap = 'round';
      // Sample already-flown metres behind the nock for the two slipstreams.
      for (const s of [-1, 1]) {
        const points = [];
        for (let j = 0; j < 10; j++) {
          const k = t - (0.89 + j * 0.14) / flight.shot.speed;
          if (k < 0) break;
          const p = flightAt(flight.shot, k);
          p.x += s * (0.024 + Math.sin(k * 54) * 0.009);
          p.y += Math.cos(k * 52) * 0.015;
          const q = point(p, camera);
          if (Math.abs(q[2]) > 1) break;
          points.push(q);
        }
        for (let i = 1; i < points.length; i++) {
          c.globalAlpha = strength * fade * (1 - i / points.length);
          c.strokeStyle = i % 2 ? '#ffe6a3' : '#fffbed';
          c.lineWidth = 1.35;
          c.beginPath();
          c.moveTo(points[i - 1][0], points[i - 1][1]);
          c.lineTo(points[i][0], points[i][1]);
          c.stroke();
        }
      }
      c.restore();
      dirty = true;
    } else if (state === 'aftermath' && impact && age < 0.55) {
      const [x, y] = point(impact, camera),
        hit = flight.verdict.hit;
      const rare = hit && (flight.clean || ['gold', 'fan'].includes(flight.verdict.target));
      const s = Math.min(1.5, span / 545),
        t = age;
      c.save();
      c.translate(x, y);
      if (hit) {
        const u = smooth(t / 0.535);
        stroke(
          (0.092 + 0.292 * Math.sqrt(u)) * span,
          (1 - u) * 0.85,
          Math.min(1, 0.2 + u * 4),
          s * (rare ? 6 : 3),
          '#fff9dc',
          -2.1,
        );
        if (rare)
          stroke(
            (0.07 + 0.272 * Math.sqrt(u)) * span,
            (1 - u) * 0.9,
            Math.min(1, 0.55 + u * 2),
            s * 3.25,
            '#edaf31',
          );
      }
      for (let i = 0; i < (rare ? leaf.length : hit ? 26 : 12); i++) {
        const [a, speed, size, delay, color] = leaf[i],
          q = (t - delay) / 0.46;
        if (q <= 0 || q >= 1) continue;
        const r = (hit ? 0.38 : 0.16) * span * speed * (1 - (1 - q) ** 3);
        c.globalAlpha = 1 - q * q;
        c.fillStyle = hit ? wash[color] : '#d8b789';
        c.save();
        c.translate(Math.cos(a) * r, Math.sin(a) * r + q * q * span * 0.134);
        c.rotate(a + q * 3);
        c.fillRect(-s * size, -0.43 * size * s, s * size * (2.6 - q), s * size * 0.87);
        c.restore();
      }
      c.restore();
      dirty = true;
    }
  }
  return { resize, draw };
}
