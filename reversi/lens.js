// Express a disc's centre and its tilted normal in the pinhole camera's
// right, down and forward axes. The sign of the sightline selects which
// face is visible even when a flip passes exactly through edge-on.
export function discAxis(view, x, z, y, dx = 0, dz = 1, tilt = 0) {
  const { yaw, s, c, d } = view,
    b = Math.cos(yaw),
    a = Math.sin(yaw);
  const v = b * z - a * x;
  const st = Math.sin(tilt),
    ct = Math.cos(tilt),
    nz = st * (b * dz - a * dx);
  const X = b * x + a * z,
    Y = s * v - c * y,
    Z = d - c * v - s * y;
  const U = st * (b * dx + a * dz),
    V = s * nz - c * ct,
    W = -c * nz - s * ct;
  return { X, Y, Z, U, V, W, front: X * U + Y * V + Z * W <= 0 ? 1 : -1 };
}

// The projected circle is an ellipse. Solve for its centre and axes from
// the tangent rays to the circle, including the perspective shift of its
// centre. Clamping the smaller eigenvalue handles a vanishing minor axis.
export function section(view, axis, height, radius) {
  const { X, Y, Z, U, V, W } = axis;
  const x = X + height * U,
    y = Y + height * V,
    z = Z + height * W;
  const r = radius * radius;
  const inv = 1 / (z * z - r * (1 - W * W));
  const u = (x * z + r * U * W) * inv,
    v = (y * z + r * V * W) * inv;
  const xx = u * u - (x * x - r * (1 - U * U)) * inv;
  const yy = v * v - (y * y - r * (1 - V * V)) * inv;
  const xy = u * v - (x * y + r * U * V) * inv;
  const span = Math.hypot(xx - yy, 2 * xy),
    scale = view.scale * view.d;
  return {
    x: view.cx + scale * u,
    y: view.cy + scale * v,
    major: scale * Math.sqrt(Math.max(0, (xx + yy + span) * 0.5)),
    minor: scale * Math.sqrt(Math.max(0, (xx + yy - span) * 0.5)),
    angle: 0.5 * Math.atan2(2 * xy, xx - yy),
  };
}
