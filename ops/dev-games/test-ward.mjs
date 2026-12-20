// Deterministic integration tests for the DEV route. No worker, storage or
// scores. Replay the same control inputs in batches of variable frame sizes.
import assert from 'node:assert/strict';
import {
  mission,
  rooms,
  configs,
  createCycle,
  energy,
  dist,
  direction,
  steering,
  exit,
  refuge,
  open,
  isHall,
} from './sector-04/route.js';

const dt = 1 / 120;
const stream = (seed) => () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
assert.equal(rooms.length, 10);
let shelter = 0,
  hall = 0;
for (let x = 0; x < 15; x++)
  for (let z = 0; z < 113; z++) {
    const door = refuge(x, z);
    if (door) {
      assert.equal(isHall(x, z), false);
      assert.equal(door.left, door.index % 2 === 1);
      shelter++;
    }
    hall += Number(isHall(x, z));
    assert.equal(open(x, z), !!door || isHall(x, z));
    assert.equal(exit(x, z), x === 7 && z === 110);
  }
assert.deepEqual([shelter, hall], [160, 555]);
let flashes = 0;
for (const [level, lights, night, speed, count, prob] of [
  ['easy', 6, 4, 5.2, 2, 0.12],
  ['normal', 4.5, 6, 7.5, 3, 0.32],
  ['hard', 3, 8, 10.5, 4, 0.55],
]) {
  const cfg = configs[level];
  assert.deepEqual(cfg, { cut: lights, dark: night, speed, enemies: count, glitch: prob });
  const rand = stream(172);
  for (let i = 0; i < 350; i++) {
    const c = createCycle(0, cfg, rand);
    assert.ok(Math.abs(c.cut - lights) <= 1 && Math.abs(c.dark - night) <= 1);
    assert.equal(energy(c, c.cut - 2.01).warning, false);
    assert.equal(energy(c, c.cut - 1.99).warning, true);
    assert.equal(energy(c, c.cut - 0.001).dark, false);
    assert.equal(energy(c, c.cut).dark, true);
    if (c.flash) {
      const glint = energy(c, c.at + 0.23);
      assert.ok(glint.fake && glint.dark && glint.power === 0.88);
      assert.equal(energy(c, c.at + 0.25).power, 0);
      flashes++;
    }
  }
  // Walk straight into the wall, wait through darkness, and leave via
  // the doorway. Blackout should freeze pursuers while the player is safe.
  const g = mission(
    level,
    () => {},
    () => 0.002,
  );
  const step = (secs, f = 0, s = 0) => {
    for (let n = 0; n < Math.round(secs / dt); n++) g.tick(dt, f, s);
  };
  assert.equal(g.enemies.length, count);
  assert.equal(new Set(g.enemies.map((a) => a.x + '/' + a.z)).size, count);
  assert.ok(g.enemies.every((a) => dist(a, g.player) > 7 && isHall(a.x, a.z)));
  step(lights, 1);
  assert.ok(g.power.dark && g.room && g.player.z <= 7.81 && g.player.z > 7.79);
  const before = structuredClone(g.enemies);
  step(0.46);
  assert.deepEqual(g.enemies, before);
  assert.equal(g.end, null);
  g.yaw += steering(g);
  assert.ok(Math.abs(steering(g)) < 1e-10);
  step(1, 1);
  assert.equal(g.room, null);
  assert.ok(g.power.dark);
  const previous = g.enemies.map((e) => ({ ...e }));
  g.tick(dt);
  for (let i = 0; i < count; i++) assert.ok(Math.abs(dist(previous[i], g.enemies[i]) - speed * dt) < 1e-10);
  step(80);
  assert.equal(g.end, 'caught');
  const stopped = g.time;
  step(3, 1, 1);
  assert.equal(g.time, stopped);
}
// Leave the initial shelter and turn back just in time. No double-counting.
for (const offset of [-0.26, -0.76]) {
  const log = [];
  const g = mission(
    'easy',
    (name) => log.push(name),
    () => 0.5,
  );
  for (let n = 0; n < 830; n++) {
    const x = g.time - (g.cycle.cut + offset - 0.35);
    g.tick(dt, 0, n < 114 ? -1 : x > 0 ? 1 : 0);
  }
  assert.equal(g.room.index, 1);
  assert.equal(g.escapes, offset === -0.26 ? 1 : 0);
  assert.equal(log.filter((s) => s === 'save').length, g.escapes);
}
// Cross all ten rooms and exit with keyboard-equivalent input only.
// In particular do not teleport the runner to an asserted coordinate.
function escape() {
  const all = [];
  const g = mission(
    'easy',
    (event) => all.push(event),
    () => 0.974,
  );
  const keys = [];
  const run = (f, s, done) => {
    while (!done() && !g.end) {
      assert.ok(g.time < 145);
      keys.push([f, s]);
      g.tick(dt, f, s);
    }
  };
  for (let i = 0; i < 10; i++) {
    assert.equal(g.room.index, i + 1);
    assert.equal(direction(g).name, '廊下へ');
    if (i) {
      run(0, 0, () => g.power.dark);
      run(0, 0, () => !g.power.dark);
    }
    const side = i % 2 === 0 ? -1 : 1;
    run(1, side, () => (side === -1 ? g.player.x >= 7.5 : g.player.x <= 7.5));
    if (i < 9) {
      assert.equal(direction(g).room, i + 2);
      run(1, 0, () => g.player.z >= 13.4 + i * 11);
      run(1, side, () => !!g.room);
    } else {
      assert.equal(direction(g).name, '出口');
      run(1, 0, () => g.end);
    }
  }
  assert.equal(g.end, 'clear');
  assert.equal(g.visited.size, 10);
  assert.equal(g.cuts, 9);
  assert.equal(all.filter((n) => n === 'clear').length, 1);
  const motion = g.walk;
  g.tick(dt, 1, 1);
  assert.equal(g.walk, motion);
  return { g, keys, all };
}
const { g, keys, all } = escape();
for (const cadence of [[2], [4], [8, 1, 7, 1, 5, 1, 3, 6], [1, 1, 0, 1, 1, 1]]) {
  const events = [];
  const replay = mission(
    'easy',
    (v) => events.push(v),
    () => 0.974,
  );
  for (let i = 0, m = 0; i < keys.length; m++) {
    const n = cadence[m % cadence.length];
    for (let k = 0; k < n && i < keys.length; k++) replay.tick(dt, ...keys[i++]);
  }
  assert.deepEqual(replay.player, g.player);
  assert.deepEqual(events, all);
  assert.equal(replay.time, g.time);
  assert.equal(replay.energy, g.energy);
}
console.log('PASS sector-04', { shelter, hall, flashes, steps: keys.length, exit: g.time, rooms: g.visited.size });
