import { clamp } from './tuning.js';

// An oriented prism is centered in XZ and rests at y. 'rise' shears it
// vertically along local X, modelling the underside of a flight of stairs.
// Physical and optical queries use the very same transformed shape.
export function place(o, x, y, z, rot = 0) {
  o.x = x;
  o.y = y;
  o.z = z;
  o.c = Math.cos(rot);
  o.s = Math.sin(rot);
  const v = o.v + Math.abs(o.flare * o.u);
  const rx = o.r || Math.abs(o.c) * o.u + Math.abs(o.s) * v;
  const rz = o.r || Math.abs(o.s) * o.u + Math.abs(o.c) * v;
  const ry = Math.abs(o.rise * o.u);
  o.x0 = x - rx;
  o.x1 = x + rx;
  o.z0 = z - rz;
  o.z1 = z + rz;
  o.y0 = y - ry;
  o.y1 = y + o.h + ry;
  return o;
}
// Faceted optical shafts are extruded along +Y, starting with a vertex
// on local +Z, just like the turned moulding. Share the same normals for
// the fast segment test and the projection over the sculpture's triangles.
const profiles=new Map();
function profile(n){
  if(!n)return null;
  if(!profiles.has(n)){
    const planes=[];
    for(let i=0;i<n;i++){
      const a=(2*i+1)*Math.PI/n;
      planes.push({x:Math.sin(a),z:Math.cos(a)});
    }
    profiles.set(n,{planes,span:Math.cos(Math.PI/n)});
  }
  return profiles.get(n);
}

export function shape(def) {
  return place({
    u: (def.w || 0) / 2, v: (def.d || 0) / 2, r: def.r || 0, h: def.h,
    rise: def.rise || 0, flare: def.flare || 0, solid: def.solid !== false, opaque: def.opaque !== false,
    surface: def.surface || null, id: def.id, facets:profile(def.sides),
  }, def.x, def.y, def.z, def.rot);
}

// Segment vs finite cylinder or oriented prism. Returns a segment fraction,
// not a world distance. Parallel rays include contact with the boundary.
export function intersection(o, a, b) {
  const x = a.x - o.x, z = a.z - o.z;
  const dx = b.x - a.x, dz = b.z - a.z;
  let y = a.y - o.y, dy = b.y - a.y;
  let lo = 0, hi = 1;
  if (o.r) {
    const l = dx * dx + dz * dz;
    const q = x * x + z * z - o.r * o.r;
    if (l <= 1e-18) {
      if (q > 0) return Infinity;
    } else {
      const c = x * dx + z * dz;
      const delta = c * c - l * q;
      if (delta < 0) return Infinity;
      const d = Math.sqrt(delta);
      lo = Math.max(lo, (-c - d) / l);
      hi = Math.min(hi, (-c + d) / l);
      if (lo > hi) return Infinity;
    }
    if (o.facets) {
      // The circle was a bound only. Clip the remaining interval against
      // each of the planes forming the actual polygon on this shaft.
      const u=x*o.c-z*o.s, v=x*o.s+z*o.c;
      const du=dx*o.c-dz*o.s, dv=dx*o.s+dz*o.c;
      const span=o.r*o.facets.span;
      for (const n of o.facets.planes) {
        const dist=span-u*n.x-v*n.z, rate=du*n.x+dv*n.z;
        if (rate>1e-12) hi=Math.min(hi,dist/rate);
        else if (rate< -1e-12) lo=Math.max(lo,dist/rate);
        else if (dist<0) return Infinity;
        if (lo>hi) return Infinity;
      }
    }
  } else {
    const u = x * o.c - z * o.s, du = dx * o.c - dz * o.s;
    if (Math.abs(du) < 1e-10) {
      if (u < -o.u || u > o.u) return Infinity;
    } else {
      const l = (-o.u - u) / du, r = (o.u - u) / du;
      lo = Math.max(lo, Math.min(l, r));
      hi = Math.min(hi, Math.max(l, r));
      if (lo > hi) return Infinity;
    }
    const v = x * o.s + z * o.c, dv = dx * o.s + dz * o.c;
    if (o.flare) {
      // Trapezoidal tread. Half-width grows along the radial axis, so each
      // side constrains its own parametric interval.
      for (let sign = -1; sign <= 1; sign += 2) {
        const edge = o.v + o.flare * u + sign * v;
        const rate = o.flare * du + sign * dv;
        if (Math.abs(rate) < 1e-10) {
          if (edge < 0) return Infinity;
        } else if (rate > 0) lo = Math.max(lo, -edge / rate);
        else hi = Math.min(hi, -edge / rate);
        if (lo > hi) return Infinity;
      }
    } else if (Math.abs(dv) < 1e-10) {
      if (v < -o.v || v > o.v) return Infinity;
    } else {
      const l = (-o.v - v) / dv, r = (o.v - v) / dv;
      lo = Math.max(lo, Math.min(l, r));
      hi = Math.min(hi, Math.max(l, r));
      if (lo > hi) return Infinity;
    }
    y -= o.rise * u;
    dy -= o.rise * du;
  }
  if (Math.abs(dy) < 1e-10) return y < 0 || y > o.h ? Infinity : lo;
  const l = -y / dy, r = (o.h - y) / dy;
  lo = Math.max(lo, Math.min(l, r));
  hi = Math.min(hi, Math.max(l, r));
  return lo <= hi ? lo : Infinity;
}

// Test capsule axis [y+r,y+height-r] against solid. Write the horizontal
// separating vector only for the sliding solver. The broad phase, navigation
// and door interlock just need the boolean and do not allocate a contact.
export function overlaps(o, x, y, z, r, height, out) {
  if (!o.solid || y >= o.y1 || y + height <= o.y0 ||
      x + r <= o.x0 || x - r >= o.x1 || z + r <= o.z0 || z - r >= o.z1) return false;
  const px = x - o.x, pz = z - o.z;
  const u = px * o.c - pz * o.s;
  let low = o.y, high = o.y + o.h;
  if (o.surface) {
    // Allow feet to meet a slab at the head of a slope without snagging
    // on the last riser, but collide with its underside from the floor below.
    const du = o.rise * clamp(u, -o.u, o.u);
    high += du;
    // Slopes are continuous. A flat dead zone before the toe would
    // suddenly introduce a full side contact once the threshold is met.
    if (high <= y + (o.surface.kind === 'ramp' ? 1e-6 : 0.28)) return false;
    if (o.surface.kind === 'floor' && high <= y + r + 0.12 &&
        (x < o.x0 || x > o.x1 || z < o.z0 || z > o.z1)) return false;
    if (o.surface.kind === 'spiral' && high <= y + 0.28 + Math.abs(o.rise) * r) {
      // Adjacent sectors reach underneath a foot in a tight helix. Ignore
      // those only when standing on this turn, never on the aisle below.
      const s = o.surface;
      const theta = s.start + (y - s.y1) / s.rate * s.dir;
      const px = x - s.x, pz = z - s.z;
      const forward = px * Math.cos(theta) + pz * Math.sin(theta);
      if (forward > 0 && Math.abs(px * Math.sin(theta) - pz * Math.cos(theta)) < 0.12) return false;
    }
    low += du - Math.abs(o.rise) * r;
    if (low >= y + height) return false;
  }
  const dy = Math.max(0, low - (y + height - r), y + r - high);
  const radius2 = r * r - dy * dy;
  if (radius2 <= 0) return false;
  const v = px * o.s + pz * o.c;
  let dx = u, dz = v, limit2 = radius2;
  if (o.r) {
    limit2 = (Math.sqrt(radius2) + o.r) ** 2;
  } else {
    dx -= clamp(u, -o.u, o.u);
    dz -= clamp(v, -o.v, o.v);
  }
  const d2 = dx * dx + dz * dz;
  if (d2 + 1e-12 >= limit2) return false;
  if (out) {
    if (o.surface?.kind === 'ramp' && !dx && dz && dy > 0 && high < y + r) {
      // A rounded foot can brush the sloping side of the first riser.
      // In a level approach the clearance boundary is the concave arc
      // |dz| = sqrt(r² - (y + r - high(u))²). Project onto its tangent
      // in both axes. A purely lateral correction adds distance and the
      // sliding solver would reject travel parallel to the stair.
      const width = Math.sqrt(radius2), slope = o.rise * dy / width;
      const sep = (width - Math.abs(dz) + 1e-6) / (1 + slope*slope);
      const du = -slope * sep, dv = Math.sign(dz) * sep;
      out.x = du * o.c + dv * o.s;
      out.z = dv * o.c - du * o.s;
    } else if (d2 > 1e-18) {
      const t = (Math.sqrt(limit2) + 1e-6) / Math.sqrt(d2) - 1;
      out.x = (dx * o.c + dz * o.s) * t;
      out.z = (dz * o.c - dx * o.s) * t;
    } else {
      // A falling ceiling, or an invalid spawn inside a solid, has no
      // horizontal contact normal. Reject the move instead of ejecting.
      out.x = out.z = 0;
    }
  }
  return true;
}

export function doorShape(door, angle = door.angle || 0, out = shape(door)) {
  const r = (door.rot || 0) + angle;
  return place(out, door.x + Math.cos(r) * door.w / 2, door.y,
    door.z - Math.sin(r) * door.w / 2, r);
}

export function gateShape(gate, progress = gate.progress || 0, out = shape(gate)) {
  return place(out, gate.x + (gate.dx || 0) * progress,
    gate.y + (gate.dy ?? gate.h + 0.25) * progress, gate.z + (gate.dz || 0) * progress,
    gate.rot);
}

// The portcullis uses one broad movement stop. For light, sound and gaze
// each spindle, side and crossbar follows the actual moving ironwork.
export function grilleShapes(gate) {
  const pieces = [];
  if (gate.cores) {
    for (const [x,y,z,w,h,d] of gate.cores) bar(x,y,{w,h,d},z);
    return pieces;
  }
  if (gate.opaque !== false || !gate.bars) return pieces;
  function bar(u, y, dimensions, depth=0) {
    const part = shape({ x:0, y:0, z:0, solid:false, ...dimensions });
    part.offset = u;
    part.depth = depth;
    part.floor = y;
    part.rot = gate.rot || 0;
    pieces.push(part);
  }
  for (let i = 0; i < gate.bars; i++) {
    const u = gate.w * ((i + 1) / (gate.bars + 1) - 0.5);
    bar(u, 0, { r:(gate.barRadius || 0.025)*0.92, h:gate.h });
  }
  for (const center of [0.056, gate.h * 0.24, gate.h * 0.73, gate.h - 0.104])
    bar(0, center - 0.036, { w:gate.w, h:0.072, d:0.075 });
  for (const sign of [-1,1])
    bar(sign * (gate.w / 2 - 0.049), 0, { w:0.089, h:gate.h, d:0.139 });
  return pieces;
}

export function alignGrille(pieces, body) {
  for (const p of pieces)
    place(p, body.x + p.offset * body.c + p.depth * body.s, body.y + p.floor,
      body.z - p.offset * body.s + p.depth * body.c, p.rot);
  return pieces;
}

// The optical envelope is never a collision stop. Refit it to the
// individual bars and fasteners, including overhangs outside the slab.
export function fitGrille(envelope, body) {
  envelope.x0 = envelope.y0 = envelope.z0 = Infinity;
  envelope.x1 = envelope.y1 = envelope.z1 = -Infinity;
  for (const o of alignGrille(envelope.members, body)) {
    envelope.x0 = Math.min(envelope.x0, o.x0);
    envelope.y0 = Math.min(envelope.y0, o.y0);
    envelope.z0 = Math.min(envelope.z0, o.z0);
    envelope.x1 = Math.max(envelope.x1, o.x1);
    envelope.y1 = Math.max(envelope.y1, o.y1);
    envelope.z1 = Math.max(envelope.z1, o.z1);
  }
  return envelope;
}
