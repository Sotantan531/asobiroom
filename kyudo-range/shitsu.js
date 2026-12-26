// Hazukobore: the nock slips and the arrow falls on the shooting floor.
// This is not an early release. No projectile, recoil, yugaeri or hit test.
import { vec, smooth } from './engine.js?v=kyudo20261227';
import { LENGTH, POWER_STROKE } from './anchor.js?v=kyudo20261227';
import { toriyumi, carryRotation } from './toriyumi.js?v=kyudo20261227';

const forward = vec(0,0,-1);
export const lowering = t => smooth((t - 0.26) / 1.29);

export function dropArrow(arrow, form, t) {
  const floor = form.base.y + 0.019;
  const centre = form.nock.clone().addScaledVector(form.dir, LENGTH/2);
  const fall = Math.sqrt(2*(centre.y-floor)/9.81);
  const u = Math.min(1,t/fall);
  // The nock falls first, then the shaft settles flat. Constrain both
  // ends to the floor, including on the raised competition platform.
  const dir = form.dir.clone();
  dir.y *= 1-u;
  dir.y += 0.26 * Math.sin(Math.PI*u);
  dir.normalize();
  centre.x += 0.32 * u;
  centre.y = Math.max(floor + Math.abs(dir.y)*LENGTH/2,centre.y-4.905*t*t);
  arrow.position.copy(centre).addScaledVector(dir,-LENGTH/2);
  arrow.quaternion.setFromUnitVectors(forward,dir);
}

export function letDown(actor, form, t, lower) {
  const rest = toriyumi(actor);
  const base = vec(form.base.x,form.base.y,0);
  const relax = smooth(t/0.64);
  const stretch = form.stretch * (1-relax);
  const grip = form.grip.clone().lerp(rest.grip.clone().add(base),lower);
  const palm = form.nock.clone().addScaledVector(form.dir,(form.stretch-stretch)*POWER_STROKE)
    .lerp(rest.palm.clone().add(base),lower);
  grip.x += 0.34*lower*(1-lower);
  palm.x += 0.29*lower*(1-lower);
  const alignment = carryRotation(rest,form.rotation,1-lower);
  const salute = smooth((t-1.55)/0.30) * (1-smooth((t-1.89)/0.31));
  return {
    grip, palm, rotation:alignment, alignment, stretch, bodyStretch:stretch,
    snap:0, nocked:0, turn:1, hands:{groove:1-relax,salute},
  };
}
