// 「百の福と、ひとつのお返し」. Draw each shot at its timeline position so
// scrubbing, resizing and a slow device never change the story or the score.
const DURATION = 24;
const TAU = Math.PI * 2;
const clamp = (x) => Math.min(1, Math.max(0, x));
function ease(t, from, to) {
  const u = clamp((t - from) / (to - from));
  return u * u * (3 - 2 * u);
}
const fill = (ctx, color) => {
  ctx.fillStyle = color;
  ctx.fill();
};
function ellipse(ctx, x, y, rx, ry, color, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  fill(ctx, color);
}
function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}
function band(ctx, y1, y2, ...colors) {
  const result = ctx.createLinearGradient(0, y1, 0, y2);
  colors.forEach((color, i) => result.addColorStop(i / (colors.length - 1), color));
  return result;
}
function glow(ctx, x, y, radius, color) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, color);
  light.addColorStop(1, 'rgba(255,190,96,0)');
  rect(ctx, x - radius, y - radius, radius * 2, radius * 2, light);
}
function points(ctx, line) {
  ctx.beginPath();
  ctx.moveTo(line[0], line[1]);
  for (let i = 2; i < line.length; i += 2) ctx.lineTo(line[i], line[i + 1]);
}
function polygon(ctx, color, ...line) {
  points(ctx, line);
  ctx.closePath();
  fill(ctx, color);
}
// Only constant outlines are cached. All moving geometry uses the drawing context.
const paths = new Map();
function shape(ctx, color, outline, width = 0) {
  if (!paths.has(outline)) paths.set(outline, new Path2D(outline));
  if (width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(paths.get(outline));
  } else {
    ctx.fillStyle = color;
    ctx.fill(paths.get(outline));
  }
}
function label(ctx, text, x, y, size, color, max = 900) {
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + size + 'px "Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP",serif';
  ctx.fillText(text, x, y, max);
}
function sparkle(ctx, x, y, r, color) {
  polygon(
    ctx,
    color,
    x - r,
    y,
    x - r * 0.18,
    y - r * 0.2,
    x,
    y - r * 1.55,
    x + r * 0.18,
    y - r * 0.2,
    x + r,
    y,
    x + r * 0.18,
    y + r * 0.2,
    x,
    y + r * 1.55,
    x - r * 0.18,
    y + r * 0.2,
  );
}
function blossom(ctx, x, y, size, tint, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  for (let i = 0; i < 5; i++) {
    ctx.rotate(TAU / 5);
    ellipse(ctx, 0, -size * 0.56, size * 0.48, size * 0.55, tint);
  }
  ellipse(ctx, 0, 0, 0.23 * size, 0.23 * size, '#edaa46');
  for (let i = 0; i < 5; i++) {
    ctx.rotate(TAU / 5);
    ellipse(ctx, 0, -size * 0.37, 0.052 * size, 0.052 * size, '#ffe2a2');
  }
  ctx.restore();
}
function stars() {
  let seed = 1121;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 100 }, (_, i) => ({
    u: rnd(),
    v: rnd(),
    r: 1.3 + rnd() * 3,
    tilt: rnd() * TAU,
    phase: i / 100,
  }));
}
const wishes = stars();
function night(ctx, width, t) {
  rect(ctx, -width / 2, 0, width, 720, band(ctx, 0, 720, '#0c102c', '#203867', '#783957'));
  glow(ctx, 0, 358, 410, '#ac66917a');
  for (const star of wishes) {
    const x = (star.u - 0.5) * width,
      y = star.v * 700;
    const r = 0.35 + star.r * (1 + Math.sin(2 * t + star.tilt)) * 0.26;
    if (star.r > 3.85) sparkle(ctx, x, y, r * 1.85, '#ffeaad');
    else ellipse(ctx, x, y, r, r, '#ffe3a5aa');
  }
}
function cloud(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  shape(
    ctx,
    color,
    'M-170 0h75a7 7 0 0 0 0-14h-18a8 8 0 0 1 0-16H21a9 9 0 0 1 0 18H-4a6 6 0 0 0 0 12h133a10 10 0 0 1 0 20H48a6 6 0 0 0 0 12h31a7 7 0 0 1 0 14H-51a7 7 0 0 1 0-14h22a6 6 0 0 0 0-12h-141a10 10 0 1 1 0-20Z',
  );
  ctx.restore();
}
function paper(ctx, size) {
  ctx.save();
  ctx.scale(size, size);
  rect(ctx, -88, -127, 176, 254, '#912731');
  rect(ctx, -86, -130, 172, 252, band(ctx, -130, 122, '#ff6c4e', '#c52b39', '#9f1c39'));
  shape(ctx, '#871732', 'M-86-126L0-66 86-126V-108L0-51-86-108Z');
  shape(ctx, '#fff2ce', 'M-86-130H86L10-78Q0-70-10-78Z');
  rect(ctx, -83, 106, 166, 3, '#ffc674');
  rect(ctx, -83, 113, 166, 2, '#ffde91');
  for (let i = 0; i < 5; i++) {
    blossom(ctx, -68 + i * 34, 92, 7, '#ffd58f', i * 0.3);
  }
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    for (let i = 0; i < 3; i++) {
      ctx.translate(0, 3.6);
      shape(ctx, i === 1 ? '#eab04c' : '#ffefae', 'M-87-53H0C65-110 77-40 9-49Q42-43 51-7', 2.4);
    }
    ctx.restore();
  }
  blossom(ctx, 0, -47, 16, '#fff6d1', 0.4);
  ['お', '年', '玉'].forEach((c, i) => label(ctx, c, 0, -5 + i * 32, 32, '#fff7d6'));
  ctx.restore();
}
function opening(ctx, w, time, still) {
  const t = still ? 2.5 : time;
  night(ctx, w, t);
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1;
    cloud(ctx, side * (w * 0.36 + 35 * Math.cos(t * 0.45 + i)), 120 + i * 150, 1.25, '#fdba7938');
    cloud(ctx, side * (w * 0.39 + 33 * Math.cos(t * 0.45 + i)), 105 + i * 150, 0.65, '#efbb7830');
  }
  ctx.save();
  const z = Math.min(1, w / 505);
  ctx.translate(0, 342);
  ctx.scale(z, z);
  const bloom = ease(t, 2, 4.35);
  glow(ctx, 0, 0, 215 + bloom * 70, '#f7a744b5');
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, 186 + i * 28, 0, TAU);
    ctx.strokeStyle = '#ffdc9666';
    ctx.lineWidth = i + 1;
    ctx.stroke();
  }
  for (const star of wishes) {
    const a = star.phase * TAU * 2 + t * 0.5 + star.v * 0.17;
    const join = ease(t, star.v, 2.3 + star.v);
    const fold = ease(t, 3.3 + star.u * 0.5, 4.38);
    const r = (200 + (1 - join) * (star.u * 400 + 150)) * (1 - fold);
    const x = r * Math.cos(a),
      y = r * Math.sin(a);
    const size = star.r * (1.55 + 0.35 * Math.cos(t * 5 + star.tilt));
    if (star.r > 3.75) sparkle(ctx, x, y, size * 1.45, '#fffacb');
    else ellipse(ctx, x, y, size, size, '#ffd47d');
  }
  ctx.translate(0, 6 * Math.sin(t * 2));
  ctx.rotate(0.14 * Math.sin(t * 1.5));
  paper(ctx, 0.75 + 0.32 * ease(t, 0, 1.1) + 0.08 * bloom);
  ctx.restore();
}

function fuji(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  shape(ctx, '#47406a', 'M-450 244Q-185 181-41 0L-26 3-9-2 15 0 23-3 42 0Q162 167 450 244Z');
  shape(ctx, '#2c315f', 'M-450 244Q-185 181-41 0L-12 2-92 108-50 82-251 244Z');
  shape(ctx, '#bd5770', 'M14 0L40 1Q162 167 450 244H306L142 146 222 175 70 60 110 116Z');
  shape(
    ctx,
    '#fff2d6',
    'M-153 110Q-91 60-41 0L-26 3-9-2 15 0 23-3 42 0Q82 54 141 99L104 80 119 104 66 62 55 68 41 49 43 86 16 38 3 73-5 41-30 87-32 63-81 106-65 76Z',
  );
  shape(ctx, '#e2b5b1', 'M-153 110Q-91 60-41 0L-26 3-9-2-39 49-14 24-30 66-81 106-65 76Z');
  ctx.restore();
}
function cottage(ctx, x, y, z) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(z, z);
  rect(ctx, -80, 0, 160, 104, '#38283c');
  rect(ctx, -67, 22, 134, 60, band(ctx, 22, 82, '#ffb064', '#f97150'));
  for (let x = -65; x <= 67; x += 14) rect(ctx, x, 22, 3, 61, '#682c3c');
  rect(ctx, -67, 48, 134, 4, '#682c3c');
  rect(ctx, -8, 18, 16, 70, '#38283c');
  shape(ctx, '#281e37', 'M-112 2Q-84 1-50-44H49Q87-3 112 2L103 15H-103Z');
  shape(ctx, '#e4cee1', 'M-112 2Q-84 1-52-47Q-12-54 51-47Q86-4 112 2Q108 10 89 7L30 10-6 6Q-104 11-112 2Z');
  shape(ctx, '#9885ae', 'M-87 1Q-46-7-34-39L-30-42Q-37-13-53-1Z');
  glow(ctx, 40, 45, 54, '#ff932f96');
  ctx.restore();
}
function pine(ctx, x, y, z) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(z, z);
  rect(ctx, -4, -87, 8, 85, '#211e36');
  for (let i = 0; i < 3; i++) {
    const top = -150 + 38 * i,
      a = 28 + 10 * i;
    polygon(ctx, '#1c2941', 0, top, -a, top + 62, -a * 0.3, top + 58, 0, top + 64, a, top + 60);
    polygon(
      ctx,
      '#c5b9d1',
      0,
      top,
      -a,
      top + 60,
      -a * 0.22,
      top + 39,
      0,
      top + 45,
      a * 0.23,
      top + 32,
      a,
      top + 60,
    );
  }
  ctx.restore();
}
// Project the two hinged paper wings independently onto the body and carry
// the envelope on a thread. The tip and parcel lag behind each wing stroke.
function crane(ctx, x, y, z, t, still) {
  const phase = still ? -0.6 : 5.35 * t;
  const flap = Math.cos(phase);
  ctx.save();
  ctx.translate(x, y - 12 * z * Math.sin(phase));
  ctx.scale(z, z);
  ctx.rotate(still ? -0.03 : -0.055 + 0.031 * Math.sin(phase - 0.5));
  const gold = '#ee984a',
    cream = '#fff5d8',
    shadow = '#c56f54';
  const far = -115 * flap - 18;
  const wing = -133 * flap - 8;
  // A fine keyline keeps the folded edges readable against the snowy peak.
  ctx.strokeStyle = '#813644ad';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.6;
  points(ctx, [
    -32,
    10,
    -152,
    -50,
    -46,
    -14,
    -85,
    far,
    24,
    -6,
    77,
    -83,
    98,
    -77,
    132,
    -47,
    94,
    -58,
    39,
    15,
    -9,
    33,
    -47,
    16,
    -32,
    10,
  ]);
  ctx.stroke();
  points(ctx, [-2, 23, -133, wing, -23, wing * 0.17]);
  ctx.stroke();
  polygon(ctx, '#f9bf72', -16, 2, -85, far, 24, -6);
  polygon(ctx, shadow, -12, -1, -85, far, -36, far * 0.32);
  polygon(ctx, cream, -24, 6, -152, -50, -39, 5, -14, 25);
  polygon(ctx, gold, -32, 10, -152, -50, -65, -29, 16, 9);
  polygon(ctx, '#f3b970', -64, -9, 28, -5, 49, 5, -9, 33, -47, 16);
  polygon(ctx, '#fff5d9', -64, -9, 24, -4, -4, 22);
  polygon(ctx, '#ffefba', 14, 1, 77, -83, 99, -77, 39, 15);
  polygon(ctx, '#f3bd72', 39, 15, 96, -77, 91, -55);
  polygon(ctx, '#d83841', 77, -83, 98, -77, 132, -47, 94, -58);
  ellipse(ctx, 91, -70, 2.5, 2.5, '#5a2533');
  polygon(ctx, '#fffce8', -2, 23, -133, wing, -23, wing * 0.17, 12, 0);
  polygon(ctx, '#ffda92', -2, 23, -133, wing, -59, wing * 0.44 + 19);
  polygon(ctx, '#eaaa5a', -2, 23, -59, wing * 0.44 + 19, -48, wing * 0.33 + 25);
  ctx.translate(130, -49);
  ctx.rotate(still ? 0.27 : 0.38 + 0.13 * Math.sin(phase - 1.3));
  shape(ctx, '#901832', 'M0 0L-9 35H9Z', 1.7);
  ctx.translate(0, 62);
  paper(ctx, 0.24);
  ctx.restore();
}
function voyage(ctx, w, time, still) {
  const elapsed = still ? 2.9 : time - 4.5;
  const p = clamp(elapsed / 6);
  rect(ctx, -w / 2, 0, w, 720, band(ctx, 0, 585, '#283566', '#8b618b', '#f89a71', '#ffe174'));
  const sun = Math.min(w * 0.24, 329);
  const sy = 380 - ease(p, 0, 1) * 174;
  glow(ctx, sun, sy, 266, '#ffb051e6');
  ellipse(ctx, sun, sy, 93, 93, '#fff0b8');
  cloud(ctx, sun - 172 - 55 * p, 190, 1, '#ffc089a8');
  cloud(ctx, -w * 0.28 - 90 * p, 312, 0.6, '#ffc089a6');
  cloud(ctx, sun + 85 - 50 * p, 360, 0.88, '#ffe2a2aa');
  fuji(ctx, -w * 0.12 - 86 * p, 272, 1.35);
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.moveTo(-w / 2, 720);
    for (let x = -w / 2; x <= w / 2 + 30; x += 24) {
      const a = x - 180 * i + p * (100 + i * 130);
      ctx.lineTo(x, 438 + i * 86 + 36 * Math.sin(a * 0.008) + 13 * Math.cos(a * 0.037));
    }
    ctx.lineTo(w / 2 + 30, 720);
    fill(ctx, i ? '#502e50' : '#6d4161');
  }
  for (let i = 0; i < 2; i++) {
    const z = 0.58 + 0.52 * i;
    const dx = 193 * z;
    const scroll = p * (310 + i * 790);
    const first = Math.floor((scroll - w * 0.5) / dx) - 1;
    for (let j = first; j <= first + Math.ceil(w / dx) + 3; j++) {
      const x = j * dx - scroll;
      const y = 530 + 102 * i + 17 * Math.cos(j * 3.3);
      cottage(ctx, x, y, z);
      if (j % 3) pine(ctx, x + 0.46 * dx, y + 85 * z, 1.05 * z);
    }
  }
  const z = Math.min(1, w / 560);
  const x = (ease(p, 0.02, 0.98) - 0.5) * w * 0.34 + w * 0.55 * (ease(p, 0.85, 1) + ease(p, 0, 0.13) - 1);
  const y = 256 + Math.sin(p * TAU - 1) * 51 + 75 * p;
  for (const star of wishes) {
    const u = star.phase;
    const a = x - (70 + u * 370) * z;
    const b = y + z * (42 * Math.sin(u * 5 - elapsed * 2) + (star.v - 0.5) * (22 + u * 66));
    ellipse(ctx, a, b, (1 - u) * 2.9, (1 - u) * 1.7, '#ffe9acb8');
  }
  crane(ctx, x, y, z * 1.23, elapsed, still);
  for (const { u, v, r } of wishes) {
    const x = (((u * 2 + 2 - p * (0.6 + r * 0.26)) % 1) - 0.5) * w;
    const y = ((v + p * r * 0.18) % 1) * 720;
    ellipse(ctx, x, y, r * 0.65, r * 0.65, '#fffbeaca');
  }
}

// The house is built in layers, with the figure behind the low table and the
// hands and the coupon in front. No sprites, camera captures or external fonts.
function grandpa(ctx, joy, t, still) {
  const breath = still ? 0 : 2.5 * Math.sin(t * 2.3);
  ctx.save();
  ctx.translate(0, breath);
  // Hanten with an indigo lapel and white inner collar.
  shape(ctx, '#263654', 'M-201 244Q-189 93-92 79L92 79Q189 93 201 244Z');
  polygon(ctx, '#ece0bc', -85, 87, 85, 87, -16, 212);
  polygon(ctx, '#aa9475', 83, 85, 63, 85, -8, 187, 0, 199);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    polygon(ctx, '#55607c', 82, 82, 119, 95, 39, 233, -4, 233);
    for (let i = 0; i < 3; i++) {
      shape(ctx, '#9c98a5', 'M108 148L129 159L121 180L99 170ZM120 159L116 168L106 164', 2);
      ctx.translate(i ? 28 : 9, i ? -18 : 36);
    }
    ctx.restore();
  }
  // Cheeks and ears move with the nod.
  ctx.translate(0, joy * (still ? 10 : 9 + 5 * Math.sin(t * 4)));
  const skin = band(ctx, -158, 126, '#ffe3b7', '#ffcb91', '#eb996a');
  for (const sign of [-1, 1]) {
    ellipse(ctx, sign * 139, 16, 28, 37, '#e28b65');
    ellipse(ctx, sign * 139, 16, 14, 24, '#bd6249');
  }
  ellipse(ctx, 0, 2, 144, 128, '#b5634c');
  ellipse(ctx, 0, -14, 144, 142, skin);
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.scale(sign, 1);
    shape(ctx, '#c9bba4', 'M140 14Q119-29 111-70Q78-108 94-134Q141-132 150-82Q171-47 140 14');
    shape(ctx, '#f9f0d7', 'M140-3Q131-62 100-82Q55-118 87-141Q142-139 150-92Q175-66 140-3');
    ellipse(ctx, 133, -75, 30, 27, '#f6efd9');
    ellipse(ctx, 104, -107, 39, 28, '#fcf5e2');
    ellipse(ctx, 91, 42, 30, 16, '#ee7968a3');
    ctx.save();
    ctx.translate(0, -joy * 6);
    shape(ctx, '#f9edd6', 'M24-43Q45-74 90-54L103-39Q68-53 31-34Z');
    ctx.restore();
    ctx.restore();
  }
  shape(ctx, '#c77b52', 'M-34-97Q1-89 31-97M-27-83Q3-77 28-83', 2.2);
  const wink = still ? 0 : Math.pow(Math.max(0, Math.cos((t - 0.63) * 3.3)), 80);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    if (joy > 0.54) shape(ctx, '#663337', 'M35 6Q53-18 76 5', 7);
    else ellipse(ctx, 50, 6 + joy * 6, 7, 1 + (1 - wink) * 12, '#422836');
    ctx.restore();
  }
  // Brass rims with a glint that travels across both lenses.
  shape(ctx, '#663638', 'M-143-6L-96 5M96 5L143-6M-16 5Q0-5 16 5', 6);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 57, 6);
    ellipse(ctx, 0, 0, 42, 36, '#fffcdd25');
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#703633';
    ctx.stroke();
    shape(ctx, '#ffdf93', 'M-39 0Q-35-30 0-33', 2.5);
    shape(ctx, '#fff9e78a', 'M15-23L29-9', 6);
    ctx.restore();
  }
  ellipse(ctx, 0, 32, 23, 15, '#c97352');
  ellipse(ctx, 0, 28, 22, 15, '#f3a26a');
  ellipse(ctx, -4, 21, 9, 4, '#ffcc91');
  ellipse(ctx, 0, 70, 28, 5 + 17 * joy, '#903b3d');
  if (joy > 0.4) ellipse(ctx, 0, 79, 17, 7, '#e98870');
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    shape(ctx, '#fff2d9', 'M0 41Q15 37 37 49Q52 56 66 51Q53 75 19 64Q5 57 0 51');
    ctx.restore();
  }
  ctx.restore();
}
function ticket(ctx, s) {
  ctx.save();
  ctx.scale(s, s);
  rect(ctx, -144, -53, 292, 119, '#a3704e');
  rect(ctx, -146, -60, 292, 116, band(ctx, -60, 56, '#fffbe6', '#ffe7ae'));
  ctx.strokeStyle = '#b97137';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-140, -54, 280, 104);
  for (let y = -51; y < 49; y += 9) rect(ctx, 91, y, 1.5, 5, '#c47a4c');
  label(ctx, 'おじいちゃん へ', -24, -30, 14, '#8e5441');
  label(ctx, '肩たたき券', -24, 9, 35, '#802936', 202);
  rect(ctx, -112, 34, 179, 2, '#d4934f');
  ellipse(ctx, 115, 0, 18, 18, '#c94335');
  label(ctx, '福', 115, 0, 22, '#fff5db');
  ctx.restore();
}
function cat(ctx, t, still) {
  ctx.save();
  const up = still ? 1 : ease(t, 2.6, 3.25);
  ctx.translate(0, 58 * (1 - up));
  ctx.rotate(still ? 0.12 : Math.sin(t * 2.5) * 0.1);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    polygon(ctx, '#fff4db', 25, -44, 65, -82, 65, -12);
    polygon(ctx, '#e18a70', 36, -45, 58, -67, 58, -25);
    ctx.restore();
  }
  ellipse(ctx, 0, 0, 72, 59, '#fff4db');
  shape(ctx, '#e59749', 'M-70-14Q-52-62 12-59L-2-39-16-53-39-9-46-24Z');
  ellipse(ctx, 2, 10, 7, 4, '#b75a47');
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    if (t > 4.5) shape(ctx, '#53253a', 'M14 3Q25-9 36 2', 4);
    else ellipse(ctx, 25, 1, 5, 8, '#412535');
    shape(ctx, '#552639', 'M2 12Q7 23 14 15M42 11L78 6M42 17L79 23', 2);
    ctx.restore();
  }
  ctx.restore();
}
function room(ctx, w, time, still) {
  const t = still ? (time < 13.2 ? 0.6 : time < 16.7 ? 4.1 : 7.5) : time - 10.5;
  const joy = ease(t, 4.2, 5.2);
  const z = Math.min(1.03, w / 550) * (1 + 0.066 * joy);
  rect(ctx, -w / 2, 0, w, 720, band(ctx, 0, 730, '#a75344', '#ffca78', '#984032'));
  // Warm paper panels with dark wood frames.
  ctx.save();
  ctx.translate(0, 38);
  for (let i = -Math.ceil(w / 440); i < Math.ceil(w / 440); i++) {
    const x = i * 220;
    rect(ctx, x + 6, 32, 208, 440, band(ctx, 32, 468, '#f29360', '#fff0bc', '#ffce86'));
    for (let j = 0; j < 7; j++) rect(ctx, x, 58 + j * 62, 220, 5, '#b96742');
    for (let j = 1; j < 4; j++) rect(ctx, x + j * 55, 30, 5, 440, '#bb7143');
    rect(ctx, x - 7, 0, 14, 481, '#7e392f');
    rect(ctx, x + 6, 0, 3, 472, '#99492e');
  }
  rect(ctx, -w / 2, 456, w, 36, '#802f30');
  rect(ctx, -w / 2, 0, w, 30, '#813834');
  glow(ctx, -40, 150, 395, '#ffd277a8');
  // Plum boughs in the window.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.translate(Math.min(w * 0.45, 565), 30 + side * 20);
    shape(ctx, '#7d3738', 'M143 19Q17 29-94 78L-245 108-115 70-48 23-74 62Q21 14 143-6Z');
    shape(ctx, '#7d3738', 'M-130 76L-154 15-137 49-108 19-133 58-120 75Z');
    for (const [x, y, r] of [
      [-48, 25, 18],
      [-78, 64, 24],
      [-147, 21, 13],
      [-122, 77, 21],
      [-210, 98, 14],
      [15, 55, 25],
    ])
      blossom(ctx, x, y, r, x % 2 ? '#fff4d7' : '#cb4145', x);
    ctx.restore();
  }
  ctx.restore();
  const center = 335;
  ctx.save();
  ctx.translate(0, center);
  ctx.scale(z, z);
  const paperUp = ease(t, 1.35, 2.42);
  const cardUp = ease(t, 2.57, 3.5);
  const at = 196 - 40 * cardUp;
  const catX = Math.min(320, (w * 0.38) / z);
  ctx.save();
  ctx.translate(-catX, 153);
  ctx.scale(0.85, 0.85);
  cat(ctx, t, still);
  ctx.restore();
  grandpa(ctx, joy, t, still);
  rect(ctx, -w / z, 214, (2 * w) / z, 400, band(ctx, 214, 390, '#a83e34', '#721f30', '#4a1829'));
  for (let x = -w / z; x < w / z; x += 112) blossom(ctx, x, 287, 33, '#e6724e6e', 0.3 * x);
  rect(ctx, -w / z, 209, (2 * w) / z, 26, '#70332b');
  rect(ctx, -w / z, 201, (2 * w) / z, 20, '#efac5a');
  // Two mochi cakes and a mandarin.
  ctx.save();
  ctx.translate(catX, 158);
  ctx.scale(0.82, 0.82);
  rect(ctx, -69, 48, 138, 8, '#a12527');
  rect(ctx, -58, 56, 116, 14, '#e6843b');
  ellipse(ctx, 0, 24, 62, 26, '#ffd989');
  ellipse(ctx, 0, 16, 62, 27, '#fff7dc');
  ellipse(ctx, 0, -12, 46, 22, '#fffceb');
  ellipse(ctx, 0, -43, 22, 18, '#ec6a1c');
  ellipse(ctx, 9, -64, 15, 5, '#44816b', -0.45);
  ctx.restore();
  if (paperUp < 1) {
    const a = ease(t, 0, 1.6);
    crane(ctx, (a - 0.54) * Math.min(w / z + 350, 910), -165 - 65 * a, 0.36, t, still);
  }
  ctx.save();
  ctx.translate(0, at + 62 * (1 - paperUp));
  ctx.scale(paperUp, paperUp);
  ctx.rotate((paperUp - 1) * 0.22);
  if (cardUp < 1) paper(ctx, 0.45 * (1 - 0.55 * cardUp));
  if (cardUp > 0) ticket(ctx, cardUp);
  for (const side of [-1, 1]) {
    const x = side * (49 + cardUp * 84);
    ellipse(ctx, x, 28, 26, 27, '#bf7149');
    ellipse(ctx, x, 22, 26, 27, '#fcbf89');
    ellipse(ctx, x - side * 12, 11, 14, 12, '#ffca97');
    for (let i = 0; i < 2; i++) ellipse(ctx, x + side * (17 - i * 8), 28, 1.6, 7, '#ce8056');
  }
  ctx.restore();
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    const u = ease(t, 3, 3.9);
    const r = 183 + 44 * u;
    sparkle(
      ctx,
      Math.cos(a) * r,
      at + Math.sin(a) * r * 0.63,
      (3 + 8 * Math.sin(u * Math.PI)) * (1 - ease(t, 4, 4.6)) * u,
      '#fff9ae',
    );
  }
  if (joy) {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(178 * side, -42 - joy * 12 + (still ? 0 : 6 * Math.sin(t * 3 + side)));
      ctx.scale(joy, joy);
      ctx.rotate(side * 0.29);
      shape(ctx, '#ce3241', 'M0 24Q-33 0-21-13Q-11-23 0-10Q9-23 20-13Q33 0 0 24Z');
      sparkle(ctx, -5, -7, 4, '#ffeedc');
      ctx.restore();
    }
  }
  ctx.restore();
}

const bursts = [
  // Time, horizontal position (fraction of view), height, radius and hue.
  [0.25, -0.29, 235, 174, '#ffc275'],
  [0.78, 0.3, 282, 148, '#ff8b87'],
  [1.7, 0.035, 167, 200, '#ffdc9a'],
  [2.35, -0.35, 361, 155, '#9ce2ff'],
  [2.9, 0.34, 218, 173, '#ffdb85'],
  [3.48, -0.23, 167, 130, '#ff99ae'],
];
function firework(ctx, x, y, r, color, age) {
  if (age < 0 || age > 1.65) return;
  const progress = age / 1.65;
  const radius = r * (1 - (1 - progress) ** 3);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = 1 - ease(progress, 0.5, 1);
  glow(ctx, 0, 0, 96 * (1 - progress), color + '78');
  for (let i = 0; i < 50; i++) {
    const { u, v, phase } = wishes[i];
    const a = TAU * phase * 2;
    const d = radius * (i % 2 ? 0.56 : 0.88 + 0.13 * u);
    const dx = Math.cos(a) * d,
      dy = Math.sin(a) * d;
    const fall = 82 * progress ** 2 * (0.6 + v);
    const length = 0.85 + 0.14 * progress;
    ctx.beginPath();
    ctx.moveTo(dx * length, dy * length + fall * 0.84);
    ctx.lineTo(dx, dy + fall);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5 + u;
    ctx.stroke();
    ellipse(ctx, dx, dy + fall, 2 + u, 2 + u, '#fff7c5');
  }
  ctx.restore();
}
function finale(ctx, w, time, still) {
  const t = still ? 3.78 : time - 19.5;
  night(ctx, w, t);
  for (const [at, x, y, r, hue] of bursts) firework(ctx, x * w, y, r * Math.min(1, w / 600), hue, t - at);
  fuji(ctx, -w * 0.29, 477, 1.15);
  cloud(ctx, w * 0.31 - 10 * t, 525, 1.5, '#e59b8880');
  cloud(ctx, -w * 0.3 + 10 * t, 568, 1.1, '#fcc28164');
  const s = Math.min(1, w / 495) * (0.7 + 0.3 * ease(t, 0, 0.72));
  ctx.save();
  ctx.translate(0, 296);
  ctx.scale(s, s);
  glow(ctx, 0, 0, 215, '#ffc08270');
  for (let i = 0; i < 20; i++) {
    ctx.rotate(TAU / 20);
    ellipse(ctx, 0, -113, 16, 26, '#fbc66e');
    ellipse(ctx, 0, -113, 12, 21, '#b54a38');
    ellipse(ctx, 0, -121, 4, 8, '#fbc66e');
  }
  ellipse(ctx, 0, 0, 111, 111, '#ffeda5');
  ellipse(ctx, 0, 0, 105, 105, '#af2733');
  ellipse(ctx, 0, 0, 98, 98, '#f7ae58');
  ellipse(ctx, 0, 0, 96, 96, band(ctx, -98, 98, '#ee5740', '#9f1432'));
  label(ctx, '祝', 0, -3, 124, '#fff6c8');
  for (const side of [-1, 1]) {
    sparkle(ctx, side * 150, 61, 10, '#ffe7af');
    blossom(ctx, side * 190, 176, 18, '#fff2cd', side * t * 0.36);
  }
  label(ctx, '全100種 達成', 0, 180, 49, '#653451', 330);
  label(ctx, '全100種 達成', 0, 177, 49, '#fff4c5', 330);
  ctx.restore();
}

const captions = [
  [0, '百の福が、集まった夜。'],
  [2.25, '今度は、こっちからお年玉。'],
  [4.5, '折り鶴の届け先は、'],
  [7.3, 'いつもお年玉をくれる\nおじいちゃんの家。'],
  [10.5, '「おや、わしにかい？」'],
  [13.15, '袋の中には、図鑑の28番。'],
  [15.65, '「肩たたき券かあ！」'],
  [17.15, '「宇宙より、こっちがうれしいなあ」'],
];
function draw(ctx, time, still) {
  const { width, height } = ctx.canvas;
  const w = (720 * width) / height;
  ctx.save();
  ctx.setTransform(height / 720, 0, 0, height / 720, width / 2, 0);
  ctx.lineCap = 'round';
  const scene = time < 4.5 ? opening : time < 10.5 ? voyage : time < 19.5 ? room : finale;
  scene(ctx, w, time, still);
  if (!still) {
    const distance = Math.min(Math.abs(time - 4.5), Math.abs(time - 10.5), Math.abs(time - 19.5));
    if (distance < 0.28) {
      ctx.globalAlpha = 1 - ease(distance, 0, 0.28);
      rect(ctx, -w / 2, 0, w, 720, '#4b2a4c');
    }
  }
  ctx.restore();
}

// A plucked pentatonic theme with a lower, slower answer inside the house.
// All offsets are in seconds relative to the movie clock.
function scoreFor(music) {
  const cues = [];
  function add(at, play) {
    cues.push({ at, play });
  }
  const tones = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.26, 739.99, 880, 987.77, 1174.66];
  function phrase(at, step, notes, volume = 0.079) {
    notes.forEach((tone, i) => {
      if (tone !== null) add(at + step * i, (delay) => music.pluck(tones[tone], delay, volume));
    });
  }
  phrase(0.08, 0.25, [0, 3, 5, null, 4, null, 3, null, 1, 2, 3, null, 4, 5, 7, 8]);
  phrase(
    4.5,
    0.25,
    [7, null, 8, 9, 8, null, 5, null, 4, 3, 1, 2, 3, null, 4, 5, 7, null, 5, null, 6, 4, 3],
    0.069,
  );
  phrase(10.7, 0.5, [0, 3, 2, null, 1], 0.057);
  phrase(13.4, 0.14, [3, 4, 5, 7, 8], 0.067);
  phrase(15.6, 0.35, [5, 4, 3, null, 0, 1, 3, null, 2, 1, 0], 0.074);
  phrase(19.74, 0.25, [0, 3, 5, 7, 8, 7, 8, 10, null, null, 8, null, 5]);
  for (const [at, tone] of [
    [0, 0],
    [2, 1],
    [4.5, 2],
    [6.5, 1],
    [8.5, 3],
    [10.5, 0],
    [13.5, 3],
    [15.65, 0],
    [17.1, 1],
    [19.75, 0],
    [21.5, 3],
    [22.75, 0],
  ]) {
    add(at, (delay) => {
      const bass = tones[tone] / 2;
      music.melody(bass, delay, 1.2, 0.103);
      music.melody(bass * 1.5, delay + 0.03, 1.05, 0.052);
    });
  }
  for (const at of [4.15, 5.4, 6.57, 7.75, 8.92, 10.1, 12.3, 13.2]) {
    add(at, (delay) => music.note(0, delay, 0.19, at > 11 ? 0.145 : 0.069));
  }
  for (const [at] of bursts) {
    add(19.5 + at, (delay) => {
      music.note(149, delay, 0.38, 0.156, 'sine', 55);
      music.note(0, delay + 0.035, 0.16, 0.12);
    });
  }
  return cues.sort((a, b) => a.at - b.at);
}

export function screenEnding({ film, music, motion, clock, signal, keepsake }) {
  const find = (selector) => film.querySelector(selector);
  const canvas = find('#film-screen');
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas unavailable');
  const play = find('#film-play'),
    seek = find('#film-time'),
    audio = find('#film-audio');
  const line = find('#film-line'),
    elapsed = find('#film-elapsed');
  const lastLine =
    'いちばんよく出会ったお年玉\n「' + keepsake.name + '」 ' + keepsake.count.toLocaleString('ja-JP') + '回';
  const score = scoreFor(music);
  let time = 0,
    frame = 0,
    next = 0,
    origin = 0,
    running = false,
    lastPaint = -1;
  let conductor = 0,
    resolution = 2,
    slowFrames = 0;
  function paint() {
    draw(ctx, time, motion.matches);
    const caption = time >= 19.5 ? lastLine : captions.filter(([at]) => at <= time).at(-1)[1];
    if (line.textContent !== caption) line.textContent = caption;
    const stamp = '0:' + String(Math.floor(time)).padStart(2, '0');
    if (elapsed.textContent !== stamp) {
      elapsed.textContent = stamp;
      seek.setAttribute('aria-valuetext', Math.floor(time) + '秒 / ' + DURATION + '秒');
    }
    seek.value = String(time);
    lastPaint = time;
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const density = Math.min(devicePixelRatio || 1, resolution, Math.sqrt(1800000 / (w * h)));
    canvas.width = Math.max(1, Math.floor(w * density));
    canvas.height = Math.max(1, Math.floor(h * density));
    paint();
  }
  function labelAudio() {
    const mix = globalThis.AsobiRoom?.levels;
    const silent = mix && (mix.muted || !mix.master || !(mix.music || mix.effects));
    audio.disabled = !!silent;
    audio.title = silent ? 'ゲームの共通メニューで音量を調整できます' : 'お年玉ガチャの音を切り替える';
    audio.textContent = silent ? '共通消音' : music.enabled ? '音 ON' : '音 OFF';
    audio.setAttribute('aria-pressed', String(!silent && music.enabled));
  }
  function halt() {
    running = false;
    clock.cancelAnimationFrame(frame);
    clock.clearInterval(conductor);
    music.stop();
    play.textContent = time >= DURATION ? 'もう一度' : '再生';
  }
  const seconds = () => Math.min(DURATION, (clock.performance.now() - origin) / 1000);
  // Keep the sound on time even when a software renderer misses a frame.
  // Seeking, closing, or pausing cancels all scheduled voices.
  function scheduleNotes() {
    if (!running || !music.enabled || document.hidden || !film.open) return;
    const now = seconds();
    while (next < score.length && score[next].at <= now + 0.85) {
      const cue = score[next++];
      if (now - cue.at < 0.14) cue.play(Math.max(0, cue.at - now));
    }
  }
  function tick() {
    if (!running || !film.open || signal.aborted || document.hidden) return halt();
    time = seconds();
    if (time >= DURATION) {
      paint();
      halt();
      return;
    }
    const gap = time - lastPaint;
    if (!motion.matches && resolution > 1 && gap > 0.1 && ++slowFrames >= 4) {
      resolution = 1;
      resize();
    } else if (gap >= (motion.matches ? 0.24 : 0.032)) paint();
    frame = clock.requestAnimationFrame(tick);
  }
  function position(seconds) {
    time = Math.min(DURATION, Math.max(0, seconds));
    origin = clock.performance.now() - time * 1000;
    next = 0;
    while (next < score.length && score[next].at < time) next++;
    scheduleNotes();
    paint();
    if (!running || time === DURATION) halt();
  }
  function start() {
    if (running || document.hidden) return;
    running = true;
    music.resume();
    play.textContent = '一時停止';
    position(time >= DURATION ? 0 : time);
    conductor = clock.setInterval(scheduleNotes, 160);
    tick();
  }
  const options = { signal };
  play.addEventListener('click', () => (running ? halt() : start()), options);
  seek.addEventListener(
    'input',
    () => {
      music.stop();
      position(seek.valueAsNumber);
    },
    options,
  );
  audio.addEventListener(
    'click',
    () => {
      music.toggle();
      if (music.enabled && running) position(seconds());
      labelAudio();
    },
    options,
  );
  document.addEventListener('asobi:mix', labelAudio, options);
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) halt();
    },
    options,
  );
  window.addEventListener('pagehide', halt, options);
  motion.addEventListener?.('change', paint, options);
  const observer = new ResizeObserver(resize);
  signal.addEventListener(
    'abort',
    () => {
      halt();
      observer.disconnect();
      canvas.width = canvas.height = 1;
      line.textContent = '';
    },
    { once: true },
  );
  seek.max = String(DURATION);
  find('#film-load').hidden = true;
  find('.film-controls').hidden = false;
  labelAudio();
  observer.observe(canvas);
  resize();
  play.focus({ preventScroll: true });
  if (document.hidden) halt();
  else start();
}
