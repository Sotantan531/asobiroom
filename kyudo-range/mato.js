import { T, Batch, TAU, pigment, sequence } from './engine.js?v=kyudo20261227';
import { TARGETS, KASUMI, FAN, FRAME_DEPTH, FRAME_WALL } from './targets.js?v=kyudo20261227';

import { linePaper, compareMetres, compareEnkin, offMat, distanceLabel, gapLabel, measurable, SEN } from './sen.js?v=kyudo20261227';
import { MAX_LANES } from './competition.js?v=kyudo20261227';

const paperInk = '#121620';
const paperGround = '#fffdf2';

// Aligned with targetContains. The pivot of a fan is 15 cm below centre
// and its paper begins 35 mm from that pivot. Use the same outline on
// the record card, on the paper itself, and in the non-WebGL renderer.
export function printTarget(c, type, r) {
  c.save();
  const arc = (radius, fill = false) => {
    c.beginPath();
    c.arc(0, 0, radius, 0, TAU);
    fill ? c.fill() : c.stroke();
  };
  c.fillStyle = paperGround;
  c.strokeStyle = paperInk;
  if (TARGETS[type].line) {
    linePaper(c, TARGETS[type].radius, r);
  } else if (type === 'enteki') {
    // The same widths and colours are used in the field and in the shot log.
    const { radius, rings } = TARGETS.enteki;
    for (let i = rings.length - 1; i >= 0; --i) {
      c.fillStyle = rings[i].color;
      arc(r * rings[i].radius / radius, true);
    }
  } else if (type === 'fan') {
    const angle = FAN.start;
    c.translate(0, (r * FAN.pivot) / TARGETS.fan.radius);
    c.beginPath();
    c.arc(0, 0, r, -8 * angle, -angle);
    c.arc(0, 0, (r * FAN.inner) / TARGETS.fan.radius, -angle, -8 * angle, true);
    c.closePath();
    c.clip();
    c.fillStyle = '#fce9c1';
    c.fill();
    for (let i = 0; i <= 16; i++) {
      c.save();
      c.rotate(-angle - (i * 7 * angle) / 16);
      c.fillStyle = i % 2 ? '#b783482a' : '#fffdfb63';
      c.fillRect(0, 0, r, r * 0.061);
      c.fillStyle = '#a96435';
      c.fillRect(0, 0, r, r * 0.01);
      c.restore();
    }
    c.fillStyle = '#be3c2a';
    c.beginPath();
    c.arc(0, -r * 0.657, r * 0.154, 0, TAU);
    c.fill();
    c.strokeStyle = '#d0a24f';
    c.lineWidth = r * 0.054;
    arc(r * 0.963);
    c.strokeStyle = '#a83829';
    c.lineWidth = r * 0.031;
    arc(r * 0.915);
  } else if (type === 'gold') {
    const g = c.createRadialGradient(-r * 0.39, -r * 0.48, 0, 0, 0, r);
    g.addColorStop(0, '#fffbd0');
    g.addColorStop(0.52, '#ffce42');
    g.addColorStop(0.82, '#e79c1e');
    g.addColorStop(1, '#a66a18');
    c.fillStyle = g;
    arc(r, true);
    c.strokeStyle = '#fff3bb';
    c.lineWidth = r * 0.029;
    arc(0.872 * r);
  } else {
    arc(r, true);
    if (type === 'standard' || type === 'entekiKasumi') {
      // Different widths from the inside out. The third black band
      // reaches the outside of the paper, without a white border.
      let radius = 0;
      const unit = r / TARGETS[type].radius;
      (TARGETS[type].bands || KASUMI).forEach((width, i) => {
        if (i % 2) {
          c.lineWidth = width * unit;
          arc((radius + width / 2) * unit);
        }
        radius += width;
      });
    }
    if (TARGETS[type].black) {
      c.fillStyle = paperInk;
      arc((r * TARGETS[type].black) / TARGETS[type].radius, true);
    }
  }
  c.restore();
}

export function makeTarget(type) {
  const fan = type === 'fan',
    longFace = TARGETS[type].range === TARGETS.enteki.range,
    r = TARGETS[type].radius;
  // A 1 mm ruling needs at least a texel on a 1 m face. Only generate
  // this larger texture for a long-range shoot-off that actually uses it.
  const size = type === 'entekiLine' ? 1024 : 512;
  const map = pigment(size, size, (c) => {
    const w = 512, h = 512;
    if (size !== w) c.scale(size / w, size / h);
    c.fillStyle = fan ? '#d1ad65' : paperGround;
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(256, 256);
    printTarget(c, type, 256);
    c.restore();
    const random = sequence(6809);
    // A small fibre grain in the paper and compression near the frame.
    for (let i = 0; i < 6100; i++) {
      c.fillStyle = i % 2 ? '#ceb48a26' : '#77605320';
      const x = random() * w,
        y = random() * h;
      c.fillRect(x, y, 0.8 + random() * 4.7, 0.8);
    }
    if (!fan) {
      const fold = c.createRadialGradient(256, 256, 229, 256, 256, 256);
      fold.addColorStop(0, '#604f3b00');
      fold.addColorStop(0.78, '#604f3b0c');
      fold.addColorStop(0.94, '#fff1da31');
      fold.addColorStop(1, '#3f2b1b58');
      c.fillStyle = fold;
      c.fillRect(0, 0, w, h);
    }
  });
  const face = fan
    ? new T.RingGeometry(FAN.inner, r, 64, 1, FAN.start, FAN.end - FAN.start)
    : new T.CircleGeometry(r, 96);
  if (fan) {
    const a = face.attributes.position,
      uv = face.attributes.uv;
    for (let i = 0; i < a.count; i++) {
      uv.setXY(i, 0.5 + a.getX(i) / (2 * r), 0.5 + (a.getY(i) - FAN.pivot) / (2 * r));
      a.setZ(i, -0.002 * ((i % 65) % 4 > 1 ? 1 : 0));
    }
    face.computeVertexNormals();
    face.translate(0, -FAN.pivot, 0);
  }
  map.anisotropy = 4;
  const sheet = new T.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: 0.21,
    roughness: 0.95,
    side: T.DoubleSide,
  });
  const frame = new Batch();
  if (longFace) {
    // A folded paper edge over a shallow backing. The thick rope-bound
    // straw disk and easel stay fixed to the ground (see enteki-stand.js).
    frame.lathe(0xe8ddc6, [0, 0, 0],
      [[r - 0.004, -0.027], [r, -0.023], [r, -0.001], [r - 0.002, 0]],
      96, [Math.PI / 2, 0, 0]);
  } else if (!fan) {
    const wall = Math.min(FRAME_WALL, r * 0.06);
    const depth = Math.min(FRAME_DEPTH, r * 1.4);
    const axis = [Math.PI / 2, 0, 0];
    // A bent strip of wood. The stated diameter is outside-to-outside.
    frame.lathe(
      0xc89964,
      [0, 0, 0],
      [
        [r - wall, -0.002],
        [r - wall, -depth + 0.001],
        [r - wall + 0.001, -depth],
        [r - 0.001, -depth],
        [r, -depth + 0.001],
        [r, -0.001],
        [r - 0.001, -0.0004],
        [r - wall, -0.0004],
      ],
      64,
      axis,
    );
    // Bonded paper return, dark thread and overlapping join.
    for (const [a, b, color] of [
      [0.0005, 0.128, type === 'standard' ? 0x302d2a : 0xe5d8be],
      [0.717, 0.748, 0x815535],
      [0.752, 0.763, 0x5b3c2b],
    ])
      frame.lathe(
        color,
        [0, 0, 0],
        [
          [r + 0.0002, -b * depth],
          [r + 0.0002, -a * depth],
        ],
        64,
        axis,
      );
    frame.box(0x91613d, [0, r - 0.001, -depth * 0.5], [r * 0.19, 0.005, depth * 0.81]);
    // Thin bamboo skewers fix the wooden hoop into the earth or straw.
    // Keep them behind the paper even for a close lateral camera.
    const clip = Math.min(0.006, r * 0.066);
    frame.tube(
      0x996937,
      [
        [0, r - clip, -0.016],
        [0, r + 0.012, -0.034],
        [0, r + 0.006, -0.123],
        [0, r + 0.033, -0.36],
      ],
      clip,
      7,
      7,
    );
    for (const side of [-1, 1]) {
      frame.tube(
        0x765438,
        [
          [r * 0.35 * side, -r * 0.91, -0.024],
          [r * 0.37 * side, -r * 0.969, -0.118],
          [r * 0.43 * side, -r * 0.983, -0.29],
        ],
        clip,
        6,
        3,
      );
    }
  } else {
    for (let j = 0; j <= 16; j++) {
      const a = FAN.start + ((FAN.end - FAN.start) * j) / 16;
      frame.box(
        0xb97a3f,
        [0.156 * Math.cos(a), 0.156 * Math.sin(a) - FAN.pivot, -0.006],
        [0.313, 0.006, 0.005],
        [0, 0, a],
      );
    }
    frame.add(
      new T.CylinderGeometry(0.013, 0.013, 0.026, 12),
      0x755634,
      [0, -FAN.pivot, -0.007],
      [Math.PI / 2, 0, 0],
    );
    frame.box(0x805230, [0, -FAN.pivot, -0.154], [0.015, 0.015, 0.282]);
  }
  const skin = instances(face, sheet, 'actual-target');
  skin.userData.paper = type;
  const rim = instances(
    frame.geometry(),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.69 }),
    'target-frame',
  );
  // At the shooting line, each pin is smaller than a pixel. Keep the
  // same paper and depth but draw a compact hoop instead of all the wire
  // and bamboo. Close views switch to the full frame before it is visible.
  let distant;
  if (!fan && !longFace) {
    const band = new Batch();
    const depth = Math.min(FRAME_DEPTH, r * 1.4);
    band.lathe(
      0xb38a5e,
      [0, 0, 0],
      [
        [r, -depth],
        [r, -0.001],
      ],
      28,
      [Math.PI / 2, 0, 0],
    );
    distant = instances(band.geometry(), rim.material, 'target-distant-rim');
  }
  return { skin, rim, distant };
}

const CAPACITY = 4 * MAX_LANES;
export function instances(geometry, material, name) {
  const mesh = new T.InstancedMesh(geometry, material, CAPACITY);
  mesh.name = name;
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return mesh;
}

// Replay the measured points without feeding screen coordinates or rounded
// labels back into the ranking. Works for one pair and for a larger final.
export function enkinPanel(rows, target = 'line') {
  const figure = document.createElement('figure');
  figure.className = 'enkin-plot';
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 720;
  const caption = document.createElement('figcaption');
  const heading = document.createElement('strong');
  const type = TARGETS[target]?.line ? target : 'line';
  const { radius } = TARGETS[type];
  heading.textContent = '遠近競射　矢所';
  caption.append(heading);
  figure.append(canvas, caption);
  const far = type === 'entekiLine';
  const ordered = [...rows].sort((a,b) => compareEnkin(a,b,far));
  const visible = ordered.filter(({ x, y, distance, fault, ground }) =>
    !fault && !ground && measurable(distance) && Number.isFinite(x) && Number.isFinite(y));
  const extent = Math.max(radius, ...visible.map(({x, y}) => Math.max(Math.abs(x), Math.abs(y))));
  const colours = ['#006e70', '#ba432a', '#533f86', '#9f650a', '#205696', '#9f386d', '#276332', '#484342'];
  const buttons = [];
  const colour = (i) => colours[i % colours.length];
  const mark = (ctx, x, y, size, ink, fill) => {
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.lineWidth = 3;
    ctx.strokeStyle = ink;
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.stroke();
  };

  // Selecting one name magnifies the area from the centre to that arrow.
  // This also makes points that overlap on the full target distinguishable.
  let selected;
  function draw(row) {
    selected = row;
    for (const [item, button] of buttons) button.setAttribute('aria-pressed', String(row === item));
    const c = canvas.getContext('2d');
    if (!c) return;
    const scale = 324 / (row ? Math.max(0.025, row.distance + SEN.shaft) : extent);
    c.save();
    c.fillStyle = '#dfd8c8';
    c.fillRect(0, 0, 720, 720);
    c.translate(360, 360);
    printTarget(c, type, scale * radius);
    c.setLineDash([10, 8]);
    for (const arrow of visible) {
      if (row && row !== arrow) continue;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(arrow.x * scale, -arrow.y * scale);
      c.lineWidth = 4;
      c.strokeStyle = colour(ordered.indexOf(arrow));
      c.stroke();
    }
    c.setLineDash([]);
    for (const arrow of visible) {
      if (row && row !== arrow) continue;
      const ink = colour(ordered.indexOf(arrow));
      const x = arrow.x * scale, y = -arrow.y * scale;
      const r = Math.max(10, scale * SEN.shaft);
      mark(c, x, y, r, ink, ink + 'c9');
      mark(c, x, y, 3, '#fffcf3', ink);
    }
    c.restore();
    canvas.setAttribute('aria-label', row
      ? row.name + 'の矢所　' + distanceLabel(row.distance)
      : TARGETS[type].name + 'と矢所　' + visible.map(a => a.name + ' ' + distanceLabel(a.distance)).join('、'));
  }

  for (const [i, arrow] of ordered.entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.style.setProperty('--mark', colour(i));
    button.disabled = !visible.includes(arrow);
    const name = document.createElement('span');
    name.textContent = arrow.name;
    const reading = document.createElement('b');
    const close = ordered.some(other => compareMetres(arrow.distance,other.distance)
      && distanceLabel(arrow.distance) === distanceLabel(other.distance));
    reading.textContent = arrow.fault ? '失' : arrow.ground ? '手前落ち' :
      offMat(arrow, far) ? '畳外' : distanceLabel(arrow.distance, close ? 4 : 2);
    button.append(name, reading);
    button.addEventListener('click', () => draw(selected === arrow ? null : arrow));
    buttons.push([arrow, button]);
    caption.append(button);
  }
  if (ordered.length === 2) {
    const gap = document.createElement('strong');
    if (ordered.some(arrow => offMat(arrow, far)) && visible.length === 2)
      gap.textContent = '的受マット外のため距離判定なし';
    else if (ordered.every(arrow => arrow.ground && !arrow.fault)) {
      const [a,b] = ordered;
      if (far && measurable(a.travel) && measurable(b.travel))
        gap.textContent = '飛距離の' + gapLabel(a.travel, b.travel).replace('同距離', '差なし');
      else if (!far && measurable(a.groundDistance) && measurable(b.groundDistance))
        gap.textContent = '的心までの' + gapLabel(a.groundDistance, b.groundDistance).replace('同距離', '差なし');
    } else if (visible.length === 2) gap.textContent = gapLabel(ordered[0].distance, ordered[1].distance);
    if (gap.textContent) caption.append(gap);
  }
  if (visible.length) {
    const hint = document.createElement('small');
    hint.textContent = '名前を押すと拡大、もう一度で全体へ';
    caption.append(hint);
  }
  draw(null);
  return figure;
}
