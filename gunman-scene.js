const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
// Frontier town and articulated cut-outs, in local stage units.
// The backdrop is a single cached layer. Only the cast, dust and shots move.
const TAU = Math.PI * 2;
const clamp = (n) => Math.max(0, Math.min(1, n));
const paths = new Map();

function shape(c, color, d) {
  let path = paths.get(d);
  if (!path) {
    path = new Path2D(d);
    paths.set(d, path);
  }
  c.fillStyle = color;
  c.fill(path);
}
function box(c, color, x, y, w, h) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function oval(c, color, x, y, w, h = w, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, w, h, angle, 0, TAU);
  c.fillStyle = color;
  c.fill();
}
function stroke(c, color, r, x, y, xx, yy) {
  c.strokeStyle = color;
  c.lineWidth = r;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(xx, yy);
  c.stroke();
}
function glow(c, x, y, r, color) {
  const light = c.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, color.slice(0, 7) + '00');
  oval(c, light, x, y, r);
}
function vertical(c, y, h, stops) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

function saloon(c, x, y, s, mirror) {
  c.save();
  c.translate(x, y);
  c.scale(mirror ? -s : s, s);
  const plank = '#532e34',
    shade = '#2c1e2b';
  // Stepped parapet, weathered boards and a recessed porch.
  shape(c, plank, 'M-95 0V-106H-69V-123H-55V-141H55V-123H69V-106H95V0Z');
  for (let i = 0; i < 14; i++) {
    const width = i < 3 ? 55 : i < 5 ? 68 : 95;
    box(c, '#38243391', -width, -138 + i * 9, width * 2, 1.4);
  }
  box(c, '#aa6448', -57, -142, 114, 2.7);
  box(c, '#38232a', -49, -134, 98, 25);
  box(c, '#90533a', -45, -132, 90, 1.3);
  box(c, '#90533a', -45, -112, 90, 1.3);
  c.save();
  if (mirror) c.scale(-1, 1);
  c.fillStyle = '#e8a96a';
  c.textAlign = 'center';
  c.font = 'bold 14px Georgia,serif';
  c.fillText(mirror ? 'HOTEL' : 'SALOON', 0, -117);
  c.restore();
  for (let j = -3; j <= 3; j++) {
    const x = j * 24;
    box(c, shade, x - 8, -100, 16, 26);
    box(c, j % 3 ? '#bb6240' : '#ed9851', x - 6, -97, 12, 21);
    box(c, shade, x - 1, -100, 2, 26);
    box(c, shade, x - 8, -89, 16, 2);
  }
  box(c, shade, -97, -66, 194, 66);
  box(c, '#522f39', -92, -46, 184, 40);
  box(c, '#21192b', -18, -53, 36, 53);
  for (const d of [-1, 1]) {
    box(c, '#784133', d > 0 ? 1 : -15, -38, 14, 25);
    for (let j = 0; j < 6; j++) box(c, '#3d262a', d > 0 ? 1 : -15, -35 + j * 4, 14, 1);
    box(c, '#f4954e', d * 52 - 19, -46, 38, 25);
    box(c, shade, d * 52 - 19, -35, 38, 3);
    for (let j = -1; j <= 1; j++) box(c, shade, d * 52 + j * 9 - 1, -46, 2, 26);
    box(c, '#93563d', d * 52 - 19, -21, 38, 2);
    glow(c, d * 52, -30, 36, '#f999421c');
  }
  for (const post of [-91, -31, 31, 91]) {
    box(c, shade, post - 3, -68, 6, 68);
    box(c, '#975839', post + 2, -68, 1.2, 68);
    stroke(c, shade, 4, post, -43, post + (post > 0 ? -17 : 17), -64);
  }
  box(c, shade, -103, -69, 206, 7);
  box(c, '#b96a42', -104, -71, 208, 2);
  for (let x = -98; x <= 98; x += 8) box(c, shade, x - 1, -85, 2, 15);
  box(c, shade, -101, -86, 201, 3);
  box(c, '#c67446', -101, -87, 201, 1);
  for (let i = 0; i < 3; i++) box(c, i % 2 ? '#50303a' : '#281c2a', -104 - i * 2, -6 + i * 4, 208 + i * 4, 4);
  c.restore();
}
function tower(c, x, y, s) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  const iron = '#402636';
  for (const f of [-1, 1]) {
    stroke(c, iron, 5, f * 28, 1, f * 19, -101);
    stroke(c, iron, 2, f * 26, -6, -f * 23, -47);
    stroke(c, iron, 2, f * 23, -49, -f * 20, -94);
  }
  box(c, iron, -24, -48, 48, 4);
  box(c, '#794139', -29, -146, 58, 52);
  for (let i = -26; i <= 27; i += 5) box(c, '#4e2932', i, -146, 1, 51);
  for (const y of [-141, -122, -103]) box(c, iron, -30, y, 60, 3);
  box(c, iron, -35, -96, 70, 6);
  shape(c, iron, 'M-35-145L0-161 35-145Z');
  stroke(c, '#e9985a', 1, -34, -145, 0, -161);
  for (let i = 0; i < 17; i++) box(c, iron, 31, -90 + i * 5.4, 7, 1);
  box(c, iron, 31, -94, 1, 94);
  box(c, iron, 38, -94, 1, 94);
  c.restore();
}
function cactus(c, x, y, s, dir) {
  c.save();
  c.translate(x, y);
  c.scale(s * dir, s);
  shape(
    c,
    '#291e2d',
    'M-7 0V-43Q-33-43-33-68V-81Q-29-91-23-82V-65Q-23-54-7-56V-102Q0-117 8-102V-69Q21-68 21-83V-92Q26-102 31-93V-81Q31-60 8-58V0Z',
  );
  stroke(c, '#87503c', 1.4, 6, -99, 6, -13);
  c.restore();
}
function paintTown(c, w, h, span = w) {
  // Seeded once for each size. Cosmetic grain never consumes the game RNG.
  let seed = 815;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const floor = h * 0.705,
    s = Math.min(span / 900, h / 460) * 1.16;
  const sky = vertical(c, 0, h, [
    [0, '#342238'],
    [0.24, '#a74f4a'],
    [0.46, '#fb9556'],
    [0.66, '#ffce7d'],
    [0.81, '#c9774c'],
    [1, '#35202e'],
  ]);
  box(c, sky, 0, 0, w, h);
  const sun = Math.min(span * 0.228, h * 0.23);
  glow(c, span * 0.5, h * 0.505, sun * 2.75, '#ffe691bd');
  oval(c, '#fff3b5', span * 0.5, h * 0.505, sun);
  for (let i = 0; i < 28; i++) {
    const x = random() * w,
      y = (random() * 0.45 + 0.06) * h;
    oval(
      c,
      i % 4 ? '#ffa9742b' : '#f9cca32b',
      x,
      y,
      w * (0.035 + random() * 0.17),
      h * (0.0015 + random() * 0.009),
    );
  }
  for (let i = 0; i < 7; i++) {
    const y = h * 0.52 + i * h * 0.023;
    box(c, '#ffa8618a', span * 0.5 - sun - 1, y, sun * 2 + 2, 1 + i * 0.42);
  }
  c.save();
  // Keep the notch between the mesas directly behind the sun.
  c.translate(span - w, 0);
  c.scale((2 * w - span) / 1000, h / 600);
  shape(
    c,
    '#bd6051',
    'M0 218L111 237 154 219 167 167 235 162 242 227 257 234 276 233 280 198 298 195 306 238 340 268 418 305 512 322 648 307 718 272 761 229 778 150 829 152 840 216 912 240 1000 211V480H0Z',
  );
  shape(
    c,
    '#894052',
    'M0 223L90 277 150 280 198 241 253 293 276 320 300 322 317 268 341 266 350 248 374 249 385 310 434 336 538 352 617 323 639 269 652 269 656 241 698 243 707 287 751 309 817 259 900 272 1000 217V470H0Z',
  );
  shape(c, '#693347', 'M0 341L152 299 270 349 391 369 519 358 612 374 755 349 860 313 1000 326V470H0Z');
  shape(c, '#5a2d3e', 'M0 335Q142 371 251 361L381 393Q510 371 600 395L763 367 819 364 1000 326V490H0Z');
  c.restore();
  box(
    c,
    vertical(c, floor, h - floor, [
      [0, '#c3744c'],
      [0.26, '#905143'],
      [0.55, '#633344'],
      [1, '#271e2f'],
    ]),
    0,
    floor,
    w,
    h - floor,
  );
  for (let i = 0; i < 180; i++) {
    const y = floor + random() * h * 0.3,
      x = random() * w;
    oval(c, i % 2 ? '#ffc67c20' : '#3b253342', x, y, (3 + random() * 22) * s, random() * 1.4 * s);
  }
  // Telegraph wires recede toward the road's vanishing point.
  for (const d of [-1, 1]) {
    let last;
    for (let i = 0; i < 6; i++) {
      const k = 1 / (1 + i * 0.68),
        x = span * 0.5 + d * span * (0.08 + k * 0.31);
      const y = floor - h * 0.26 * k;
      stroke(c, '#51283a', Math.max(0.9, 5 * s * k), x, y, x, floor);
      stroke(c, '#51283a', Math.max(0.7, 4 * s * k), x - 15 * s * k, y + 8 * s * k, x + 15 * s * k, y + 8 * s * k);
      if (last) {
        c.strokeStyle = '#412438';
        c.lineWidth = Math.max(0.65, s * k);
        c.beginPath();
        c.moveTo(last.x, last.y);
        c.quadraticCurveTo((x + last.x) / 2, y + 14 * k * s, x, y);
        c.stroke();
      }
      last = { x, y };
    }
  }
  tower(c, w * 0.8, floor, s * 1.05);
  saloon(c, span * 0.09, floor + h * 0.015, s * 0.96, false);
  saloon(c, w * 0.94, floor + h * 0.024, s * 0.83, true);
  cactus(c, span * 0.22, floor, s * 0.58, 1);
  cactus(c, w * 0.965, h * 0.84, s * 1.06, -1);
  for (let i = 0; i < 28; i++) {
    const x = random() * w,
      y = h * (0.71 + random() * 0.27);
    if (x > span * 0.28 && x < span * 0.72) continue;
    for (let j = 0; j < 11; j++) {
      const a = random() * Math.PI;
      stroke(c, '#311f2aa1', 1.1 * s, x, y, x + Math.cos(a) * 16 * s, y - Math.sin(a) * random() * 18 * s);
    }
  }
  const vignette = c.createRadialGradient(
    span * 0.5,
    h * 0.5,
    Math.min(w, h) * 0.24,
    span * 0.5,
    h * 0.5,
    Math.hypot(w, h) * 0.52,
  );
  vignette.addColorStop(0, '#21122500');
  vignette.addColorStop(1, '#180b24a8');
  box(c, vignette, 0, 0, w, h);
}

const ink = '#1e1928',
  lit = '#f1b865';
const scarves = ['#e15032', '#c23626', '#6a67a0', '#ca516b', '#b69868'];
function stetson(c, shade, band) {
  shape(c, shade, 'M-23-1L-19-20Q-19-26-12-25L-1-21Q4-20 13-23Q18-26 19-18L23-1Z');
  shape(c, band, 'M-21-9L21-8 23-3-22-2Z');
  shape(c, ink, 'M-43-9Q-24-1 16-4Q28-4 40-11Q37-1 30 2Q10 7-27 4Q-42 2-43-9Z');
  shape(c, lit, 'M-12-25Q-4-24 1-23L14-24Q18-24 19-21L22-10 17-18Q16-22 13-21L1-20Z');
  shape(c, '#fac775', 'M12-3Q30-6 40-11L37-8Q27-3 12-3Z');
  box(c, '#291e2a', -2, -10, 6, 7);
  box(c, '#f2bd6a', -1, -9, 4, 5);
}

function boot(c, x, sign) {
  c.save();
  c.translate(x, 0);
  c.scale(sign, 1);
  shape(c, ink, 'M-10-31L9-29L8-11 21-6Q27-5 25 0H6L1-2 0 1H-11L-8-13Z');
  shape(c, '#503441', 'M-6-10L7-13 9-9-8-5Z');
  stroke(c, '#b58150', 1, -7, -10, -15, -9);
  oval(c, '#ae7043', -15, -9, 2.3);
  stroke(c, '#94583d', 1, 7, -11, 17, -7);
  c.restore();
}

function rider(c, x, y, s, dir, side, pose, age, hitAge, time, rival, reduced) {
  const hit = pose === 'hit';
  const wind = Math.sin(time * 2.8 + side) * 2.8;
  const recoil = !reduced && age < 0.26 ? Math.sin((age / 0.26) * Math.PI) * Math.exp(-age * 4.5) * 1.65 : 0;
  const flinch = hit ? (reduced ? 0.6 : clamp(hitAge * 7)) : 0;
  const breath = Math.sin(time * 2.1 + side);
  const coat = side ? '#332332' : '#222139';
  const scarf = side ? scarves[rival % scarves.length] : '#66b9bc';
  c.save();
  c.translate(x, y);
  c.scale(s * dir, s);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  oval(c, '#20162480', -11, 0, 68, 5);
  shape(c, '#251b2977', 'M-34-2L32-2-45 13-100 13Z');
  const shift = breath * 1.4 - flinch * 12 - recoil * 3;
  const bend = flinch * 6 + recoil * 3;
  c.save();
  c.translate(shift, bend);
  shape(c, ink, 'M-21-93L-32-55-42-40-34-41-39-26-17-40-13-63 18-44 28-36 24-82Z');
  c.restore();
  for (const sign of [-1, 1]) {
    const foot = sign * 24;
    // Feet stay planted through the recoil. Move the knee with the pelvis.
    const knee = sign * 18 + shift * 0.45 + 4 * flinch;
    stroke(c, ink, 19, shift + sign * 9, -80 + bend, knee, -47 + bend * 0.5);
    stroke(c, ink, 16, knee, -47 + bend * 0.5, foot, -20);
    stroke(c, '#453245', 3, knee + sign * 5, -44 + bend * 0.5, foot + sign * 3, -25);
    if (sign === 1) stroke(c, '#bc7247', 1, knee + 9, -44, foot + 9, -25);
    boot(c, foot, sign);
  }
  c.translate(shift, -80 + bend);
  c.rotate(-recoil * 0.08 - flinch * 0.49 + breath * 0.012);
  // A loose back arm, long coat, embroidered waistcoat and brass belt.
  shape(c, ink, 'M-22-54Q-40-46-40-19L-28-2-20-10-27-25-12-49Z');
  shape(c, coat, 'M-15-58L7-60 23-52 25-41 18-10 24 10-24 10-19-19-29-50Z');
  shape(c, '#8b5746', 'M-7-51L10-57 7-23 1-19Z');
  shape(c, ink, 'M-14-56L-2-49 5-17-20-43-13-46-20-47Z');
  shape(c, '#513446', 'M14-57L24-47 15-45 19-42 5-18Z');
  stroke(c, '#a06b49', 1, 18, -43, 7, -20);
  for (let i = 0; i < 3; i++) oval(c, '#bb8453', 1, -27 + i * 5, 1);
  shape(c, '#5c3433', 'M-23-12L21-9 23 0-23-3Z');
  box(c, '#e8aa56', -1, -12, 10, 10);
  box(c, '#563535', 1, -10, 6, 6);
  for (let i = 0; i < 4; i++) box(c, '#eeb265', -19 + i * 3.7, -11 + i * 0.36, 2, 6);
  shape(c, ink, 'M-27-6L-14-6-17 18-27 20-31 0Z');
  stroke(c, '#644039', 2, -29, 0, -18, 2);
  // Head in profile, caught in the last light.
  c.save();
  c.translate(0, -70 + breath * 0.6);
  c.rotate(-flinch * 0.21);
  shape(c, ink, 'M-16-5Q-14-18 0-17Q13-19 16-2L19 4 16 6 16 14 10 20-6 24-10 13-18 17-14 9-21 9Z');
  shape(c, '#754339', 'M1-3L14-1 20 5 15 6 14 13 9 14 4 10-1 11Z');
  shape(c, '#ffb868', 'M12-2L16 0 20 5 16 5 13 3Z');
  stroke(c, ink, 2, 4, 2, 12, 1);
  box(c, '#ffe095', 10, 2, 2, 1.5);
  shape(c, ink, 'M3 9L13 7 19 11 12 10 8 12 4 16Z');
  if (side && rival === 3) shape(c, '#813d32', 'M-10-7C-26 20-12 42-34 44Q-26 23-22 2Z');
  if (!hit || reduced || hitAge < 0.045) {
    c.save();
    c.translate(-1, -3);
    c.rotate(breath * 0.012);
    stetson(c, ink, side ? '#87563e' : '#a16341');
    c.restore();
  }
  c.restore();
  c.save();
  c.translate(-5, -54);
  c.rotate(wind * 0.027 - recoil * 0.26);
  shape(c, scarf, 'M-3 0Q-18-12-40-7L-30-4-48-2Q-30-1-22 2L-1 6Z');
  c.restore();
  shape(c, scarf, 'M-15-60Q5-51 16-58L11-45 3-40-6-50-16-51Z');
  stroke(c, '#ffc77a', 1.2, 15, -55, 11, -47);
  if (!side || rival === 3) {
    c.save();
    c.translate(-10, -37);
    shape(c, '#f5b552', 'M0-6L2-2 6-2 3 1 4 5 0 3-4 5-3 1-6-2-2-2Z');
    c.restore();
  }
  // Aim and recoil share a shoulder pivot with the muzzle effect.
  c.save();
  c.translate(14, -43);
  const aim = pose === 'shoot' ? -recoil * 0.24 : pose === 'feint' ? 0.78 : hit ? 1.85 : 1.32 + breath * 0.03;
  c.rotate(aim);
  const fold = pose === 'shoot' ? 0 : pose === 'feint' ? -0.42 : 0.36;
  shape(c, ink, 'M-4-8Q-9-5-5 6L20 8 26 6 25-8Z');
  stroke(c, '#755046', 1, 0, -8, 23, -7);
  c.translate(22, 0);
  c.rotate(fold);
  shape(c, ink, 'M0-8L24-5 24 6-2 8Z');
  box(c, '#724135', 19, -6, 5, 12);
  box(c, '#bf7e47', 23, -6, 1.5, 12);
  if (pose === 'shoot') {
    shape(c, ink, 'M22-10L50-10 50-4 32-3 30 5 25 8 20 6 23-4 19-7Z');
    box(c, '#b98358', 27, -11, 23, 1.8);
    box(c, '#544052', 25, -11, 10, 7);
    box(c, ink, 45, -13, 3, 3);
    if (age < 0.11 && !reduced) {
      c.save();
      c.translate(50, -7);
      c.scale(1 - age * 5, 1 - age * 5);
      glow(c, 12, 0, 43, '#ffb74ad9');
      shape(c, '#ffe599', 'M0-3L14-15 12-6 40-9 22-1 46 7 12 4 17 16 0 3Z');
      shape(c, '#fffbed', 'M0-2L23-4 15 1 28 3 0 3Z');
      c.restore();
    }
  }
  oval(c, '#754835', 25, 0, 6.2, 5.5);
  stroke(c, '#bc8056', 1, 24, -5, 29, -3);
  c.restore();
  c.restore();
  if (hit && hitAge >= 0.045 && !reduced) {
    const p = clamp((hitAge - 0.045) * 2.4);
    c.save();
    c.translate(x - dir * s * (12 + 68 * p), y + s * (-153 - 181 * p + 266 * p * p));
    c.scale(s * dir, s);
    c.rotate(-p * 3.5);
    stetson(c, ink, '#a16341');
    c.restore();
  }
}

function plume(c, x, y, age, s, dir, quick) {
  if (age < 0 || age > 0.44) return;
  const p = age / 0.44;
  c.save();
  for (let j = 0; j < 7; j++) {
    const u = clamp(1.35 * p - j * 0.038);
    c.globalAlpha = 0.28 * (1 - u);
    oval(
      c,
      '#fff5d6',
      x + dir * (8 + u * (15 + j * 4)) * s,
      y - (u * u * 47 + Math.cos(j * 6.7 + u) * 7) * s,
      s * (2 + j + 11 * u),
    );
  }
  c.globalAlpha = 1;
  if (p < 0.35) {
    c.globalAlpha = (0.35 - p) * 2;
    const end = x + dir * s * 142;
    stroke(c, '#fff4bc', quick ? 3 : 1, x, y, end, y);
  }
  c.restore();
}

function impact(c, x, y, age, s, quick) {
  if (age < 0 || age > 0.55) return;
  const p = age / 0.55;
  c.save();
  c.translate(x, y);
  c.globalAlpha = 1 - p;
  c.strokeStyle = '#ffdf81';
  c.lineWidth = 2 * s * (1 - p);
  c.beginPath();
  c.arc(0, 0, s * (5 + 43 * (1 - (1 - p) ** 3)), 0, TAU);
  c.stroke();
  const count = quick ? 26 : 16;
  for (let i = 0; i < count; i++) {
    const angle = (i * TAU) / count + 0.3 * Math.sin(i * 7);
    const v = s * (36 + ((i * 93) % 66)),
      u = 1 - (1 - p) ** 2;
    const dx = Math.cos(angle) * v,
      dy = Math.sin(angle) * v;
    stroke(
      c,
      i % 2 ? '#fff8bc' : '#ffa640',
      (1 + (i % 3)) * s,
      u * dx,
      u * dy + v * p * p * 0.55,
      (u - 0.17 * (1 - p)) * dx,
      (u - 0.17 * (1 - p)) * dy + v * p * p * 0.55,
    );
  }
  c.restore();
}

function wind(c, w, h, s, t) {
  for (let i = 0; i < 30; i++) {
    const x = ((i * 83 + t * (16 + (i % 4) * 9)) % (w + 100)) - 50;
    const y = h * (0.625 + (i % 9) * 0.035) + Math.sin(t + i) * 6;
    box(c, i % 3 ? '#f0ad6e40' : '#ffcc8533', x, y, 1 + (i % 4) * s, 1);
  }
  const r = 14 * s;
  const x = ((t * 39) % (w + 110)) - 55;
  c.save();
  c.translate(x, h * 0.913 - Math.abs(Math.sin(t * 5)) * r * 0.31);
  oval(c, '#241b2c65', -4, r, 1.35 * r, 0.18 * r);
  c.rotate(t * 2.9);
  c.lineWidth = Math.max(0.7, s * 0.9);
  for (let i = 0; i < 9; i++) {
    c.strokeStyle = i % 2 ? '#df905a' : '#995039';
    c.beginPath();
    c.ellipse(i % 3, r * 0.1, r * (0.78 + (i % 3) * 0.15), r * 0.48, i * 2.1, 0, TAU);
    c.stroke();
  }
  c.restore();
}
function crow(c, w, h, u, s) {
  c.save();
  c.translate(w * u, h * 0.44 + Math.sin(u * 9) * 8);
  c.scale(s, s);
  oval(c, ink, 0, 0, 11, 4);
  shape(c, ink, 'M-8-2L-19-6-15 2-6 2M6-3L10-7 16-5 21-2 14-2 8 3Z');
  c.scale(1, 0.25 + Math.cos(u * 20));
  shape(c, ink, 'M-3 4L-10-11-29-19-19-20-28-24-13-21 1-14 11-21 25-25 18-19 28-21 16-13 5 3Z');
  c.restore();
}

export function frontier(canvas, motion) {
  const c = canvas.getContext('2d', { alpha: false });
  const backdrop = document.createElement('canvas');
  const background = backdrop.getContext('2d', { alpha: false });
  let w = 0,
    h = 0,
    dpr = 1;
  const fire = [null, null],
    hit = [null, null];
  let poster = null,
    painted;
  function resize(width, height, scale, title) {
    // Fit the duel in the exposed strip between the title and the controls.
    // Measure on layout changes only; live rounds always use the full arena.
    if (title) {
      const y = Math.min(title.text * 0.57, title.height * 0.56);
      const bottom = title.height < height ? Math.min(height, title.height + 8) : height;
      const room = bottom - y;
      const foot = y + room * 0.848;
      const size = Math.min(title.width / 455, room / 343, (foot - title.text - 5) / 202);
      poster = { y, width: title.width, height: room, foot, size: Math.max(0, size) };
    }
    if (w === width && h === height && dpr === scale) return;
    painted = undefined;
    w = width;
    h = height;
    dpr = scale;
    backdrop.width = canvas.width = Math.max(1, Math.round(w * dpr));
    backdrop.height = canvas.height = Math.max(1, Math.round(h * dpr));
    background.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function compose(view) {
    if (painted === view) return;
    painted = view;
    if (!view) return paintTown(background, w, h);
    const { y, width, height } = view;
    const dark = '#271929';
    box(background, dark, 0, 0, w, h);
    background.save();
    background.translate(0, y);
    paintTown(background, w, height, width);
    const edges = vertical(background, 0, height, [
      [0, dark],
      [0.39, '#27192900'],
      [0.89, '#27192900'],
      [1, dark],
    ]);
    box(background, edges, 0, 0, w, height);
    background.restore();
  }
  function paint(now, time, mode, poses, rival, feint) {
    if (!w || !h) return;
    const quiet = motion.matches;
    const view = mode === 'menu' ? poster : null;
    compose(view);
    const s = view ? view.size : Math.min(w / 485, h / 421) * 1.08;
    const ground = view ? view.foot : h * (w > h * 1.4 ? 0.854 : 0.803);
    const width = view?.width ?? w;
    const feet = [width * 0.24, width * 0.76];
    const ages = fire.map((f) => (f ? Math.max(0, now - f.at) / 1000 : Infinity));
    const latest = Math.min(...ages);
    const kick = quiet ? 0 : clamp(1 - latest / 0.32) ** 2;
    const quick = fire.some((f) => f?.quick);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.save();
    if (kick > 0) {
      const zoom = 1 + kick * (quick ? 0.077 : 0.049);
      c.translate(w * 0.5 + kick * Math.sin(now * 0.125) * 4, h * 0.55 + kick * Math.cos(now * 0.15) * 3);
      c.scale(zoom, zoom);
      c.translate(-w * 0.5, -h * 0.55);
    }
    c.drawImage(backdrop, 0, 0, w, h);
    if (!quiet) {
      c.save();
      if (view) c.translate(0, view.y);
      wind(c, width, view?.height ?? h, s, time);
      c.restore();
    }
    if (mode !== 'local') {
      for (let i = 0; i < 2; i++) {
        if (poses[i] === 'hit' && hit[i] === null) hit[i] = now;
        const dir = i ? -1 : 1,
          age = ages[i],
          struck = hit[i] === null ? Infinity : (now - hit[i]) / 1000;
        rider(c, feet[i], ground, s, dir, i, poses[i], age, struck, time, rival, quiet);
        if (quiet) continue;
        plume(c, feet[i] + dir * 86 * s, ground - 130 * s, age, s, dir, quick);
        if (struck < 0.6) impact(c, feet[i] - dir * s * 3, ground - s * 152, struck, s, quick);
        const point = fire[i]?.point;
        if (point) impact(c, point.x * w, point.y * h, age, Math.max(0.67, s), quick);
      }
    }
    if (feint?.kind === 'crow') {
      const u = quiet ? 0.5 : (now - feint.time) / feint.duration;
      crow(c, w, h, u, Math.max(0.84, s));
    }
    c.restore();
  }
  return {
    resize,
    paint,
    fire(side, point, quick) {
      fire[side] = { at: playClock.performance.now(), point, quick };
    },
    reset() {
      fire.fill(null);
      hit.fill(null);
    },
  };
}
