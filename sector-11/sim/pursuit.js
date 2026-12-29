import { DT, LEVELS, STATUE, REACH, angle, clamp, distance, enemySpeed, facing, horizontal, randomStream } from './tuning.js';
import { copyPosition } from './space.js';
import { clearGesture, separated } from './bodies.js';
import { createVision } from './vision.js';
import { searcher } from './search.js';
import { tactics, routeCost } from './tactics.js';

const steers = [0, 0.32, -0.32, 0.64, -0.64, 1.03, -1.03, 1.4, -1.4];
export function placeHunters(map, space) {
  if (map.hunters.length !== 3) throw Error('The cathedral requires all three garden statues');
  return map.hunters.map((start, id) => space.ground({
    pose: 0, expression: id, yaw: 0, ...start, id, frozen: false, visible: false,
    speed: 0, role: 'chase', mode: 'patrol',
  }, STATUE));
}

export function pursuit(map, s, space, nav, machine, geometry, emit, finish) {
  const { hunters, player } = s, level = LEVELS[s.level];
  const vision = createVision(space, geometry);
  const minds = hunters.map(h => ({
    job: searcher(nav), reserve: new Float32Array(nav.count), pending: false, route: [], at: 0,
    revision: -1, next: 0, planned: null, stuck: 0, stepLeft: 0,
    side: h.id === 1 ? 1 : -1, roleAt: -1, until: -1, lureUntil: -1, wait: 0, force: 0,
    hidden: 0, change: false, random: randomStream(s.seed ^ Math.imul(h.id + 1, 0x3264fde3)),
  }));
  const team = tactics(map, s, space, nav, minds);
  const proposal = {}, sample = {};

  function attach(h, m, route) {
    for (let i = Math.min(10, route.length - 1); i >= 0; i--) {
      if (distance(h, route[i]) > 1.05 || !space.clear(h, route[i], STATUE)) continue;
      m.route = route;
      m.at = i;
      return true;
    }
    return false;
  }
  function tryDoor(h, m) {
    for (let j = m.at; j < Math.min(m.route.length, m.at + 6); j++) {
      const node = m.route[j];
      if (!nav.doors[node.id] || distance(h, node) > 1.2) continue;
      for (const d of s.doors) {
        if (d.locked || Math.abs(d.target) > 1 || Math.abs(d.y - h.y) > 1) continue;
        const o = machine.body(d);
        if (horizontal(o, node) > d.w * 0.5 + STATUE.r + 0.1 || horizontal(h, o) > d.w + 0.3) continue;
        machine.request(d, h);
        return;
      }
    }
  }
  function waypoint(h, m, camera) {
    const leaf = machine.yielding(h);
    if (leaf) {
      // Approach the end of the swinging leaf from the hinge side.
      // This is only a steering target. advance() still checks motion,
      // pose, the actual door, the other two bodies and every sightline.
      m.pending = false;
      m.route.length = 0;
      m.at = m.next = 0;
      const u = -STATUE.r - 0.22, v = -Math.sign(leaf.target) * (leaf.w + STATUE.r + 0.32);
      const a = Math.cos(leaf.rot || 0), b = Math.sin(leaf.rot || 0);
      return { x:leaf.x + a*u + b*v, y:h.y, z:leaf.z - b*u + a*v };
    }
    const goal = m.goal;
    if (h.mode === 'wait' || !goal) return null;
    const gap = distance(h, goal);
    if (h.mode === 'hunt' && gap < 5.5 &&
        (space.clear(h, goal, STATUE) || (gap < 1.45 && Math.abs(h.y - goal.y) < 0.4 && clearCatch(h, goal)))) {
      m.pending = false;
      m.route = [];
      m.next = 0;
      return goal;
    }
    if (gap < 0.15) return null;
    const stale = nav.revision !== m.revision;
    const changed = !m.planned || distance(m.planned, goal) > 0.7;
    if (stale || (!m.pending && s.time >= m.next && (changed || m.at >= m.route.length || m.stuck > 0.2))) {
      const start = nav.cell(h), target = nav.cell(goal, true);
      m.job.begin(start, target, routeCost(m, h, s, nav, minds, camera), h.role === 'chase' ? 1.12 : 1.2);
      m.pending = true;
      m.planned = goal;
      m.revision = nav.revision;
      m.next = s.time + (h.role === 'chase' ? 0.32 : 0.52);
    }
    if (m.pending) {
      const complete = m.job.advance(384);
      if (complete || m.at >= m.route.length) {
        const route = m.job.route(true);
        if (!attach(h, m, route) && complete) m.next = s.time + 0.15;
        m.pending = !complete;
      }
    }
    while (m.at < m.route.length && distance(h, m.route[m.at]) < 0.032) m.at++;
    if (m.at >= m.route.length) return null;
    tryDoor(h, m);
    // Revalidate every shortcut, including doors moving during a search.
    for (let k = Math.min(m.at + 6, m.route.length - 1); k > m.at; k--) {
      const q = m.route[k];
      if (distance(h, q) <= 1.58 && space.clear(h, q, STATUE)) {
        m.at = k;
        break;
      }
    }
    return m.route[m.at];
  }
  function clearCatch(a, b) {
    const start = { x: a.x, y: a.y + 1.22, z: a.z };
    const end = { x: b.x, y: b.y + 1.22, z: b.z };
    if (space.hit(start, end, true)) return false;
    start.y -= 0.88;
    end.y -= 0.88;
    return !space.hit(start, end, true);
  }
  function legal(v, h) {
    if (!clearGesture(space, v)) return false;
    for (const other of hunters) if (other !== h && !separated(v, other)) return false;
    return true;
  }
  function setPose(to, from) {
    to.pose = from.pose;
    to.expression = from.expression;
    to.yaw = from.yaw;
  }
  function stop(h, m) {
    const audible = !h.frozen && h.speed > 0 && distance(h, player) < 14;
    h.visible = h.frozen = true;
    // A handoff can change the intended role during a sighting. Retire
    // the previous moving order until a fresh one is issued on release.
    h.mode = 'observed';
    h.speed = 0;
    m.change = true;
    m.hidden = 0;
    m.stuck = 0;
    m.next = 0;
    m.pending = false;
    if (audible) emit('freeze', h);
  }
  function inspect(h, m) {
    if (vision.visible(h)) stop(h, m);
    else {
      h.visible = false;
      // A brief exit hysteresis only delays movement, never the freeze.
      // It suppresses repeated impacts from the same narrow baluster.
      // EASY adds nine invisible ticks to complete the turn on touch.
      if (h.frozen && ++m.hidden >= level.releaseTicks) h.frozen = false;
    }
  }
  function gesture(h, m, v, target) {
    const look = h.mode === 'hunt' ? m.last : target;
    const turn = angle(facing(h, look) - h.yaw);
    v.yaw = angle(h.yaw + clamp(turn, -12 * DT, 12 * DT));
    v.pose = h.pose;
    v.expression = h.expression;
    if (m.change) {
      v.pose = (h.pose + 1 + Math.floor(m.random() * 3)) % 4;
      v.expression = (h.expression + 1 + Math.floor(m.random() * 3)) % 4;
    }
    if (!legal(v, h)) {
      v.pose = 0; // Fold the hands in a tight passage.
      if (!legal(v, h)) return false;
    }
    // In 01 the gesture was changed on first sight. Here the old and new
    // silhouettes both have to be hidden at the instant of the change.
    if (h.pose !== v.pose || h.expression !== v.expression) {
      copyPosition(sample, h);
      setPose(sample, v);
      if (!legal(sample, h) || vision.visible(sample) || vision.visible(v)) {
        setPose(v, h);
        if (!legal(v, h)) return false;
      }
    }
    return true;
  }
  function entersView(h, v) {
    // A candidate can emerge around a post or into the edge of the screen.
    // Stop on the very first visible fraction of this tick. Do not show a
    // further sliding step or snap back to a previously hidden position.
    let lo = 0, hi = 1;
    const turn = angle(v.yaw - h.yaw);
    function between(t) {
      const x = h.x + (v.x - h.x) * t, z = h.z + (v.z - h.z) * t;
      if (!space.support(h, x, z, STATUE.r, sample)) return false;
      sample.yaw = h.yaw + turn * t;
      sample.pose = v.pose;
      sample.expression = v.expression;
      return true;
    }
    if (!between(0.5)) return null;
    if (vision.visible(sample)) hi = 0.5;
    else if (vision.visible(v)) lo = 0.5;
    else return false;
    for (let i = 0; i < 9; i++) {
      const t = (lo + hi) / 2;
      if (!between(t)) return null;
      if (vision.visible(sample)) hi = t;
      else lo = t;
    }
    if (!between(hi) || space.collision(sample.x, sample.y, sample.z, STATUE)) return null;
    copyPosition(v, sample);
    setPose(v, sample);
    return true;
  }
  function advance(h, m, target, stride) {
    if (!target) return false;
    const a = facing(h, target), gap = horizontal(h, target);
    if (gap < 1e-5) return false;
    for (const bias of steers) {
      const yaw = a + bias * m.side;
      let length = Math.min(gap, stride);
      const dx = Math.sin(yaw), dz = -Math.cos(yaw);
      if (!space.probe(h, dx * length, dz * length, STATUE, proposal)) continue;
      const amount = distance(h, proposal);
      if (amount > stride + 1e-7) {
        length *= stride / amount;
        if (!space.probe(h, dx * length, dz * length, STATUE, proposal)) continue;
        // Entering or leaving a slope partway through a stride is not a
        // linear rescale. Bound travel along the real support in 3-D.
        if (distance(h, proposal) > stride + 1e-7) {
          let lo = 0, hi = length;
          for (let i = 0; i < 8; i++) {
            const t = (lo + hi) / 2;
            if (space.probe(h, dx * t, dz * t, STATUE, proposal) && distance(h, proposal) <= stride)
              lo = t;
            else hi = t;
          }
          if (lo < 0.001 || !space.probe(h, dx * lo, dz * lo, STATUE, proposal)) continue;
        }
      }
      if (distance(proposal, target) >= distance(h, target) - 1e-6 || !gesture(h, m, proposal, target)) continue;
      const shown = entersView(h, proposal);
      if (shown === null || distance(h, proposal) > stride + 1e-6 || !legal(proposal, h)) continue;
      m.change = false;
      const moved = distance(h, proposal);
      copyPosition(h, proposal);
      setPose(h, proposal);
      space.describe(h);
      h.speed = moved / DT;
      if (shown) stop(h, m);
      else {
        m.stepLeft -= moved;
        if (m.stepLeft < 0) {
          m.stepLeft += 0.9;
          emit('stoneFoot', h);
        }
      }
      return true;
    }
    return false;
  }
  function tick(camera, aspect) {
    vision.setCamera(camera, aspect, machine.opticalRevision);
    let awakened = false;
    for (const h of hunters) {
      if (distance(h, player) < REACH.contact && clearCatch(h, player)) {
        // Contact is lethal before any hunter can step. Use this frame's
        // sightline so the end screen never implies a watched body moved.
        s.touched = vision.visible(h);
        return finish('caught', h);
      }
      const wasFrozen = h.frozen;
      inspect(h, minds[h.id]);
      if (wasFrozen && !h.frozen) awakened = true;
    }
    team.update(awakened);
    const snapshot = { ...camera, aspect };
    for (const h of hunters) {
      if (h.frozen) continue;
      const m = minds[h.id], target = waypoint(h, m, snapshot);
      const speed = h.mode === 'patrol' ? level.near : enemySpeed(distance(h, player), level);
      if (!advance(h, m, target, DT * speed)) {
        h.speed = 0;
        if (h.mode !== 'wait' && !m.pending && (m.stuck += DT) > 0.46) {
          m.stuck = 0;
          m.route = [];
          m.next = 0;
          m.returnAt = 0;
        }
        continue;
      }
      m.stuck = 0;
      if (!h.frozen && distance(h, player) < REACH.attack && clearCatch(h, player)) return finish('caught', h);
    }
  }
  return { tick, noise: team.noise };
}
