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
    forwardPitch = 0,
    firstPerson = false,
    automatic = true;
  function project(point) {
    const p = v.fromArray(point).project(camera);
    return [(p.x * 0.5 + 0.5) * width, (0.5 - p.y * 0.5) * height, p.z];
  }
  function resize(w, h) {
    width = w;
    height = h;
    camera.aspect = width / height;
    if (automatic && !firstPerson) frameCorridor();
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
  // In portrait, look further along the throwing axis so the lane uses
  // the height of the phone. Keep the vertical drop legible on the short
  // balcony and leave a manually orbited camera alone across rotations.
  function frameCorridor() {
    const { level } = sim,
      spec = STAGE_SPEC[level];
    const portrait = clamp((0.94 - width / height) / 0.48, 0, 1);
    const shortDrop = level === 3;
    orbit.yaw = spec.yaw * (1 - (shortDrop ? 0.42 : 0.6) * portrait);
    // A shallower view makes the projected range circle nearly tangent
    // to a straight swipe on the short drop. Keep the inverse unambiguous.
    orbit.pitch = (spec.pitch + (shortDrop ? 12 + 6 * portrait : 10 * portrait)) * deg;
  }
  function restart(first = firstPerson) {
    const { level, START, ROD } = sim;
    automatic = true;
    firstPerson = first;
    orbit.zoom = 1;
    if (!firstPerson) {
      frameCorridor();
    } else {
      const balcony = level === 3 || level === 10;
      const above = balcony ? 0.54 : 0.43,
        behind = balcony ? 0.86 : 0.74;
      orbit.yaw = 0;
      orbit.pitch =
        0.5 * (Math.atan2(above, behind) + Math.atan2(START.y + above - ROD.y, ROD.z - START.z + behind));
      forwardPitch = orbit.pitch;
    }
  }
  function rotate(dx, dy) {
    automatic = false;
    orbit.yaw += dx * 0.008;
    orbit.pitch = clamp(orbit.pitch + dy * 0.006, deg * (firstPerson ? -15 : 20), deg * 74);
  }
  function zoom(k) {
    orbit.zoom = clamp(orbit.zoom * k, 0.65, 1.55);
  }
  function play(margins) {
    const { level, START } = sim;
    const spec = STAGE_SPEC[level],
      cp = Math.cos(orbit.pitch),
      sp = Math.sin(orbit.pitch);
    const co = Math.cos(orbit.yaw),
      si = Math.sin(orbit.yaw);
    const compact = height <= 610 && width >= 520;
    const top = margins?.top ?? (compact ? 66 : height < 680 ? 114 : 127);
    const bottom = margins?.bottom ?? (compact ? 48 : 103);
    const shift = (bottom - top) * 0.5;
    if (firstPerson) {
      const balcony = level === 3 || level === 10;
      eye.set(START.x, START.y + (balcony ? 0.54 : 0.43), START.z - (balcony ? 0.86 : 0.74));
      // Fit once relative to the thrower's neutral direction. Rotating
      // must not drag the landscape back to centre or alter the zoom.
      look(61, eye.x, eye.y - Math.sin(forwardPitch), eye.z + Math.cos(forwardPitch));
    } else {
      const pivot = (START.z + spec.targets.at(-1)[2]) * 0.5;
      eye.set(spec.r * cp * si, spec.pivot + spec.r * sp, pivot - spec.r * cp * co);
      look(44, 0, spec.pivot, pivot);
    }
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
      h = Math.max(height * 0.25, height - top - bottom);
    const range = firstPerson ? Math.max(width - 2 * left, 2 * right - width) : right - left;
    const fit = Math.min(firstPerson ? 1 : 1.15, w / range, h / (low - high));
    if (firstPerson) look(61, eye.x - si * cp, eye.y - sp, eye.z + co * cp);
    camera.zoom = Math.max(0.2, fit * orbit.zoom);
    camera.setViewOffset(
      width,
      height,
      firstPerson ? 0 : (left + right - width) * camera.zoom * 0.5,
      (high + low - height) * camera.zoom * 0.5 + shift,
      width,
      height,
    );
  }
  function highlight(pose, point, phase) {
    // The moving hanger fits within 26 cm of the recorded centre. Frame it
    // together with the contact on the bar, even on a steep balcony drop.
    // Use distance rather than orientation so a spin cannot pump the zoom.
    const p = pose.position,
      dx = p.x - point.x,
      dy = p.y - point.y,
      dz = p.z - point.z;
    const range = Math.hypot(dx, dy, dz);
    const t = 0.5 + 0.082 / Math.hypot(0.29, range);
    const x = point.x + t * dx,
      y = point.y + t * dy,
      z = point.z + t * dz;
    const radius = 0.139 + Math.hypot(0.158, 0.51 * range);
    // Stand inside the atrium looking back at the drop, clear of the
    // railing. Stay below the beams, and away from the door frame.
    const arc =
      sim.level === 3
        ? -0.62 + phase * 0.27
        : sim.level === 6 || sim.level === 10
          ? 0.39 - phase * 0.27
          : 0.67 - phase * 0.36;
    const elev = (sim.level === 7 ? -0.07 : 0.18) + 0.09 * phase;
    // The replay label and skip control sit in opposite corners. They
    // don't need full-width gutters on a landscape phone.
    const wide = clamp((camera.aspect - 1.1) / 0.32, 0, 1);
    const top = Math.min(116 - 47 * wide, height * 0.31),
      bottom = Math.min(59 - 36 * wide, height * 0.16);
    const cap = Math.min(0.87 * camera.aspect, 1 - (top + bottom) / height);
    const fov = 35 + (16 * range * range) / (1 + range * range);
    const scale = Math.tan(fov * deg * 0.5) * cap;
    const distance = radius * Math.hypot(1, 1 / scale);
    const r = distance * Math.cos(elev);
    eye.set(x - r * Math.cos(arc), y + distance * Math.sin(elev), z - r * Math.sin(arc));
    look(fov, x, y, z);
    camera.setViewOffset(width, height, 0, (bottom - top) * 0.5, width, height);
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
