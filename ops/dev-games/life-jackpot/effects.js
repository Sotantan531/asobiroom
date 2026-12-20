import { fit, glint, orb, TAU, dice, fitText } from './paint.js';
import { token } from './marquee.js';
const highlights = ['#7df6ec', '#ffb5f9', '#fff9ba', '#ffc354', '#ff8385', '#fdfbfc'];
const rainbow = ['#ff746c', '#ffa63f', '#ffdf84', '#6bffdd', '#68baff', '#ef96ff'];
const origin = (el, px = 0.5, py = 0.5) => {
  const r = el.getBoundingClientRect();
  return { x: r.x + r.width * px, y: r.y + r.height * py };
};
export function effects(canvas, clock, reduced) {
  const pool = [];
  let frame = 0,
    view,
    off = 0,
    trigger = 0,
    activeShake,
    overlay = null,
    salt = 111;
  // Offscreen rotating coins share a single face. No allocations in the inner loop.
  const coin = document.createElement('canvas');
  coin.width = coin.height = 100;
  token(coin.getContext('2d'), 50, 50, 43);
  const now = () => clock.performance.now();
  function layout() {
    view = fit(canvas, 1.625, 1600000);
    off = canvas.getBoundingClientRect().top;
  }
  function emit(s) {
    if (pool.length >= 148) pool.shift();
    pool.push(s);
    wake();
  }
  function layer(paint) {
    if (reduced) return;
    overlay = paint;
    if (paint) wake();
  }
  function wake() {
    if (!frame) {
      canvas.hidden = false;
      layout();
      frame = clock.requestAnimationFrame(update);
    }
  }
  function stop() {
    clock.cancelAnimationFrame(frame);
    frame = 0;
    pool.length = 0;
    overlay = null;
    canvas.hidden = true;
    activeShake?.cancel();
  }
  function update(at) {
    frame = 0;
    if (!view) {
      stop();
      return;
    }
    const { c, w, h } = view;
    c.clearRect(0, 0, w, h);
    c.save();
    c.translate(0, -off);
    if (overlay && !overlay(c, at)) overlay = null;
    for (let i = pool.length - 1; i >= 0; i--) {
      const b = pool[i],
        u = (at - b.t) / b.life;
      if (u < 0) continue;
      if (u >= 1) {
        pool.splice(i, 1);
        continue;
      }
      const t = u * b.life * 0.001;
      const x = b.x + b.vx * t,
        y = b.y + b.vy * t + (b.g * t * t) / 2;
      c.globalAlpha = Math.min(1, (1 - u) * 2.35);
      if (b.kind === 1) {
        c.save();
        c.translate(x, y);
        c.rotate(b.a + t * 4);
        c.scale(Math.cos(b.a + t * 11), 1);
        c.drawImage(coin, -b.r, -b.r, b.r * 2, b.r * 2);
        c.restore();
      } else if (b.kind === 2) {
        const k = (1 - u) ** 2;
        c.globalAlpha = 0.93 * k;
        orb(c, x, y, b.r * (1 - k), null, b.col, 1 + k * 6);
      } else if (b.kind === 3) {
        c.save();
        c.translate(x, y);
        c.rotate(b.a + t * 8);
        c.fillStyle = b.col;
        c.fillRect(-b.r / 2, -b.r / 3, b.r, b.r * 0.7 * Math.cos(t * 10 + b.a));
        c.restore();
      } else if (b.kind === 4) {
        c.save();
        c.translate(x, y);
        c.scale(1 + Math.sin(6 * u) * 0.075, 1 + Math.sin(6 * u) * 0.075);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '1000 ' + b.r + 'px Arial,sans-serif';
        c.lineJoin = 'round';
        fitText(c, b.copy, 0, 0, b.r * 7, b.col, '#27113c', b.r * 0.18);
        c.restore();
      } else {
        glint(c, x, y, b.r * (1 - u * 0.5), b.col);
      }
    }
    c.restore();
    if (pool.length || overlay) frame = clock.requestAnimationFrame(update);
    else canvas.hidden = true;
  }
  function shake(target, power = 1) {
    if (reduced || !target || !target.animate) return;
    activeShake?.cancel();
    activeShake = target.animate(
      [
        [0, 0],
        [1.15, 1.75],
        [-1.4, -1.3],
        [0.75, 0.92],
        [-0.6, -0.45],
        [0, 0],
      ].map(([x, y]) => ({ transform: 'translate(' + x * power + 'px, ' + y * power + 'px)' })),
      { duration: 154 + power * 30, easing: 'ease-out' },
    );
  }
  function burst(el, { i = -1, level = 1, note = '', color = '#ffde6e', all = false } = {}) {
    if (reduced || !el || !el.offsetWidth) return;
    const { x, y } =
      i >= 0 ? origin(el, ((i % 3) + 0.5) / 3, (Math.floor(i / 3) + 0.5) / 2) : origin(el, 0.5, all ? 0.43 : 0.5);
    const t = now(),
      k = Math.min(1.55, Math.max(0.71, el.offsetWidth / 423)),
      big = level >= 2;
    const rand = dice(salt++);
    const count = all ? 62 : big ? 24 : 8;
    for (let j = 0; j < count; j++) {
      const a = all || big ? (j / count - 0.5) * 3.28 : (TAU * j) / count;
      const speed = (big ? 235 : 114) * (0.68 + rand() * 0.72) * k * (all ? 1.47 : 1),
        kind = j % 5 === 1 && big ? 1 : j % 3 === 0 ? 3 : 0;
      const vx = Math.sin(a) * speed,
        vy = -Math.cos(a) * speed - (all ? 160 : big ? 75 : 8);
      const col = level >= 3 ? rainbow[j % 6] : j % 3 ? color : highlights[j % 6];
      emit({
        t: t + rand() * 42,
        x,
        y,
        r: (kind === 1 ? 15 : 8) * (0.6 + 0.8 * rand()) * k,
        life: big ? 720 + rand() * 415 : 270 + rand() * 111,
        g: (big ? 970 : 235) * k,
        vx,
        vy,
        kind,
        col,
        a,
      });
    }
    emit({
      t,
      x,
      y,
      r: (all ? 210 : big ? 110 : 55) * k,
      life: big ? 521 : 295,
      g: 0,
      vx: 0,
      vy: 0,
      kind: 2,
      col: color,
    });
    if (note)
      emit({
        t: t + 38,
        x,
        y: y - 16 * k,
        r: (all ? 28 : 19) * k,
        life: 806,
        g: 19,
        vx: 0,
        vy: -46 * k,
        kind: 4,
        col: color,
        copy: note,
      });
    if (big || all) shake(el.closest('.arena') || el, all ? 2.4 : 1.6);
  }
  function notify(text, ms = 1900) {
    const el = document.getElementById('toast');
    el.hidden = false;
    el.textContent = text;
    clock.clearTimeout(trigger);
    trigger = clock.setTimeout(() => {
      el.hidden = true;
    }, ms);
  }
  addEventListener('resize', () => {
    if (!canvas.hidden) layout();
  });
  return { stop, burst, notify, shake, layer };
}
