// Fixed parts of the machine are painted only on resizing / changing lamps.
// The lens stays in front of both renderers, including during GL recovery.
export function glass(canvas, light) {
  const g = canvas.getContext('2d');
  const w = canvas.width,
    h = canvas.height,
    p = w / 3,
    r = p * 0.039;
  g.clearRect(0, 0, w, h);
  function gradient(x, y, a, b, colors) {
    const m = g.createLinearGradient(x, y, a, b);
    colors.forEach((entry, i) =>
      Array.isArray(entry) ? m.addColorStop(...entry) : m.addColorStop(i / (colors.length - 1), entry),
    );
    return m;
  }
  function rect(x, y, dx, dy, fill) {
    g.fillStyle = fill;
    g.fillRect(x, y, dx, dy);
  }
  const sky = (...colors) => gradient(0, 0, 0, h, colors);
  const dark = 'rgba(7,9,35,0)',
    bright = 'rgba(255,255,255,0)';
  // Concave housing shadow, white arc lamps above, reflected cooler fill below.
  rect(
    0,
    0,
    w,
    h,
    sky(
      '#03031af2',
      [0.044, '#101234ac'],
      [0.15, '#19173850'],
      [0.23, '#895f5320'],
      [0.38, dark],
      [0.67, dark],
      [0.76, '#90777714'],
      [0.86, '#1618365f'],
      [0.97, '#070d2fc9'],
      '#020319f9',
    ),
  );
  rect(
    0,
    0,
    w,
    h,
    sky(
      bright,
      [0.105, bright],
      [0.128, '#fff9cd54'],
      [0.135, '#fff4eb26'],
      [0.16, '#fff4eb2d'],
      [0.177, bright],
      [0.222, bright],
      [0.237, '#fffff17c'],
      [0.27, '#ffffee34'],
      [0.427, bright],
      [0.726, bright],
      [0.755, '#d6f5ff47'],
      [0.793, bright],
      bright,
    ),
  );
  for (let i = 0; i < 3; i++) {
    const x = i * p;
    rect(
      x,
      0,
      p,
      h,
      gradient(x, 0, x + p, 0, [
        '#04051c',
        [0.045, '#050527ae'],
        [0.084, '#1a153338'],
        [0.145, dark],
        [0.32, '#fffdf722'],
        [0.51, bright],
        [0.85, dark],
        [0.91, '#2615352e'],
        [0.952, '#090721a3'],
        '#030318',
      ]),
    );
    g.beginPath();
    g.moveTo(x + p * 0.5, 0);
    g.lineTo(x + p * 0.78, 0);
    g.lineTo(x + p * 0.36, h);
    g.lineTo(x + p * 0.27, h);
    g.closePath();
    g.fillStyle = sky(bright, '#ffffff18', bright);
    g.fill();
  }
  // Fine vermilion line, double-etched ends and jeweled pointers.
  rect(
    0,
    h * 0.496,
    w,
    Math.max(0.9, h * 0.007),
    gradient(0, 0, w, 0, [
      '#f11a15ee',
      [0.095, '#f11a152a'],
      [0.235, '#f11a152a'],
      [0.333, '#f11a1590'],
      [0.45, '#f11a1518'],
      [0.55, '#f11a1518'],
      [0.666, '#f11a1590'],
      [0.765, '#f11a152a'],
      [0.905, '#f11a152a'],
      '#f11a15ee',
    ]),
  );
  const gilt = sky('#ffe26b', '#fff5cb', '#e99c08', '#fffcd1', '#ffed8e', '#a2511e', '#ffe58a', '#fffed2', '#d07108');
  for (let i = 0; i < 4; i++) {
    const x = Math.round(p * i);
    rect(
      x - r,
      0,
      r * 2,
      h,
      gradient(x - r, 0, x + r, 0, ['#000117', '#0d1236', '#030514', '#3e5272', '#0a1022', '#0c1133', '#020319']),
    );
    rect(x - r * 0.73, 0, r * 0.14, h, gilt);
    rect(x + r * 0.58, 0, r * 0.14, h, gilt);
    g.shadowColor = light;
    g.shadowBlur = r;
    for (const y of [0.1, 0.19, 0.28, 0.38, 0.62, 0.72, 0.81, 0.9]) {
      rect(x - r * 0.19, (y - 0.016) * h, r * 0.38, h * 0.032, light);
    }
    g.shadowBlur = 0;
    for (const y of [0.037, 0.963]) {
      g.beginPath();
      g.arc(x, h * y, r * 0.58, 0, Math.PI * 2);
      g.fillStyle = gilt;
      g.fill();
      g.beginPath();
      g.arc(x, h * y, r * 0.4, 0, Math.PI * 2);
      g.fillStyle = '#140d23';
      g.fill();
      g.beginPath();
      g.moveTo(x - r * 0.32, h * y + r * 0.18);
      g.lineTo(x + r * 0.32, h * y - r * 0.18);
      g.strokeStyle = '#a4a3b8';
      g.lineWidth = r * 0.13;
      g.stroke();
    }
    // Machined housings with a translucent red lens, lit from the spindle.
    for (const d of [-1, 1]) {
      g.save();
      g.translate(x, h * 0.5);
      g.scale(d * (i === 0 || i === 3 ? 1.32 : 1), 1);
      g.lineJoin = 'round';
      const depth = h * 0.05;
      const pointer = new Path2D();
      pointer.moveTo(0, -depth);
      pointer.lineTo(0.52 * r, -depth);
      pointer.lineTo(r * 2.72, 0);
      pointer.lineTo(0.52 * r, depth);
      pointer.lineTo(0, depth);
      pointer.closePath();
      g.lineWidth = r * 0.66;
      g.strokeStyle = '#140817';
      g.stroke(pointer);
      g.fillStyle = gradient(0, -depth, 0, depth, ['#fff0c2', '#ff4141', '#db0012', '#64001e', '#ff8531']);
      g.fill(pointer);
      g.beginPath();
      g.moveTo(r * 0.12, -depth * 0.79);
      g.lineTo(r * 0.42, -depth * 0.79);
      g.lineTo(r * 2.28, 0);
      g.lineTo(r * 0.2, -depth * 0.26);
      g.closePath();
      g.fillStyle = '#fff4bd85';
      g.fill();
      g.strokeStyle = gradient(0, -depth, 0, depth, ['#fffed1', '#e69223', '#f8eb8c', '#fbab14', '#fff8a2']);
      g.lineWidth = r * 0.29;
      g.stroke(pointer);
      g.restore();
    }
    g.beginPath();
    g.arc(x, h * 0.5, r * 0.75, 0, Math.PI * 2);
    g.fillStyle = gradient(x - r * 0.8, 0, x + r * 0.8, 0, ['#3b1926', '#ffc048', '#fff9cc', '#d58119', '#35192d']);
    g.fill();
    g.strokeStyle = '#200f1d';
    g.lineWidth = r * 0.13;
    g.stroke();
    g.beginPath();
    g.arc(x, h * 0.5, r * 0.46, 0, Math.PI * 2);
    const orb = g.createRadialGradient(x - r * 0.13, h * 0.5 - r * 0.16, r * 0.01, x, h * 0.5, r * 0.49);
    orb.addColorStop(0, '#fff');
    orb.addColorStop(0.45, light);
    orb.addColorStop(0.72, light);
    orb.addColorStop(1, '#100917');
    g.fillStyle = orb;
    g.fill();
  }
  for (const d of [-1, 1]) {
    g.save();
    g.translate(0, d > 0 ? 0 : h);
    g.scale(1, d);
    rect(0, 0, w, h * 0.055, gradient(0, 0, 0, h * 0.055, ['#020416c0', dark]));
    rect(0, 0, w, Math.max(1, h * 0.008), gilt);
    g.restore();
  }
}
