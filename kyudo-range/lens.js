import { clamp, smooth, vec, lerp } from './engine.js?v=20261220';
import { flightAt, TEMPO, TARGET } from './flight.js?v=20261220';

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
    eye.set(x - 0.013, height + 1.61, 0.19);
    bull.set(TARGET.x, TARGET.y + height, TARGET.z);
    if (custom) {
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
    } else if (spectator) {
      const cameraX = slot.x;
      cx = narrow ? 0.5 : Math.max(0.232, 0.5 - (r.tray / w) * 0.5);
      cy = narrow ? (sh / h) * 0.5 : 0.52;
      if (spectator === 'target') {
        const dx = slot.impact ? slot.impact.x - cameraX : 0;
        const dy = slot.impact ? slot.impact.y - 0.27 : 0;
        const reach = Math.hypot(dx, dy);
        look.set(cameraX + dx * 0.4, 0.27 + dy * 0.4, -28);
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
    } else if (impact && state === 'aftermath' && age < 0.55) {
      look.set(impact.x, impact.y, impact.z);
      destination.set(0.355, 0.195, 1.42).add(look);
      fov = Math.max(27, angle(0.796 / aspect, 1.42));
      key = 'inspect';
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
      const chase = smooth((t - 0.033) / Math.min(0.176, shot.time * 0.46));
      const scale = clamp(1 - Math.max(0, shot.time - t) * 6, 0, 1);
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
  const focal = Math.min(w * 5.45, Math.max(1260, h * 2.8));
  return clamp(angle(h, focal), 13.25, 25.6);
}
