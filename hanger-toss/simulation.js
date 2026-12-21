import { STEP, G, flightModel } from './flight.js?v=20261220';
import { hookTests } from './hook.js?v=20261220';
import { HOOK, rack, hanger, hookPoints } from './rig.js?v=20261220';
import { STAGE_SPEC } from './stages.js?v=20261220';

export const LIMIT = 5,
  DELAY = 260;
export function createSimulation(CANNON, emit = () => {}) {
  const START = { x: 0, y: 1.12, z: -1.12 };
  let level = 1;
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -G, 0), allowSleep: false });
  world.solver.iterations = 20;
  world.solver.tolerance = 0.0001;
  world.defaultContactMaterial.friction = 0.2;
  world.defaultContactMaterial.restitution = 0.15;
  const floorMat = new CANNON.Material('floor');

  // Large room bodies have very loose bounding spheres. Test their AABBs
  // before walking the compound hanger's 48 shapes.
  world.broadphase.useBoundingBoxes = true;
  const ROD = { x: 0, y: 1.52, z: 0.82, half: 0.59, r: 0.013, vx: 0 };
  const {
    hookState,
    hookGeometry,
    hookClearlyBelowRod,
    swingPhase,
    HANG_ENTRY,
    HANG_CONTACT_GRACE,
    REST_VERIFY,
    SWING_HALVES,
  } = hookTests(CANNON, ROD, HOOK, hookPoints);
  let rackBodies = [],
    rodBody = null;
  const rackMat = new CANNON.Material('hanger rack'),
    hangerMat = new CANNON.Material('hanger');
  world.addContactMaterial(
    new CANNON.ContactMaterial(hangerMat, rackMat, {
      restitution: 0.12,
      friction: 0.42,
      contactEquationStiffness: 1e8,
      contactEquationRelaxation: 4,
    }),
  );
  world.addContactMaterial(new CANNON.ContactMaterial(hangerMat, floorMat, { restitution: 0.16, friction: 0.4 }));

  const racks = Array.from({ length: 3 }, () => rack(CANNON, rackMat));
  const placed = [],
    active = [],
    pool = [],
    floors = new Set();
  let target = 0,
    motionTime = 0,
    throws = 0,
    lastThrowAt = -Infinity,
    winner = null,
    tracked = null;
  let flight = flightModel(level, START, ROD, HOOK);
  let room = [];
  function activate(i) {
    target = i;
    const r = racks[i];
    rackBodies = r.bodies;
    rodBody = r.rod;
    Object.assign(ROD, { x: r.x, y: 1.52 + r.y, z: r.z, vx: 0 });
  }
  function reset() {
    for (const b of [...active]) release(b);
    placed.length = 0;
    target = motionTime = throws = 0;
    lastThrowAt = -Infinity;
    tracked = winner = null;
    const spec = STAGE_SPEC[level];
    for (const [i, r] of racks.entries()) {
      const [x, y, z] = spec.targets[i] || [0, 0, 0];
      Object.assign(r, { x, y, z, on: i < spec.targets.length });
      for (const [j, b] of r.bodies.entries()) {
        const p = r.base[j];
        b.type = level === 8 && i === 0 ? CANNON.Body.KINEMATIC : CANNON.Body.STATIC;
        b.position.set(p.x + x, p.y + y, p.z + z);
        b.previousPosition.copy(b.position);
        b.velocity.setZero();
        b.angularVelocity.setZero();
        b.aabbNeedsUpdate = true;
        b.updateMassProperties();
        if (r.on && !b.world) world.addBody(b);
        if (!r.on && b.world) world.removeBody(b);
      }
    }
    world.broadphase.dirty = true;
    activate(0);
  }
  function load(n, boxes = []) {
    if (!Object.hasOwn(STAGE_SPEC, n)) throw RangeError('level');
    level = n;
    [START.x, START.y, START.z] = STAGE_SPEC[level].start;
    for (const b of room) world.removeBody(b);
    for (const r of racks) for (const b of r.bodies) if (b.world) world.removeBody(b);
    floors.clear();
    room = boxes.map(({ x, y, z, w, h, d, floor }) => {
      const b = new CANNON.Body({ mass: 0, material: floorMat });
      b.addShape(new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)));
      b.position.set(x + w / 2, y + h / 2, z + d / 2);
      world.addBody(b);
      if (floor) floors.add(b);
      return b;
    });
    flight = flightModel(level, START, ROD, HOOK);
    reset();
  }
  function advance(b) {
    if (level !== 9 || target >= 2) {
      winner = b;
      emit('clear', b);
      return;
    }
    placed.push({ position: b.body.position.clone(), quaternion: b.body.quaternion.clone() });
    emit('rack', b);
    for (const other of [...active]) release(other);
    activate(target + 1);
    tracked = null;
  }
  function moveRack(dt) {
    if (level !== 8) return;
    const r = racks[0],
      next = 0.76 * Math.sin(((motionTime + dt) * Math.PI * 2) / 5.8),
      vx = (next - r.x) / dt;
    for (const body of r.bodies) body.velocity.set(vx, 0, 0);
    ROD.vx = vx;
    motionTime += dt;
  }
  function syncMovingRack() {
    if (level !== 8) return;
    const r = racks[0];
    r.x = r.rod.position.x;

    ROD.x = r.x;
  }

  function release(b) {
    world.removeBody(b.body);
    active.splice(active.indexOf(b), 1);
    b.body.removeEventListener('collide', b.onContact);
    pool.push(b.equipment);
  }
  function canThrow(now) {
    return !winner && now - lastThrowAt >= DELAY && (active.length < LIMIT || active.some((b) => b.failed));
  }
  function launch(power, heading, now) {
    if (
      !canThrow(now) ||
      !Number.isFinite(power) ||
      power < 12 ||
      !Number.isFinite(now) ||
      !Array.isArray(heading) ||
      heading.length !== 2 ||
      Math.abs(Math.hypot(...heading) - 1) > 1e-5 ||
      !heading.every(Number.isFinite)
    )
      return null;
    if (active.length >= LIMIT) release(active.find((b) => b.failed));
    const p = Math.min(230, Math.max(18, power));
    const equipment = pool.pop() || hanger(CANNON, hangerMat);
    const { body, clip } = equipment;
    const { hangerLaunchVelocity, oneTurnSpin } = flight;
    const yaw = Math.atan2(-heading[1], heading[0]);
    body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), yaw);
    body.position.set(START.x, START.y, START.z);
    const velocity = hangerLaunchVelocity(heading, p);
    const speed = velocity.speed;
    body.velocity.set(velocity.x, velocity.y, velocity.z);
    // One counterclockwise revolution about the hanger's own face normal.
    // The normal points toward the default camera; release upright, finish upright.
    const spin = oneTurnSpin(heading[1] * speed, STAGE_SPEC[level].spin);
    body.angularVelocity.set(Math.sin(yaw) * spin, 0, Math.cos(yaw) * spin);
    body.updateMassProperties();
    world.addBody(body);

    body.aabbNeedsUpdate = true;
    body.previousPosition.copy(body.position);
    body.previousQuaternion.copy(body.quaternion);
    body.force.setZero();
    body.torque.setZero();
    body.wakeUp();
    clip.reset();
    clip.capture(body, ROD.x);
    const b = {
      ...equipment,
      equipment,
      shot: ++throws,
      age: 0,
      power: p,
      heading,
      hold: 0,
      caught: false,
      detached: false,
      failed: false,
      failedAt: 0,
      hitFloor: false,
      lastHook: -Infinity,
      lastRack: -Infinity,
      lastSupport: -Infinity,
      closest: null,
      obstacle: false,
    };
    b.onContact = (e) => {
      const floor = floors.has(e.body),
        metal = e.body.material === rackMat;
      if (floor) b.hitFloor = true;
      else if (!metal) b.obstacle = true;
      const speed = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (speed > 0.37 && b.age - (b.lastSound ?? -1) > 0.052) {
        b.lastSound = b.age;
        emit(metal ? 'metal' : 'wood', b, speed);
      }
    };
    body.addEventListener('collide', b.onContact);
    active.push(b);
    lastThrowAt = now;
    emit('launch', b);
    return b;
  }
  const rackTouches = new Set(),
    rackSupports = new Set(),
    hookTouches = new Set(),
    snapshot = [];
  function updateHangers(dt) {
    rackTouches.clear();
    rackSupports.clear();
    hookTouches.clear();
    for (const c of world.contacts) {
      const firstUpper = c.bi === rodBody || (rackBodies.includes(c.bi) && c.bi.position.y > 0.5),
        secondUpper = c.bj === rodBody || (rackBodies.includes(c.bj) && c.bj.position.y > 0.5);
      if (!firstUpper && !secondUpper) continue;
      const body = firstUpper ? c.bj : c.bi,
        shape = firstUpper ? c.sj : c.si;
      const b = active.find((a) => a.body === body);
      if (!b) continue;
      rackTouches.add(body.id);
      if (b.hookShapes.has(shape)) hookTouches.add(body.id);
      if (c.ni && (firstUpper ? c.ni.y : -c.ni.y) > 0.08) rackSupports.add(body.id);
    }
    tracked = null;
    snapshot.length = 0;
    snapshot.push(...active);
    for (const b of snapshot) {
      b.clip.capture(b.body, ROD.x);
      b.age += dt;
      const p = b.body.position,
        g = hookState(b.body),
        dist = g.dist;
      if (!b.closest || dist < b.closest.dist) b.closest = g;
      if (hookTouches.has(b.body.id)) b.lastHook = b.age;
      if (rackTouches.has(b.body.id)) b.lastRack = b.age;
      if (rackSupports.has(b.body.id)) b.lastSupport = b.age;
      const close = dist < 0.19 && !b.hitFloor,
        geo = close
          ? hookGeometry(b.body, g)
          : { geometric: false, nearBar: false, nearPost: false, below: false, enclosed: false };
      const rackRecent = b.age - (b.lastRack ?? -Infinity) < 0.18,
        supportRecent = b.age - b.lastSupport < 0.2,
        hookRecent = b.age - b.lastHook <= HANG_CONTACT_GRACE;
      const core = dist <= HANG_ENTRY || (g.deep && dist <= HANG_ENTRY + 0.009);
      const touchingHook = close && (geo.nearBar || geo.nearPost) && (hookRecent || rackRecent);
      const seated = close && (geo.geometric || (geo.below && (core || g.deep) && rackRecent));
      const holding =
        close && (geo.geometric || (rackRecent && supportRecent && (geo.nearBar || geo.nearPost || dist < 0.13)));
      if (
        !b.caught &&
        !b.detached &&
        !b.hitFloor &&
        (seated || touchingHook || (close && core && rackRecent) || holding)
      ) {
        b.caught = true;
        b.hold = 0;
        b.swing = null;
        b.failed = false;
        b.failedAt = 0;

        b.clip.contact();
        emit('hook', b);
      }
      if (b.caught) {
        if (b.hitFloor || hookClearlyBelowRod(b.body)) {
          b.caught = false;
          b.hold = 0;
          b.swing = null;
          b.failed = true;
          b.failedAt = b.age;
          b.detached = true;

          emit('detach', b);
        } else {
          b.failed = false;
          b.failedAt = 0;
          if (holding || seated) b.hold += dt;
          const before = b.swing?.halves || 0;
          const verified = swingPhase(b, g, dt, { holding, seated });
          if ((b.swing?.halves || 0) > before) emit('swing', b);
          if (verified) {
            advance(b);
            return;
          }
          if (
            !tracked ||
            (b.swing?.halves || 0) * 2 + (b.swing?.rest || 0) >
              (tracked.swing?.halves || 0) * 2 + (tracked.swing?.rest || 0)
          )
            tracked = b;
        }
      }
      const out =
        p.y < -0.4 || Math.abs(p.x) > 4.2 || p.z > (level === 4 || level === 10 ? 7.8 : 5.4) || p.z < -3.2;
      if (out) {
        if (!b.failed) emit('miss', b);
        release(b);
        continue;
      }
      if (!b.caught) {
        if (b.hitFloor || p.y < 0.16 || b.age > 5) {
          if (!b.failed) {
            b.failed = true;
            b.failedAt = b.age;
            emit('miss', b);
          }
        }
        if (b.age > 6 || (b.failed && b.age - b.failedAt > 0.7)) release(b);
      }
    }
  }
  function step() {
    if (winner || (!active.length && level !== 8)) return;
    moveRack(STEP);
    world.step(STEP);
    syncMovingRack();
    updateHangers(STEP);
  }
  return {
    world,
    START,
    ROD,
    racks,
    active,
    placed,
    load,
    reset,
    canThrow,
    launch,
    step,
    hookState,
    REST_VERIFY,
    SWING_HALVES,
    get flight() {
      return flight;
    },
    get level() {
      return level;
    },
    get throws() {
      return throws;
    },
    get winner() {
      return winner;
    },
    get lastThrowAt() {
      return lastThrowAt;
    },
    get target() {
      return target;
    },
    get tracked() {
      return tracked;
    },
    get motionTime() {
      return motionTime;
    },
    get slots() {
      return pool.length + active.length;
    },
  };
}
