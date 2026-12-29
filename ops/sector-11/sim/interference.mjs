// Independent static test in world space, with oriented rectangles and
// finite cylinders. Return the smallest unsigned penetration in metres,
// or a non-positive separation when a pair of shapes do not intersect.
export function overlap(a,b) {
  const dy = Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
  if (dy<=0) return dy;
  const x = b.x-a.x, z = b.z-a.z;
  if (a.r && b.r) return Math.min(dy,a.r+b.r-Math.hypot(x,z));
  if (a.r || b.r) {
    const circle = a.r ? a : b, box = a.r ? b : a;
    const c = Math.cos(box.rot||0), s = Math.sin(box.rot||0);
    const u = Math.abs(c*x-s*z)-box.w/2, v = Math.abs(c*z+s*x)-box.d/2;
    return Math.min(dy,circle.r-Math.hypot(Math.max(u,0),Math.max(v,0)));
  }
  let closest = dy;
  const ra = a.rot||0, rb = b.rot||0;
  const r = Math.abs(Math.cos(ra-rb)), t = Math.abs(Math.sin(ra-rb));
  for (const [p,q] of [[a,b],[b,a]]) {
    const c = Math.cos(p.rot||0), s = Math.sin(p.rot||0);
    const u = Math.abs(c*x-s*z), v = Math.abs(c*z+s*x);
    closest = Math.min(closest,(p.w + r*q.w + t*q.d)/2 - u,(p.d + t*q.w + r*q.d)/2 - v);
  }
  return closest;
}
