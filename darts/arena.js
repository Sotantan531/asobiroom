const arenaClock = globalThis.AsobiRoom?.clock ?? globalThis;
// Keep contact shadows in board coordinates and project the meshes separately.
// Only the skippable turn review needs a perspective housing.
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
  // The machine and both drawing APIs use the same units as the hit test.
  unit = Math.min(w / 499, h / (h < 400 ? 500 : 518));
  rig().style.setProperty('--board-unit', unit + 'px');
  for (const key of ['cabinet', 'shadows', 'pins', 'moving']) {
    const c = $(key);
    c.width = Math.round(w * r);
    c.height = Math.round(h * r);
    c.getContext('2d').setTransform(r * unit, 0, 0, r * unit, c.width / 2, c.height / 2);
  }
  shadedPins = null;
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
// The SVG plane and the dart meshes share a pinhole camera. The camera only
// orbits during a skippable turn review. Throw coordinates always stay frontal.
let reviewAt = null, yaw = 0, camera = null;
let shadedPins, shadedCount;
// Keep the input surface and the simulation in close-up board units. Only
// the optical frame moves. A swipe retains its release velocity through zoom.
let focusAmount = 0, lensMove = null, pullback = null;
let viewScale = 1, viewShift = 0;
function frameScene() {
  if (!fieldWidth || !fieldHeight) return;
  // The marquee is at -424, the plinth at +780. Leave a margin below the feet.
  const wide = Math.min(unit, fieldHeight / 1296, fieldWidth / 644);
  const scale = wide + (unit - wide) * focusAmount;
  viewScale = scale / unit;
  const wideShift = -178 * wide;
  viewShift = wideShift * (1 - focusAmount);
  // Subpixel perforations shimmer at the wide end. Fade only the dimple
  // layer as holes become smaller than a pair of device pixels.
  $('sockets').style.opacity = String(.22 + .78*focusAmount);
  $('cabinetView').style.transform = focusAmount === 1 ? '' :
    `translateY(${viewShift}px) scale(${viewScale})`;
  // With fixed orientation a focal length change is an exact crop about
  // the principal point. Keep the WebGL surface still until the orbit.
  const room = $('lounge');
  const roomScale = Math.min(unit,wide*1.34);
  const focal = 1 + (unit/roomScale - 1) * focusAmount;
  const center = wideShift * .45;
  const translate = center * (1-focusAmount-focal);
  room.style.transform = yaw || !focusAmount ? '' :
    `translateY(${translate}px) scale(${focal})`;
  room.drawView?.(fieldWidth,fieldHeight,yaw ? scale : roomScale,yaw,camera,yaw ? viewShift : center);
}
function setFocus(goal) {
  if (!fieldWidth) return;
  if (pullback !== null) {
    arenaClock.clearTimeout(pullback);
    pullback = null;
  }
  if (lensMove?.goal === goal) return;
  lensMove = null;
  if (focusAmount === goal) return;
  if (!motionOK()) {
    focusAmount = goal;
    frameScene();
    return;
  }
  lensMove = { began: arenaClock.performance.now(), from: focusAmount, goal,
    duration: (goal ? 185 : 455) * Math.sqrt(Math.abs(goal-focusAmount)) };
  requestDraw();
}
function stepLens(now) {
  const {began, from, goal, duration} = lensMove;
  const t = motionOK() ? clamp((now-began)/duration,0,1) : 1;
  // A quick start to meet a short swipe, a gentler return after the score.
  const ease = goal ? 1 - (1-t)**3 : t*t*(3-2*t);
  focusAmount = t === 1 ? goal : from + (goal-from)*ease;
  if (t === 1) lensMove = null;
  frameScene();
}
function linger(ms) {
  if (!fieldWidth) return;
  if (pullback !== null) arenaClock.clearTimeout(pullback);
  pullback = arenaClock.setTimeout(() => {
    pullback = null;
    if (!flight && !charging && !gesture && !keyboard.shown && !yaw && reviewAt === null)
      setFocus(0);
  }, ms);
}
function setView(angle) {
  yaw = angle;
  const face = $('face');
  if (!angle) {
    camera = null;
    face.style.transform = '';
    $('machine').style.transform = '';
    rig().classList.remove('inspection');
    frameScene();
    return;
  }
  const t = angle / .79;
  const distance = depth / (1 + t * 2.45);
  const zoom = 1 - .066 * t;
  const pan = 15 * t;
  camera = { sin: Math.sin(angle), cos: Math.cos(angle), distance, zoom, pan };
  face.style.transform = `translateX(${pan * unit}px) scale(${zoom}) perspective(${distance * unit}px) rotateY(${angle}rad)`;
  // The rear plate sits behind the full depth of the projecting rim.
  $('machine').style.transform = face.style.transform + ` translateZ(${-38 * unit}px)`;
  rig().classList.add('inspection');
  frameScene();
}
// z is distance OUT of the board. Return positive camera depth for sorting.
function projectPoint(out, x, y, z, view) {
  const {sin, cos, distance, zoom, pan} = view;
  const u = x * cos + z * sin;
  out.z = distance + x * sin - z * cos;
  const scale = zoom * distance / out.z;
  out.x = pan + u * scale;
  out.y = y * scale;
  return out;
}
// Turned shell with a rear gasket, shallow grip channels and a satin rim.
// Each strip bridges two circular sections in board space.
function drawHousing(a) {
  const profile = [[204,-38,'#080c13'],[209,-34,'#182636'],[210,-29,'#0c1019'],
    [210,-28,'#536371'],[209,-26,'#0a101b'],[209,-24,'#303c4a'],[210,-22,'#263240'],
    [210,-9,'#27323d'],[209,-7,'#050910'],[210,-5,'#607188'],[211,-3,'#2e3a45'],[210,0,'#080c13']];
  a.save();
  const light = a.createLinearGradient(0,-210,0,210);
  const stops = [[0,'#10151d'],[.13,'#586576'],[.24,'#36404a'],[.39,'#151d28'],
    [.67,'#090e18'],[.83,'#212a37'],[1,'#090f18']];
  for (const [p,c] of stops) light.addColorStop(p,c);
  let last;
  for (const [r,z,c] of profile) {
    const slice = [];
    for (let i=0; i<112; i++) {
      const t = i * tau / 112;
      slice.push(projectPoint({},r*Math.cos(t),r*Math.sin(t),z,camera));
    }
    a.fillStyle = z === -9 ? light : c;
    a.beginPath();
    for (const p of slice) a.lineTo(p.x,p.y);
    a.closePath();
    if (last) {
      // Fill the gap at the silhouette even for a nearly edge-on section.
      for (let i=0; i<slice.length; i++) {
        const j=(i+1)%slice.length, p=last[i], q=last[j], u=slice[i], v=slice[j];
        if ((u.x-p.x)*(q.y-p.y) > (u.y-p.y)*(q.x-p.x)) {
          a.moveTo(p.x,p.y); a.lineTo(q.x,q.y); a.lineTo(v.x,v.y); a.lineTo(u.x,u.y); a.closePath();
        }
      }
    }
    a.fill();
    last=slice;
  }
  a.restore();
}
function paintPins() {
  const a = clearPlane('pins');
  if (shadedPins !== stuck || shadedCount !== stuck.length) {
    const shade = clearPlane('shadows');
    for (const pin of stuck) shadow(shade, pin);
    shadedPins = stuck;
    shadedCount = stuck.length;
  }
  if (camera) drawHousing(clearPlane('cabinet'));
  const pins = [...stuck].sort((p, q) => camera ? q.x - p.x : p.y - q.y);
  for (const pin of pins) {
    const { seat, dir, mesh, roll, wobble = 0 } = pin;
    drawMesh(a, mesh, [seat.x, seat.y, depth], dir, roll, camera, wobble, true, pin.offset);
  }
}
function resetPins(changingPlayer = false) {
  reviewAt = null;
  // A quick next turn (including the CPU's 450 ms wind-up) should not
  // start a pullback just to interrupt it a fraction of a second later.
  if (changingPlayer && motionOK()) linger(720);
  else setFocus(0);
  setView(0);
  stuck = [];
  paintPins();
}
function syncPins(hits, other) {
  const mesh = other ? rivalMesh : playerMesh;
  const next = [];
  for (const { x, y } of hits) {
    const same = stuck[next.length];
    if (same?.mesh === mesh && Math.hypot(x - same.x, y - same.y) < .01) {
      next.push(same);
      continue;
    }
    const pose = landingPose(x, y, next);
    if (pose) next.push({ x, y, ...pose, mesh, moving: true, began: arenaClock.performance.now() });
  }
  stuck = next;
  if (stuck.some((p) => p.moving)) {
    setFocus(1);
    linger(1800);
    requestDraw();
  }
  paintPins();
}
function shadow(a, {seat, offset}) {
  const dx = offset.x, dy = offset.y + 29;
  a.save();
  a.translate(seat.x, seat.y);
  a.fillStyle = '#040711d9';
  a.beginPath();
  a.ellipse(0, 0, 1.65, 1.4, 0, 0, tau);
  a.fill();
  // Broad penumbra at the flights, a sharp point of contact at the tip.
  a.lineCap = 'round';
  for (const [end, width, opacity] of [[1, 8, .12], [.76, 5, .22], [.48, 3, .32]]) {
    a.strokeStyle = 'rgba(1,5,15,' + opacity + ')';
    a.lineWidth = width;
    a.beginPath();
    a.moveTo(0, 0);
    a.lineTo(dx * end, dy * end);
    a.stroke();
  }
  a.translate(dx,dy);
  a.rotate(Math.atan2(dy,dx));
  a.scale(1,.67);
  const soft = a.createRadialGradient(0,0,2,0,0,18);
  soft.addColorStop(0,'#02051672');
  soft.addColorStop(1,'#02051600');
  a.fillStyle = soft;
  a.fillRect(-18,-18,36,36);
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
    resume(lensMove);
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
  rig().style.setProperty('--impact-color', color);
  tag.style.setProperty('--hit', color);
  tag.textContent = label;
  tag.hidden = false;
  tag.style.left = clamp(50 + (pos[0] * unit * 100) / fieldWidth, 23, 77) + '%';
  const v = pos[1] + (bull ? 62 : pos[1] > -65 ? -50 : 52);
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
  // Leave the upper part of the board free for the flights on lower hits.
  tag.style.top = effect?.pos[1] > 69 ? '24%' : '76%';
  tag.textContent = title;
  tag.hidden = false;
  stage.classList.add('celebrate');
  awardAnimation?.cancel();
  if (motionOK() && tag.animate) {
    awardAnimation = tag.animate(
      [
        { transform: 'translate(-50%,-50%) perspective(600px) rotateX(-74deg) skewX(-9deg) scale(.65)', opacity: 0 },
        { transform: 'translate(-50%,-50%) perspective(600px) rotateX(10deg) skewX(-9deg) scale(1.075)', opacity: 1, offset: 0.14 },
        { transform: 'translate(-50%,-50%) perspective(600px) rotateX(0deg) skewX(-9deg) scale(1)', opacity: 1, offset: 0.22 },
        { transform: 'translate(-50%,-50%) skewX(-9deg) scale(1.015)', opacity: 1, offset: 0.82 },
        { transform: 'translate(-50%,-50%) skewX(-9deg) scale(1.04)', opacity: 0 },
      ],
      { duration: 1330, delay: 280, fill: 'both' },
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
    // A lens of light on the centre glass at the electrical attack.
    const glow = a.createRadialGradient(0, 0, 2, 0, 0, 42 + 64 * p);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(.22, color + 'ad');
    glow.addColorStop(1, color + '00');
    a.globalAlpha = Math.max(0, 1 - Math.abs(elapsed - 61) / 215);
    a.fillStyle = glow;
    a.fillRect(-110,-110,220,220);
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
    if (title === 'THREE IN THE BLACK' || title === 'THREE IN A BED') {
      // Three orbiting slivers of light. Project their radius and thickness
      // with depth so the near and far edges do not travel at the same speed.
      for (let i = 0; i < 3; i++) {
        const phi = tau * (s + i / 3);
        a.save();
        a.rotate(phi * .5);
        a.beginPath();
        for (let j = 0; j <= 48; j++) {
          const t = phi + j * .084;
          const k = 430 / (430 - Math.sin(t) * 106);
          a.lineTo(k * Math.cos(t) * 134, k * Math.sin(t) * 57);
        }
        a.lineWidth = 2.5;
        a.stroke();
        a.restore();
      }
    } else if (title === 'HAT TRICK') {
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
  if (lensMove) stepLens(now);
  const a = clearPlane('moving');
  if (gesture || charging || keyboard.shown) paintHold(a, now);
  if (flight) stepFlight(a, now);
  let repaint = false;
  if (reviewAt !== null && now >= reviewAt) {
    const t = clamp((now - reviewAt) / 375, 0, 1);
    setView(motionOK() ? .79 * t * t * (3 - 2 * t) : 0);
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
      pin.wobble = Math.sin(time * 0.086) * Math.exp(-time * 0.021);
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
  if (lensMove || reviewAt !== null || flight || charging || effect || stuck.some((p) => p.moving)) requestDraw();
}
