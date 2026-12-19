import { STAGE_SPEC } from './stages.js?v=20261220';

export const STEP = 1 / 480;
export const G = 9.81;
export function flightModel(level, START, ROD, HOOK) {
  const isHallway = () => level === 4,
    isAtrium = () => level === 3;
  function oneTurnSpin(forwardSpeed, turns = 1) {
    // Integrate exponential Cannon-es damping over the predicted flight to the rod.
    const distance = ROD.z - START.z;
    const linearDecay = -Math.log(1 - 0.045),
      angularDecay = -Math.log(1 - 0.18);
    const fraction = (linearDecay * distance) / Math.max(0.25, forwardSpeed);
    const travel = Math.min(1.8, Math.max(0.38, -Math.log(1 - Math.min(0.95, fraction)) / linearDecay));
    return (turns * 2 * Math.PI * angularDecay) / (1 - Math.exp(-angularDecay * travel));
  }
  function hangerLaunchVelocity(heading, p) {
    let speed, vy;
    switch (level) {
      case 5:
        speed = 1.5 + p * 0.015;
        vy = 2.6 + p * 0.016;
        break;
      case 6:
        speed = 1.5 + p * 0.019;
        vy = 1.5 + p * 0.017;
        break;
      case 7:
        speed = 1.2 + p * 0.026;
        vy = 1.3 + p * 0.0055;
        break;
      case 8:
        speed = 1.2 + p * 0.015;
        vy = 1.5 + p * 0.018;
        break;
      case 9:
        speed = 1.4 + p * 0.019;
        vy = 1.5 + p * 0.018;
        break;
      case 10:
        speed = 1.2 + p * 0.027;
        vy = 0.2 + p * 0.003;
        break;
      default:
        speed = isHallway() ? 1.6 + p * 0.024 : isAtrium() ? 0.7 + p * 0.0105 : 1.15 + p * 0.0105;
        vy = isHallway() ? 1.5 + p * 0.02 : isAtrium() ? 0.2 + p * 0.003 : 1.5 + p * 0.018;
    }
    return { speed, x: heading[0] * speed, y: vy, z: heading[1] * speed };
  }
  function flightAimRange(strength) {
    const v = hangerLaunchVelocity([0, 1], strength),
      dt = STEP,
      damp = Math.pow(0.955, dt);
    let y = START.y,
      vy = v.y,
      z = 0,
      vz = v.z,
      landingY = ROD.y - HOOK.y - 0.043;
    for (let i = 0; i < 1440; i++) {
      const oldY = y,
        oldZ = z;
      vy = vy * damp - G * dt;
      vz *= damp;
      y += vy * dt;
      z += vz * dt;

      if (vy < 0 && oldY >= landingY && y <= landingY) {
        const t = (oldY - landingY) / Math.max(1e-9, oldY - y);
        return { range: Math.max(0.05, oldZ + (z - oldZ) * t), y: landingY };
      }
      if (y < 0.12) return { range: Math.max(0.05, z), y: Math.max(0.12, y) };
    }
    return { range: Math.max(0.05, z), y: landingY };
  }

  return { hangerLaunchVelocity, oneTurnSpin, flightAimRange };
}
function projectedHeading(dx, dy, origin, pointAt, fallback) {
  const n = Math.hypot(dx, dy);
  if (n < 1e-6) return fallback;
  const ux = dx / n,
    uy = dy / n;
  function sample(angle) {
    const h = [Math.cos(angle), Math.sin(angle)],
      p = pointAt(h);
    if (!p || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || (p.length > 2 && p[2] > 1))
      return { angle, h, score: -Infinity, length: 0 };
    const x = p[0] - origin[0],
      y = origin[1] - p[1],
      len = Math.hypot(x, y);
    if (len < 0.01) return { angle, h, score: -Infinity, length: 0 };
    const align = (x * ux + y * uy) / len;
    return { angle, h, score: align, length: len };
  }
  // The projected reachable circle can have two solutions. Prefer the
  // direction whose endpoint is farther along the visible swipe ray.
  function better(a, b) {
    return a.score > b.score + 1e-6 || (Math.abs(a.score - b.score) <= 1e-6 && a.length > b.length);
  }
  let best = { score: -Infinity, length: 0, h: fallback, angle: Math.atan2(fallback[1], fallback[0]) };
  const step = (Math.PI * 2) / 120,
    grid = Array.from({ length: 120 }, (_, i) => sample(i * step));
  for (let i = 0; i < grid.length; i++) {
    const mid = grid[i];
    if (
      mid.score < grid[(i + 119) % 120].score ||
      mid.score < grid[(i + 1) % 120].score ||
      !Number.isFinite(mid.score)
    )
      continue;
    let lo = mid.angle - step,
      hi = mid.angle + step;
    for (let j = 0; j < 25; j++) {
      const l = sample(lo + (hi - lo) / 3),
        r = sample(hi - (hi - lo) / 3);
      if (l.score < r.score) lo = l.angle;
      else hi = r.angle;
    }
    const candidate = sample((lo + hi) / 2);
    if (better(candidate, best)) best = candidate;
  }
  return Number.isFinite(best.score) ? best.h : fallback;
}

// Resolve the gesture in the current camera projection. An off-axis
// swipe must remain off-axis even when its power is a good match.
export function screenHeading(dx, dy, { project, orbit, firstPerson, START, flightAimRange }) {
  const yaw = orbit.yaw,
    co = Math.cos(yaw),
    si = Math.sin(yaw),
    n = Math.hypot(dx, dy);
  const fallback = n > 1e-6 ? [(-co * dx - si * dy) / n, (-si * dx + co * dy) / n] : [0, 1];
  const strength = Math.max(18, Math.min(230, n)),
    flight = flightAimRange(strength);
  // In the thrower's view a horizontal floor direction is more natural
  // than trying to invert the nearly edge-on plane of a distant landing.
  const origin = project([START.x, START.y, START.z]);
  if (firstPerson) {
    const px = project([START.x + 0.002, START.y, START.z]),
      pz = project([START.x, START.y, START.z + 0.002]);
    const ax = px[0] - origin[0],
      az = pz[0] - origin[0],
      bx = origin[1] - px[1],
      bz = origin[1] - pz[1],
      det = ax * bz - az * bx;
    if (Math.abs(det) > 1e-8) {
      const x = (dx * bz - dy * az) / det,
        z = (ax * dy - bx * dx) / det,
        m = Math.hypot(x, z);
      if (m > 0 && Number.isFinite(m)) return [x / m, z / m];
    }
    return fallback;
  }
  return projectedHeading(
    dx,
    dy,
    origin,
    (h) => project([START.x + h[0] * flight.range, flight.y, START.z + h[1] * flight.range]),
    fallback,
  );
}
