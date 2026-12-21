// A chapter postcard with the player's next options hanging from one path.
// The pictures use fixed scene IDs. Focusing an option never rolls a result.
import { postcard } from './postcard.js';
import { mascot, chapterClothes } from './stars.js';
import { stamp, orb, glint, bloom, vertical, line, gemStar } from './paint.js';
import { stageIcons } from './story.js';

const worlds = [
  'home',
  'field',
  'campus',
  'workshop',
  'campus',
  'stadium',
  'rail',
  'town',
  'city',
  'office',
  'hill',
  'flight',
];
const palettes = ['#9fe8ff', '#ffda6a', '#ffa6c6', '#c7b0ff'];
const { sin, min, max, PI } = Math;
const clamp = (t) => max(0, min(t, 1));
const smooth = (t) => t * t * (3 - 2 * t);
const wine = '#361f49';

function pendant(c, x, y, r, color, icon, on) {
  c.save();
  c.translate(x, y);
  c.lineCap = 'round';
  if (on) bloom(c, 0, 0, r * 1.7, color, 0.76);
  orb(c, 0, 2, r * 1.05, '#21143688');
  orb(c, 0, 0, r, vertical(c, -r, r * 2, '#fffce6', color, '#fb9347', '#9c4441', color), wine, max(1, r * 0.07));
  orb(c, 0, 0, r * 0.81, vertical(c, -r, 2 * r, '#6762a3', on ? '#944281' : '#232456', '#141636'), wine, 1);
  orb(c, 0, 0, r * 0.74, null, color, r * 0.04);
  stamp(c, 0, 0, r * 1.1, icon, on ? '#fffdf6' : color, 2.18);
  glint(c, -r * 0.66, -r * 0.65, r * 0.25);
  c.restore();
}

function draw(c, background, w, h, index, exam, items, hover, enter, clock) {
  // When there is only space for a divider, keep the enamel signs at
  // their native proportions instead of shrinking an entire scene into it.
  if (h < 48) {
    c.fillStyle = vertical(c, 0, h, '#2a2357', '#623775', '#212054');
    c.fillRect(0, 0, w, h);
    line(c, 0, h / 2, w, h / 2, '#ffd886', 2);
    items.forEach(({ color, icon }, i) =>
      pendant(c, ((i + 1) * w) / (items.length + 1), h * 0.49, h * 0.36, color, icon, hover === i),
    );
    return;
  }
  const count = items.length,
    base = min(w * (count > 2 ? 0.357 : 0.43), h * 0.838);
  const move = 1 - enter;
  const lift = sin(enter * PI);
  const cx = w * 0.5;
  const zoom = max(w / 836, h / 536) * (1 + 0.033 * move);
  const y = Math.min(0, (h - 536 * zoom) * 0.46);
  c.drawImage(background, (w - 836 * zoom) / 2, y, 836 * zoom, 536 * zoom);
  c.fillStyle = vertical(c, 0, h, '#1e164946', '#28175623', '#22113d84');
  c.fillRect(0, 0, w, h);
  c.save();
  c.globalCompositeOperation = 'screen';
  bloom(c, cx, h * 0.53, base * 0.96, '#ffdf88', 0.59);
  c.restore();
  // The rope and its enamel signs sway separately from the sky and actor.
  const topY = (pos) => h * (0.22 + 0.31 * sin(pos * PI));
  const chain = Array.from({ length: 41 }, (_, i) => [(w * i) / 40, topY(i / 40)]);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.beginPath();
  chain.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.lineWidth = base * 0.037;
  c.strokeStyle = '#583546';
  c.stroke();
  c.lineWidth = base * 0.015;
  c.strokeStyle = '#ffeab3';
  c.stroke();
  for (let j = 1; j < 20; j++) {
    const r = j % 3 ? base * 0.013 : base * 0.023,
      s = j / 20;
    orb(c, w * s, topY(s), r, j % 3 ? '#fff6bf' : '#ffc73b');
  }
  const points = count === 4 ? [0.091, 0.244, 0.756, 0.909] : count === 3 ? [0.091, 0.244, 0.872] : [0.195, 0.805];
  const scale = min(h * 0.164, w * (count === 2 ? 0.087 : 0.0625));
  const tilt = clock * PI;
  items.forEach((item, i) => {
    const x = points[i] * w,
      origin = topY(points[i]),
      swing = sin(tilt * 2.9 + i * 2.4) * scale * 0.21 * move;
    const a = clamp(enter * 1.56 - i * 0.135);
    const py = origin + scale * (0.97 + 0.45 * (1 - a) + 0.24 * sin(a * PI));
    const r = scale * (0.86 + 0.14 * a + (hover === i ? 0.156 : 0));
    line(c, x, origin, x + swing, py, wine, max(1.7, scale * 0.15));
    line(c, x, origin, x + swing, py, '#ffde8a', max(1, scale * 0.074));
    pendant(c, x + swing, py, r, item.color, item.icon, i === hover);
    if (item.goal) {
      const u = x + swing + r * 0.65,
        v = py - r * 0.7;
      bloom(c, u, v, r * 0.86, '#ffbf31', 0.85);
      gemStar(c, u, v, r * 0.47, '#fffbe2', '#ffcd30', wine, move * 0.55);
      glint(c, u - r * 0.14, v - r * 0.17, r * 0.18, '#fffefa');
    }
  });
  if (count === 3) gemStar(c, w * 0.747, topY(0.747), scale * 0.66, '#fffde4', '#ffda50', '#c05c21', tilt * 0.24);
  const hero = hover >= 0 ? items[hover] : null;
  const face = hero ? (points[hover] < 0.5 ? -1 : 1) : -0.16;
  const x = cx - move * base * 0.042;
  const yy = h * 0.56 + move * base * 0.023;
  const hat = exam ? 'grad' : chapterClothes[index];
  mascot(c, x, yy, base, hat, hero?.icon || (exam ? 'book' : stageIcons[index]), 102 + index * 6, tilt, {
    gait: sin(tilt * 4) * lift,
    wave: 0.43 + lift * 0.6 + sin(tilt * 4) * 0.24,
    look: face,
    cheer: enter > 0.58 && enter < 0.91,
    hop: lift * 11,
    blink: enter > 0.34 && enter < 0.42,
  });
  for (let j = 0; j < 13; j++) {
    const u = (0.218 + j * 0.462 + clock * 0.073) % 1,
      v = 0.14 + 0.77 * ((j * 0.67 + clock * 0.137) % 1);
    if (Math.abs(u - 0.5) < 0.114 && v > 0.23) continue;
    glint(
      c,
      w * u,
      h * v,
      h * (j % 4 ? 0.019 : 0.038) * (0.77 + 0.23 * sin(tilt * 4 + j)),
      j % 3 ? '#fff8dd' : '#ffb6d6',
    );
  }
}

export function crossroads(clock, reduced) {
  let canvas = null,
    c = null,
    background = null;
  let frame = 0,
    started = 0,
    previous = -1e6,
    hover = -1,
    buttons = [],
    opts = [];
  let chapter = 0,
    test = false;
  let w = 0,
    h = 0;
  function paint(now, force = false) {
    if (!canvas || w < 3 || h < 3) return;
    const t = reduced ? 1 : clamp((now - started) / 933);
    if (force || t === 1 || now - previous > 31) {
      previous = now;
      draw(c, background, w, h, chapter, test, opts, hover, smooth(t), t);
    }
    if (t < 1 && !frame)
      frame = clock.requestAnimationFrame((t) => {
        frame = 0;
        paint(t);
      });
  }
  const observer = new ResizeObserver(() => {
    if (!canvas) return;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (w < 3 || h < 3) return;
    const d = min(2, devicePixelRatio || 1, Math.sqrt(370000 / (w * h)));
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    paint(clock.performance.now(), true);
  });
  function stop() {
    if (frame) clock.cancelAnimationFrame(frame);
    frame = 0;
    observer.disconnect();
    for (const b of buttons) b.onpointerenter = b.onpointerleave = b.onfocus = b.onblur = null;
    buttons = [];
    opts = [];
    hover = -1;
    canvas?.remove();
    canvas = c = background = null;
    w = h = 0;
  }
  function offer(panel, list, index, exam) {
    stop();
    canvas = document.createElement('canvas');
    canvas.id = 'moment';
    canvas.setAttribute('aria-hidden', 'true');
    panel.prepend(canvas);
    c = canvas.getContext('2d', { alpha: false });
    background = document.createElement('canvas');
    background.width = 836;
    background.height = 536;
    chapter = index;
    test = exam;
    const setting = exam ? 'campus' : worlds[index];
    postcard(background.getContext('2d', { alpha: false }), index * 47 + 14 + (exam ? 1 : 0), setting);
    buttons = Array.from(list.children);
    function point(i) {
      if (!canvas || hover === i || clock.paused) return;
      hover = i;
      paint(clock.performance.now(), true);
    }
    opts = buttons.map((b, i) => {
      const color = palettes[i];
      b.style.setProperty('--path-tint', color);
      b.onpointerenter = b.onfocus = () => point(i);
      b.onpointerleave = b.onblur = () => point(-1);
      return { color, icon: b.dataset.icon || 'school' };
    });
    started = clock.performance.now();
    observer.observe(canvas);
  }
  function mark(tags) {
    if (!opts.some((o, i) => !!o.goal !== tags[i])) return;
    opts.forEach((o, i) => (o.goal = tags[i]));
    paint(clock.performance.now(), true);
  }
  return { offer, stop, mark };
}
