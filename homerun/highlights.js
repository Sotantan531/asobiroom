// Screen-space accents stay anchored to the projected ball. Fixed arrays
// drive each firework; every emission is a function of age, not frame count.
export function highlights(canvas, options) {
  let c = canvas.getContext('2d'),
    w = 0,
    h = 0,
    contact = 10,
    flare = -1,
    hot = false,
    strong = false,
    dirty = false;
  const tau = Math.PI * 2,
    stars = new Float32Array(96 * 4);
  for (let i = 0; i < 96; i++) {
    const a = i * 2.39996;
    stars.set([Math.cos(a), Math.sin(a), 0.53 + Math.random() * 0.47, 0.66 + Math.random() * 0.34], i * 4);
  }
  function resize(width, height, dpr) {
    w = width;
    h = height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function clear() {
    if (dirty) c.clearRect(0, 0, w, h);
    dirty = false;
  }
  function flareUp(x, y, d, color, r) {
    if (d < 0 || d > 1.35) return;
    c.save();
    c.translate(x * w, y * h);
    c.fillStyle = color;
    c.strokeStyle = color;
    c.lineCap = 'round';
    const maxR = r * Math.min(w, h);
    const age = d / 1.35;
    const radius = maxR * (1 - Math.pow(1 - age, 4.4));
    c.lineWidth = Math.max(1, maxR * 0.025 * (1 - age));
    c.globalAlpha = 0.94 * (1 - age ** 1.65);
    c.beginPath();
    for (let k = 0; k < 72; k++) {
      const j = k * 4,
        di = radius * stars[j + 2],
        dy = di * stars[j + 1],
        dx = di * stars[j];
      const fall = maxR * 0.93 * age * age * stars[j + 3];
      const tail = 0.77 + 0.21 * age;
      c.moveTo(dx * tail, dy * tail + fall * 0.8);
      c.lineTo(dx, dy + fall);
    }
    c.stroke();
    c.fillStyle = '#fff6d0';
    for (let k = 0; k < 72; k += 2) {
      const j = k * 4,
        r = stars[j + 2] * radius;
      c.fillRect(r * stars[j] - 1, r * stars[j + 1] + maxR * 0.93 * age * age * stars[j + 3] - 1, 2.2, 2.2);
    }
    c.restore();
  }
  function impact(p) {
    const f = contact / (hot ? 0.33 : 0.21);
    if (f >= 1) return;
    c.save();
    c.translate(p.x, p.y);
    const tone = strong ? '#ff912b' : '#96f5ff';
    const r = Math.min(w, h);
    c.globalAlpha = 0.82 * (1 - f);
    c.strokeStyle = hot ? '#ffe366' : tone;
    c.lineWidth = 1 + r * 0.013 * (1 - f);
    c.beginPath();
    c.arc(0, 0, (0.035 + f * 0.27) * r, 0, tau);
    c.stroke();
    c.strokeStyle = '#fff8e0';
    c.lineWidth = Math.max(1, r * 0.004 * (1 - f));
    c.beginPath();
    for (let i = 0; i < (hot ? 53 : 18); i++) {
      const k = i * 4,
        inner = (0.038 + 0.16 * f) * r * stars[k + 2];
      const outer = inner + stars[k + 3] * r * (0.14 - 0.12 * f);
      c.moveTo(inner * stars[k], inner * stars[k + 1]);
      c.lineTo(outer * stars[k], outer * stars[k + 1]);
    }
    c.stroke();
    if (hot) {
      c.strokeStyle = '#fff6c6';
      c.globalAlpha *= 0.7;
      c.beginPath();
      const limit = w + h;
      for (let i = 0; i < 95; i++) {
        const j = i * 4,
          t = (0.48 + f * 0.32) * r * stars[j + 3];
        c.moveTo(stars[j] * t, stars[j + 1] * t);
        c.lineTo(stars[j] * limit, stars[j + 1] * limit);
      }
      c.stroke();
    }
    c.restore();
  }
  function trace(p, distance, rare) {
    // A thin broadcast marker keeps the leather ball visible at long range.
    const r = Math.min(w, h) * 0.019;
    if (distance > 16) {
      c.save();
      c.translate(p.x, p.y);
      c.lineWidth = 2;
      c.strokeStyle = rare ? '#ffdf5b' : '#c5efff';
      c.shadowColor = '#04112a';
      c.shadowBlur = 4;
      c.beginPath();
      c.arc(0, 0, Math.max(8, r), 0, tau);
      c.lineWidth = 4.4;
      c.strokeStyle = '#122345da';
      c.stroke();
      c.lineWidth = 2;
      c.strokeStyle = rare ? '#ffdf5b' : '#c5efff';
      for (let i = 0; i < 4; i++) {
        const a = Math.PI * 0.5 * i;
        c.beginPath();
        c.arc(0, 0, Math.max(8, r), a + 0.21, a + 1.3);
        c.stroke();
      }
      c.restore();
    }
  }
  return {
    resize,
    reset() {
      contact = 10;
      flare = -1;
      clear();
    },
    hit(just, power) {
      contact = 0;
      hot = just;
      strong = power;
    },
    celebration() {
      flare = 0;
    },
    update(dt, p, distance, rare) {
      clear();
      if (p && distance > 16) {
        dirty = true;
        trace(p, distance, rare);
      }
      if (!options.gentle) {
        if (contact < 0.35 && p) {
          dirty = true;
          impact(p);
        }
        if (flare >= 0 && flare < 2.15) {
          dirty = true;
          flareUp(0.2, 0.45, flare, '#ffb43e', 0.245);
          flareUp(0.8, 0.34, flare - 0.18, '#82edff', 0.22);
          flareUp(0.32, 0.21, flare - 0.43, '#ff654a', 0.163);
          flareUp(0.71, 0.59, flare - 0.65, '#ffdd76', 0.25);
        }
      }
      contact += dt;
      if (flare >= 0) flare += dt;
    },
  };
}
