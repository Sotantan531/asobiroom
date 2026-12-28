import { clamp, smooth, vec, lerp } from './engine.js?v=kyudo20261229';
import { prepTime, readyAt } from './yatsugae.js?v=kyudo20261229';
import { flightAt, TEMPO, TARGET } from './flight.js?v=kyudo20261229';
import { MOUTH, anchorAlong } from './anchor.js?v=kyudo20261229';
import { CENTRE_HEIGHT, RANGE } from './targets.js?v=kyudo20261229';

// Show bow alignment relative to the still-air anchor. Crosswind and
// release errors remain the shooter's responsibility in both modes.
export function alignSight(el, viewport, camera, aim, sway) {
  const focal = viewport.h / (2 * Math.tan(camera.fov * Math.PI / 360));
  const dx = clamp(focal * Math.tan(aim.x + sway.x), -viewport.w * .32, viewport.w * .32);
  const dy = clamp(-focal * Math.tan(aim.y + sway.y), -viewport.h * .22, viewport.h * .22);
  el.style.setProperty('--dx', dx.toFixed(1) + 'px');
  el.style.setProperty('--dy', dy.toFixed(1) + 'px');
}

// The right eye looks down the actual line toward the centre. At a neutral
// anchor the shaft touches the right cheek 15 mm off the shooting line. The
// arrow passes to the right of the winding; the sight picture is the exposed
// *left* half of the paper. Account for parallax over the ~0.59 m between
// the eye and grip. This never moves with the player's aim, wind or charge.
const eyeZ = -0.057;
const neutral = anchorAlong({ x: 0, y: 0, z: -1 });
const distance = Math.hypot(neutral.origin.x, RANGE + neutral.origin.z);
const { grip } = anchorAlong({
  x: -neutral.origin.x / distance,
  y: 0,
  z: -(RANGE + neutral.origin.z) / distance,
});
// The taper of the cane reduces its 15 mm half-width at the eye-line.
const leftEdge = grip.x - 0.0148;
export const RIGHT_EYE = Object.freeze({
  x: (leftEdge * (RANGE + eyeZ)) / (RANGE + grip.z),
  y: MOUTH + 0.065,
  z: eyeZ,
});

// Frame the actual world. There is no screen-space aim correction or
// prediction. In kai, the lens stays fixed while the archer and bow move.
const angle = (span, distance) => (2 * Math.atan((0.5 * span) / distance) * 180) / Math.PI;
export function intoDraw(phase, age) {
  return phase === 'hiki' ? smooth((age - 0.19) / (TEMPO.hiki - 0.19)) : phase === 'kai' ? 1 : 0;
}
export function cameraRig(camera) {
  const destination = vec(),
    look = vec(),
    view = vec(),
    eye = vec(),
    bull = vec();
  let last = '',
    biasX = 0,
    biasY = 0;
  return function compose(r) {
    const {
      dt,
      mode,
      state,
      age,
      x,
      height,
      viewX,
      width: w,
      screenHeight: h,
      custom,
      customYaw,
      inspect,
      flight,
      impact,
      board,
      spectator,
      slot,
      blend,
      quiet,
    } = r;
    const aspect = w / h,
      narrow = aspect < 0.91;
    const sw = narrow ? w : w - r.tray,
      sh = narrow ? h - r.tray : h;
    let fov = 45,
      cx = 0.5,
      cy = 0.5,
      key = state;
    eye.set(x + RIGHT_EYE.x, height + RIGHT_EYE.y, RIGHT_EYE.z);
    // The raised arena floor lifts the shooter, not the target.
    bull.set(r.targetX ?? x, TARGET.y, TARGET.z);
    const closeShot = r.landing || (impact && state === 'aftermath' ? flight : null);
    if (closeShot) {
      // The line can already be nocking the next arrow. Frame the original
      // target in world coordinates, never the next archer's station.
      const { shot, rest } = closeShot;
      const point = rest?.tip ?? shot.contact;
      const far = mode === 'enteki';
      const spread = shot.ground ? 0 : Math.hypot(point.x-shot.target.x, point.y-shot.target.y);
      if (shot.ground) look.copy(point);
      else look.copy(shot.target).lerp(point, 0.5);
      // Pull back on a wide miss to keep the face and shaft together.
      const span = Math.max(far ? 1.62 : .71, spread + (far ? 1.22 : .48));
      const pull = span / (far ? 1.62 : .71);
      if (far) destination.set(.29,.66,2.3);
      else destination.set(.355,.195,1.42);
      destination.multiplyScalar(pull).add(look);
      const portrait = aspect < 1;
      cx = portrait ? .5 : .5 - Math.min(.13, 100/w);
      cy = portrait ? .43 : .5;
      fov = angle(Math.max(span, (span + .08) / (aspect * (portrait ? 1 : 2*cx))), destination.distanceTo(look));
      key = 'inspect';
    } else if (custom) {
      const close = inspect === 'grip',
        uniform = inspect === 'uniform';
      const radius = close ? 0.77 : uniform ? 2.59 : 3.35;
      const yaw = -customYaw + (close ? -0.3 : uniform ? 0.31 : 0.42);
      const left = narrow ? w : w - r.tray;
      const toolbar = narrow ? 54 : 0;
      const space = narrow ? h - r.tray - toolbar : h;
      cx = (left / w) * 0.5;
      cy = (toolbar + space * 0.5) / h;
      const span = close ? 0.53 : uniform ? 2.22 : 2.92;
      fov = angle(Math.max((span * h) / space, (span * 0.72 * h) / left), radius);
      const posX = uniform ? -0.12 : -0.04,
        posY = close ? 1.506 : uniform ? 0.914 : 1.857,
        posZ = uniform ? 0 : close ? -0.627 : -0.3;
      look.set(x + posX, posY + height, posZ);
      destination.set(radius * Math.cos(yaw), 0.035, radius * Math.sin(yaw)).add(look);
      key = 'tool-' + inspect;
    } else if (state === 'menu' || state === 'result') {
      const portrait = narrow;
      const margin = clamp(1.69 - aspect, 0, 1);
      cx = portrait ? 0.525 : clamp(0.667 + 0.066 * margin, 0.64, 0.747);
      cy = portrait ? (r.poster / h) * 0.53 : 0.511;
      const distance = 1.95;
      destination.set(x + distance, 1.47 + height, -0.65);
      look.set(x - 0.09, 1.212 + height, -0.078);
      const span = portrait ? Math.max((1.6 * h) / r.poster, 1.58 / aspect) : Math.max(1.8, 2.51 / aspect);
      fov = angle(span, distance);
      key = state + '-' + mode;
    } else if (flight?.fault && (state==='aftermath' || state==='review') && board==null) {
      destination.set(x+1.43,height+1.32,1.65);
      look.set(x+0.11,height+1.04,-0.30);
      fov = angle(Math.max(3.22,2.65/aspect),destination.distanceTo(look));
      cy = 0.47;
      key = 'hazukobore';
    } else if (r.replay) {
      // A high, near-frontal view exposes the string's travel around the
      // fist and keeps both elbows visible. Stay inside the adjacent lane.
      destination.set(x + 1.12, height + 1.78, -0.23);
      look.set(x - 0.08, height + 1.33, 0.01);
      const distance = destination.distanceTo(look);
      fov = angle(Math.max(1.38, 2.15 / aspect), distance);
      cy = narrow ? 0.48 : 0.45;
      key = 'release-replay';
    } else if (r.nocking) {
      // Keep the planted horn and the two arrows on the boards inside
      // the frame, then follow the lifting hands up to shoulder height.
      const { t, kind } = r.nocking;
      const u=t+(kind==='haya'?0:2.6);
      const lift=smooth((u-5.56)/1.52);
      const close=quiet?0:lift*smooth((prepTime(kind)-t)/1.64);
      const floor=1-lift;
      const wide=smooth((u-7.15)/1.4);
      look.set(x+.025+.22*floor, height+lerp(.83,1.22,lift), .118*floor+.06);
      destination.set(x+1.39+.92*floor, height+1.45+.21*floor, -.06-.98*floor);
      const span = lerp(2.82,1.7,close);
      const across = lerp(3.22, lerp(2.3,2.99,wide), close);
      fov = angle(Math.max(span,across/aspect),destination.distanceTo(look));
      cy = narrow?.53:.51;
      // Once the pair is accounted for, show the thumb seating below
      // the nock and the grip. Widen again before the head turns.
      const s = t - readyAt(kind);
      const detail = quiet ? 0 : smooth(s/1.15) * (1-smooth((s-3.88)/1.02));
      const face = quiet ? 0 : smooth((s-3.88)/1.02) * smooth((prepTime(kind)-t)/0.87);
      if (detail || face) {
        const target = vec(x+0.14, height+lerp(1.16,1.09,smooth((s-3)/1.65)), -0.08);
        const grip = smooth((s-2.4)/1.42);
        target.z -= 0.044 * grip;
        destination.lerp(vec(x+0.85, height+1.38, 0.23-0.34*grip),detail);
        look.lerp(target,detail);
        destination.lerp(vec(x+1.33,height+1.55,-0.39),face);
        look.lerp(vec(x,height+1.32,-0.10),face);
        fov = lerp(fov,angle(Math.max(0.57,0.89/aspect),destination.distanceTo(look)),detail);
        fov = lerp(fov,angle(Math.max(1.32,1.68/aspect),destination.distanceTo(look)),face);
      }
      key = 'nocking';
    } else if (spectator) {
      const cameraX = slot.x;
      cx = narrow ? 0.5 : Math.max(0.232, 0.5 - (r.tray / w) * 0.5);
      cy = narrow ? (sh / h) * 0.5 : 0.52;
      if (spectator === 'target') {
        const dx = slot.impact ? slot.impact.x - cameraX : 0;
        const dy = slot.impact ? slot.impact.y - CENTRE_HEIGHT : 0;
        const reach = Math.hypot(dx, dy);
        look.set(cameraX + dx * 0.4, CENTRE_HEIGHT + dy * 0.4, -RANGE);
        destination.set(0.31, 0.194, 1.76).add(look);
        fov = angle(Math.max(((0.92 + reach * 0.85) * h) / sh, ((1.05 + reach * 0.89) * h) / sw), 1.76);
      } else if (spectator === 'focus') {
        destination.set(cameraX + 1.21, 2.02 + height, 2.497);
        look.set(cameraX, 1.36 + height, -0.26);
        fov = angle(Math.max((3.51 * h) / sh, (2.57 * h) / sw), 2.98);
      } else {
        // The lectern is behind the line in the hall. In the garden the
        // camera looks through the removable roof, above the back wall.
        const arena = mode === 'arena';
        if (arena) {
          destination.set(0, 11.72, 15.4);
          look.set(0, 0.8, -9.3);
          fov = angle(Math.max((16 * h) / sh, (53 * h) / sw), 17.6);
        } else {
          destination.set(0, 16.3, 11.35);
          look.set(0, 0.6, -8.5);
          fov = angle(Math.max((16.1 * h) / sh, (22.7 * h) / sw), 18.8);
        }
      }
      key = 'watch-' + spectator + '-' + mode + (spectator === 'target' ? '-' + cameraX : '');
    } else if (r.procession) {
      // View the leading side of the line. Keep both fists, the horn
      // and the feet together in the frame through the change of facing.
      const enter = r.procession.phase === 'enter';
      const side = enter ? -1 : 1;
      destination.set(viewX + 2.05, height + 1.2, side * 2.86);
      look.set(viewX + (enter ? 0.02 : 0.16), height + (narrow ? 1.14 : 0.86), enter ? 0.12 : 0.35);
      fov = angle(Math.max(narrow ? 4.75 : 3.48, (enter ? 2.95 : 3.35) / aspect), 3.38);
      key = 'procession-' + side;
    } else if (board != null) {
      look.set(board, 1.5, -24.3);
      destination.set(board, 1.53, -19.38);
      const available = aspect < 0.91 ? 0.88 : aspect > 1.36 ? 0.6 : 0.76;
      const span = aspect < 1.4 ? 5.18 : h < 390 ? 4.52 : 4.86;
      fov = angle(Math.max(span, 4.1 / aspect / available), 4.92);
      key = 'board';
    } else if (state === 'flight' && !flight.early && !quiet) {
      const { age: t, shot } = flight,
        p = flightAt(shot, t);
      const arrival = shot.contactTime ?? shot.time;
      const chase = smooth((t - 0.033) / Math.min(0.176, arrival * 0.46));
      const scale = clamp(1 - Math.max(0, arrival - t) * 6, 0, 1);
      // Keep the tip on the same sight line as the camera overtakes the bow.
      // The mild sideways offset exposes the fletching on a perfect release.
      const dx = 0.355 + (flight.clean ? 0.135 : 0.07) * Math.sin(t * 6) * (1 - scale);
      destination.set(
        p.x + dx,
        Math.max(0.16, p.y + 0.195 + 0.174 * (1 - scale)),
        p.z + 1.42 + 0.51 * (1 - scale),
      );
      destination.lerp(eye, 1 - chase);
      if (t < 0.091) destination.y += Math.sin((Math.PI * t) / 0.091) * 0.007;
      look.set(p.x, p.y, p.z);
      look.lerp(bull, 1 - smooth(t / 0.137));
      fov = lerp(r.aimAngle, Math.max(27, angle(0.796 / aspect, 1.42)), chase);
      key = 'chase';
    } else if (state === 'flight' && !flight.early) {
      destination.copy(eye);
      look.copy(bull);
      fov = r.aimAngle;
      key = 'follow';
    } else {
      const k = quiet ? Number(blend > 0.62) : blend;
      destination.set(viewX + 1.36, height + 1.913, 2.81).lerp(eye, k);
      look.set(viewX, height + 1.391, -0.401).lerp(bull, k);
      const span = narrow ? 5.6 : 3.86;
      fov = lerp(angle(Math.max(span, 2.98 / aspect), 3.51), r.aimAngle, k);
      if (state === 'review') key = 'review';
      else key = 'line';
    }
    key += ':' + w + 'x' + h + ':' + r.tray;
    // Smooth tracking within one shot or a change of lane. Never fly the
    // camera back through 28 metres of arrows, poles and judges' stands.
    const same = key === last && !['inspect', 'chase', 'follow'].includes(key.split(':')[0]);
    const line = key.startsWith('line:');
    const u =
      same && !quiet && !line && !key.startsWith('board:')
        ? 1 - Math.exp(-dt * 12)
        : same && !quiet && line && blend === 0
          ? 1 - Math.exp(-dt * 8)
          : 1;
    camera.position.lerp(destination, u);
    view.lerp(look, u);
    camera.lookAt(view);
    fov = clamp(fov, 10, 140);
    camera.fov = lerp(camera.fov, fov, u);
    biasX = lerp(biasX, 0.5 - cx, u);
    biasY = lerp(biasY, 0.5 - cy, u);
    camera.setViewOffset(w, h, w * biasX, h * biasY, w, h);
    camera.updateMatrixWorld(true);
    last = key;
  };
}
export function aimAngle(w, h) {
  // Keep the 36 cm paper readable on a small display without cropping
  // the initial range of aiming offsets or changing relative drag gain.
  const focal = Math.min(w * 5.2, Math.max(1420, h * 3.55));
  return clamp(angle(h, focal), 11.8, 27);
}
