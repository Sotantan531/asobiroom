import { TOP, PITCH } from './assembly.js?v=20261220';
// First guesses from running the uncached prune pass for the 20 standard poses.
// Only the exact pre-removal footprint can use a hint. Simulate 420 steps
// against the actual material and contact configuration before accepting it.
const hints = [
  {
    base: [9, 16, 17, 18, 21, 22, 23, 25, 26, 29, 30, 31, 32, 33, 34, 37, 38, 39, 40, 41, 42, 45, 46, 47, 53, 54],
    removed: [46, 17, 22, 41, 30, 38, 33, 45, 18, 16],
  },
  {
    base: [9, 10, 16, 17, 18, 21, 22, 24, 25, 26, 29, 30, 32, 33, 34, 37, 38, 39, 45, 46, 47, 48, 49, 56, 57],
    removed: [25, 46, 24, 38, 33, 17, 22, 49, 9],
  },
  {
    base: [
      0, 1, 2, 8, 9, 10, 16, 17, 18, 21, 22, 23, 24, 25, 26, 29, 30, 31, 33, 37, 38, 39, 45, 46, 47, 53, 54, 55,
      61, 62, 63,
    ],
    removed: [9, 22, 46, 62, 25, 1, 30, 38, 54, 10, 24, 26, 0, 23, 39],
  },
  {
    base: [
      1, 2, 9, 10, 14, 16, 17, 18, 21, 22, 24, 25, 26, 29, 30, 31, 37, 38, 39, 42, 43, 44, 45, 46, 50, 51, 52, 53,
      58, 59, 60, 61,
    ],
    removed: [52, 51, 38, 22, 10, 50, 53, 25, 60, 44, 59, 43, 30, 46, 17, 9],
  },
  {
    base: [1, 8, 9, 10, 16, 17, 18, 21, 22, 24, 25, 26, 29, 30, 31, 33, 34, 37, 38, 39, 45, 46, 47, 54, 55, 62],
    removed: [46, 25, 9, 30, 38, 17, 22, 1, 62, 33],
  },
  {
    base: [9, 10, 17, 18, 22, 24, 25, 26, 29, 30, 32, 33, 34, 37, 38, 39, 41, 42, 45, 46, 47, 53, 54, 55],
    removed: [46, 33, 17, 30, 54, 18, 47, 38],
  },
  {
    base: [
      1, 2, 8, 9, 10, 16, 17, 18, 21, 22, 23, 24, 25, 26, 29, 30, 31, 37, 38, 39, 42, 43, 44, 45, 46, 47, 50, 51,
      52, 53, 58, 59, 60, 61,
    ],
    removed: [52, 51, 46, 22, 9, 53, 50, 30, 25, 38, 10, 59, 44, 60, 43, 17, 1, 16],
  },
  {
    base: [9, 10, 16, 17, 18, 21, 22, 24, 25, 26, 29, 30, 32, 33, 34, 37, 38, 39, 45, 46, 47, 48, 49, 56, 57],
    removed: [25, 46, 33, 38, 24, 9, 22, 49, 18],
  },
  {
    base: [
      2, 3, 10, 11, 12, 16, 17, 19, 20, 24, 25, 26, 30, 31, 32, 33, 37, 38, 39, 43, 44, 46, 47, 51, 52, 53, 60, 61,
    ],
    removed: [38, 25, 52, 11, 24, 39, 2, 51, 60, 20, 3, 16],
  },
  {
    base: [
      4, 5, 11, 12, 13, 20, 22, 23, 25, 26, 29, 30, 31, 32, 33, 34, 37, 38, 40, 41, 43, 50, 51, 52, 58, 59, 60,
    ],
    removed: [51, 12, 30, 33, 4, 59, 23, 32, 34, 37, 5],
  },
  {
    base: [
      0, 1, 2, 8, 9, 10, 16, 17, 18, 21, 22, 23, 24, 25, 26, 29, 30, 31, 37, 38, 39, 43, 44, 45, 46, 47, 50, 51,
      52, 59, 60,
    ],
    removed: [51, 1, 46, 22, 25, 52, 30, 38, 17, 9, 43, 59, 0, 2, 16],
  },
  {
    base: [
      1, 8, 9, 10, 13, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 26, 29, 30, 31, 32, 33, 34, 37, 38, 39, 46, 51,
    ],
    removed: [38, 25, 9, 14, 22, 30, 33, 24, 10, 8, 46],
  },
  {
    base: [
      0, 1, 2, 8, 9, 10, 16, 17, 18, 21, 22, 23, 24, 25, 26, 29, 30, 31, 37, 38, 39, 42, 43, 44, 45, 46, 47, 50,
      51, 52, 53, 58, 59, 60, 61,
    ],
    removed: [30, 52, 51, 25, 38, 1, 50, 53, 22, 9, 17, 39, 60, 44, 59, 43, 46, 0, 2],
  },
  {
    base: [9, 10, 17, 18, 22, 24, 25, 26, 29, 30, 32, 33, 34, 37, 38, 39, 41, 42, 45, 46, 47, 53, 54, 55],
    removed: [46, 33, 17, 30, 54, 18, 47, 38],
  },
  {
    base: [
      1, 8, 9, 10, 16, 17, 18, 21, 22, 23, 24, 25, 26, 29, 30, 31, 32, 33, 34, 37, 38, 39, 45, 46, 47, 51, 52, 59,
      60,
    ],
    removed: [25, 38, 9, 30, 24, 46, 22, 33, 17, 10, 8, 26, 29],
  },
  {
    base: [9, 16, 17, 18, 21, 22, 23, 25, 26, 29, 30, 31, 32, 33, 34, 37, 38, 39, 40, 41, 42, 45, 46, 47, 53, 54],
    removed: [46, 17, 22, 41, 30, 38, 33, 45, 18, 16],
  },
  {
    base: [
      1, 2, 8, 9, 10, 16, 17, 18, 21, 22, 23, 24, 25, 26, 29, 30, 31, 37, 38, 39, 42, 43, 44, 45, 46, 47, 50, 51,
      52, 53, 58, 59, 60, 61,
    ],
    removed: [52, 51, 46, 22, 9, 53, 30, 50, 25, 38, 60, 44, 59, 43, 17, 1, 16, 18],
  },
  {
    base: [9, 10, 17, 18, 22, 24, 25, 26, 29, 30, 32, 33, 34, 37, 38, 39, 41, 42, 45, 46, 47, 53, 54, 55],
    removed: [46, 33, 17, 30, 54, 18, 47, 38],
  },
  {
    base: [
      1, 2, 8, 9, 10, 16, 17, 18, 21, 22, 23, 24, 25, 26, 29, 30, 31, 33, 34, 37, 38, 39, 45, 46, 47, 48, 49, 50,
      51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63,
    ],
    removed: [9, 22, 62, 57, 46, 60, 25, 10, 30, 58, 54, 38, 52, 49, 59, 61, 50, 53, 51, 17, 1, 24, 23, 56, 47],
  },
  {
    base: [
      1, 2, 8, 9, 10, 13, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 26, 29, 30, 31, 32, 33, 34, 37, 38, 39, 42, 43,
      44, 45, 50, 51, 52, 53, 58, 59, 60, 61,
    ],
    removed: [52, 51, 25, 9, 38, 14, 10, 24, 53, 22, 50, 30, 33, 60, 44, 59, 43, 17, 1, 15, 34, 39],
  },
];
// Each yield of the existing planner is one full 1/120 s world step.
// Keep the original iterator so starting midway resumes the exact trial,
// including Cannon's constraint state and the order of contact equations.
export function calibration(checks, variant) {
  const iterator = checks.plan(variant);
  let current;
  return {
    frames: 0,
    get ready() {
      return !!current?.done;
    },
    advance(until, limit = Infinity) {
      while (!this.ready && this.frames < limit) {
        current = iterator.next();
        this.frames++;
        if (performance.now() >= until) break;
      }
      return this.ready ? current.value : null;
    },
  };
}

export function balance(C, { world, robot, posts, torso, contestTorsos }) {
  const V = (x, y, z) => new C.Vec3(x, y, z);
  // Cross-section of the actual collision solid, at the plane of the support tops.
  // It is deliberately independent of the set of surviving support cells.
  function hull2(points) {
    const a = points.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    const u = [];
    for (const p of a) if (!u.length || Math.hypot(p[0] - u.at(-1)[0], p[1] - u.at(-1)[1]) > 1e-5) u.push(p);
    if (u.length < 3) return [];
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lower = [],
      upper = [];
    for (const p of u) {
      while (lower.length > 1 && cross(lower.at(-2), lower.at(-1), p) <= 1e-8) lower.pop();
      lower.push(p);
    }
    for (const p of u.slice().reverse()) {
      while (upper.length > 1 && cross(upper.at(-2), upper.at(-1), p) <= 1e-8) upper.pop();
      upper.push(p);
    }
    return lower.slice(0, -1).concat(upper.slice(0, -1));
  }
  function sectionPolygon(r, k = 0) {
    const b = r.b,
      shape = b.shapes[k];
    let vertices = [],
      faces = [];
    if (shape instanceof C.Box) {
      const e = shape.halfExtents;
      vertices = [
        V(-e.x, -e.y, -e.z),
        V(e.x, -e.y, -e.z),
        V(e.x, -e.y, e.z),
        V(-e.x, -e.y, e.z),
        V(-e.x, e.y, -e.z),
        V(e.x, e.y, -e.z),
        V(e.x, e.y, e.z),
        V(-e.x, e.y, e.z),
      ];
      faces = [
        [0, 1, 2, 3],
        [4, 5, 6, 7],
        [0, 1, 5, 4],
        [1, 2, 6, 5],
        [2, 3, 7, 6],
        [3, 0, 4, 7],
      ];
    } else if (shape.vertices && shape.faces) {
      vertices = shape.vertices;
      faces = shape.faces;
    } else return [];
    const vs = vertices.map((v) => {
      const local = b.shapeOrientations[k].vmult(v);
      local.vadd(b.shapeOffsets[k], local);
      const p = b.quaternion.vmult(local);
      p.vadd(b.position, p);
      return p;
    });
    const low = Math.min(...vs.map((p) => p.y)),
      high = Math.max(...vs.map((p) => p.y));
    if (low > TOP + 0.065 || high < TOP - 0.065) return [];
    const y = Math.min(high, Math.max(low, TOP + 0.018)),
      pts = [];
    for (const face of faces)
      for (let k = 0; k < face.length; k++) {
        const p = vs[face[k]],
          q = vs[face[(k + 1) % face.length]];
        if (Math.abs(p.y - y) < 1e-5) pts.push([p.x, p.z]);
        if ((p.y - y) * (q.y - y) < 0) {
          const t = (y - p.y) / (q.y - p.y);
          pts.push([p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t]);
        }
      }
    return hull2(pts);
  }
  function sections(r) {
    if (r.deckPost !== undefined) return r.released ? [] : [sectionPolygon(r, 0)].filter((p) => p.length >= 3);
    return r.b.shapes.map((_, k) => sectionPolygon(r, k)).filter((p) => p.length >= 3);
  }
  function clipAxis(poly, axis, limit, sign) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length],
        da = (a[axis] - limit) * sign,
        db = (b[axis] - limit) * sign;
      if (da >= 0) out.push(a);
      if (da >= 0 !== db >= 0) {
        const t = da / (da - db);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    return out;
  }
  function overlapArea(poly, p) {
    let a = poly;
    for (const [axis, l, s] of [
      [0, p.x - 0.305, 1],
      [0, p.x + 0.305, -1],
      [1, p.z - 0.305, 1],
      [1, p.z + 0.305, -1],
    ]) {
      if (!a.length) return 0;
      a = clipAxis(a, axis, l, s);
    }
    let sum = 0;
    for (let i = 0; i < a.length; i++) {
      const q = a[i],
        r = a[(i + 1) % a.length];
      sum += q[0] * r[1] - q[1] * r[0];
    }
    return Math.abs(sum) * 0.5;
  }
  function supportData() {
    const polygons = robot.flatMap(sections),
      out = new Map(
        posts.map((p) => [
          p.i,
          { area: polygons.reduce((s, q) => s + overlapArea(q, p), 0), force: 0, contact: false },
        ]),
      );
    const byBody = new Map(posts.map((p) => [p.b, p])),
      rb = new Set(robot.map((r) => r.b));
    for (const e of world.contacts) {
      let p = byBody.get(e.bi),
        other = e.bj,
        offset = e.ri;
      if (!p) {
        p = byBody.get(e.bj);
        other = e.bi;
        offset = e.rj;
      }
      if (!p || !rb.has(other) || p.gone) continue;
      if (Math.abs(e.ni.y) < 0.5 || Math.abs(p.b.position.y + offset.y - TOP) > 0.1) continue;
      const d = out.get(p.i);
      d.contact = true;
      d.force += Math.max(0, e.multiplier || 0);
    }
    return out;
  }
  function snapshotPhysics() {
    return robot.map((r) => ({
      b: r.b,
      p: r.b.position.clone(),
      q: r.b.quaternion.clone(),
      v: r.b.velocity.clone(),
      a: r.b.angularVelocity.clone(),
    }));
  }
  function resetTrial(states) {
    for (const { b, p, q, v, a } of states) {
      b.position.copy(p);
      b.previousPosition.copy(p);
      b.interpolatedPosition.copy(p);
      b.quaternion.copy(q);
      b.previousQuaternion.copy(q);
      b.interpolatedQuaternion.copy(q);
      b.velocity.copy(v);
      b.angularVelocity.copy(a);
      b.force.setZero();
      b.torque.setZero();
      b.vlambda.setZero();
      b.wlambda.setZero();
      b.aabbNeedsUpdate = true;
      b.updateInertiaWorld(true);
    }
    world.broadphase.dirty = true;
  }
  function* trialSupports(keep, states, frames = 150) {
    resetTrial(states);
    for (const p of posts) {
      p.b.collisionFilterMask = keep.has(p.i) ? -1 : 0;
      p.b.aabbNeedsUpdate = true;
    }
    world.broadphase.dirty = true;
    let ok = true,
      ref = states.find((s) => s.b === torso.b),
      up0 = ref.q.vmult(V(0, 1, 0)),
      refs = contestTorsos.map((r) => states.find((s) => s.b === r.b));
    for (let k = 0; k < frames; k++) {
      world.step(1 / 120);
      yield;
      if (k % 10 === 9) {
        const up = torso.b.quaternion.vmult(V(0, 1, 0));
        if (
          refs.some(
            (s) =>
              s.b.position.y < s.p.y - 0.18 ||
              s.b.quaternion.vmult(V(0, 1, 0)).dot(s.q.vmult(V(0, 1, 0))) < Math.cos(0.17),
          ) ||
          !Number.isFinite(torso.b.position.y) ||
          torso.b.position.y < ref.p.y - 0.18 ||
          up.dot(up0) < Math.cos(0.17) ||
          Math.hypot(torso.b.position.x - ref.p.x, torso.b.position.z - ref.p.z) > 0.19
        ) {
          ok = false;
          break;
        }
      }
    }
    if (ok) {
      ok =
        robot.every((r) => r.b.velocity.length() < 0.13 && r.b.angularVelocity.length() < 0.17) &&
        torso.b.position.y > ref.p.y - 0.12;
    }
    for (const p of posts) p.b.collisionFilterMask = -1;
    resetTrial(states);
    return ok;
  }
  function redundancyScore(i, keep, polygons) {
    const p = posts[i];
    let score = 0;
    for (const poly of polygons) {
      if (overlapArea(poly, p) < 0.0008) continue;
      const ns = [...keep].filter((j) => j !== i && overlapArea(poly, posts[j]) > 0.0008);
      const hull = hull2(ns.map((j) => [posts[j].x, posts[j].z]));
      if (
        hull.length >= 3 &&
        hull.every((a, k) => {
          const b = hull[(k + 1) % hull.length];
          return (b[0] - a[0]) * (p.z - a[1]) - (b[1] - a[1]) * (p.x - a[0]) >= -0.0001;
        })
      )
        score += 100;
      score += ns.filter((j) => Math.hypot(posts[j].x - p.x, posts[j].z - p.z) < PITCH * 1.45).length * 5;
    }
    return score;
  }

  function* plan(variant) {
    for (let k = 0; k < 220; k++) {
      world.step(1 / 120);
      yield;
    }
    const data = supportData(),
      states = snapshotPhysics();
    const exact = new Set([...data].filter(([i, d]) => d.area > 0.0008 || d.contact).map(([i]) => i));
    const p = { states, data, keep: exact, base: exact.size, removed: [], attempts: 0 };
    const hint = hints[variant];
    if (hint && hint.base.length === exact.size && hint.base.every((i) => exact.has(i))) {
      const candidate = new Set(hint.base.filter((i) => !hint.removed.includes(i)));
      if (yield* trialSupports(candidate, states, 420)) {
        return { keep: candidate, removed: hint.removed, base: p.base };
      }
    }
    if (!(yield* trialSupports(p.keep, p.states, 180))) {
      const expanded = new Set(p.keep);
      for (const r of robot) {
        r.b.updateAABB();
        const a = r.b.aabb;
        if (a.lowerBound.y > TOP + 0.075 || a.upperBound.y < TOP - 0.04) continue;
        for (const q of posts)
          if (
            a.upperBound.x > q.x - 0.29 &&
            a.lowerBound.x < q.x + 0.29 &&
            a.upperBound.z > q.z - 0.29 &&
            a.lowerBound.z < q.z + 0.29
          )
            expanded.add(q.i);
      }
      p.keep = expanded;
      if (!(yield* trialSupports(p.keep, p.states, 180))) {
        p.keep = new Set(posts.map((x) => x.i));
        return p;
      }
    }
    p.base = p.keep.size;
    p.floor = Math.min(p.base, Math.max(12, Math.min(16, Math.round(p.base * 0.84))));
    p.polygons = robot.flatMap(sections);
    p.rejected = new Set();

    while (p.keep.size > p.floor && p.attempts < Math.max(24, p.base * 2)) {
      const candidates = [...p.keep]
        .filter((i) => !p.rejected.has(i))
        .sort(
          (a, b) =>
            redundancyScore(b, p.keep, p.polygons) - redundancyScore(a, p.keep, p.polygons) ||
            p.data.get(a).force - p.data.get(b).force ||
            a - b,
        );

      if (!candidates.length) break;
      const i = candidates[0];
      p.attempts++;
      const candidate = new Set(p.keep);
      candidate.delete(i);
      if (yield* trialSupports(candidate, p.states, 240)) {
        p.keep = candidate;
        p.removed.push(i);
        p.rejected.clear();
      } else p.rejected.add(i);
    }
    while (!(yield* trialSupports(p.keep, p.states, 420))) {
      if (!p.removed.length) {
        p.keep = new Set(posts.map((x) => x.i));
        break;
      }
      p.keep.add(p.removed.pop());
    }
    return p;
  }
  return { plan, sections, supportData, hull2 };
}
