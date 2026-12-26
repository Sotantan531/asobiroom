// Re-use the frozen launch, including its actual aim, draw, material and
// torque. Only the presentation clock is remapped. No new shot is solved.
import { flightAt } from './flight.js?v=kyudo20261227';
import { FORWARD, LENGTH } from './gear.js?v=kyudo20261227';
import { vec } from './engine.js?v=kyudo20261227';
import { POWER_STROKE } from './bows.js?v=kyudo20261227';

const direction = vec();
export const slowEnd = 2.72;

export function replayFrame(flight, elapsed, arrow) {
  arrow.visible = false;
  if (elapsed >= 4.5) return null;
  // Brief pre-roll, then 1/8 speed for 0.30s. Resume normal speed for
  // zanshin and yudaoshi. The shooter uses aftermath age 1.05 to 2.10
  // to lower the bow. Keep that timing independent of arrow flight time.
  const real = Math.max(0, elapsed - 0.32);
  const t = Math.min(real, 2.4) / 8 + Math.max(0, real - 2.4);
  const { shot, form } = flight;
  if (t < Math.min(shot.contactTime, 0.30)) {
    const p = flightAt(shot, t);
    direction.set(p.vx, p.vy, p.vz).normalize();
    // Follow the held shaft until the string separates. The committed
    // trajectory can differ slightly due to release error and wind.
    const travel = -shot.speed * Math.expm1(-shot.drag * t) / shot.drag;
    const hold = Math.max(0, 1 - Math.max(0, travel - POWER_STROKE * form.stretch) / 0.4);
    direction.lerp(form.dir, hold).normalize();
    arrow.quaternion.setFromUnitVectors(FORWARD, direction);
    arrow.position.set(p.x, p.y, p.z).lerp(form.origin, hold)
      .addScaledVector(direction, -LENGTH + hold * travel);
    arrow.otoya = !!flight.arrow?.otoya;
    arrow.visible = true;
  }
  return { phase: 'aftermath', age: t + 0.03, clock: flight.releasedAt + t };
}
