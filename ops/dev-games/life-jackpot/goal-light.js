// Two traces meet at the badge. A small transparent strip keeps this
// independent of the six-stop constellation and any full-screen particles.
import { fit, glint, gemStar, bloom, line, orb, TAU } from './paint.js';
const unit = (n) => Math.max(0, Math.min(n, 1));
const { sin, cos, PI } = Math;
const meet = 344;
function light(c, w, h, left, right, y, t, win) {
  c.clearRect(0, 0, w, h);
  const center = (left + right) * 0.5;
  const head = unit(t / meet);
  const splinter = unit((t - meet) / 585);
  for (const side of [-1, 1]) {
    const point = (p) => [center + side * 0.475 * (right - left) * (1 - p * p), y - Math.sin(p * PI) * 19];
    const color = side < 0 ? '#fff097' : win ? '#ffbbf2' : '#87fcef';
    const start = unit((t - 138) / meet);
    if (start < 1) {
      let [x, y0] = point(start);
      for (let i = 1; i <= 13; i++) {
        const u = i / 13;
        const [a, b] = point(start + (head - start) * u);
        line(c, x, y0, a, b, color + Math.round(28 + 201 * u).toString(16), u * 3.6);
        x = a;
        y0 = b;
      }
      if (head < 1) {
        bloom(c, x, y0, 22, color, 0.89);
        gemStar(c, x, y0, 8 + 3 * head, '#fffde4', color, '#e58a39', side * head * PI * 1.8);
      }
    }
    if (head === 1) {
      const p = 1 - (1 - splinter) ** 2;
      c.save();
      c.globalAlpha = 1 - splinter;
      const x = center + side * p * (right - left) * 0.51;
      glint(c, x, y, 14 - 6 * p, color);
      line(c, x, y, center + side * Math.max(0, p - 0.35) * (right - left) * 0.51, y, color, 3 * (1 - p) + 1);
      c.restore();
    }
  }
  if (head !== 1) return;
  const p = 1 - (1 - splinter) ** 3;
  c.save();
  c.globalAlpha = (1 - splinter) ** 1.45;
  orb(c, center, y, 8 + 40 * p, null, '#fffedb', 1 + 4 * (1 - p));
  bloom(c, center, y, 42, '#fff2a7', 1 - p);
  gemStar(c, center, y, (win ? 20 : 15) * (1 - splinter), '#fffbd1', '#ffd344', '#d47e26', 0.2 * p);
  for (let i = 0; i < (win ? 18 : 10); i++) {
    const a = (i * TAU) / (win ? 18 : 10);
    const x = center + cos(a) * (21 + 0.19 * (right - left) * p);
    const f = y - 10 + sin(a) * (9 + 23 * p) - 13 * p;
    glint(c, x, f, 3 + 6 * (1 - splinter), i % 2 ? '#fff2a8' : '#83ffde');
  }
  c.restore();
}
export function goalLight(clock, audio) {
  let id = 0;
  const strip = document.createElement('canvas');
  strip.id = 'goalLight';
  strip.setAttribute('aria-hidden', 'true');
  function stop() {
    if (id) clock.cancelAnimationFrame(id);
    strip.remove();
    id = 0;
  }
  function start(button, win) {
    stop();
    const r = button.getBoundingClientRect();
    if (r.width < 40 || r.height < 8) return;
    const x = Math.max(0, r.left - 18);
    const y = r.top - 65;
    const right = Math.min(innerWidth, r.right + 18);
    Object.assign(strip.style, {
      left: x + 'px',
      top: y + 'px',
      width: right - x + 'px',
      height: r.height + 92 + 'px',
    });
    document.body.append(strip);
    const { c, w, h } = fit(strip, 1.75, 220000);
    let begin;
    function draw(at) {
      if (begin === undefined) {
        begin = at;
        // Resolve into the existing C-major cadence at the instant the stars meet.
        const ms = meet / 1000;
        audio.tone(659.25, ms, 0.013, 0, 'sine', 987.77);
        audio.tone(783.99, 0.24, 0.013, ms * 0.51, 'sine', 1046.5);
        for (const [i, n] of (win ? [783.99, 1046.5, 1318.51, 1567.98] : [783.99, 1046.5]).entries())
          audio.tone(n, 0.53, 0.025, ms + i * 0.055, 'sine');
      }
      const t = at - begin;
      if (t > meet + 585) return stop();
      light(c, w, h, r.left - x, r.right - x, r.bottom - y - 2, t, win);
      id = clock.requestAnimationFrame(draw);
    }
    id = clock.requestAnimationFrame(draw);
  }
  addEventListener('resize', stop);
  return { start, stop };
}
