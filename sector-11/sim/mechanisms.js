import { DT, MECHANISM as M, clamp, smooth, horizontal } from './tuning.js';
import { doorShape, gateShape, grilleShapes, fitGrille } from './shapes.js';
import { obstructs } from './bodies.js';

const fraction = door => Math.abs(door.angle) >= 1.3;
function duration(gate) {
  if (gate.lock === 'altar') return M.altar;
  if (gate.lock === 'dial') return M.seal;
  return M.lever;
}

export function mechanisms(map, state, space, nav, emit) {
  const { dynamic } = space;
  const bodies = new Map(), bars = new Map(), pressure = new WeakMap();
  let revision = false, opticalRevision = 0;
  state.doors = (map.doors || []).map(d => ({
    ...d, angle: d.angle || 0, target: d.angle || 0, locked: !!d.lock,
    velocity: 0, last: -Infinity, by: null, stalled: 0,
  }));
  state.gates = (map.gates || []).map(g => ({
    ...g, progress: 0, elapsed: 0, since: Infinity, nextHint: 0, moving: false,
  }));
  function register(device, o) {
    bodies.set(device, o);
    dynamic.push(o);
  }
  for (const door of state.doors) register(door, doorShape(door));
  for (const gate of state.gates) {
    const o = gateShape(gate);
    register(gate, o);
    const rods = grilleShapes(gate);
    if (rods.length) {
      const screen = fitGrille({ solid: false, opaque: true, members: rods }, o);
      bars.set(gate, screen);
      dynamic.push(screen);
    }
  }
  nav.refresh(state.doors, state.gates);

  function start(gate) {
    if (gate.since !== Infinity) return;
    gate.since = state.time + (gate.delay ?? (gate.lock === 'dial' ? 1.7 : 0));
  }
  function activate(lock) {
    for (const gate of state.gates) if (gate.lock === lock) start(gate);
    for (const door of state.doors) {
      if (door.lock !== lock || !door.locked) continue;
      door.locked = false;
      revision = true;
    }
  }
  function swing(door, goal, by) {
    if (goal === door.target) return;
    door.target = goal;
    door.by = by;
    door.last = state.time;
    door.stalled = 0;
    emit('door', {
      id: door.id, x: door.x, y: door.y + 1, z: door.z, by,
      action: !goal ? 'close' : Math.abs(goal) < 1 ? 'peek' : 'open',
    });
  }
  function request(door, actor, action = 'use') {
    const hunter = actor !== state.player;
    if (hunter && (actor.frozen || door.locked || Math.abs(door.target) > 1 ||
                   state.time - door.last < 0.78)) return;
    if (!hunter && state.time - door.last < 0.14) return;
    if (door.locked) {
      if (state.key && door.lock === 'key') {
        door.locked = false;
        revision = true;
        emit('unlock', door);
      } else {
        const text = door.lock === 'key' ? '古い鍵が必要だ' : '鎖が張られている';
        emit('locked', { ...door, text });
        return;
      }
    }
    const rot = door.rot || 0;
    const side = Math.sin(rot) * (actor.x - door.x) + Math.cos(rot) * (actor.z - door.z);
    let sign = side < 0 ? -1 : 1;
    if (action === 'pull') sign *= -1;
    else if (door.target) sign = Math.sign(door.target);
    const open = Math.abs(door.target) > 1;
    const goal = action === 'peek' ? M.crack * sign : open ? 0 : M.swing * sign;
    swing(door, goal, hunter ? 'hunter' : 'player');
  }
  function blocked(o) {
    if (obstructs(o, state.player)) return state.player;
    for (const h of state.hunters) if (obstructs(o, h)) return h;
    return null;
  }
  function hinge(door) {
    const diff = door.target - door.angle;
    if (!diff) return;
    const high = M.speed * (door.by === 'hunter' ? 0.77 : door.by === 'wind' ? 1.2 : 1);
    const goal = Math.sign(diff) * Math.min(high, Math.sqrt(2 * M.acceleration * Math.abs(diff)));
    door.velocity += clamp(goal - door.velocity, -M.acceleration * DT, M.acceleration * DT);
    const change = door.velocity * DT;
    const angle = change * diff > 0 && Math.abs(change) >= Math.abs(diff) ?
      door.target : clamp(door.angle + change, -M.swing, M.swing);
    const o = bodies.get(door);
    doorShape(door, angle, o);
    const occupant = blocked(o);
    if (occupant) {
      doorShape(door, door.angle, o);
      door.velocity = 0;
      door.stalled += DT;
      if (occupant !== state.player && Math.abs(door.target) > 1 && door.stalled >= M.jam) {
        // Store only the physical contact. The AI can take a normal step
        // away from the hinge after the player loses sight of the statue.
        let q = pressure.get(occupant);
        if (!q) pressure.set(occupant, q = {});
        q.door = door;
        q.sign = Math.sign(door.target);
        q.until = state.time + M.yieldTime;
      }
      // A breeze cannot trap someone in a jamb. A hunter can retry from
      // the other side after a blocked pull, but cannot push a statue.
      if (door.stalled > 0.75 && door.target === 0 && door.by !== 'player')
        swing(door, Math.sign(door.angle) * M.swing, door.by);
      return;
    }
    door.stalled = 0;
    const old = fraction(door);
    door.angle = angle;
    opticalRevision++;
    if (old !== fraction(door)) revision = true;
    if (angle === door.target) {
      door.velocity = 0;
      if (!angle) emit('slam', door);
      if (angle) revision = true;
    }
  }
  function slide(gate) {
    if (gate.since > state.time || gate.progress === 1) return;
    const seconds = gate.duration || duration(gate);
    const next = smooth(Math.min(1, (gate.elapsed + DT) / seconds));
    const o = gateShape(gate, next, bodies.get(gate));
    const occupant = blocked(o);
    if (occupant) {
      gateShape(gate, gate.progress, o);
      if (occupant === state.player && state.time >= gate.nextHint) {
        gate.nextHint = state.time + 4;
        emit('hint', { text: '石扉から離れる' });
      }
      return;
    }
    if (!gate.moving) {
      gate.moving = true;
      emit('gate', gate);
    }
    if (Math.floor(next * 8) !== Math.floor(gate.progress * 8)) revision = true;
    gate.elapsed += DT;
    gate.progress = next;
    opticalRevision++;
    gate.moving = next !== 1;
    const screen = bars.get(gate);
    if (screen) fitGrille(screen, o);
  }
  function wind() {
    let chosen = null, best = Infinity;
    for (const door of state.doors) {
      if (Math.abs(door.angle) < 1.4 || state.time - door.last < 6) continue;
      const d = horizontal(door, state.player);
      if (d < 3.5 || d > 13 || Math.abs(door.y - state.player.y) > 2 || d > best) continue;
      if (state.hunters.some(h => Math.abs(door.y - h.y) < 2 && horizontal(door, h) < door.w + 1)) continue;
      best = d;
      chosen = door;
    }
    if (chosen) swing(chosen, 0, 'wind');
  }
  function tick() {
    for (const d of state.doors) hinge(d);
    for (const g of state.gates) slide(g);
    if (revision) {
      nav.refresh(state.doors, state.gates);
      revision = false;
    }
  }
  function yielding(h) {
    const q = pressure.get(h);
    if (!q) return null;
    if (state.time > q.until || q.door.target * q.sign < 1 || q.door.angle === q.door.target) {
      pressure.delete(h);
      return null;
    }
    return q.door;
  }
  return { request, activate, tick, wind, yielding, body: device => bodies.get(device),
    get opticalRevision() { return opticalRevision; },
  };
}
