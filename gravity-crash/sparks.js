// The pulses expand on the plane of the last support. A bounded set of
// ballistic sparks is projected with the same camera in both render paths.
export function sparks(T, canvas, camera) {
  const c = canvas.getContext('2d');
  const particles = [],
    waves = [],
    scratch = new T.Vector3();
  let width = 1,
    height = 1,
    dirty = false;
  function resize(w, h, dpr) {
    width = w;
    height = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function point(x, y, z) {
    scratch.set(x, y, z).project(camera);
    scratch.x = ((scratch.x + 1) * width) / 2;
    scratch.y = ((1 - scratch.y) * height) / 2;
    return scratch;
  }
  function burst(pos, kind, level = 1) {
    const safe = kind === 'safe',
      hot = kind === 'break',
      n = hot ? 6 : safe ? 14 + level * 6 : 10;
    const colors = safe ? ['#9dfdff', '#fff6df', '#56ffc2'] : ['#ffc258', '#ff7838', '#fff4b0'];
    if (!hot) {
      for (let k = 0; k < (safe ? level : 1); k++)
        waves.push({ x: pos.x, y: pos.y, z: pos.z, c: colors[k], age: -k * 0.105 });
      if (waves.length > 6) waves.splice(0, waves.length - 6);
    }
    for (let i = 0; i < n && particles.length < 108; i++) {
      const a = Math.random() * Math.PI * 2,
        r = 0.86 + Math.random() * (hot ? 4.5 : 2.9);
      particles.push({
        x: pos.x,
        y: pos.y,
        z: pos.z,
        vx: Math.sin(a) * r,
        vy: 1.3 + Math.random() * (hot ? 4.4 : 3.3),
        vz: Math.cos(a) * r,
        lit: colors[i % 3],
        age: 0,
        life: 0.29 + Math.random() * 0.49,
      });
    }
  }
  function update(dt) {
    if (!dirty && !particles.length && !waves.length) return;
    c.clearRect(0, 0, width, height);
    dirty = particles.length + waves.length > 0;
    c.globalCompositeOperation = 'lighter';
    for (let i = waves.length - 1; i >= 0; i--) {
      const p = waves[i];
      p.age += dt;
      if (p.age < 0) continue;
      if (p.age > 0.67) {
        waves.splice(i, 1);
        continue;
      }
      const u = p.age / 0.67,
        r = 0.11 + 2.13 * (1 - (1 - u) ** 3);
      c.globalAlpha = (1 - u) ** 1.5;
      c.lineWidth = 1.1 + 3 * (1 - u);
      c.strokeStyle = p.c;
      c.beginPath();
      let segment = false;
      for (let k = 0; k <= 42; k++) {
        const a = (Math.PI * k) / 21,
          q = point(p.x + Math.sin(a) * r, p.y, p.z + Math.cos(a) * r);
        if (q.z > 1 || q.z < -1) {
          segment = false;
          continue;
        }
        if (segment) c.lineTo(q.x, q.y);
        else c.moveTo(q.x, q.y);
        segment = true;
      }
      c.stroke();
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i],
        t = (p.age += dt),
        f = 1 - t / p.life;
      if (f <= 0) {
        particles[i] = particles[particles.length - 1];
        particles.pop();
        continue;
      }
      c.strokeStyle = p.lit;
      c.globalAlpha = Math.min(1, f * 2);
      c.lineWidth = 1 + 2 * f;
      c.beginPath();
      const v = point(p.x + p.vx * t, p.y + p.vy * t - 4.91 * t * t, p.z + p.vz * t);
      if (Math.abs(v.z) > 1) continue;
      c.moveTo(v.x, v.y);
      const q = t - 0.04 * f;
      point(p.x + p.vx * q, p.y + p.vy * q - 4.91 * q * q, p.z + p.vz * q);
      if (Math.abs(v.z) <= 1) {
        c.lineTo(v.x, v.y);
        c.stroke();
      }
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }
  return {
    resize,
    burst,
    update,
    clear() {
      waves.length = particles.length = 0;
      dirty = true;
      update(0);
    },
  };
}
