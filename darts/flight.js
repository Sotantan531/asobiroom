const flightClock = globalThis.AsobiRoom?.clock ?? globalThis;
// All distances are in board drawing units. Positive Z points away from the thrower.
const depth = 2400,
  handDepth = 720,
  gravity = 6600;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
const norm = (v) => {
  const length = Math.hypot(...v);
  return v.map((x) => x / length);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function dartMesh(spec) {
  const faces = [];
  function tube(profile, base) {
    const slices = 14;
    function point(r, s, i) {
      const a = (i * 2 * Math.PI) / slices;
      return [r * Math.cos(a), r * Math.sin(a), s];
    }
    for (let j = 1; j < profile.length; j++)
      for (let i = 0; i < slices; i++) {
        const [s, r] = profile[j - 1],
          [t, q] = profile[j];
        faces.push({
          verts: [point(r, s, i), point(r, s, i + 1), point(q, t, i + 1), point(q, t, i)],
          base,
          normal: ((i + .5) * 2 * Math.PI) / slices,
          metal: base === spec.barrelColor,
          shade: 1,
        });
      }
  }
  const tipEnd = spec.tip === 'ショート' ? 13 : spec.tip === 'ロングテーパー' ? 24 : 18;
  const offset = tipEnd - 18,
    shaftDelta = spec.shaft === 'ロング' ? 10 : spec.shaft === 'ショート' ? -10 : 0;
  tube(
    [
      [0, 0.22],
      [tipEnd * 0.67, spec.tip === 'ロングテーパー' ? 1.1 : 1.55],
      [tipEnd, 2.3],
    ],
    spec.tipColor,
  );
  const profile =
    spec.barrel === 'ボム'
      ? [
          [18, 2.3],
          [24, 4.4],
          [30, 4.6],
          [38, 3.8],
          [53, 2.35],
        ]
      : spec.barrel === 'トルピード'
        ? [
            [18, 2.3],
            [24, 4.25],
            [33, 4.15],
            [44, 3.05],
            [53, 2.35],
          ]
        : [
            [18, 2.3],
            [23, 3.5],
            [48, 3.5],
            [53, 2.35],
          ];
  tube(
    profile.map(([s, r]) => [s + offset, r]),
    spec.barrelColor,
  );
  for (let s = 26; s < 47; s += 3) {
    const i = profile.findIndex(([z]) => z > s),
      [a, r] = profile[i - 1],
      [b, q] = profile[i];
    const radius = r + ((q - r) * (s - a)) / (b - a) + 0.08;
    tube(
      [
        [s + offset, radius],
        [s + offset + 0.7, radius],
      ],
      '#43505b',
    );
  }
  tube(
    [
      [53 + offset, 2.35],
      [58 + offset, 1.95],
      [79 + offset + shaftDelta, 1.45],
      [110 + offset + shaftDelta, 1.05],
    ],
    spec.shaftColor,
  );
  const outlines = {
    スタンダード: [
      [74, 0.7],
      [85, 8.7],
      [95, 13.3],
      [104, 13.7],
      [112, 5.2],
      [113, 0.7],
    ],
    シェイプ: [
      [74, 0.7],
      [88, 9.2],
      [99, 12.8],
      [106, 9],
      [113, 0.7],
    ],
    カイト: [
      [74, 0.7],
      [97, 13.5],
      [113, 0.7],
    ],
    スリム: [
      [74, 0.7],
      [88, 6.5],
      [107, 7],
      [113, 0.7],
    ],
  };
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.43;
    const shape = outlines[spec.flight].map(([s, r]) => [s + offset + shaftDelta, r]);
    const stripes = [];
    faces.push({
      stripes,
      verts: shape.map(([s, r]) => [Math.cos(a) * r, Math.sin(a) * r, s]),
      base: spec.flightColor,
      shade: [0.64, 1.4, 0.48, 1.07][i],
    });
    // A foil chevron follows the profile on each of the four fins.
    const scale = spec.flight === 'スリム' ? 0.44 : 0.72;
    for (const [base, delta] of [
      ['#d5efff', 0],
      ['#182a3a', 2.3],
    ]) {
      const band = [
        [88 + delta, 0.94],
        [94 + delta, scale * 12],
        [96 + delta, scale * 12],
        [90 + delta, 0.94],
      ];
      stripes.push({
        verts: band.map(([s, r]) => [Math.cos(a) * r, Math.sin(a) * r, s + offset + shaftDelta]),
        base,
        shade: [0.98, 1, 0.7, 0.88][i],
      });
    }
  }
  // Share vertices across adjacent faces. Only positions and depth
  // ordering change during a throw; colours and indices are immutable.
  const unique = new Map(),
    vertices = [];
  function pack(face) {
    const ids = face.verts.map((v) => {
      const k = v.map((n) => Math.round(n * 1e5)).join(',');
      if (!unique.has(k)) {
        unique.set(k, vertices.length);
        vertices.push({ a: v[0], b: v[1], s: v[2], x: 0, y: 0, z: 0 });
      }
      return unique.get(k);
    });
    const color = face.base
      .slice(1)
      .match(/../g)
      .map((c) => clamp(Math.round(parseInt(c, 16) * face.shade), 0, 255));
    // Quantized highlights keep the metal and resin responsive to roll
    // without allocating new colour strings on every animation frame.
    let ramp;
    if (face.normal !== undefined) {
      ramp = Array.from({length:32}, (_, i) => {
        const t = i / 31;
        const reflection = Math.pow(t, face.metal ? 10 : 18);
        const gain = .34 + t * .63;
        const rgb = color.map(v => Math.min(255, Math.round(v * gain + reflection * (face.metal ? 120 : 68))));
        return 'rgb(' + rgb.join(',') + ')';
      });
    }
    return { ids, normal: face.normal, ramp, color: 'rgba(' + color.join(',') + (face.stripes ? ',.86)' : ')'), z: 0, stripes: face.stripes?.map(pack) };
  }
  const surfaces = faces.map(pack);
  return { vertices, surfaces, neck: 53 + offset, tipEnd };
}
let playerMesh = dartMesh(kit);
const rivalMesh = dartMesh({
  ...kit,
  barrel: parts[0][2][0],
  flight: parts[1][2][0],
  shaft: parts[2][2][0],
  tip: parts[3][2][0],
  barrelColor: '#c5d2de',
  flightColor: '#62bbda',
  shaftColor: '#476276',
  tipColor: '#575f65',
});
function drawMesh(a, mesh, pos, direction, roll = 0, view = null, flex = 0, seated = false, offset = null) {
  const axis = norm(direction),
    right = norm(cross([0, 1, 0], axis)),
    up = cross(axis, right);
  const cs = Math.cos(roll),
    sn = Math.sin(roll);
  const { vertices, surfaces } = mesh;
  for (const v of vertices) {
    const x = v.a * cs - v.b * sn,
      y = v.a * sn + v.b * cs;
    // The first few millimetres of the plastic point are inside the
    // socket. Shorten only the exposed tip; the barrel stays rigid.
    const reach = seated ? v.s - Math.min(v.s / mesh.tipEnd, 1) * 4.6 : v.s;
    v.z = pos[2] + right[2] * x + up[2] * y - axis[2] * reach;

    // Flex starts behind the grip. The tip and metal barrel stay seated.
    const bend = Math.max(0, (v.s - mesh.neck) / 60) ** 2 * flex;
    // In a group, only the short plastic tip yields. The rest of the
    // dart remains parallel to the socket axis, right through the flight.
    const yieldAtTip = offset ? Math.min(1, v.s / mesh.tipEnd) : 0;
    const wx = pos[0] + right[0]*x + up[0]*y - axis[0]*reach + (offset ? offset.x*yieldAtTip : 0);
    const wy = pos[1] + right[1]*x + up[1]*y - axis[1]*reach + (offset ? offset.y*yieldAtTip : 0) + bend*1.5;
    if (view) projectPoint(v, wx, wy, depth - v.z, view);
    else if (seated) {
      v.x = wx;
      v.y = wy;
    } else {
      v.x = wx * depth / v.z;
      v.y = wy * depth / v.z;
    }
  }
  for (const f of surfaces) {
    let z = 0;
    for (const id of f.ids) z += vertices[id].z;
    f.z = z / f.ids.length;
  }
  surfaces.sort((a, b) => b.z - a.z);
  a.lineJoin = 'round';
  a.lineWidth = 0.33;
  const keyLight = roll + 1.98 - (view ? view.sin * .75 : 0);
  function face(f) {
    a.beginPath();
    for (const id of f.ids) {
      const v = vertices[id];
      a.lineTo(v.x, v.y);
    }
    a.closePath();
    let paint = f.color;
    if (f.ramp) {
      const diffuse = .5 + .5 * Math.cos(f.normal + keyLight);
      paint = f.ramp[Math.round(31 * diffuse)];
    } else if (f.stripes) {
      const root = vertices[f.ids[0]], rim = vertices[f.ids[2]];
      paint = a.createLinearGradient(root.x, root.y, rim.x, rim.y);
      paint.addColorStop(0, '#091537f0');
      paint.addColorStop(.42, f.color);
      paint.addColorStop(.86, f.color);
      paint.addColorStop(1, '#58b6ff91');
    }
    a.fillStyle = paint;
    a.fill();
    if (f.stripes && seated) {
      // The fins are seen edge-on from the oche. Give their foil edges
      // a legible minimum width instead of skewing the entire dart.
      const rim = Math.max(0,1-yaw/.36);
      a.lineWidth = .33 + rim*3.3;
      a.strokeStyle = '#071120df';
      a.stroke();
      a.lineWidth = .33 + rim*1.8;
      a.strokeStyle = '#b4eeff';
      a.stroke();
      a.lineWidth = .33;
    } else {
      a.strokeStyle = f.stripes ? '#bcf1ffdb' : paint;
      a.stroke();
    }
  }
  for (const f of surfaces) {
    face(f);
    // Finish each fin before overpainting it with the next nearer part.
    if (f.stripes) for (const stripe of f.stripes) face(stripe);
  }
}
let kitRoll = 0.51;
function previewKit() {
  const canvas = $('kitView'),
    scale = Math.min(2, devicePixelRatio || 1);
  const w = Math.max(180, canvas.clientWidth),
    h = Math.max(70, canvas.clientHeight);
  if (canvas.width !== Math.round(w * scale)) canvas.width = Math.round(w * scale);
  if (canvas.height !== Math.round(h * scale)) canvas.height = Math.round(h * scale);
  const a = canvas.getContext('2d'),
    u = Math.min(w / 169, h / 39);
  a.clearRect(0, 0, canvas.width, canvas.height);
  a.setTransform(u * scale, 0, 0, u * scale, (w * scale) / 2, (h * scale) / 2);
  const length = playerMesh.vertices.reduce((v, p) => Math.max(v, p.s), 0);
  drawMesh(a, playerMesh, [length * 0.49, 0, depth], [0.98, -0.06, 0.16], kitRoll);
  a.resetTransform();
  a.font = '600 ' + 11 * scale + 'px system-ui';
  a.fillStyle = '#bfd1dc';
  a.fillText('↻ ドラッグで回転', 10 * scale, (h - 8) * scale);
}
function atHand(p) {
  return [(p.x * handDepth) / depth, (p.y * handDepth) / depth, handDepth];
}
const gripAxis = norm([-0.075, -0.25, 1]);
function hold(p) {
  const pos = atHand(p);
  return pos.map((v, i) => v + gripAxis[i] * 35);
}
function atTime(shot, t) {
  const { start, velocity: v } = shot;
  return {
    pos: [start[0] + v[0] * t, start[1] + v[1] * t + (gravity * t * t) / 2, start[2] + v[2] * t],
    direction: [v[0], v[1] + gravity * t, v[2]],
  };
}
// A soft board guides the tip into a perpendicular socket. Keep the
// incoming velocity for the trajectory and the unrounded crossing for score.
function landingPose(x, y, pins) {
  const holes = nearbySockets(x, y);
  const roll = .42 + Math.sin(x * .37 + y * .71 + pins.length * 2.4) * .65;
  let best = null, cost = Infinity;
  for (const seat of holes) {
    if (seat.offset >= cost) break;
    if (pins.some(p => p.seat.x === seat.x && p.seat.y === seat.y)) continue;
    // Prefer room for a 9 mm barrel. For tightly packed bulls spread the
    // barrels just beyond the tip rather than fanning out the shafts.
    let dx=0, dy=0, error=seat.offset;
    for (const p of pins) {
      const u=seat.x-p.seat.x-p.offset.x, v=seat.y-p.seat.y-p.offset.y;
      const distance=Math.hypot(u,v);
      const gap=Math.max(0,9-distance);
      dx+=u*gap/Math.max(.01,distance);
      dy+=v*gap/Math.max(.01,distance);
      error+=gap*gap*12;
    }
    if (error >= cost) continue;
    const scale=Math.min(1,3.4/Math.max(.01,Math.hypot(dx,dy)));
    best={seat,dir:[0,0,1],roll,offset:{x:dx*scale,y:dy*scale}};
    cost=error;
  }
  return best;
}
function launch(start, velocity, seconds, cpuDart) {
  setFocus(1);
  busy = true;
  flight = { start, velocity, seconds, cpuDart, began: flightClock.performance.now(), mesh: cpuDart ? rivalMesh : playerMesh };
  flight.last = atTime(flight, seconds);
  flight.pose = landingPose(flight.last.pos[0], flight.last.pos[1], stuck);
  const landed = hit(flight.last.pos[0], flight.last.pos[1]);
  // Stretch only the final 18% of a premium throw. Every frame still
  // samples the same parabola and the exact endpoint at the same mass.
  flight.stretch = motionOK() && (landed.key === 'DB' || landed.m === 3) ? 86 : 0;
  launchSound(cpuDart);
  requestDraw();
}
function stepFlight(a, now) {
  const shot = flight;
  const { seconds, stretch, cpuDart, mesh } = shot;
  const dt = Math.max(0, now - shot.began),
    normal = seconds * 1000;
  const u = dt <= normal * 0.82 ? dt / normal : 0.82 + (0.18 * (dt - normal * 0.82)) / (normal * 0.18 + stretch);
  if (dt >= normal + stretch) {
    const { pos } = shot.last;
    flight = null;
    if (shot.pose) {
      stuck.push({ x: pos[0], y: pos[1], ...shot.pose, mesh, moving: true, began: now });
    }
    busy = false;
    play(pos[0], pos[1]);
    if (reviewAt === null) linger(1800);
    return;
  }
  const { pos, direction } = atTime(shot, u * seconds);
  if (motionOK()) {
    const color = cpuDart ? '#83daff' : '#ffc477';
    a.save();
    a.lineCap = 'round';
    a.strokeStyle = color;
    let prev;
    for (let i = 0; i <= 8; i++) {
      const p = atTime(shot, Math.max(0, u - (8 - i) * 0.042) * seconds).pos;
      const x = (p[0] * depth) / p[2],
        y = (p[1] * depth) / p[2];
      if (prev) {
        a.lineWidth = 1 + i * 0.27;
        a.globalAlpha = 0.064 * i;
        a.beginPath();
        a.moveTo(prev[0], prev[1]);
        a.lineTo(x, y);
        a.stroke();
      }
      prev = [x, y];
    }
    a.restore();
  }
  // Follow the parabola right up to the board. Only the last few
  // centimetres guide the point onto the bevel of an available socket.
  const near = clamp(1 - (depth - pos[2]) / 65, 0, 1);
  const settle = shot.pose ? near * near * (3 - 2 * near) : 0;
  if (settle) {
    pos[0] += (shot.pose.seat.x - shot.last.pos[0]) * settle;
    pos[1] += (shot.pose.seat.y - shot.last.pos[1]) * settle;
  }
  const tangent = norm(direction);
  const flutter = motionOK() ? Math.sin(u * 16) * (1 - u) * u : 0;
  const guide = shot.pose ? clamp((u-.82)/.18,0,1) : 0;
  const axis = tangent.map((v, i) => {
    const release = cpuDart ? v : v + (gripAxis[i] - v) * (1 - u) ** 6;
    return guide ? release + (shot.pose.dir[i] - release) * guide : release;
  });
  drawMesh(a, mesh, pos, axis, (shot.pose?.roll ?? .42) * u + flutter * .45,
    null, flutter);
}
function swipeFlight(start, vx, vy) {
  const speed = Math.hypot(vx, vy);
  const power = speed / (speed + 1.2);
  // Heavier barrels leave the hand a little slower for the same gesture.
  const forward = (6200 + 3100 * power) * Math.sqrt(20 / kit.weight);
  const duration = (depth - start[2]) / forward;
  const steer = 370 / (1 + speed / 3.5);
  // Start along the release point's camera ray. Add the swipe impulse
  // and an upward launch angle; gravity alone bends the path after release.
  const velocity = [
    (start[0] / start[2]) * forward + vx * steer,
    (start[1] / start[2]) * forward + vy * steer - (gravity * 0.23) / 2,
    forward,
  ];
  launch(start, velocity, duration, false);
}
function cpuFlight(x, y) {
  const start = [12, 48, handDepth],
    t = 0.32;
  launch(start, [(x - start[0]) / t, (y - start[1]) / t - (gravity * t) / 2, (depth - handDepth) / t], t, true);
}
function releaseSpeed(samples) {
  const end = samples.at(-1),
    cutoff = end.t - 90;
  let i = samples.length - 1;
  while (i > 0 && samples[i - 1].t > cutoff) i--;
  const after = samples[i],
    before = samples[Math.max(0, i - 1)];
  const startTime = Math.max(cutoff, before.t);
  const fraction = clamp((startTime - before.t) / Math.max(1, after.t - before.t), 0, 1);
  const elapsed = Math.max(32, end.t - startTime);
  return ['x', 'y'].map((axis) => {
    const start = before[axis] + fraction * (after[axis] - before[axis]);
    return (end[axis] - start) / elapsed;
  });
}
function canThrow() {
  return !busy && !over && !aiTurn() && !paused() && !gesture && !flight && (!online?.active || online.canPlay());
}
const keyboard = { x: 0, y: 74, shown: false };
function showStrength(speed) {
  $('power').style.transform = 'scaleX(' + clamp(speed / 3.25, 0, 1) + ')';
  $('speedText').textContent =
    speed === 0 ? kit.weight + ' g' : speed < 0.45 ? '弱い' : Math.round(clamp(speed / 3.25, 0, 1) * 100) + '%';
  $('power').classList.toggle('ready', speed >= 0.45);
}
function keySpeed(t) {
  return 3.25 * (1 - Math.abs(((t / 890) % 2) - 1));
}
function paintHold(a, now) {
  if (!gesture && !keyboard.shown) return;
  const p = gesture ? gesture.samples.at(-1) : keyboard;
  // Let the meter settle if the finger stops. Project a stationary release
  // for the meter only, leaving the recorded input stream untouched.
  // Input timestamps and RAF use the shared pause-adjusted clock.
  let speed = charging ? keySpeed(now - charging.at) : 0;
  if (gesture) {
    const held = now - p.t;
    if (held < 90) {
      const samples = held > 0 ? [...gesture.samples, { ...p, t: now }] : gesture.samples;
      speed = Math.hypot(...releaseSpeed(samples));
      if (gesture.samples.length > 1) requestDraw();
    }
  }
  showStrength(Math.max(0, speed));
  a.save();
  if (gesture || charging) {
    // The hand follows the pointer in screen space while the camera moves.
    if (gesture && focusAmount < 1) {
      a.scale(1/viewScale,1/viewScale);
      a.translate(0,-viewShift/unit);
    }
    drawMesh(a, playerMesh, hold(p), gripAxis);
    // A fixed release mark and centreline stay visible beyond the fingertip.
    a.save();
    a.translate(p.x, p.y);
    a.strokeStyle = '#fafcff';
    a.lineWidth = 1.45;
    a.setLineDash([4, 3]);
    a.beginPath();
    a.moveTo(0, -32);
    a.lineTo(0, -66);
    a.stroke();
    a.restore();
    a.strokeStyle = speed < 0.45 ? '#ffe6d2' : '#55ffd2';
    a.lineWidth = 2.6;
    a.beginPath();
    a.arc(p.x, p.y, 27, -Math.PI / 2, -Math.PI / 2 + tau * Math.min(speed / 3.25, 1));
    a.stroke();
  }
  if (!gesture) {
    a.strokeStyle = '#111b26';
    a.lineWidth = 4;
    a.beginPath();
    a.arc(p.x, p.y, 11, 0, tau);
    a.stroke();
    a.strokeStyle = '#fff09b';
    a.lineWidth = 2;
    a.stroke();
  }
  a.restore();
}
function boardPoint(e, rect) {
  return {
    x: (e.clientX - rect.x - fieldWidth / 2) / unit,
    y: (e.clientY - rect.y - fieldHeight / 2) / unit,
    t: flightClock.stamp?.(e.timeStamp) ?? e.timeStamp,
  };
}
function addSample(e) {
  const samples = gesture.samples;
  const p = boardPoint(e, gesture.rect);
  if (p.t < samples.at(-1).t) return;
  samples.push(p);
  // Preserve the sample just before the 90 ms window for interpolation.
  let n = 0;
  while (n < samples.length - 2 && samples[n + 1].t <= p.t - 90) n++;
  if (n) samples.splice(0, n);
}
function cancelInput() {
  const g = gesture;
  if (g || keyboard.shown) linger(600);
  gesture = null;
  charging = null;
  keyboard.shown = false;
  if (g && rig().hasPointerCapture(g.id)) rig().releasePointerCapture(g.id);
  showStrength(0);
  clearPlane('moving');
  requestDraw();
}
function beginThrow() {
  setFocus(1);
  document.body.classList.add('aiming');
  clearLights();
  unlockSound();
  effect = null;
  $('burst').hidden = true;
  $('swipeHint').textContent = '払うように離すと投球';
}
function attempt(p, vx, vy, length) {
  cancelInput();
  if (length < 8 || Math.hypot(vx, vy) < 0.45) {
    hint();
    $('swipeHint').textContent = length < 8 ? '上にスワイプで投球' : '投球せず · もう少し速く払おう';
    linger(length < 8 ? 4500 : 1600);
    return;
  }
  $('swipeHint').textContent = '投球中';
  swipeFlight(hold(p), vx, vy);
}
function installThrow() {
  const stage = rig();
  stage.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary || !unit) return;
    if (finishPause() || !canThrow() || charging) return;
    beginThrow();
    keyboard.shown = false;
    const rect = stage.getBoundingClientRect(),
      first = boardPoint(e, rect);
    gesture = { id: e.pointerId, first, rect, samples: [first] };
    stage.setPointerCapture(e.pointerId);
    stage.focus({ preventScroll: true });
    requestDraw();
  };
  stage.onpointermove = (e) => {
    if (gesture?.id !== e.pointerId) return;
    const coalesced = e.getCoalescedEvents?.();
    if (coalesced?.length) coalesced.forEach(addSample);
    else addSample(e);
    requestDraw();
  };
  stage.onpointerup = (e) => {
    if (gesture?.id !== e.pointerId) return;
    addSample(e);
    const { samples, first } = gesture,
      p = samples.at(-1);
    const [vx, vy] = releaseSpeed(samples);
    attempt(p, vx, vy, Math.hypot(first.x - p.x, first.y - p.y));
  };
  stage.onlostpointercapture = stage.onpointercancel = (e) => {
    if (gesture?.id === e.pointerId) {
      cancelInput();
      hint();
    }
  };
  stage.oncontextmenu = (e) => e.preventDefault();
  stage.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (!e.repeat && e.code === 'Space' && finishPause()) {
      e.preventDefault();
      return;
    }
    if (!canThrow()) return;
    const arrows = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    const move = arrows[e.key];
    if (e.key === 'Escape' && keyboard.shown) {
      e.preventDefault();
      cancelInput();
      setFocus(0);
      hint();
      return;
    }
    if (!move && e.code !== 'Space') return;
    e.preventDefault();
    const d = e.shiftKey ? 2 : 9;
    setFocus(1);
    keyboard.shown = true;
    if (move) {
      if (effect) {
        clearLights();
        effect = null;
        $('burst').hidden = true;
      }
      document.body.classList.add('aiming');
      keyboard.x = clamp(keyboard.x + d * move[0], -196, 196);
      keyboard.y = clamp(keyboard.y + d * move[1], -196, 196);
      $('swipeHint').textContent = '位置を調整 · Spaceを押して離す';
    } else if (!charging && !e.repeat) {
      beginThrow();
      charging = { at: flightClock.performance.now() };
      $('swipeHint').textContent = '離すと上向きに投球';
    }
    requestDraw();
  };
  stage.onkeyup = (e) => {
    if (e.code !== 'Space' || !charging) return;
    e.preventDefault();
    if (!canThrow()) {
      cancelInput();
      return;
    }
    const speed = keySpeed(flightClock.performance.now() - charging.at);
    attempt(keyboard, 0, -speed, 90 * speed);
  };
  stage.onblur = () => {
    if (keyboard.shown) {
      cancelInput();
      hint();
    }
  };
  addEventListener('blur', () => {
    if (gesture || charging) {
      cancelInput();
      hint();
    }
  });
  resizeField();
  new ResizeObserver(resizeField).observe(stage);
}
