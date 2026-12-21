import { colors } from './catalog.js';
import { box, bloom, gemStar, glint, line, orb, path, stamp, symbols, vertical, TAU } from './paint.js';

const { abs, sin, cos, min, max, PI } = Math;
const clamp = (n) => min(1, max(0, n));
const smooth = (t) => t * t * (3 - 2 * t);
const ink = '#462439',
  gold = '#fbc752',
  bright = '#fff7d1';

function stationery(c) {
  // The fold, printed border and airmail edging all move as a single sheet.
  box(c, -181, -92, 362, 199, 13, '#301a4a77');
  box(c, -183, -101, 366, 200, 13, vertical(c, -100, 200, '#fff6dc', '#ffe3a4', '#f5c774'), ink, 5);
  box(c, -177, -94, 354, 186, 9, null, '#fffde0', 3);
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    for (let y = -82, j = 0; y < 80; y += 23, j++) {
      path(c, `M164 ${y + 8}l10 -9v12l-10 9Z`, j % 2 ? '#cc3654' : '#394b94');
    }
    line(c, 158, -85, 158, 86, '#d9954f', 2);
    c.restore();
  }
  for (let j = -2; j <= 2; j++) {
    const x = 30 * j;
    if (!j) gemStar(c, 0, 73, 12, bright, gold, '#ad5521');
    else if (abs(j) === 1) glint(c, x, 73, 7, '#d87738');
    else line(c, x, 73, x * 2.35, 73, '#d88038', 2);
  }
  path(c, 'M-153 85L-34 -6 Q0 -25 34 -6 L153 85', null, '#b76843', 3);
  path(c, 'M-153 90L-28 1 Q0 -16 28 1 L153 90', null, '#fffee7', 4);
}
function flap(c) {
  path(c, 'M-160 -94H160V-67L17 53Q1 66 -16 53L-160 -67Z', '#7e392b46');
  path(
    c,
    'M-160 -97H160V-76L16 36Q0 49 -16 36L-160 -76Z',
    vertical(c, -101, 140, '#fffde5', '#fff4c3', '#ffdf87'),
    '#aa562d',
    3,
  );
  path(c, 'M-154 -85L-13 25Q0 35 13 25L154 -85', null, '#cf8737', 2.6);
  path(c, 'M-148 -92L-12 13Q0 24 12 13L148 -92', null, '#efb968', 2);
}
function wax(c, angle) {
  c.save();
  c.rotate(angle);
  orb(c, 2, 6, 42, '#81371783');
  for (let j = 0; j < 20; j++) {
    const a = (j * TAU) / 20;
    orb(c, 34 * cos(a), 34 * sin(a), 10, '#811e39');
    orb(c, 34 * cos(a), 34 * sin(a) - 2, 9, '#d83543');
  }
  orb(c, 0, 0, 40, vertical(c, -40, 80, '#ff8570', '#d8244c', '#98102b'), ink, 2.1);
  orb(c, 0, 0, 34, null, '#ffaf72', 4);
  orb(c, 0, 0, 28, null, '#aa1523', 2);
  gemStar(c, 0, 2, 28, '#712338', '#712338', '#712338');
  gemStar(c, 0, -1, 26, bright, gold, '#c3691c');
  glint(c, -19, -25, 10);
  c.restore();
}
function letter(c, w, h, at, dx, open, best) {
  c.clearRect(0, 0, w, h);
  const entering = 1 - (1 - at) ** 3;
  const arrived = 0.83 + entering * 0.17 + sin(at * PI) * 0.055;
  const exit = smooth(clamp((open - 0.15) / 0.85));
  const tear = abs(dx);
  const scale = min(w / 502, h / 278) * arrived;
  const cx = w * 0.5,
    cy = h * 0.5;
  c.save();
  c.globalAlpha = 1 - exit;
  c.fillStyle = vertical(c, 0, h, '#060f39', '#483482', '#152566');
  c.fillRect(0, 0, w, h);
  bloom(c, cx, cy, w * 0.61, colors[best], 0.57);
  for (let j = 0; j < 18; j++) {
    const x = w * ((0.067 + j * 0.395) % 1),
      y = h * (0.04 + 0.92 * ((0.318 * j + 0.07) % 1));
    const u = sin(PI * at + j * 0.923);
    glint(c, x, y, scale * (j % 5 ? 4 : 9) * (1 + 0.35 * u), j % 3 ? '#eefcff' : '#ffde89');
  }
  c.restore();
  c.save();
  c.globalAlpha = 1 - clamp((open - 0.74) / 0.26);
  c.translate(cx, cy + (1 - entering) * h * 0.21 - exit * h * 0.96);
  c.scale(scale, scale);
  c.rotate(-0.044 * (1 - open) + 0.04 * dx);
  stationery(c);
  const hinge = 1 - 2 * smooth(clamp((open - 0.09) / 0.62)) - 0.17 * tear * (1 - open);
  c.save();
  c.translate(0, -97);
  c.scale(1, hinge);
  c.translate(0, 97);
  flap(c);
  c.restore();
  if (open > 0.18) {
    c.save();
    const lift = smooth(clamp((open - 0.18) / 0.65));
    c.translate(0, -33 - 92 * lift);
    c.rotate(0.04);
    box(c, -130, -51, 260, 99, 6, vertical(c, -50, 103, '#fffbd8', '#ffdf76'), '#ae6339', 3);
    box(c, -124, -44, 248, 87, 4, null, '#d8793c', 2);
    for (let i = 0; i < 6; i++) stamp(c, -98 + 39 * i, -1, 29, symbols[i], '#843941', 2.4);
    c.restore();
  }
  const side = Math.sign(dx) || 1;
  c.save();
  c.translate(105 * dx + side * open * open * 160, 12 - 18 * tear - 76 * sin(open * PI) + open * 56);
  c.scale(1 + 0.1 * tear + 0.24 * open, 1 + 0.1 * tear + 0.24 * open);
  wax(c, dx * 1.2 + open * side * 1.13);
  c.restore();
  c.restore();
  // One seal for each stat. At rest each icon points toward the perforation.
  const wide = w > h * 2.25;
  for (let j = 0; j < 6; j++) {
    const side = j < 3 ? -1 : 1,
      k = j % 3;
    const go = smooth(clamp(open * 1.75 - j * 0.042));
    const x = cx + side * (wide ? w * (0.264 + k * 0.087) : w * (0.43 - 0.031 * abs(k - 1)));
    const y = wide ? cy + h * 0.047 * side * (k - 1) : cy + (k - 1) * h * 0.283;
    const size = min(w * 0.037, h * (wide ? 0.117 : 0.105));
    const r = size * (1 + 0.13 * +(j === best) + 0.24 * sin(go * PI));
    c.save();
    c.globalAlpha = 1 - go;
    const u = (x - cx) * (1 - go) + cx,
      v = (y - cy) * (1 - go) + cy;
    if (!open) line(c, cx + side * w * 0.33, cy, x, y, '#ffdc8250', 1.1 * scale);
    orb(c, u, v, r + 3 * scale, j === best ? '#ffd85c' : colors[j], ink, 3 * scale);
    orb(c, u, v, r * 0.92, vertical(c, v - r, 2 * r, '#405c97', '#1e1947'));
    stamp(c, u, v, r * 1.27, symbols[j], colors[j], 2.5);
    c.restore();
  }
  if (open > 0.25 && open < 0.98) {
    bloom(c, cx, cy, max(w, h) * 0.54, '#ffdc78', sin(((open - 0.25) / 0.73) * PI) * 0.67);
    for (let i = 0; i < 12; i++) {
      const a = (TAU * i) / 12,
        r = sin((((open - 0.25) / 0.73) * PI) / 2);
      glint(c, cx + 0.45 * w * r * cos(a), cy + 0.45 * h * r * sin(a), sin(r * PI) * scale * 14);
    }
  }
}

export function invitation({ button, clock, reduced, allowed, commit, unlock, cue }) {
  const canvas = button.querySelector('canvas'),
    c = canvas.getContext('2d');
  const now = () => clock.performance.now();
  let held = null,
    frame = 0,
    width = 0,
    height = 0,
    stage = 'off',
    started = 0,
    offset = 0,
    best = 0;
  let previous = -Infinity,
    returning = false,
    from = 0,
    resetAt = 0;
  function fit() {
    width = button.clientWidth;
    height = button.clientHeight;
    if (!width || !height) return;
    const d = min(2, devicePixelRatio || 1, Math.sqrt(230000 / (width * height)));
    const w = Math.round(width * d),
      h = Math.round(height * d);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    c.setTransform(w / width, 0, 0, h / height, 0, 0);
  }
  function paint(time, force = false) {
    if (stage === 'off') return;
    const opening = stage === 'open',
      elapsed = max(0, time - started);
    const t = reduced || opening || held || returning ? 1 : clamp(elapsed / 525);
    const open = opening ? clamp(elapsed / 367) : 0;
    if (open === 1) return hide();
    if (!width || !height) fit();
    if (returning) {
      const r = clamp((time - resetAt) / 137);
      offset = from * (1 - smooth(r));
      if (r === 1) returning = false;
    }
    const animate = opening || t < 1 || returning;
    if ((force || time - previous >= 15 || !animate) && width && height) {
      previous = time;
      letter(c, width, height, t, offset, open, best);
    }
    if (animate) queue();
  }
  function queue() {
    if (!frame && stage !== 'off')
      frame = clock.requestAnimationFrame((t) => {
        frame = 0;
        paint(t);
      });
  }
  function unhold() {
    const old = held;
    held = null;
    if (old && button.hasPointerCapture(old.id)) button.releasePointerCapture(old.id);
  }
  function cancel() {
    if (!held) return;
    unhold();
    if (reduced || clock.paused || stage !== 'sealed') offset = 0;
    from = offset;
    resetAt = now();
    returning = offset !== 0;
    paint(now(), true);
  }
  function hide() {
    unhold();
    if (frame) clock.cancelAnimationFrame(frame);
    frame = 0;
    stage = 'off';
    observer.disconnect();
    button.hidden = true;
    button.disabled = false;
  }
  const observer = new ResizeObserver(() => {
    if (stage === 'off') return;
    if (held && (button.clientWidth !== width || button.clientHeight !== height)) cancel();
    fit();
    paint(now(), true);
  });
  const ready = () => stage === 'sealed' && allowed() && !clock.paused;
  button.onpointerdown = (e) => {
    if (!ready() || held || e.button !== 0 || !e.isPrimary) return;
    unlock();
    if (!width) fit();
    held = { x: e.clientX, y: e.clientY, id: e.pointerId, traveled: 0, notch: 0 };
    returning = false;
    button.setPointerCapture(e.pointerId);
  };
  function move(e) {
    const a = held;
    if (!a || a.id !== e.pointerId) return;
    if (!ready()) return cancel();
    const x = e.clientX - a.x,
      y = e.clientY - a.y;
    a.traveled = max(a.traveled, Math.hypot(x, y));
    offset = Math.sign(x) * clamp(abs(x) / max(48, width * 0.31));
    if (abs(y) > max(34, height * 0.52) && abs(y) > abs(x)) return cancel();
    const notch = Math.floor(abs(offset) * 3);
    if (notch > a.notch) {
      a.notch = notch;
      cue(notch);
    }
    if (!reduced) queue();
  }
  button.onpointermove = move;
  button.onpointerup = (e) => {
    if (held?.id !== e.pointerId) return;
    move(e);
    if (!held) return;
    if (abs(offset) < 0.78 && held.traveled > 9) return cancel();
    unhold();
    commit();
  };
  button.onpointercancel = button.onlostpointercapture = (e) => {
    if (e.pointerId === held?.id) cancel();
  };
  // Touch and mouse enter through pointerup. Keyboard/screen-reader activation
  // generates click without a pointer sequence.
  button.onclick = (e) => {
    if (!e.detail && ready() && !held) commit();
  };
  return {
    hide,
    cancel,
    show(leader) {
      hide();
      stage = 'sealed';
      best = leader;
      offset = 0;
      returning = false;
      button.hidden = false;
      started = now();
      fit();
      paint(started, true);
      observer.observe(button);
    },
    open(skip) {
      if (stage !== 'sealed' || skip || reduced) return hide();
      unhold();
      stage = 'open';
      started = now();
      returning = false;
      button.disabled = true;
      paint(started, true);
    },
  };
}
