const arenaClock = globalThis.AsobiRoom?.clock ?? globalThis;
// Draw the actual dart parts on two transparent planes. The board itself
// stays in SVG. The resting pins are only repainted after a hit or resize.
const motionQuery = matchMedia('(prefers-reduced-motion:reduce)');
const motionOK = () => !motionQuery.matches;
const fieldSpan = 426;
const tau = Math.PI * 2;
let fieldWidth = 0,
  fieldHeight = 0,
  unit = 1;
let stuck = [],
  effect = null,
  charging = null,
  flight = null;
let paintJob = 0,
  stoppedAt = null,
  awardAnimation = null;
const rig = () => document.getElementById('stage');

function resizeField() {
  const w = rig().clientWidth,
    h = rig().clientHeight;
  if (!w || !h) return;
  const r = Math.min(2, devicePixelRatio || 1);
  if (fieldWidth === w && fieldHeight === h && $('moving').width === Math.round(w * r)) return;
  if (gesture || charging || keyboard.shown) hint();
  cancelInput();
  fieldWidth = w;
  fieldHeight = h;
  unit = Math.min(w, h) / fieldSpan;
  for (const key of ['pins', 'moving']) {
    const c = $(key);
    c.width = Math.round(w * r);
    c.height = Math.round(h * r);
    c.getContext('2d').setTransform(r * unit, 0, 0, r * unit, c.width / 2, c.height / 2);
  }
  paintSockets(r * unit);
  setView(yaw);
  paintPins();
  requestDraw();
}
function clearPlane(id) {
  const canvas = $(id),
    a = canvas.getContext('2d');
  a.save();
  a.resetTransform();
  a.clearRect(0, 0, canvas.width, canvas.height);
  a.restore();
  return a;
}
// A short orthographic inspection during the skippable turn break only.
// Compress the face by cos(yaw), then project depth by tan(yaw) in its
// local plane. All points at z=depth still coincide with the SVG.
let reviewAt = null, yaw = 0;
function setView(angle) {
  yaw = angle;
  const face = $('face');
  face.style.transform = angle ? 'rotate(' + angle * 6 + 'deg) scaleX(' + Math.cos(angle) + ')' : '';
  face.style.setProperty('--recess', -Math.tan(angle) * 26 * unit + 'px');
  rig().classList.toggle('inspection', !!angle);
}
function paintPins() {
  const a = clearPlane('pins');
  // Draw all shadows on the face first. At an angle the right edge recedes.
  const pins = [...stuck].sort((p, q) => yaw ? q.x - p.x : p.y - q.y);
  for (const pin of pins) shadow(a, pin);
  for (const pin of pins) {
    const { x, y, dir, mesh, roll, wobble = 0 } = pin;
    drawMesh(a, mesh, [x, y, depth], dir, roll, Math.tan(yaw), wobble);
  }
}
function resetPins() {
  reviewAt = null;
  setView(0);
  stuck = [];
  paintPins();
}
function syncPins(hits, other) {
  const mesh = other ? rivalMesh : playerMesh;
  stuck = hits
    .filter((h) => Math.hypot(h.x, h.y) < 204)
    .map((h, i) => {
      const same = stuck[i];
      if (same?.mesh === mesh && Math.hypot(h.x - same.x, h.y - same.y) < 0.01) return same;
      const { dir, roll } = landingPose([105, 525, 5250], i);
      return { x: h.x, y: h.y, dir, roll, mesh, moving: true, began: arenaClock.performance.now() };
    });
  if (stuck.some((p) => p.moving)) requestDraw();
  paintPins();
}
function shadow(a, {x, y, dir}) {
  const dx = -dir[0] / dir[2] * 96 + 14, dy = -dir[1] / dir[2] * 96 + 27;
  a.save();
  a.translate(x, y);
  a.fillStyle = '#040711d9';
  a.beginPath();
  a.ellipse(0, 0, 1.65, 1.4, 0, 0, tau);
  a.fill();
  a.strokeStyle = '#04081768';
  a.lineWidth = 4;
  a.lineCap = 'round';
  a.beginPath();
  a.moveTo(0, 0);
  a.lineTo(dx, dy);
  a.stroke();
  a.fillStyle = '#02051542';
  a.beginPath();
  a.ellipse(dx, dy, 12, 8, Math.atan2(dy, dx), 0, tau);
  a.fill();
  a.restore();
}
function requestDraw() {
  if (!paintJob && stoppedAt === null && !document.hidden) paintJob = arenaClock.requestAnimationFrame(paintField);
}
function freezeField(pause) {
  if (pause) {
    if (stoppedAt !== null) return;
    stoppedAt = arenaClock.performance.now();
    arenaClock.cancelAnimationFrame(paintJob);
    paintJob = 0;
    awardAnimation?.pause();
  } else if (stoppedAt !== null) {
    const now = arenaClock.performance.now();
    const resume = (anim) => {
      if (anim) anim.began += now - Math.max(stoppedAt, anim.began);
    };
    if (reviewAt !== null) reviewAt += now - stoppedAt;
    resume(flight);
    resume(effect);
    for (const pin of stuck) if (pin.moving) resume(pin);
    stoppedAt = null;
    if (awardAnimation?.playState === 'paused') awardAnimation.play();
    requestDraw();
  }
}
function cancelField() {
  arenaClock.cancelAnimationFrame(paintJob);
  paintJob = 0;
  flight = effect = charging = null;
  cancelInput();
  awardAnimation?.cancel();
  $('burst').hidden = true;
  $('award').hidden = true;
  clearPlane('moving');
  resetPins();
}
function presentHit(x, y, h, bust = false, win = false) {
  const motion = motionOK(),
    bull = h.n === 25,
    strong = !bust && (bull || h.m === 3 || win);
  const color =
    bust || !h.n
      ? '#ff8774'
      : bull
        ? h.m === 2
          ? '#ffdf64'
          : '#46ffe0'
        : win
          ? '#ffe36b'
          : h.m === 3
            ? '#56fdda'
            : h.m === 2
              ? '#ff966b'
              : '#effbff';
  const now = arenaClock.performance.now();
  const pos = [x, y];
  if (Math.hypot(x, y) > 186) {
    const f = 186 / Math.hypot(x, y);
    pos[0] *= f;
    pos[1] *= f;
  }
  effect = { began: now, strong, bull: bull && !bust, h, pos, color, duration: motion && strong ? 630 : 380 };
  const label = bust ? 'BUST' : win ? 'CHECK OUT' : h.label;
  const tag = $('burst');
  tag.style.setProperty('--hit', color);
  tag.textContent = label;
  tag.hidden = false;
  tag.style.left = clamp(50 + (pos[0] * unit * 100) / fieldWidth, 23, 77) + '%';
  const v = pos[1] + (pos[1] > -65 ? -50 : 52);
  tag.style.top = clamp(50 + (v * unit * 100) / fieldHeight, 11, 89) + '%';
  tag.classList.toggle('heavy', !!(strong || bust));
  lightHit(h);
  impactSound(h, bust, win);
  requestDraw();
}
function celebrate(title) {
  const [color, edge] = palette[title];
  const stage = rig(),
    tag = $('award');
  stage.style.setProperty('--award', color);
  stage.style.setProperty('--shine', edge);
  tag.dataset.medal = title;
  tag.textContent = title;
  tag.hidden = false;
  stage.classList.add('celebrate');
  awardAnimation?.cancel();
  if (motionOK() && tag.animate) {
    awardAnimation = tag.animate(
      [
        { transform: 'translate(-50%,-50%) skewX(-9deg) scale(1.35)', opacity: 0 },
        { transform: 'translate(-50%,-50%) skewX(-9deg) scale(.95)', opacity: 1, offset: 0.14 },
        { transform: 'translate(-50%,-50%) skewX(-9deg) scale(1)', opacity: 1, offset: 0.22 },
        { transform: 'translate(-50%,-50%) skewX(-9deg) scale(1.015)', opacity: 1, offset: 0.82 },
        { transform: 'translate(-50%,-50%) skewX(-9deg) scale(1.04)', opacity: 0 },
      ],
      { duration: 1460, delay: 155, fill: 'both' },
    );
  }
  if (effect) {
    effect.title = title;
    effect.edge = edge;
    effect.duration = motionOK() ? 1620 : 950;
  }
  awardSound(title);
}
function resonance(a, e, elapsed) {
  const {
    pos: [x, y],
    strong,
    bull,
    color,
    title,
    edge,
  } = e;
  const p = Math.min(elapsed / (strong ? 590 : 355), 1);
  const tag = $('burst');
  tag.style.opacity = motionOK() ? Math.min(1, 6 * (1 - p)) : 1;
  if (p >= 1) tag.hidden = true;
  if (!motionOK()) return;
  if (bull && p < 1) {
    a.save();
    a.strokeStyle = color;
    a.shadowColor = color;
    a.shadowBlur = 7 * unit;
    for (let i = 0; i < e.h.m; i++) {
      const t = (p - i * .16) / .81;
      if (t < 0 || t > 1) continue;
      a.globalAlpha = .86 * (1 - t * t);
      a.lineWidth = 3.8 - t * 2;
      a.beginPath();
      a.arc(0, 0, boardSize.bull + (198 - boardSize.bull) * Math.min(1, t * 1.45), 0, tau);
      a.stroke();
    }
    a.restore();
  } else if (p < 1 && e.h.n && e.h.m > 1 && !e.bull) {
    const [, lo, hi] = bands.find(([key]) => key === e.h.key[0]) || [];
    if (lo) {
      a.save();
      a.globalAlpha = .8 * (1 - p);
      a.strokeStyle = color;
      a.lineWidth = 1.8;
      const angle = nums.indexOf(e.h.n) * rad - Math.PI / 2;
      for (const r of [lo, hi]) {
        a.beginPath();
        a.arc(0, 0, r, angle - p * Math.PI, angle + p * Math.PI);
        a.stroke();
      }
      a.restore();
    }
  }
  if (strong && p < 1) {
    const d = 1 - (1 - p) ** 3;
    a.save();
    a.translate(x, y);
    a.lineWidth = 1.8 * (1 - p) + 0.5;
    a.strokeStyle = color;
    a.fillStyle = color;
    a.globalAlpha = 0.92 * (1 - p);
    a.beginPath();
    a.arc(0, 0, 5 + d * 56, 0, tau);
    a.stroke();
    a.lineWidth = 0.88;
    a.beginPath();
    a.arc(0, 0, 3 + 70 * d, 0, tau);
    a.stroke();
    for (let i = 0; i < 18; i++) {
      const angle = i * 2.39996323 + x;
      const reach = 76 * (0.54 + 0.45 * Math.sin(i * 13.3993));
      const r = 12 + d * reach;
      const u = Math.cos(angle),
        v = Math.sin(angle),
        l = (1 - p) * 13;
      a.lineWidth = 1.65 * (1 - p) + 0.28;
      a.strokeStyle = i % 3 ? color : '#fff';
      a.beginPath();
      a.moveTo(u * r, v * r + 11 * p * p);
      a.lineTo(u * (r + l), v * (r + l) + 11 * p * p);
      a.stroke();
    }
    a.restore();
  }
  if ((bull && p < 1) || title) {
    const s = title ? Math.min(1, elapsed / 1580) : p;
    a.save();
    a.globalAlpha = Math.min(1, 8 * s, 4 * (1 - s));
    a.strokeStyle = edge || color;
    a.fillStyle = edge || color;
    for (let i = 0; i < 5; i++) {
      const t = (i * tau) / 5 + s * 4.7;
      a.lineWidth = 1.75;
      a.beginPath();
      a.arc(0, 0, 208, t, t + 0.84);
      a.stroke();
      a.lineWidth = 2.6;
      a.beginPath();
      a.arc(0, 0, 210, t - 0.21, t - 0.14);
      a.stroke();
    }
    if (title === 'HAT TRICK') {
      for (let i = 0; i < 3; i++) {
        const t = clamp(2 * s - i * .23, 0, 1);
        a.lineWidth = 4 * (1 - t);
        a.beginPath();
        a.arc(0, 0, 15 + 174 * t, 0, tau);
        a.stroke();
      }
    } else if (title === 'WHITE HORSE') {
      for (let i = 0; i < 3; i++) {
        const x = (s * 2 - 1) * 265 - i * 28;
        a.beginPath();
        a.moveTo(x - 45, 69);
        a.lineTo(x, 0);
        a.lineTo(x - 45, -69);
        a.stroke();
      }
    } else if (title === 'TON 80') {
      a.lineWidth = 4;
      for (let i = 0; i < 3; i++) {
        a.beginPath();
        a.arc(0, 0, boardSize.tripleOut + 6 * i, -Math.PI / 2 - s * 4, -Math.PI / 2 + s * 4);
        a.stroke();
      }
    } else if (title && title !== 'NICE ONE') {
      for (let i = 0; i < 26; i++) {
        const t = i * 2.3999,
          dx = Math.cos(t),
          dy = Math.sin(t);
        const r = 46 + (130 + (i % 8) * 10) * Math.min(1, s * 2);
        a.save();
        a.translate(dx * r, dy * r + 86 * s * s);
        a.rotate(t + 4 * s);
        a.fillStyle = i % 3 === 0 ? color : '#fff3b4';
        a.fillRect(-0.9, -3, 1.8, 6 * Math.cos(i + 7 * s));
        a.restore();
      }
    }
    a.restore();
  }
}
function paintField(now) {
  paintJob = 0;
  if (stoppedAt !== null || document.hidden) return;
  const a = clearPlane('moving');
  if (gesture || charging || keyboard.shown) paintHold(a, now);
  if (flight) stepFlight(a, now);
  let repaint = false;
  if (reviewAt !== null && now >= reviewAt) {
    const t = clamp((now - reviewAt) / 300, 0, 1);
    setView(motionOK() ? .67 * t * t * (3 - 2 * t) : 0);
    repaint = true;
    if (t === 1 || !motionOK()) reviewAt = null;
    else requestDraw();
  }
  for (const pin of stuck) {
    if (!pin.moving) continue;
    repaint = true;
    const time = Math.max(0, now - pin.began);
    if (time >= 230 || !motionOK()) {
      pin.moving = false;
      pin.wobble = 0;
    } else {
      pin.wobble = Math.sin(time * 0.094) * Math.exp(-time * 0.018);
    }
  }
  if (repaint) paintPins();
  if (effect) {
    const dt = Math.max(0, now - effect.began);
    if (dt >= effect.duration) {
      clearLights();
      effect = null;
      $('burst').hidden = true;
    } else resonance(a, effect, dt);
  }
  if (reviewAt !== null || flight || charging || effect || stuck.some((p) => p.moving)) requestDraw();
}
