import { intersection } from './shapes.js';

// A 2-D neighbourhood index accelerates support and capsule queries. Expand
// once while baking so a runtime lookup (including a shoulder) needs one bin.
export function neighborhood(surfaces, solids) {
  const size = 2, margin = 0.8;
  const x0 = Math.floor(Math.min(...surfaces.map(v => v.x0)) - 1);
  const z0 = Math.floor(Math.min(...surfaces.map(v => v.z0)) - 1);
  const x1 = Math.ceil(Math.max(...surfaces.map(v => v.x1)) + 1);
  const z1 = Math.ceil(Math.max(...surfaces.map(v => v.z1)) + 1);
  const X = x => Math.floor((x - x0) / size), Z = z => Math.floor((z - z0) / size);
  const w = X(x1) + 1, d = Z(z1) + 1;
  const blank = () => ({ floors: [], bodies: [], stair: false });
  const cells = Array.from({ length: w * d }, blank), empty = blank();
  function insert(o, field, r) {
    const a = Math.max(0, X(o.x0 - r)), b = Math.min(w - 1, X(o.x1 + r));
    const c = Math.max(0, Z(o.z0 - r)), e = Math.min(d - 1, Z(o.z1 + r));
    for (let j = c; j <= e; j++)
      for (let i = a; i <= b; i++) cells[i + j * w][field].push(o);
  }
  for (const s of surfaces) insert(s, 'floors', 1e-5);
  for (const s of solids) if (s.solid) insert(s, 'bodies', margin);
  for (const cell of cells) cell.stair = cell.bodies.some(o => o.surface && o.surface.kind !== 'floor');
  return {
    x0, z0, x1, z1,
    at(x, z) {
      const i = X(x), j = Z(z);
      return i < 0 || i >= w || j < 0 || j >= d ? empty : cells[i + j * w];
    },
  };
}

// Stackless AABB hierarchy for sight, sound occlusion and grasp tests.
// A node's 'skip' points just past its descendants, also for a single leaf.
export function rayIndex(objects, order) {
  if (order) return restoreIndex(objects,order);
  const nodes = [];
  // Shapes carry very different furniture, wall and tread metadata. Read
  // each once into a uniform record for the repeated median partitions.
  const byX = (a,b) => a.x-b.x, byY = (a,b) => a.y-b.y, byZ = (a,b) => a.z-b.z;
  const entries = objects.map(o=>({
    x:o.x, y:o.y, z:o.z, x0:o.x0, y0:o.y0, z0:o.z0,
    x1:o.x1, y1:o.y1, z1:o.z1, solid:o.solid, opaque:o.opaque, object:o,
  }));
  function branch(group) {
    const n = {
      x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity,
      solid: false, opaque: false, shape: null, skip: 0,
    };
    for (const o of group) {
      n.x0 = Math.min(n.x0, o.x0);
      n.y0 = Math.min(n.y0, o.y0);
      n.z0 = Math.min(n.z0, o.z0);
      n.x1 = Math.max(n.x1, o.x1);
      n.y1 = Math.max(n.y1, o.y1);
      n.z1 = Math.max(n.z1, o.z1);
      n.solid ||= o.solid;
      n.opaque ||= o.opaque;
    }
    nodes.push(n);
    if (group.length === 1) n.shape = group[0].object;
    else {
      const w = n.x1 - n.x0, h = n.y1 - n.y0, d = n.z1 - n.z0;
      group.sort(h > w && h > d ? byY : w > d ? byX : byZ);
      const mid = group.length >>> 1;
      branch(group.slice(0, mid));
      branch(group.slice(mid));
    }
    n.skip = nodes.length;
  }
  if (entries.length) branch(entries);
  return nodes;
}

// The median tree always halves its range. Its leaf permutation alone is
// enough to reconstruct the exact traversal without partitioning on mobile.
function restoreIndex(objects, order) {
  if (!objects.length || order.length!==objects.length) throw Error('Invalid ray index');
  const used=new Uint8Array(order.length), nodes=[];
  function branch(start,end) {
    const n={
      x0:0,x1:0,y0:0,y1:0,z0:0,z1:0,
      solid:false,opaque:false,shape:null,skip:0,
    };
    nodes.push(n);
    if (start+1===end) {
      const i=order[start], o=objects[i];
      if (!o || used[i]) throw Error('Invalid ray leaf');
      used[i]=1;
      n.x0=o.x0; n.x1=o.x1; n.y0=o.y0; n.y1=o.y1; n.z0=o.z0; n.z1=o.z1;
      n.solid=o.solid; n.opaque=o.opaque; n.shape=o;
    } else {
      const mid=(start+end)>>>1, l=branch(start,mid), r=branch(mid,end);
      n.x0=Math.min(l.x0,r.x0); n.y0=Math.min(l.y0,r.y0); n.z0=Math.min(l.z0,r.z0);
      n.x1=Math.max(l.x1,r.x1); n.y1=Math.max(l.y1,r.y1); n.z1=Math.max(l.z1,r.z1);
      n.solid=l.solid||r.solid; n.opaque=l.opaque||r.opaque;
    }
    n.skip=nodes.length;
    return n;
  }
  branch(0,order.length);
  return nodes;
}

function crosses(box, ax, ay, az, rx, ry, rz, w, h, d) {
  // Parallel segments use a large finite reciprocal. Padded bounds in the
  // caller keep a ray on either face inside the broad phase for its full
  // length. The exact prism/cylinder test still decides contact.
  const x = (box.x0 - w - ax) * rx, X = (box.x1 + w - ax) * rx;
  const z = (box.z0 - d - az) * rz, Z = (box.z1 + d - az) * rz;
  const lo = Math.max(0, Math.min(x, X), Math.min(z, Z));
  const hi = Math.min(1, Math.max(x, X), Math.max(z, Z));
  if (lo > hi) return false;
  const y = (box.y0 - h - ay) * ry, Y = (box.y1 + h - ay) * ry;
  return Math.max(lo, Math.min(y, Y)) <= Math.min(hi, Math.max(y, Y));
}

// A pad of zero is a line query. A positive pad returns a conservative
// candidate list around the entire projected silhouette, not just its middle.
export function trace(nodes, dynamic, a, b, solid = false, ignore = null, out = null, w = 0, h = 0, d = 0) {
  w += 1e-9;
  h += 1e-9;
  d += 1e-9;
  const ax = a.x, ay = a.y, az = a.z;
  const rx = 1 / (b.x - ax || 1e-30), ry = 1 / (b.y - ay || 1e-30), rz = 1 / (b.z - az || 1e-30);
  for (let i = 0; i < nodes.length;) {
    const n = nodes[i];
    if (!(solid ? n.solid : n.opaque) || !crosses(n, ax, ay, az, rx, ry, rz, w, h, d)) {
      i = n.skip;
      continue;
    }
    const o = n.shape;
    if (o && o !== ignore) {
      if (out) out.push(o);
      else if (intersection(o, a, b) <= 1) return o;
    }
    i++;
  }
  if (dynamic) {
    for (const o of dynamic) {
      if (o === ignore || !(solid ? o.solid : o.opaque) || !crosses(o, ax, ay, az, rx, ry, rz, w, h, d)) continue;
      if (o.members) {
        // Broad-phase only. Each spindle has its own shadow and keeps its
        // original place in the candidate list even during a gate lift.
        for (const bar of o.members) {
          if (bar === ignore || !crosses(bar, ax, ay, az, rx, ry, rz, w, h, d)) continue;
          if (out) out.push(bar);
          else if (intersection(bar, a, b) <= 1) return bar;
        }
      } else if (out) out.push(o);
      else if (intersection(o, a, b) <= 1) return o;
    }
  }
  return null;
}
