import { NAV, STATUE } from './tuning.js';
import { heightAt, connects } from './terrain.js';
import { createSpace } from './space.js';
import { overlaps, doorShape, gateShape } from './shapes.js';

const cache = new WeakMap();
const size = NAV.step;
const diag = Math.SQRT2 * size;

function bounds(bins) {
  const x0 = Math.floor(bins.x0 / size) * size, z0 = Math.floor(bins.z0 / size) * size;
  const cols = 1 + Math.ceil((bins.x1 - x0) / size), rows = 1 + Math.ceil((bins.z1 - z0) / size);
  return {x0,z0,cols,rows};
}

// Restore the *static* graph made from this map during packaging. Each
// record stores the slot delta, supporting floor and four two-bit links.
// Rebuild back-links in bake order to preserve tie breaks in A*. Doors,
// grilles and statue reservations are still evaluated against live state.
export function installNavigation(map, space, data) {
  if (data.byteLength % 4 || !data.length) throw Error('Invalid route sheet');
  const {bins,surfaces} = space;
  const {x0,z0,cols,rows} = bounds(bins);
  const first = new Int32Array(rows*cols).fill(-1), points = [];
  const count = data.byteLength/4;
  const links = new Int32Array(count*8).fill(-1), degree = new Uint8Array(count);
  const offsets = [-1,-cols,-cols-1,-cols+1];
  let slot=0;
  for (let id=0; id<count; id++) {
    slot += data[id*4] | (data[id*4+1]<<8);
    const floor=data[id*4+2], edges=data[id*4+3];
    const row=Math.floor(slot/cols), col=slot-row*cols;
    if (!col || col>=cols-1 || !row || row>=rows-1 || !surfaces[floor]) throw Error('Invalid route site');
    const x=x0+col*size, z=z0+row*size, y=heightAt(surfaces[floor],x,z,NAV.r);
    if (!Number.isFinite(y)) throw Error('Invalid route level');
    points.push({id,x,y,z,floor,next:first[slot],slot});
    first[slot]=id;
    for (let k=0; k<4; k++) {
      let layer=(edges>>(k*2))&3;
      if (!layer) continue;
      let n=first[slot+offsets[k]];
      while (--layer && n>=0) n=points[n].next;
      if (n<0 || degree[id]>=8 || degree[n]>=8) throw Error('Invalid route link');
      links[id*8+degree[id]++]=n;
      links[n*8+degree[n]++]=id;
    }
  }
  const graph={points,links,degree,count,cols,rows,first,x0,z0};
  cache.set(map,graph);
  return graph;
}

// Unlike the 01 hedge graph, one XZ coordinate can hold several disconnected
// surfaces. Emit only legal cells. Every edge is checked against both height
// support and physical clearance, including the midpoint of a diagonal.
export function prepareNavigation(map) {
  if (!cache.has(map)) {
    const build = bakeNavigation(map);
    while (!build.next().done) { /* synchronous fallback */ }
  }
  return cache.get(map);
}

// A loading screen can yield to the browser between strips of the map.
// A partial build is never cached and never used to guide an enemy.
export function* bakeNavigation(map) {
  if (cache.has(map)) return cache.get(map);
  const space = createSpace(map);
  const { bins, surfaces } = space;
  const {x0,z0,cols,rows} = bounds(bins);
  const first = new Int32Array(rows * cols).fill(-1), points = [];
  for (let row = 1; row < rows - 1; row++) for (let col = 1; col < cols - 1; col++) {
    if (col === 1 && row % 8 === 1) yield 0.2 * row / rows;
    const x = x0 + col * size, z = z0 + row * size, slot = row * cols + col;
    const candidates = bins.at(x, z).floors;
    floors: for (let i = candidates.length - 1; i >= 0; i--) {
      const f = candidates[i], y = heightAt(f, x, z, NAV.r);
      if (!Number.isFinite(y) || space.collision(x, y, z, NAV)) continue;
      // A low tread may also have a flat surface immediately beneath it.
      for (let n = first[slot]; n >= 0; n = points[n].next)
        if (Math.abs(points[n].y - y) < NAV.height) continue floors;
      const id = points.length;
      points.push({ id, x, y, z, floor: f.id, next: first[slot], slot });
      first[slot] = id;
    }
  }
  const count = points.length;
  const links = new Int32Array(count * 8).fill(-1);
  const degree = new Uint8Array(count);
  const mid = {}, end = {};
  const offsets = [-1, -cols, -cols - 1, -cols + 1];
  for (const a of points) {
    if (a.id % 768 === 0) yield 0.2 + 0.8 * a.id / count;
    for (let k = 0; k < offsets.length; k++) {
      const slot = a.slot + offsets[k];
      for (let n = first[slot]; n >= 0; n = points[n].next) {
        const b = points[n];
        const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
        let y = a.y;
        if (a.floor !== b.floor || surfaces[a.floor].kind !== 'floor') {
          if (!connects(surfaces[a.floor], surfaces[b.floor], a.y, b.y, k < 2 ? size : diag) ||
              !space.support(a, x, z, NAV.r, mid) ||
              !space.support(mid, b.x, b.z, NAV.r, end) || Math.abs(end.y - b.y) > 0.01 ||
              !space.support(b, x, z, NAV.r, mid) ||
              !space.support(mid, a.x, a.z, NAV.r, end) || Math.abs(end.y - a.y) > 0.01) continue;
          y = mid.y;
        }
        if (space.collision(x, y, z, NAV)) continue;
        // A slope's footprint can intersect a level underpass, or a
        // landing on just one side. Check both actual entry directions.
        if (bins.at(x, z).stair &&
            (!space.clear(a, b, STATUE) || !space.clear(b, a, STATUE))) continue;
        if (degree[a.id] >= 8 || degree[n] >= 8) throw Error('Ambiguous stair at ' + [x, y, z]);
        links[a.id * 8 + degree[a.id]++] = n;
        links[n * 8 + degree[n]++] = a.id;
      }
    }
  }
  const graph = { points, links, degree, count, cols, rows, first, x0, z0 };
  cache.set(map, graph);
  return graph;
}

export function createNavigation(map, space = createSpace(map)) {
  const graph = prepareNavigation(map);
  const { points, count, links, degree, x0, z0, cols, rows, first } = graph;
  const blocked = new Uint8Array(count), doors = new Uint8Array(count);
  const gx = x => Math.round((x - x0) / size);
  const gz = z => Math.round((z - z0) / size);
  function region(x, z, w, d, visit) {
    const x1 = Math.max(0, gx(x - w)), x2 = Math.min(cols - 1, gx(x + w));
    const z1 = Math.max(0, gz(z - d)), z2 = Math.min(rows - 1, gz(z + d));
    for (let j = z1; j <= z2; j++) for (let i = x1; i <= x2; i++)
      for (let n = first[j * cols + i]; n >= 0; n = points[n].next) visit(points[n]);
  }
  function stamp(o, out, value) {
    region(o.x, o.z, o.x1 - o.x + NAV.r, o.z1 - o.z + NAV.r, p => {
      if (overlaps(o, p.x, p.y, p.z, NAV.r, NAV.height)) out[p.id] = value;
    });
  }
  let revision = 0;
  function refresh(leaves, gates) {
    revision++;
    blocked.fill(0);
    doors.fill(0);
    for (const door of leaves) {
      if (door.locked) stamp(doorShape(door, 0), blocked, 1);
      else {
        // Unlocked doors are traversable graph portals. A pursuer still
        // needs the real leaf to swing clear before its body can pass.
        if (Math.abs(door.angle) < 1.3) stamp(doorShape(door, 0), doors, 1);
        if (Math.abs(door.angle) >= 1.3) stamp(doorShape(door), blocked, 1);
      }
    }
    for (const gate of gates) stamp(gateShape(gate), blocked, 1);
  }
  function cell(p, allowGap = false) {
    let id = -1, cost = Infinity;
    function consider(q) {
      if (blocked[q.id] || Math.abs(q.y - p.y) > 0.85) return;
      if (allowGap && graph.home && graph.home[q.id] < 0) return;
      const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2;
      if (d >= cost) return;
      if (!allowGap && (d >= 1.25 || !space.clear(p, q, STATUE, null))) return;
      cost = d;
      id = q.id;
    }
    region(p.x, p.z, size, size, consider);
    if (id < 0) region(p.x, p.z, allowGap ? 2.5 : 1.1, allowGap ? 2.5 : 1.1, consider);
    return id;
  }
  // Shared eight-way breadth-first field for role assignment and
  // deterministic placement validation. The final pursuit still uses A*.
  function beginFlood(start, field = {}) {
    const dist = (field.dist ??= new Int32Array(count)).fill(-1);
    const queue = field.queue ??= new Int32Array(count);
    let n = 0;
    if (start >= 0 && !blocked[start]) {
      dist[start] = 0;
      queue[n++] = start;
    }
    field.start = start;
    field.head = 0;
    field.count = n;
    field.revision = revision;
    return field;
  }
  function expandFlood(field, budget = Infinity) {
    const { queue, dist } = field;
    let i = field.head, n = field.count;
    for (; i < n && budget-- > 0; i++) {
      const current = queue[i], value = dist[current] + 1;
      const end = current * 8 + degree[current];
      for (let j = current * 8; j < end; j++) {
        const next = links[j];
        // On eight-way landing grids most neighbours are already queued.
        if (dist[next] < 0 && !blocked[next]) {
          dist[next] = value;
          queue[n++] = next;
        }
      }
    }
    field.head = i;
    field.count = n;
    return i === n;
  }
  function flood(start, field) {
    const ready = beginFlood(start, field);
    expandFlood(ready);
    return ready;
  }
  // A gap behind a confessional or between a bed and wall may hold a
  // single isolated statue-sized cell. Never use such an island as the
  // player's target cell. This static test ignores all gates and doors.
  if (map.spawn && !graph.home) graph.home = flood(cell(map.spawn, true)).dist;
  return {
    ...graph, blocked, doors, region, cell, flood, beginFlood, expandFlood, refresh, stamp,
    get revision() { return revision; },
  };
}
