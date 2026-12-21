import { dot, sub } from './forms.js?v=20261220';
export const NEAR = 0.045,
  FAR = 74;
export function lens({ eye, yaw = 0, pitch = 0, fov = 73, shift = 0, rise = 0 }, aspect) {
  const a = Math.cos(yaw),
    b = Math.sin(yaw),
    c = Math.cos(pitch),
    d = Math.sin(pitch);
  const right = [a, 0, b],
    up = [-b * d, c, a * d],
    front = [b * c, d, -a * c];
  const ty = Math.tan((fov * Math.PI) / 360),
    tx = ty * aspect;
  function project(p) {
    const v = sub(p, eye),
      z = dot(v, front);
    if (z < NEAR || z > FAR) return null;
    return { x: 0.5 + shift + (dot(v, right) / z / tx) * 0.5, y: 0.5 + rise - (dot(v, up) / z / ty) * 0.5, z };
  }
  // Conservative box/frustum test. Includes the off-axis title projection.
  function sees(center, extent) {
    const v = sub(center, eye),
      f = dot(v, front);
    function r(axis) {
      return Math.abs(axis[0]) * extent[0] + Math.abs(axis[1]) * extent[1] + Math.abs(axis[2]) * extent[2];
    }
    const span = r(front),
      far = f + span;
    if (far < NEAR || f - span > FAR) return false;
    const x = dot(v, right),
      y = dot(v, up);
    return (
      x - r(right) < far * tx * (1 - shift * 2) &&
      x + r(right) > -far * tx * (1 + shift * 2) &&
      y - r(up) < far * ty * (1 + rise * 2) &&
      y + r(up) > -far * ty * (1 - rise * 2)
    );
  }
  return { eye, front, right, up, tx, ty, shift, rise, project, sees };
}
