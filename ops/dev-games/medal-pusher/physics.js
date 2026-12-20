import {
  panels,
  R,
  T,
  MAX,
  BALL,
  TIME_STEP,
  pushPosition,
  rampEnd,
  pocket,
  exitAt,
  launch,
  railSeconds,
  cooldown,
  leftToStart,
} from './layout.js';
import { raffle } from './raffle.js';

// On a prism the same physical edge direction is also listed in reverse.
// SAT projects onto an unoriented line. v × w and (-v) × w give exactly
// opposite axes, the same interval overlap, and the same oriented normal.
// Keep the first one and only drop an exact negative, never a near-parallel
// edge. Leave every face, vertex, inertia and solver iteration unchanged.
function axes(shape) {
  const hull = shape.convexPolyhedronRepresentation || shape;
  if (hull.uniqueEdges)
    hull.uniqueEdges = hull.uniqueEdges.filter(
      (v, i, all) => !all.some((u, j) => j < i && u.x === -v.x && u.y === -v.y && u.z === -v.z),
    );
  return shape;
}

// A fresh world per play. Settlement, movement and awards do not depend on the
// camera, render cadence, audio clock, or whether animations have been reduced.
export function table(CANNON, emit = () => {}, random = Math.random) {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.81, 0), allowSleep: true });
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.broadphase.useBoundingBoxes = true;
  world.solver.iterations = 12;
  world.solver.tolerance = 0.002;
  const coinMat = new CANNON.Material('coin'),
    tableMat = new CANNON.Material('table'),
    pushMat = new CANNON.Material('push'),
    ballMat = new CANNON.Material('ball');
  world.addContactMaterial(new CANNON.ContactMaterial(ballMat, coinMat, { friction: 0.09, restitution: 0.12 }));
  world.addContactMaterial(new CANNON.ContactMaterial(ballMat, tableMat, { friction: 0.055, restitution: 0.16 }));
  world.addContactMaterial(new CANNON.ContactMaterial(ballMat, pushMat, { friction: 0.08, restitution: 0.08 }));
  world.addContactMaterial(new CANNON.ContactMaterial(ballMat, ballMat, { friction: 0.07, restitution: 0.22 }));
  world.addContactMaterial(
    new CANNON.ContactMaterial(coinMat, coinMat, {
      friction: 0.065,
      restitution: 0.025,
      contactEquationStiffness: 5e6,
      contactEquationRelaxation: 4,
    }),
  );
  world.addContactMaterial(
    new CANNON.ContactMaterial(coinMat, tableMat, {
      friction: 0.045,
      restitution: 0.035,
      contactEquationStiffness: 5e6,
    }),
  );
  world.addContactMaterial(new CANNON.ContactMaterial(coinMat, pushMat, { friction: 0.08, restitution: 0 }));

  function fixed(panel) {
    const { x, y, z, w, h, d, yaw = 0 } = panel;
    const body = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.STATIC,
      material: tableMat,
      position: new CANNON.Vec3(x, y, z),
    });
    body.addShape(axes(new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2))));
    body.quaternion.setFromEuler(0, yaw, 0);
    world.addBody(body);
  }
  for (const part of panels.fixed.slice(0, panels.bridge)) fixed(part);
  const carriageBody = new CANNON.Body({
    mass: 0,
    type: CANNON.Body.KINEMATIC,
    material: pushMat,
    allowSleep: false,
    position: new CANNON.Vec3(0, 0, 0),
  });
  world.addBody(carriageBody);

  for (const { x, y, z, w, h, d, tilt } of panels.sliding) {
    const q = new CANNON.Quaternion();
    q.setFromEuler(tilt, 0, 0);
    carriageBody.addShape(axes(new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2))), new CANNON.Vec3(x, y, z), q);
  }
  for (const part of panels.fixed.slice(panels.bridge)) fixed(part);
  function driveCarriage(oldZ, newZ, dt) {
    carriageBody.position.set(0, 0, oldZ);
    carriageBody.velocity.set(0, 0, (newZ - oldZ) / dt);
    carriageBody.aabbNeedsUpdate = true;
    carriageBody.wakeUp();
  }
  function syncCarriage(z) {
    carriageBody.position.set(0, 0, z);
    carriageBody.aabbNeedsUpdate = true;
  }

  const shape = axes(new CANNON.Cylinder(R, R, T, 16)),
    ballShape = new CANNON.Sphere(BALL);
  const coins = [],
    balls = [],
    ballQueue = [],
    launchers = [0, 1].map((i) => ({ i, angle: 0, flight: null, cooldown: 0, held: false }));
  let phase = 0,
    left = leftToStart,
    score = 0,
    normal = 0,
    special = 0,
    lost = 0,
    ballCount = 0,
    used = 0,
    refills = 0,
    payoutQueue = 0,
    payoutTime = 0,
    paid = 0,
    prizes = 0,
    chain = 0,
    chainValue = 0,
    last = -2,
    record = 0,
    settling = true,
    lastClink = -1;
  const slots = raffle(emit, award, random);
  function award(amount, source) {
    payoutQueue += amount;
    prizes += amount;
    emit('award', amount, source);
  }
  function onMetalContact(e) {
    if (settling || phase - lastClink < 0.075) return;
    const impact = Math.abs(e.contact.getImpactVelocityAlongNormal());
    if (impact < 0.65) return;
    lastClink = phase;
    emit('contact', impact);
  }
  function addBall(x, y, z, kind) {
    const b = new CANNON.Body({
      mass: 0.15,
      material: ballMat,
      shape: ballShape,
      position: new CANNON.Vec3(x, y, z),
      linearDamping: 0.035,
      angularDamping: 0.04,
      sleepSpeedLimit: 0.035,
      sleepTimeLimit: 1,
    });
    world.addBody(b);

    balls.push({ b, kind });
  }
  function removeBall(i) {
    world.removeBody(balls[i].b);
    balls.splice(i, 1);
  }
  function removeCoin(i) {
    const b = coins[i].b;
    b.removeEventListener('collide', onMetalContact);
    world.removeBody(b);
    coins.splice(i, 1);
  }
  function coin(x, y, z, kind = 0, tilt = false) {
    if (coins.length >= MAX) return false;
    const b = new CANNON.Body({
      mass: 0.065,
      material: coinMat,
      shape,
      position: new CANNON.Vec3(x, y, z),
      linearDamping: 0.018,
      angularDamping: 0.045,
      sleepSpeedLimit: 0.06,
      sleepTimeLimit: 0.7,
    });
    if (tilt) b.quaternion.setFromEuler(0.25, random() * Math.PI, 0.12);
    else b.quaternion.setFromEuler(0, random() * Math.PI, 0);
    world.addBody(b);
    b.addEventListener('collide', onMetalContact);
    coins.push({ b, kind, prevY: y, prevZ: z, prevX: x, checked: false, capturedAt: 0 });
    return b;
  }

  function ready(i) {
    const l = launchers[i];
    return left > 0 && !l.flight && l.cooldown <= 0 && coins.length + inFlight() < MAX;
  }
  function inFlight() {
    return Number(!!launchers[0].flight) + Number(!!launchers[1].flight);
  }
  function drop(i) {
    if (!ready(i)) return false;
    launchers[i].flight = { t: 0 };
    launchers[i].cooldown = 0.15;
    left--;
    used++;
    emit('drop', i);
    return true;
  }
  function angle(i, degrees) {
    if (Number.isFinite(degrees)) launchers[i].angle = Math.min(35, Math.max(-35, Math.round(degrees)));
  }
  function refill() {
    if (left >= leftToStart) return false;
    refills++;
    left = leftToStart;
    emit('refill');
    return true;
  }
  function advanceRail(l, dt) {
    l.cooldown = Math.max(0, l.cooldown - dt);
    const f = l.flight;
    if (f) {
      f.t += dt;
      if (f.t >= railSeconds) {
        const p = launch(l.i, l.angle);
        const b = coin(p.x, p.y, p.z);
        if (b) {
          b.velocity.set(p.vx, p.vy, p.vz);
          b.angularVelocity.set(0, 4, 0);
          emit('launch', l.i);
        } else {
          left++;
          used--;
        }
        l.flight = null;
        l.cooldown = cooldown;
      }
    } else if (l.held) drop(l.i);
  }
  function payoutTick(dt) {
    if (payoutQueue <= 0) return;
    payoutTime += dt;
    if (payoutTime < 0.11 || coins.length + inFlight() >= MAX - 5) return;
    payoutTime = 0;
    const x = (random() - 0.5) * 4.2,
      z = -1.25 - random() * 0.65;
    const b = coin(x, 1.36 + random() * 0.35, z, 0, true);
    if (b) {
      b.velocity.set((random() - 0.5) * 0.45, -0.15, 0.2 + random() * 0.35);
      payoutQueue--;
      paid++;
      emit('payout', payoutQueue, { x, y: b.position.y, z });
    }
  }
  function update(dt) {
    const oldZ = pushPosition(phase);
    phase += dt;
    const z = pushPosition(phase);
    driveCarriage(oldZ, z, dt);
    // Wake medals and balls close to the moving nose; sleeping bodies must still be pushed.
    const nose = oldZ + rampEnd;
    for (const c of coins) {
      const p = c.b.position;
      if (
        !c.checked &&
        Math.abs(p.x) < 2.8 &&
        ((p.y < 0.42 && Math.abs(p.z - nose) < 0.55) || (p.y > 0.4 && p.z >= oldZ - 3.9 && p.z <= nose + 0.3))
      )
        c.b.wakeUp();
    }
    for (const c of balls) {
      const p = c.b.position;
      if (Math.abs(p.z - nose) < 0.72) c.b.wakeUp();
    }
    for (const l of launchers) advanceRail(l, dt);
    world.step(dt);
    syncCarriage(z);

    for (let i = coins.length - 1; i >= 0; --i) {
      const c = coins[i],
        p = c.b.position;
      if (c.checked) {
        if (p.y < c.captureY - 0.16 || phase - c.capturedAt > 0.22) removeCoin(i);
        continue;
      }
      const hit = pocket(c, p, c.b.velocity.y, oldZ, z);
      if (hit >= 0) {
        c.checked = true;
        c.captureY = p.y;
        c.capturedAt = phase;
        slots.checker(hit);
        c.b.collisionResponse = false;
        c.b.wakeUp();
        c.b.velocity.set(0, -1.8, (z - oldZ) / dt);
      }
      c.prevY = p.y;
      c.prevZ = p.z;
      c.prevX = p.x;
    }

    slots.step(dt);
    payoutTick(dt);
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i],
        p = c.b.position;
      if (c.checked) continue;
      const out = exitAt(p);
      if (!out) continue;
      if (out === 'tray') {
        const amount = c.kind ? 5 : 1;
        score += amount;
        left += amount;
        if (c.kind) special++;
        else normal++;
        if (phase - last > 0.78) {
          chain = 0;
          chainValue = 0;
        }
        chain++;
        chainValue += amount;
        record = Math.max(record, chain);
        last = phase;
        emit('collect', amount, { x: p.x, z: p.z, chain, chainValue });
      } else lost++;
      removeCoin(i);
    }
    for (let i = balls.length - 1; i >= 0; i--) {
      const c = balls[i],
        p = c.b.position;
      const out = exitAt(p, true);
      if (!out) continue;
      if (out === 'tray') {
        ballCount++;
        emit('ball', c.kind, { x: p.x, z: p.z });
        slots.ball(c.kind);
      }
      ballQueue.push({ kind: c.kind, due: phase + 2.5 });
      removeBall(i);
    }
    for (let i = ballQueue.length - 1; i >= 0; i--) {
      const q = ballQueue[i];
      if (q.due <= phase) {
        const x = (q.kind - 1) * 1.2,
          z = 1.78;
        if (balls.some((c) => Math.abs(c.b.position.x - x) < 0.7 && Math.abs(c.b.position.z - z) < 0.7)) {
          q.due = phase + 1;
          continue;
        }
        addBall(x, 1.02, z, q.kind);
        ballQueue.splice(i, 1);
      }
    }
  }
  function tick() {
    update(TIME_STEP);
  }
  function summary() {
    return {
      score,
      normal,
      special,
      ballCount,
      lost,
      left,
      used,
      refills,
      chain: record,
      checkers: slots.hits,
      spins: slots.turns,
      drawings: slots.wheels,
      jackpots: slots.jp,
      paid,
      prizes,
      waiting: payoutQueue,
      time: phase,
    };
  }
  function settle() {
    driveCarriage(0, 0, 1);
    syncCarriage(0);
    carriageBody.previousPosition.copy(carriageBody.position);
    for (let row = 0; row < 5; row++)
      for (let col = 0; col < 10; col++) {
        const x = (col - 4.5) * 0.456 + (row % 2 ? 0.025 : -0.025);
        const z = 0.79 + row * 0.455;
        coin(x, 0.045, z, (row === 3 && col === 4) || (row === 4 && col === 7) ? 1 : 0);
      }
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 10; col++) {
        coin((col - 4.5) * 0.456, 0.695, -2.42 + row * 0.458, row === 2 && col === 2 ? 1 : 0);
      }
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 0.53;
      coin(x, 0.128, 1.8 + (i % 2) * 0.21, i === 3 ? 1 : 0);
    }
    addBall(-1.45, 0.54, 1.25, 0);
    addBall(1.4, 0.54, 1.04, 1);
    addBall(0.3, 0.54, 1.85, 2);
    for (let i = 0; i < 40; i++) world.step(1 / 120);
    for (const c of coins) {
      c.prevY = c.b.position.y;
      c.prevZ = c.b.position.z;
      c.prevX = c.b.position.x;
    }

    settling = false;
  }
  function dispose() {
    for (const { b } of coins) b.removeEventListener('collide', onMetalContact);
  }
  settle();
  return {
    tick,
    summary,
    slots,
    coins,
    balls,
    launchers,
    ready,
    angle,
    drop,
    refill,
    dispose,
    get phase() {
      return phase;
    },
    get score() {
      return score;
    },
    get left() {
      return left;
    },
    get ballCount() {
      return ballCount;
    },
    get payout() {
      return payoutQueue;
    },
    get full() {
      return coins.length + inFlight() >= MAX;
    },
  };
}
