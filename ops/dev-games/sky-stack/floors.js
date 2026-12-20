// Isometric gameplay in world units. Only elapsed active time is authoritative
// for the pendulum. Camera, impact animations and sound cannot change a hit.
export const BASE = 3.5,
  H = 0.46,
  LIMIT = 4.5;
export const zones = ['CLOUD CITY', 'SUNSET HEIGHTS', 'TWILIGHT', 'STARRY SKY', 'DEEP SPACE'];
export const names = ['雲海都市', '夕映えの丘', '薄明の空', '星の海', '宇宙の果て'];
export const zone = (n) => Math.min(4, Math.floor(n / 15));
export const tolerance = (size) => Math.min(0.1, Math.max(0.025, size * 0.065));
export const speed = (n) => 3.15 + Math.min(n * 0.115, 9);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
export function base() {
  return { x: -BASE / 2, z: -BASE / 2, y: 0, a: BASE, b: BASE, number: 0 };
}
export function swing(block, n, start) {
  const axis = n % 2 === 0 ? 'x' : 'z';
  return {
    x: block.x,
    z: block.z,
    a: block.a,
    b: block.b,
    y: block.y + H,
    number: n + 1,
    axis,
    anchor: block[axis],
    sign: n % 4 < 2 ? -1 : 1,
    speed: speed(n),
    start,
  };
}
export function position(s, at) {
  const distance = (Math.max(0, at - s.start) * 0.001 * s.speed) % (LIMIT * 4);
  const u = distance < LIMIT * 2 ? distance : LIMIT * 4 - distance;
  const dir = s.sign * (distance < LIMIT * 2 ? -1 : 1);
  return { ...s, [s.axis]: s.anchor + s.sign * (LIMIT - u), dir };
}
export function evaluate(p, m, previous) {
  const { axis } = m,
    k = axis === 'x' ? 'a' : 'b';
  const delta = m[axis] - p[axis],
    size = p[k],
    error = Math.abs(delta),
    overlap = size - error;
  const miss = overlap <= 0,
    perfect = !miss && error <= tolerance(size);
  const timing = delta * m.dir;
  const result = {
    miss,
    perfect,
    combo: 0,
    bonus: false,
    recovery: 0,
    overlap,
    delta,
    early: timing < 0,
    accuracy: clamp(overlap / size),
    milliseconds: (Math.abs(timing) * 1000) / m.speed,
  };
  if (miss) return { ...result, cut: m };
  const q = { x: p.x, z: p.z, y: m.y, a: p.a, b: p.b, number: m.number };
  if (perfect) {
    result.combo = previous + 1;
    result.bonus = result.combo % 5 === 0;
    if (result.bonus)
      for (const [coord, key] of [
        ['x', 'a'],
        ['z', 'b'],
      ]) {
        const inc = Math.min(0.36, BASE - q[key]);
        q[coord] -= inc / 2;
        q[key] += inc;
        result.recovery += inc;
      }
  } else {
    q[axis] = Math.max(p[axis], m[axis]);
    q[k] = overlap;
    const cut = { ...m };
    cut[k] = error;
    cut[axis] = delta > 0 ? q[axis] + q[k] : m[axis];
    result.cut = cut;
  }
  return { ...result, q };
}
export function start(at) {
  const p = base();
  return {
    stack: [p],
    moving: swing(p, 0, at),
    floor: 0,
    combo: 0,
    maxCombo: 0,
    perfect: 0,
    restore: 0,
    earliest: at,
    ended: false,
    since: at,
    log: [],
  };
}
export function place(s, at) {
  if (!s.moving || s.ended || at < s.earliest) return;
  const m = position(s.moving, at),
    p = s.stack.at(-1);
  const e = evaluate(p, m, s.combo);
  s.log.push({
    at,
    first: m.start,
    axis: m.axis,
    delta: e.delta,
    early: e.early,
    timing: e.milliseconds,
    perfect: e.perfect,
    bonus: e.bonus,
    miss: e.miss,
    q: e.q,
    cut: e.cut,
    combo: e.combo,
  });
  // Bound rolling replay memory independently of the height and scoring.
  if (s.log.length > 65) s.log.shift();
  if (e.miss) {
    s.ended = true;
    s.moving = null;
    return e;
  }
  s.combo = e.combo;
  s.maxCombo = Math.max(s.maxCombo, e.combo);
  s.perfect += Number(e.perfect);
  s.restore += Number(e.bonus);
  s.floor++;
  s.stack.push(e.q);
  if (s.stack.length > 65) s.stack.shift();
  s.moving = swing(e.q, s.floor, at);
  s.earliest = at + 75;
  return e;
}
// Exact ballistic fragment trajectory. Fall time and horizontal speed match
// the original, with a rigid rotation around the fragment's own center.
export function debris(row, age) {
  if (!row.cut || age < 0 || age > 2.2) return null;
  const q = row.cut;
  const dir = row.miss ? q.dir : Math.sign(row.delta);
  const v = (row.miss ? 0.5 : 0.65) * dir;
  return {
    ...q,
    [row.axis]: q[row.axis] + v * age,
    y: q.y - 6 * age * age,
    angle: dir * (row.miss ? 1.5 : 2.4) * age,
    life: clamp((2.2 - age) * 2.2),
  };
}
export function effectiveBounds(s) {
  const top = s.stack.at(-1);
  return { x: top.x + top.a * 0.5, y: top.y, z: top.z + top.b * 0.5 };
}
