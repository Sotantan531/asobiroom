import { TAU, STEP, mod, satellite, jackpot, wheelIndex } from './raffle.js';
import { fonts, disk, gradient, stroke, glow, gleam } from './art.js';

export function reachName(style) {
  return { seven: '7 リーチ', reverse: '逆回転リーチ', double: 'ダブルリーチ' }[style] || 'リーチ';
}
const white = '#fff7cc',
  navy = '#190e32',
  gold = '#ffce70';
function panel(c, x, y, w, h, r, color, border, l = 4) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (color) {
    c.fillStyle = color;
    c.fill();
  }
  if (border) {
    c.strokeStyle = border;
    c.lineWidth = l;
    c.stroke();
  }
}
function label(c, s, x, y, size, fill = white, width = 692) {
  c.font = '900 ' + size + 'px ' + fonts;
  c.fillStyle = fill;
  c.fillText(s, x, y, width);
}
function reel(c, x, r, hot) {
  const y = 60,
    h = 197;
  c.save();
  panel(
    c,
    x,
    y,
    198,
    h,
    16,
    gradient(c, y, h, '#7c698a', '#e8dac8', '#fffce3', '#f6e8d1', '#72557b'),
    hot ? '#ffcb53' : gold,
    7,
  );
  c.clip();
  for (let n = 0; n < 10; n++) {
    const a = mod(r.a + n * STEP + Math.PI, TAU) - Math.PI;
    if (Math.abs(a) > 1.14) continue;
    const ink = n === 7 ? '#ab183c' : n % 2 ? '#713617' : '#352d8c';
    const light = n === 7 ? '#ff5943' : n % 2 ? '#ff9e28' : '#3386fa';
    const v = Math.max(0.15, Math.cos(a));
    c.save();
    c.translate(x + 99, 162 + Math.sin(a) * 176);
    c.scale(1, v);
    c.transform(1, 0, -0.09, 1, 0, 0);
    c.font = '1000 131px ' + fonts;
    c.strokeStyle = '#fffbd9';
    c.lineWidth = 15;
    c.strokeText(n, 0, 1);
    c.strokeStyle = ink;
    c.lineWidth = 9;
    c.strokeText(n, 0, 1);
    c.fillStyle = gradient(c, -55, 112, light, ink, light);
    c.fillText(n, 0, -2);
    c.restore();
  }
  c.fillStyle = gradient(c, y, h, '#0b1023a0', '#ffffff00', '#ffffff14', '#ffffff00', '#071133af');
  c.fillRect(x, y, 198, h);
  c.restore();
  if (hot) panel(c, x + 4, y + 4, 190, h - 8, 12, null, '#fff078', 6);
}
export function screenReels(c, f, t) {
  const { slot: s, info: m } = f;
  const hot = s.reach,
    win = !s.active && s.stop > 0 && s.hold > 0;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = gradient(
    c,
    0,
    320,
    win ? '#cc372b' : hot ? '#b4244e' : '#53326c',
    navy,
    win || hot ? '#882441' : '#30204b',
  );
  c.fillRect(0, 0, 768, 320);
  if (hot || win) glow(c, 384, 156, 432, '#ff9e31');
  panel(c, 7, 7, 754, 306, 15, null, gold, 5);
  label(c, hot ? reachName(s.style) : win ? 'P A Y O U T' : 'MEDAL   STATION', 384, 34, 36, white, 472);
  for (let i = 0; i < 3; i++) reel(c, 67 + i * 218, s.digits[i], (hot && i !== 1) || win);
  for (const side of [-1, 1]) {
    c.save();
    c.translate(384, 158);
    c.scale(side, 1);
    stroke(c, 'M354 -20L320 0L354 20Z', gold, white, 3);
    for (let j = 0; j < 5; j++) {
      const bright = (Math.floor(t * 8) + j) % 3 === 0;
      disk(c, 343 - j * 18, -126, 6, bright ? white : '#b77655');
      disk(c, 335 - j * 24, 129, 6, bright ? white : '#b77655');
    }
    c.restore();
  }
  const double = s.style === 'double' && (s.reach || (s.stop === 15 && win));
  if (double) stroke(c, 'M64 160L386 68L704 160', null, '#27b4de', 6);
  if (win || (hot && s.style === 'seven')) {
    stroke(c, 'M66 161H702', null, '#f968356b', 6);
    for (let i = 0; i < 9; i++) gleam(c, 116 + 68 * i, 162, Math.max(3, 13 + 9 * Math.sin(i + t * 6)));
  }
  const words = win
    ? (s.stop === 50 ? '777' : double ? 'DOUBLE' : 'HIT') + '　＋' + s.stop + ' 枚'
    : s.active
      ? hot
        ? 'R E A C H !'
        : 'S P I N'
      : m.waiting
        ? '残り ' + m.waiting + ' 枚'
        : '狙え  7 7 7';
  label(c, words, 384, 287, 33, win || hot ? white : gold, 360);
  c.restore();
}
export function screenWheel(c, f) {
  const d = f.slot.wheel;
  const big = d.type === 'jackpot',
    result = d.result;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = gradient(c, 0, 320, big ? '#882431' : '#193e64', big ? '#4b1831' : '#171733', navy);
  c.fillRect(0, 0, 768, 320);
  panel(c, 6, 6, 756, 308, 19, null, gold, 5);
  const ps = big ? jackpot : satellite;
  const cx = 200,
    cy = 160,
    r = 118;
  glow(c, cx, cy, 212, big ? '#ff812c' : '#67d9ff');
  disk(c, cx, cy, r * 1.22, navy, gold, 4);
  disk(c, cx, cy, r * 1.16, '#37224e', '#c78447', 4);
  const pick = wheelIndex(d);
  for (let i = 0; i < ps.length; i++) {
    const a = d.wheel + (i * TAU) / 8,
      u = a + TAU / 16,
      p = ps[i];
    c.beginPath();
    c.moveTo(cx, cy);
    c.arc(cx, cy, r, a, a + TAU / 8);
    c.closePath();
    c.fillStyle =
      result && i === pick
        ? '#fc5949'
        : p.jpc || p.value === 300
          ? '#cc7237'
          : i % 2
            ? big
              ? '#782237'
              : '#3459a2'
            : big
              ? '#422546'
              : '#154b6e';
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = gold;
    c.stroke();
    label(c, p.jpc ? 'JPC' : p.value, cx + Math.cos(u) * r * 0.72, cy + Math.sin(u) * r * 0.72, 23, white, 48);
    for (let j = 0; j < 4; j++) {
      const h = a + (TAU * j) / 32;
      disk(c, cx + Math.cos(h) * r * 1.088, cy + Math.sin(h) * r * 1.088, 3, j % 2 ? gold : white);
    }
  }
  disk(c, cx, cy, r * 0.32, navy, gold, 4);
  disk(c, cx, cy, r * 0.21, gradient(c, cy - 25, 52, white, gold, '#954723'));
  const x = cx + Math.cos(d.ball) * r * d.radius,
    y = cy + Math.sin(d.ball) * r * d.radius;
  const ball = c.createRadialGradient(x - 5, y - 8, 1, x, y, 17);
  ball.addColorStop(0, '#ffffff');
  ball.addColorStop(0.35, '#ffe77b');
  ball.addColorStop(1, '#d14812');
  disk(c, x, y, result ? 15 : 14, ball, white, 3);
  const target = result || ps[pick];
  label(c, big ? 'JACKPOT CHANCE' : 'SATELLITE', 552, 69, 34, gold, 346);
  label(c, target.jpc ? 'JPC' : target.value + (result ? ' 枚' : ''), 552, 153, 82, result ? white : gold, 336);
  label(
    c,
    result ? (result.jpc ? '次の抽選へ' : '盤面に払い出し') : big ? '300枚を狙え！' : 'JPCで次の抽選へ',
    552,
    228,
    31,
    white,
    350,
  );
  if (f.slot.waiting) label(c, '次のボール  × ' + f.slot.waiting, 552, 277, 25, '#ffebce');
  c.restore();
}

// The real wheel appears once in the larger panel. The cabinet chases the
// occupied pocket on its eight-segment marquee until the orb settles.
export function screenChase(c, f, t) {
  const s = f.slot,
    d = s.wheel,
    i = wheelIndex(d);
  if (s.stop && s.hold > 0 && !d.result) {
    screenReels(c, f, t);
    return;
  }
  const royal = d.type === 'jackpot',
    light = royal ? '#ffb14d' : '#5df6ff';
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.fillStyle = gradient(c, 0, 320, royal ? '#b41c32' : '#094872', navy, '#351637');
  c.fillRect(0, 0, 768, 320);
  panel(c, 8, 8, 752, 304, 15, null, gold, 5);
  glow(c, 384, 162, 226, royal ? '#aa302a' : '#283791');
  const step = d.result?.value === 300 ? 'JACKPOT' : d.result?.jpc ? 'JPC !' : royal ? 'STAGE  2' : 'STAGE  1';
  c.font = '1000 103px ' + fonts;
  c.lineWidth = 15;
  c.strokeStyle = '#321322';
  c.strokeText(step, 384, 149, 631);
  label(c, step, 384, 149, 103, gradient(c, 95, 95, white, gold, light), 631);
  for (let j = 0; j < 8; j++) {
    const active = j === i,
      x = 65 + j * 91;
    const color = active ? light : royal ? '#722338' : '#293b62';
    for (const y of [49, 271]) {
      panel(c, x - 35, y - 16, 70, 32, 8, color, active ? white : '#c6b6aca6', 4);
      if (active) {
        glow(c, x, y, 56, light);
        gleam(c, x, y, 21);
      }
    }
  }
  label(c, royal ? '最大  300  枚' : 'JPC で 2 回目の抽選へ', 384, 223, 34, white);
  c.restore();
}
