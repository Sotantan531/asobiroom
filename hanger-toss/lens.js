import { STAGE_SPEC } from './stages.js?v=20261220';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const deg = Math.PI / 180;
export function lens(T, sim) {
  const camera = new T.PerspectiveCamera(44, 1, 0.03, 40);
  const eye = camera.position,
    v = new T.Vector3();
  const orbit = { yaw: 0, pitch: 0, zoom: 1 };
  let width = 1,
    height = 1,
    firstPerson = false;
  function project(point) {
    const p = v.fromArray(point).project(camera);
    return [(p.x * 0.5 + 0.5) * width, (0.5 - p.y * 0.5) * height, p.z];
  }
  function resize(w, h) {
    width = w;
    height = h;
    camera.aspect = width / height;
  }
  function look(fov, x, y, z) {
    camera.fov = fov;
    camera.zoom = 1;
    camera.clearViewOffset();
    camera.lookAt(x, y, z);
    camera.updateMatrixWorld(true);
  }
  function menu() {
    eye.set(-2.54, 1.94, -2.18);
    look(40, 0.08, 1.17, 1.79);
  }
  function restart(first = firstPerson) {
    const { level, START, ROD } = sim,
      spec = STAGE_SPEC[level];
    firstPerson = first;
    orbit.zoom = 1;
    if (!firstPerson) {
      orbit.yaw = spec.yaw;
      orbit.pitch = spec.pitch * deg;
    } else {
      const balcony = level === 3 || level === 10;
      const above = balcony ? 0.54 : 0.43,
        behind = balcony ? 0.86 : 0.74;
      orbit.yaw = 0;
      orbit.pitch =
        0.5 * (Math.atan2(above, behind) + Math.atan2(START.y + above - ROD.y, ROD.z - START.z + behind));
    }
  }
  function rotate(dx, dy) {
    orbit.yaw += dx * 0.008;
    orbit.pitch = clamp(orbit.pitch + dy * 0.006, deg * (firstPerson ? -15 : 20), deg * 74);
  }
  function zoom(k) {
    orbit.zoom = clamp(orbit.zoom * k, 0.65, 1.55);
  }
  function play(extra = 0) {
    const { level, START } = sim;
    const spec = STAGE_SPEC[level],
      cp = Math.cos(orbit.pitch),
      sp = Math.sin(orbit.pitch);
    const co = Math.cos(orbit.yaw),
      si = Math.sin(orbit.yaw);
    const compact = height < 490;
    const top = compact ? 66 : height < 680 ? 114 : 127;
    const bottom = (compact ? 48 : 103) + extra;
    const shift = (bottom - top) * 0.5;
    if (firstPerson) {
      const balcony = level === 3 || level === 10;
      eye.set(START.x, START.y + (balcony ? 0.54 : 0.43), START.z - (balcony ? 0.86 : 0.74));
      look(61, eye.x - si * cp, eye.y - sp, eye.z + co * cp);
      camera.zoom = orbit.zoom * Math.min(1, (width / height) * 1.74);
      camera.setViewOffset(width, height, 0, shift, width, height);
      return;
    }
    const pivot = (START.z + spec.targets.at(-1)[2]) * 0.5;
    eye.set(spec.r * cp * si, spec.pivot + spec.r * sp, pivot - spec.r * cp * co);
    look(44, 0, spec.pivot, pivot);
    // Fit the whole throwing corridor, including the moving rack's endpoints.
    // Recenter before applying the player's manual zoom.
    const points = [];
    for (const x of [-0.2, 0.2])
      for (const y of [-0.11, 0.26])
        for (const z of [-0.2, 0.2]) points.push([START.x + x, START.y + y, START.z + z]);
    for (const [x, y, z] of spec.targets)
      for (const side of [-1, 1]) {
        points.push([x + side * (level === 8 ? 1.35 : 0.6), 1.555 + y, z]);
        points.push([x + side * 0.6, 0.15 + y, z]);
      }
    let left = Infinity,
      right = -Infinity,
      high = Infinity,
      low = -Infinity;
    for (const point of points) {
      const [x, y] = project(point);
      left = Math.min(left, x);
      right = Math.max(right, x);
      high = Math.min(high, y);
      low = Math.max(low, y);
    }
    const w = width * (compact ? 0.68 : 0.89),
      h = Math.max(height * 0.46, height - top - bottom);
    const fit = Math.min(1.15, w / (right - left), h / (low - high));
    camera.zoom = Math.max(0.2, fit * orbit.zoom);
    camera.setViewOffset(
      width,
      height,
      (left + right - width) * camera.zoom * 0.5,
      (high + low - height) * camera.zoom * 0.5 + shift,
      width,
      height,
    );
  }
  function highlight(pose, point, phase) {
    const { position: p } = pose;
    const x = point.x * 0.69 + p.x * 0.31,
      y = point.y - 0.055,
      z = point.z * 0.79 + p.z * 0.21;
    const arc = 0.67 - phase * 0.36,
      r = 1.12 * Math.max(1, 0.68 / camera.aspect);
    eye.set(x - r * Math.cos(arc), y + 0.18 + 0.12 * phase, z - r * Math.sin(arc));
    look(34, x, y, z);
  }
  return {
    camera,
    orbit,
    project,
    resize,
    restart,
    play,
    menu,
    rotate,
    zoom,
    highlight,
    get width() {
      return width;
    },
    get height() {
      return height;
    },
    get firstPerson() {
      return firstPerson;
    },
  };
}
