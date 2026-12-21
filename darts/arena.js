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
  impactMotion = null,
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
function paintPins() {
  const a = clearPlane('pins');
  for (const pin of stuck) if (!pin.moving) drawEmbedded(a, pin, 1);
}
function resetPins() {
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
      return { x: h.x, y: h.y, dir: [105, 525, 5250], roll: 0.15, mesh, moving: true, began: arenaClock.performance.now() };
    });
  if (stuck.some((p) => p.moving)) requestDraw();
  paintPins();
}
function drawEmbedded(a, pin, alpha) {
  const { x, y, dir, mesh, roll } = pin;
  a.save();
  // The point stays fixed. Only the shaft oscillates after seating.
  const wobble = pin.wobble || 0;
  a.globalAlpha = alpha;
  a.strokeStyle = '#08162570';
  a.lineWidth = 4.8;
  a.lineCap = 'round';
  const dx = (-dir[0] / dir[2]) * 90 + 4,
    dy = (-dir[1] / dir[2]) * 90 + 10;
  a.beginPath();
  a.moveTo(x, y);
  a.lineTo(x + dx, y + dy);
  a.stroke();
  a.fillStyle = '#09111947';
  a.beginPath();
  a.ellipse(x + dx, y + dy, 10, 8, 0, 0, tau);
  a.fill();
  drawMesh(
    a,
    mesh,
    [x, y, depth],
    [dir[0] + wobble * dir[2] * 0.04, dir[1] + wobble * dir[2] * 0.091, dir[2]],
    roll,
  );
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
    impactMotion?.pause();
    awardAnimation?.pause();
  } else if (stoppedAt !== null) {
    const now = arenaClock.performance.now();
    const resume = (anim) => {
      if (anim) anim.began += now - Math.max(stoppedAt, anim.began);
    };
    resume(flight);
    resume(effect);
    for (const pin of stuck) if (pin.moving) resume(pin);
    stoppedAt = null;
    if (impactMotion?.playState === 'paused') impactMotion.play();
    if (awardAnimation?.playState === 'paused') awardAnimation.play();
    requestDraw();
  }
}
function cancelField() {
  arenaClock.cancelAnimationFrame(paintJob);
  paintJob = 0;
  flight = effect = charging = null;
  cancelInput();
  impactMotion?.cancel();
  awardAnimation?.cancel();
  $('burst').hidden = true;
  $('award').hidden = true;
  clearPlane('moving');
  resetPins();
}
function presentHit(x, y, h, bust = false, win = false) {
  const motion = motionOK(),
    bull = h.n === 25,
    strong = bull || h.m === 3 || win;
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
  effect = { began: now, strong, bull, pos, color, duration: motion ? (strong ? 630 : 370) : 130 };
  impactMotion?.cancel();
  if (motion && strong && $('face').animate) {
    const k = (bull && h.m === 2) || win ? 1 : 0.55;
    impactMotion = $('face').animate(
      [
        { transform: 'scale(1)' },
        { transform: 'translateY(' + 1.8 * k + 'px) scale(' + (1 + 0.026 * k) + ')', offset: 0.17 },
        { transform: 'translateY(' + -1.2 * k + 'px) scale(' + (1 + 0.008 * k) + ')', offset: 0.46 },
        { transform: 'scale(1)' },
      ],
      { duration: 212, easing: 'ease-out' },
    );
  }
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
  impactSound(h, bust);
  requestDraw();
}
function celebrate(title) {
  const [color, edge] = palette[title];
  const stage = rig(),
    tag = $('award');
  stage.style.setProperty('--award', color);
  stage.style.setProperty('--shine', edge);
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
  if (p < 1) {
    const d = 1 - (1 - p) ** 3;
    a.save();
    a.translate(x, y);
    a.lineWidth = 1.8 * (1 - p) + 0.5;
    a.strokeStyle = color;
    a.fillStyle = color;
    a.globalAlpha = 0.92 * (1 - p);
    a.beginPath();
    a.arc(0, 0, 5 + d * (strong ? 56 : 28), 0, tau);
    a.stroke();
    if (strong) {
      a.lineWidth = 0.88;
      a.beginPath();
      a.arc(0, 0, 3 + 70 * d, 0, tau);
      a.stroke();
    }
    for (let i = 0; i < (strong ? 32 : 12); i++) {
      const angle = i * 2.39996323 + x;
      const reach = (strong ? 76 : 42) * (0.54 + 0.45 * Math.sin(i * 13.3993));
      const r = 12 + d * reach;
      const u = Math.cos(angle),
        v = Math.sin(angle),
        l = (1 - p) * (strong ? 13 : 7);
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
    if (title) {
      for (let i = 0; i < 34; i++) {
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
  let done = false;
  for (const pin of stuck) {
    if (!pin.moving) continue;
    const time = Math.max(0, now - pin.began);
    if (time >= 230 || !motionOK()) {
      pin.moving = false;
      pin.wobble = 0;
      done = true;
    } else {
      pin.wobble = Math.sin(time * 0.094) * Math.exp(-time * 0.018);
      drawEmbedded(a, pin, 1);
    }
  }
  if (done) paintPins();
  if (effect) {
    const dt = Math.max(0, now - effect.began);
    if (dt >= effect.duration) {
      if (effect.title) $('award').hidden = true;
      effect = null;
      $('burst').hidden = true;
    } else resonance(a, effect, dt);
  }
  if (flight || charging || effect || stuck.some((p) => p.moving)) requestDraw();
}
