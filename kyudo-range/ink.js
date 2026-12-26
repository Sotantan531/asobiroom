import { TAU, vec, sequence } from './engine.js?v=kyudo20261227';
import { GRAVITY } from './bows.js?v=kyudo20261227';

// Quiet paper fibres on a hit, grain and dust on a miss. Project real-world
// sizes after contact only. No reticle, hit forecast or screen-space flash.
export function makeInk(canvas, quiet) {
  const c = canvas.getContext('2d');
  const p = vec(),
    random = sequence(3001);
  const dust = Array.from({ length: 19 }, () => {
    const a = random() * TAU;
    const speed = 0.18 + random() * 0.59;
    return {
      vx: Math.cos(a) * speed,
      vy: 0.29 + 0.76 * random(),
      vz: 0.09 + random() * 0.33,
      phase: a,
      size: 0.0009 + random() * 0.0014,
      delay: random() * 0.024,
    };
  });
  let w = 0,
    h = 0,
    dirty = false;
  function resize(width, height) {
    const dpr = Math.min(1.7, window.devicePixelRatio || 1);
    w = width;
    h = height;
    canvas.width = Math.ceil(w * dpr);
    canvas.height = Math.ceil(h * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    dirty = false;
  }
  function draw(camera, state, age, flight, impact) {
    if (dirty) c.clearRect(0, 0, w, h);
    dirty = false;
    if (quiet || !flight || state !== 'aftermath' || !impact || age > 0.36) return;
    const { hit, target } = flight.verdict;
    const festive = hit && (target === 'fan' || target === 'gold');
    const count = festive ? 16 : hit ? 8 : dust.length;
    const energy = Math.min(1.25, Math.max(0.5, flight.shot.speed / 50));
    const scale = h * 0.5 * camera.projectionMatrix.elements[5];
    c.save();
    for (let i = 0; i < count; i++) {
      const { vx, vy, vz, phase, size, delay } = dust[i];
      const t = age - delay;
      const life = hit ? 0.29 : 0.191;
      if (t < 0 || t > life) continue;
      const travel = ((1 - Math.exp(-4 * t)) * energy) / 4;
      p.copy(impact);
      p.x += vx * travel;
      p.y += vy * travel - GRAVITY * t * t * (hit ? 0.29 : 0.5);
      p.z += vz * travel;
      const width = Math.min(3.8, (size * scale) / Math.max(0.2, camera.position.distanceTo(p)));
      p.project(camera);
      if (Math.abs(p.z) > 1) continue;
      c.save();
      c.translate((p.x + 1) * w * 0.5, (1 - p.y) * h * 0.5);
      c.rotate(phase + t * 16);
      c.globalAlpha = (1 - t / life) * (hit ? 0.93 : 0.61);
      c.fillStyle = festive ? '#ffe3a1' : hit ? '#fff7df' : i % 3 ? '#c69762' : '#734422';
      if (hit) c.fillRect(-width, -width * 0.31, width * 2, width * 0.62);
      else {
        c.beginPath();
        c.arc(0, 0, width, 0, TAU);
        c.fill();
      }
      c.restore();
      dirty = true;
    }
    c.restore();
  }
  return { resize, draw };
}
