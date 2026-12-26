import test from 'node:test';
import assert from 'node:assert/strict';
import { action, axis, idle, seats } from '../../src/mini/volcano/sim/base';
import { Spinner } from '../../src/mini/volcano/sim/spinner';
import { Climb, FLOORS, SUMMIT } from '../../src/mini/volcano/sim/climb';
import { Shower, COOL_START } from '../../src/mini/volcano/sim/meteor';
import { Cauldron } from '../../src/mini/volcano/sim/cauldron';
import { Miner, metals, PAIR_BONUS, rhythm } from '../../src/mini/volcano/sim/miner';
import { Fuse, FUSE_TIME } from '../../src/mini/volcano/sim/bomb';

const none = seats.map(() => idle);

test('35 every seat gets nine gold bars. Late stomps beat clean jumps but an early dive lands on the bar', () => {
  for (const n of [2, 3, 4]) {
    for (let seed = 0; seed < 12; seed++) {
      const s = new Spinner(seed, seats.slice(0, n));
      for (const i of s.active) assert.equal(s.people[i].passes.filter((p) => p.low).length, 9);
    }
  }
  const s = new Spinner(182);
  while (!s.done) {
    const commands = s.people.map((p, i) => {
      if (i === 3) return action(false, true);
      if (i === 1 && s.window(i) && s.frame - p.stamp === 8) return action(false, true);
      const pass = p.passes[p.next];
      if (!pass) return idle;
      const left = pass.frame - s.frame;
      return pass.low ? action(left === 21, i === 2 && left === 5) : action(false, left <= 14);
    });
    s.tick(commands, 1);
  }
  assert.equal(s.people[1].stomps, 9);
  assert.equal(s.people[0].stomps, 0);
  assert.equal(s.people[2].hits, 9);
  assert.equal(s.scores[3], 0);
  assert.ok(s.scores[1] > s.scores[0] && s.scores[0] > s.scores[2]);
});

test('37 a moving vent route recovers an initial delay. A jump held without steering cannot pass floor two', () => {
  const s = new Climb(642);
  let crossed = false;
  while (!s.done) {
    const commands = s.people.map((p, i) => {
      if (i === 2) return action();
      if (i === 3 || (i === 1 && s.frame < 77)) return idle;
      const n = s.next(i),
        t = s.time + Math.max(0, (p.jet ? 0.823 : 0.678) - p.air / 60);
      const x = i === 1 && s.vents[n] ? s.vent(n, t) : s.position(n, t);
      return axis((x - p.x - p.vx * 0.039) * 5, 0, true);
    });
    s.tick(commands, 1);
    if (s.people[1].best > s.people[0].best) crossed = true;
  }
  const [slow, fast, hold] = s.people;
  assert.equal(fast.best, FLOORS);
  assert.equal(slow.best, FLOORS);
  assert.ok(fast.boosts >= 3 && crossed);
  assert.ok(fast.finished < slow.finished);
  assert.ok(hold.best <= 1);
});

test('37 a real late slip can be recovered with the gold vent. Playing safe still reaches the top', () => {
  for (let seed = 0; seed < 8; seed++) {
    const s = new Climb(seed, [0, 1]);
    const [leader, chaser] = s.people;
    let missed = false,
      behind = false;
    while (!s.done) {
      const pad = s.people.map((p, i) => {
        const n = s.next(i);
        // Miss the left ledge once. Retry using only digital steering and jump.
        const miss = i === 1 && n === SUMMIT && !missed;
        const target = miss ? s.position(SUMMIT - 1) : n === SUMMIT && i === 1 ? s.vent(n) : s.position(n);
        const x = target - p.x - p.vx * 0.037;
        return axis(Math.abs(x) > 0.068 ? Math.sign(x) : 0, 0, true);
      });
      s.tick(pad, 1);
      if (chaser.floor === SUMMIT - 1 && chaser.land === s.frame && leader.best >= SUMMIT) missed = true;
      if (chaser.floor === SUMMIT && chaser.jet && leader.best > SUMMIT) behind = true;
    }
    assert.ok(missed && behind);
    assert.ok(!s.available(1, SUMMIT));
    assert.equal(chaser.best, FLOORS);
    assert.equal(leader.best, FLOORS);
    assert.ok(chaser.finished < leader.finished);
  }
});

test('38 a live blue crater restores one heart only to an active dash. A simultaneous dash has a single winner', () => {
  const stage = () => {
    const s = new Shower(101, [0, 1]);
    for (const i of s.active) {
      const p = s.people[i];
      p.hp = 1;
      p.x = i ? -1 : 1;
      p.z = 0;
    }
    s.rocks.push({
      id: 882,
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      radius: 1.6,
      drop: -140,
      impact: 1 - COOL_START,
      spring: true,
    });
    return s;
  };
  const s = stage();
  s.tick([axis(-1, 0, true), axis(1, 0, true)], 1);
  assert.ok(s.rocks[0].taken);
  assert.equal(s.people[0].hp + s.people[1].hp, 3);
  for (let n = 0; n < 8; n++) s.tick(none, 1);
  assert.equal(s.people[0].hp + s.people[1].hp, 3);
  const b = stage();
  for (let n = 0; n < 8; n++) b.tick([axis(-1), axis(1)], 1);
  assert.equal(b.people[0].hp + b.people[1].hp, 2);
  assert.ok(!b.rocks[0].taken);
});

test('39 the heavy stone can be batted only by a fresh brace. Holding or rapid re-bracing absorbs it instead', () => {
  const stage = (held: number) => {
    const s = new Cauldron(13, [0, 1]);
    for (let n = 0; n < held; n++) s.tick([action(n !== held - 1), idle], 1);
    const p = s.people[0],
      b = s.slag;
    p.x = 1.19;
    p.z = p.vx = p.vz = 0;
    s.people[1].x = -2.7;
    s.people[1].z = -2.6;
    b.x = b.z = 0;
    b.vx = 5;
    b.vz = 0;
    s.tick([action(), idle], 1);
    return s;
  };
  const early = stage(22),
    fresh = stage(0);
  assert.equal(fresh.people[0].counter, 1);
  assert.equal(early.people[0].counter, 0);
  assert.ok(fresh.slag.vx < -8 && early.slag.vx > -6);
  assert.ok(fresh.people[0].charge < 0.82);
});

test('40 two matching ore deliveries make one pair. A third starts a new pair, leaving the 2× window intact', () => {
  const s = new Miner(751, [0, 1]);
  const p = s.people[0],
    q = s.people[1];
  s.flashes.fill(0);
  s.decks[0].fill(0);
  s.decks[1].fill(0);
  p.choice = 0;
  q.choice = 1;
  q.nodes[1].hp = metals[0].hard;
  let previous = 0;
  for (let n = 1; n <= 3; n++) {
    while (s.frame + 1 < p.ready || Math.abs(rhythm(s.frame + 1)) >= 0.19) s.tick(none, 1);
    s.tick([action(), action()], 1);
    assert.equal(p.reward, 2 * q.reward);
    assert.equal(q.pairs, Number(n >= 2));
    assert.equal(q.saved, n % 2 ? 0 : -1);
    if (n === 2) assert.ok(q.reward - previous >= PAIR_BONUS);
    previous = q.reward;
  }
});

test('41 only a carrier ignites a live pad. Fuse length persists through a pass and is not refreshed by standing there', () => {
  const s = new Fuse(57, [0, 1]),
    i = s.owner,
    j = 1 - i,
    p = s.people[i],
    q = s.people[j];
  q.x = q.z = 0;
  while (!s.armed) s.tick(none, 1);
  const before = s.end;
  for (let n = 0; n < 20; n++) s.tick(none, 1);
  assert.equal(s.end, before);
  p.x = 0;
  p.z = 0.13;
  q.z = 1.5;
  s.tick([action(), action()], 1);
  assert.equal(s.owner, j);
  assert.equal(s.detonator, i);
  assert.equal(s.remaining, FUSE_TIME);
  assert.ok(s.end < before);
  const after = s.end;
  p.x = 3.81;
  q.z = 0;
  while (!s.done) s.tick(none, 1);
  assert.equal(s.frame, after);
  assert.ok(q.lost);
});
