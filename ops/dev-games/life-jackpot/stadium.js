import { mascot } from './stars.js';
import { auditorium, trophy } from './venue.js';
import { assignment } from './showcase.js';
import { bloom, box, glint, line, orb, vertical, TAU } from './paint.js';
import { markingDial } from './marking.js';
import { contestDial } from './contest.js';

const { min, max, cos, sin, PI, round } = Math;
const clamp = (v) => max(0, min(1, v));
const gold = '#ffe46a';
const pale = '#fff9ce';
const azure = '#71e3ff';

function backdrop(config, w, h) {
  const layer = document.createElement('canvas');
  layer.width = w;
  layer.height = h;
  const c = layer.getContext('2d', { alpha: false });
  auditorium(c, config, w, h);
  c.fillStyle = vertical(c, 0, h, '#180d3c66', '#19153214', '#0c0e2c33', '#0c0d2acc');
  c.fillRect(0, 0, w, h);
  const gap = w / 24;
  for (let i = 0; i < 24; i++) {
    const x = (i + 0.5) * gap;
    const y = h * (0.19 + 0.06 * sin((PI * x) / w));
    if (x < w * 0.34 || x > w * 0.66) {
      const color = i % 3 === 0 ? config.color : gold;
      const r = min(gap * 0.12, h * 0.014);
      bloom(c, x, y, r * 4, color, 0.55);
      orb(c, x, y, r, pale);
    }
  }
  return layer;
}

function bulbs(c, w, h, need, beat, revealed) {
  const { count, phase, action } = beat;
  const pitch = min(w * 0.043, h * 0.141, 24);
  const x0 = w * 0.5 - 10 * pitch;
  const y = h - pitch * 0.72;
  const r = min(pitch * 0.296, h * 0.048);
  box(
    c,
    x0 - pitch * 0.29,
    y - pitch * 0.524,
    pitch * 20.58,
    pitch * 1.048,
    pitch * 0.45,
    '#080a29d9',
    '#fbdc8c72',
    max(1, pitch * 0.071),
  );
  const aim = phase === 'spin' ? action * 40 : 0;
  for (let j = 0; j < 20; j++) {
    const x = x0 + (j + 0.5) * pitch;
    const eligible = j + 1 >= need,
      on = j < count;
    const hue = eligible ? gold : azure;
    const now = on && j + 1 === count;
    const sweep = aim > 0 ? max(0, 1 - Math.abs((aim % 20) - j) / 2.5) * sin(PI * action) : 0;
    if (now || (on && eligible) || sweep > 0) bloom(c, x, y, r * 2.14, hue, now ? 0.89 : 0.33 + 0.31 * sweep);
    if (j % 5 === 0 && j) line(c, x - pitch * 0.5, y - r * 0.72, x - pitch * 0.5, y + r * 0.72, '#f4f2ef4d', 1);
    const inner = on ? hue : revealed ? '#273456' : eligible ? '#aa6b26' : '#244271';
    const edge = on ? pale : eligible ? '#ffde68' : '#6a97d2';
    orb(c, x, y, r * (now ? 1.24 : 1), inner, edge, max(0.8, r * 0.28));
    if (on || !revealed) orb(c, x - r * 0.22, y - r * 0.29, r * 0.32, on ? pale : '#fffbee6a');
    if (sweep > 0) {
      c.globalAlpha = sweep;
      orb(c, x, y, r, pale);
      c.globalAlpha = 1;
    }
    if (now) glint(c, x + r * 0.32, y - r * 0.39, r * 1.43);
    if (j + 1 === need) {
      c.beginPath();
      c.moveTo(x - r * 0.79, y - r * 2.47);
      c.lineTo(x + r * 0.79, y - r * 2.47);
      c.lineTo(x, y - r * 1.36);
      c.closePath();
      c.fillStyle = gold;
      c.fill();
    }
  }
}

function spotlight(c, x, y, s, col, lift) {
  bloom(c, x, y, s * 0.93, col, 0.26 + lift * 0.15);
  c.fillStyle = vertical(c, 0, y + s * 0.46, col + '73', col + '24', col + '04');
  c.beginPath();
  const source = x + s * 0.16 * (lift - 0.5);
  c.moveTo(source - s * 0.09, 0);
  c.lineTo(source + s * 0.09, 0);
  c.lineTo(x + s * 0.53, y + s * 0.47);
  c.lineTo(x - s * 0.53, y + s * 0.47);
  c.closePath();
  c.fill();
  c.save();
  c.translate(x, y + s * 0.417);
  c.scale(1, 0.164);
  orb(c, 0, 0, s * 0.535, col + '52', col + '68', s * 0.015);
  orb(c, 0, 0, s * 0.45, col + '27');
  c.restore();
}

// The floor, stage tilt and actor are fitted separately. A wide phone in
// landscape should still have a round lens, a round ball and a five-point star.
function act(c, w, h, state, beat, award) {
  const { config, base, target, win } = state;
  const { phase, action, lead } = beat;
  const [hat, prop, perform] = assignment(config);
  const [won, lost] = [win === true, win === false];
  const together = phase === 'spin' ? sin(action * PI) : 0;
  const launch = lead + action * 4;
  const mascotBeat = TAU * launch,
    move = sin(mascotBeat);
  const color = config.color;
  const slim = h < 100;
  const s = min(h * (slim ? 0.69 : 0.66), w * 0.42);
  const spread = min(w * 0.22, s * 0.62 + max(0, w - h * 2) * 0.09);
  const y = h * 0.486 + min(7, h * 0.016);
  const x = w * 0.5 - spread;
  const o = w * 0.5 + spread;
  const burst = won ? 1 - clamp(award * 1.69) : 0;
  const leap = won ? max(0, sin(min(1, award * 1.79) * PI)) : 0;
  const sports = config.scene === 'arena';
  const bounce = sports ? Math.abs(move) * 9 : sin(3 * PI * action) * 3;
  spotlight(c, x, y, s, color, 0.56 + 0.42 * move);
  spotlight(c, o, y, s, won ? gold : color, 0.5 - 0.48 * move);
  const actorStep = together * (sports ? 1.2 : 0.56) * move;
  c.save();
  c.translate(x + s * (sports ? 0.045 : 0.018) * move * together, y);
  c.rotate((lost ? 0.048 : 0) - leap * 0.131);
  mascot(c, 0, 0, s, hat, prop, config.age + 12, mascotBeat, {
    gait: actorStep,
    wave: won ? 1 + leap : lost ? -0.4 : 0.27 + 0.47 * move * together,
    look: lost ? 0.22 : won ? 0.47 : 0.78,
    blink: !won && phase === 'intro' && lead > 0.53 && lead < 0.63,
    pensive: lost || phase === 'count',
    cheer: won,
    hop: leap * 15 + together * bounce,
  });
  c.restore();
  if (won) {
    const opening = clamp(award * 3.4);
    const t = 1 - (1 - opening) ** 3;
    const size = s * (0.25 + t * 0.198 + sin(PI * opening) * 0.104);
    const lift = sin(PI * opening) * 0.058;
    const Y = y - s * (lift + 0.012);
    c.save();
    c.translate(o, y + s * 0.415);
    c.scale(1, 0.154);
    orb(c, 0, 0, size * 0.64, '#10072f72');
    c.restore();
    if (burst > 0) {
      bloom(c, o, Y, size * 1.56, '#ffbb46', 0.53 * burst);
      for (let i = 0; i < 12; i++) {
        const a = (TAU * i) / 12,
          vx = cos(a) * size,
          vy = sin(a) * size;
        line(
          c,
          o + vx * 0.93,
          Y + vy * 0.93,
          o + vx * (0.93 + 0.31 * burst),
          Y + vy * (0.93 + 0.31 * burst),
          '#fff0b4bd',
          0.036 * size,
        );
      }
    }
    trophy(c, o, Y, size, -TAU * (1 - award) ** 2);
    for (let j = 0; j < 4; j++) {
      const a = TAU * (j / 4 + award * 0.16 + 0.1);
      glint(
        c,
        o + size * 0.784 * cos(a),
        Y + size * 0.71 * sin(a),
        size * (0.068 + 0.094 * ((1 + cos(award * TAU * 2 + j * 2)) / 2)),
        pale,
      );
    }
  } else {
    c.save();
    c.translate(o, y + s * (lost ? 0.03 : -0.014) + s * 0.04 * together * move);
    c.rotate(lost ? -0.072 : 0.039 * together * move);
    c.scale(s / 167, s / 167);
    perform(c, action);
    c.restore();
  }
  if (won)
    for (let i = 0; i < 32; i++) {
      const x = w * ((i * 0.618 + 0.021 * sin(7 * award + i)) % 1);
      const y = h * ((i * 0.2887 + award * 0.796) % 1);
      const radius = min(w, h) * 0.021;
      c.save();
      c.translate(x, y);
      c.rotate(i * 2.4 + award * 6);
      c.fillStyle = [pale, gold, color, '#ff7d93'][i % 4];
      c.fillRect(-radius * 0.52, -radius, radius * (0.4 + 0.66 * Math.abs(cos(award * 9 + i))), radius * 1.58);
      c.restore();
    }
  bulbs(c, w, h, target - base, beat, won || lost);
}

export function stadium(canvas, glass) {
  const c = canvas.getContext('2d', { alpha: false });
  const dial = markingDial(glass, contestDial);
  let stage = null,
    w,
    h,
    state,
    beat,
    award,
    previous;
  let active = false;
  function redraw() {
    if (!stage || !beat) return;
    c.drawImage(stage, 0, 0, w, h);
    act(c, w, h, state, beat, award);
  }
  function resize() {
    if (!active) return;
    const W = canvas.clientWidth,
      H = canvas.clientHeight;
    if (!W || !H) return;
    dial.resize();
    const d = min(devicePixelRatio || 1, 2, Math.sqrt(540000 / (W * H)));
    if (w === W && h === H && stage && stage.width === round(w * d) && stage.height === round(h * d)) return;
    w = W;
    h = H;
    canvas.width = round(w * d);
    canvas.height = round(h * d);
    c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    stage = backdrop(state.config, canvas.width, canvas.height);
    redraw();
  }
  const observer = new ResizeObserver(resize);
  function open(s) {
    active = true;
    state = s;
    beat = null;
    previous = null;
    stage = null;
    observer.observe(canvas);
    observer.observe(glass);
    dial.draw(null);
  }
  function draw(next, prize = 0, paint = true) {
    if (!active) return;
    beat = next;
    award = prize;
    if (previous !== beat.dial) dial.draw(beat.dial);
    previous = beat.dial;
    if (!stage) resize();
    else if (paint) redraw();
  }
  function close() {
    if (!active) return;
    observer.disconnect();
    active = false;
    state = stage = previous = beat = null;
  }
  return { open, draw, close };
}
