import { clamp } from './atbat.js?v=20261220';

export function director(T, camera, options) {
  const box = new T.Vector3(0, 2.15, 5.5);
  const aim = new T.Vector3(0, 1, -13);
  const track = new T.Vector3(),
    back = new T.Vector3(),
    side = new T.Vector3();
  const shakeOffset = new T.Vector3();
  const up = new T.Vector3(0, 1, 0),
    point = new T.Vector3();
  const start = new T.Vector3(),
    rotation = new T.Quaternion(),
    home = new T.Quaternion();
  let w = 0,
    h = 0,
    standard = 48;
  function resize(width, height) {
    w = width;
    h = height;
    standard = clamp((26 * h) / w, 48, 59);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  function closeup() {
    const tall = w <= h || (w <= 650 && h >= 460),
      short = h <= 465 && !tall;
    const cx = tall ? 0.773 : short ? 0.792 : 0.746;
    const cy = tall ? clamp(0.31 - 66 / h, 0.173, 0.24) : short ? 0.584 : 0.344;
    const distance = tall ? Math.max(2.05, (h / w) * 1.23) : short ? 1.56 : 1.3;
    camera.fov = 48;
    camera.setViewOffset(w, h, w * (0.5 - cx), h * (0.5 - cy), w, h);
    camera.position.set(0, 1.415, distance);
    camera.lookAt(0, 1.456, 0);
    camera.updateMatrixWorld();
  }
  function batting() {
    shakeOffset.set(0, 0, 0);
    camera.clearViewOffset();
    camera.fov = standard;
    camera.position.copy(box);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    home.copy(camera.quaternion);
  }
  function chase(f, dt, shake) {
    const p = f.pos,
      d = Math.hypot(p.x, p.z),
      rate = 1 - Math.exp(-dt * 5.4);
    // A stable upfield camera through contact. Trail the spray angle after
    // the swing and never turn with the rebound inside a seat or at the wall.
    const k = clamp(f.age / 0.45, 0, 1),
      grip = k * k * (3 - 2 * k);
    back.set(-p.x, 0, -p.z);
    if (back.lengthSq() < 0.001) back.set(0, 0, 1);
    back.normalize();
    side.copy(up).cross(back);
    const endZone = clamp((d - 70) / 48, 0, 1);
    track
      .copy(p)
      .addScaledVector(back, clamp(7 + d * 0.117, 8, 21) + endZone * (w < h ? 9 : 4))
      .addScaledVector(side, clamp(d * 0.062, 0, 5.5));
    track.y = Math.max(2.85, p.y + Math.min(6.2, 1 + d * 0.062)) + endZone * (w < h ? 4 : 2);
    track.lerp(box, 1 - grip);
    camera.position.sub(shakeOffset).lerp(track, rate);
    shakeOffset.set(0, 0, 0);
    point.copy(aim).lerp(p, grip);
    if (!options.gentle && shake > 0) {
      shakeOffset.copy(side).multiplyScalar(Math.sin(shake * 148) * shake * 0.098);
      shakeOffset.y = Math.sin(shake * 94) * shake * 0.055;
      camera.position.add(shakeOffset);
    }
    camera.lookAt(point);
    const target = options.gentle
      ? standard
      : standard - (f.clean ? 4.8 : 1.7) * Math.exp(-f.age * 8) + grip * (d > 70 ? -4 : 3);
    camera.fov += (target - camera.fov) * (1 - Math.exp(-15 * dt));
    camera.updateProjectionMatrix();
  }
  function replay(p, t, dt, first) {
    back.set(-p.x, 0, -p.z);
    if (back.lengthSq() < 0.00001) back.z = 1;
    back.normalize();
    side.copy(up).cross(back);
    const swing = options.gentle ? 0.45 : clamp(t * 0.27, 0.17, 0.94);
    track
      .copy(p)
      .addScaledVector(back, 14 + swing * 9)
      .addScaledVector(side, 13 - swing * 9);
    track.y = Math.max(4, p.y + 4 + 4 * swing);
    camera.position.lerp(track, first ? 1 : 1 - Math.exp(-dt * 6));
    camera.fov = standard;
    camera.updateProjectionMatrix();
    camera.lookAt(p);
  }
  function startReturn() {
    start.copy(camera.position);
    rotation.copy(camera.quaternion);
  }
  function returning(elapsed) {
    const u = options.gentle ? 1 : clamp(elapsed / 0.64, 0, 1);
    const k = u * u * (3 - 2 * u);
    camera.position.lerpVectors(start, box, k);
    camera.position.y += Math.sin(k * Math.PI) * Math.min(9, start.distanceTo(box) * 0.12);
    camera.quaternion.slerpQuaternions(rotation, home, k);
    camera.fov += (standard - camera.fov) * k;
    camera.updateProjectionMatrix();
    if (u === 1) batting();
    return u === 1;
  }
  function screen(x, y, z = 0) {
    point.set(x, y, z).project(camera);
    return { x: (point.x * 0.5 + 0.5) * w, y: (0.5 - point.y * 0.5) * h };
  }
  return { resize, closeup, batting, chase, replay, startReturn, returning, screen };
}
