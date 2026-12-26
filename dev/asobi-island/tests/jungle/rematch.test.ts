import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Jungle, idle, tap, key, cardinal, gap, aim } from '../../src/mini/jungle/rules/base';
import {
  VineJump,
  LogRoll,
  Archery,
  Sentinel,
  bullY,
  bowY,
  velocity,
  targetZ,
} from '../../src/mini/jungle/rules/skills';
import { Crossing, Bridge, Fishing, Canoe, plankPosition, rowStep } from '../../src/mini/jungle/rules/river';
import {
  Cipher,
  Counting,
  Changes,
  HideSeek,
  crosses,
  animalProgress,
} from '../../src/mini/jungle/rules/memory';
import { Bananas, Honey, Maze, Vault } from '../../src/mini/jungle/rules/hunt';
import {
  Stones,
  Trail,
  Pursuit,
  Pinball,
  pushRock,
  bumpers,
  ballRadius,
} from '../../src/mini/jungle/rules/ruins';
import { Fireflies, Capture, Canopy } from '../../src/mini/jungle/rules/expedition';

const pair = [0, 1];
const step = (s: Jungle, p = idle, q = idle) => s.tick([p, q, idle, idle], 1);
const wait = (s: Jungle, n: number, p = idle, q = idle) => {
  assert(Number.isSafeInteger(n) && n >= 0 && n <= s.duration * 60);
  for (let j = 0; j < n; j++) step(s, p, q);
};

test('19 the green cue predicts the following release, boosting only a rider crossing the hoop', () => {
  const s = new VineJump(966, pair);
  const [rider, late] = s.people;
  let signalled = false;
  for (let f = 0; f < 298; f++) {
    const pump = rider.w > 0.1 && Math.abs(rider.angle) < 0.08 && !rider.push;
    const release = !rider.released && s.through(0) && !pump;
    if (release) signalled = true;
    step(s, tap(pump, release), tap(pump, !late.released && late.angle > 0.88));
    if (release) assert(rider.boostAt > 0);
  }
  assert(signalled && rider.boosted);
  assert(!late.boosted);
  assert(rider.landed && late.landed);
  assert(s.scores[0] > s.scores[1]);
  assert.notEqual(s.gates[0], s.gates[1]);
});

test('20 only crouching crocodiles grant an up-jump across two rows', () => {
  const s = new Crossing(27, pair);
  const id = s.fleet.findIndex((a) => a.reptile);
  const croc = s.fleet[id];
  Object.assign(croc, { row: 5, crest: 9.8, phase: croc.cycle - 123 });
  for (const p of s.people) Object.assign(p, { x: 0, row: 5, z: -5 * rowStep, raft: id, wait: 0 });
  step(s, key(0, -1, true), tap());
  const [launch, jump] = s.people;
  assert(launch.spring && !jump.spring);
  assert.equal(launch.toRow, 7);
  assert.equal(jump.toRow, 6);
  wait(s, 31);
  assert.equal(launch.top, 7);
  assert.equal(launch.launched, 1);
  assert.equal(launch.fall, 0);
  assert(!s.at(id, 42).spring);
  assert(!s.at(id, croc.cycle - 144 - croc.phase + croc.cycle).spring);
});

test('21 jumping to the knot repairs a hole for everyone landing that tick; walking does not', () => {
  const s = new Bridge(77, pair),
    [a, b] = s.people;
  s.knot = 22;
  s.expires = 211;
  for (let n = 18; n < 27; n++) s.planks[n].drop = 1;
  Object.assign(a, plankPosition(13), { slat: 13 });
  Object.assign(b, plankPosition(12), { slat: 12 });
  wait(s, 38, key(0, 0.55, true), key(0, 0.55, true));
  assert.equal(a.slat, 22);
  assert.equal(b.slat, 21);
  assert.equal(a.woven, 1);
  assert.equal(b.woven, 0);
  assert.equal(s.knot, -1);
  assert.equal(a.prize, 19);
  assert(!a.safe && !b.safe);
  for (const tile of s.planks) if (tile.id >= 18 && tile.id < 27) assert(tile.fixed && !tile.drop);
  wait(s, 50);
  assert(!a.out && !b.out);
  assert.equal(a.woven, 1);
  assert.equal(s.scores[0] - s.scores[1], 19);
  const t = new Bridge(77, pair);
  t.knot = t.people[0].slat;
  t.expires = 211;
  t.planks[t.knot].drop = 1;
  wait(t, 5);
  assert(t.people[0].out && !t.repairs);
});

test('22 one mistake in a reverse cipher lights the missing arrow, a second costs the attempt', () => {
  const s = new Cipher(4, pair);
  wait(s, 451);
  assert(s.reverse);
  assert.notEqual(s.pattern[0], s.glyph(0));
  wait(s, s.start - s.beat);
  const bad = cardinal(s.pattern[0]);
  step(s, bad, bad);
  assert.equal(s.hint(0), s.pattern.at(-1));
  step(s, cardinal(s.glyph(0)), idle);
  assert.equal(s.people[0].position, 0);
  wait(s, 37);
  assert.equal(s.hint(0), -1);
  for (let k = 0; k < s.pattern.length; k++) {
    step(s, cardinal(s.glyph(k)), bad);
    step(s);
  }
  assert(s.people[0].complete);
  assert(s.people[1].wrong);
  assert.equal(s.people[0].rescues, 1);
  assert.equal(s.scores[1], 0);
  assert(s.scores[0] >= 10 * s.pattern.length && s.scores[0] < 10 * s.pattern.length + 20);
});

test('23 a player may reach a fresh circle early, wait for the toss and catch more than a grounded or idle seat', () => {
  const result = (loft: number, move: boolean) => {
    const s = new Bananas(82, pair),
      p = s.people[0];
    Object.assign(p, { x: 0, z: 0 });
    for (const f of s.fruit) f.ready = 115;
    Object.assign(s.fruit[0], { x: 0, z: 0, ready: 0, loft, airtime: loft, gold: true });
    step(s, move ? key(1) : idle);
    wait(s, 79);
    return { score: s.scores[0], count: p.caught };
  };
  assert.deepEqual(result(78, true), { score: 6, count: 1 });
  assert.deepEqual(result(0, true), { score: 3, count: 0 });
  assert.deepEqual(result(78, false), { score: 0, count: 0 });
});

test('24 a turn-back does not cross the rope, a timely mark counts once and survives a later correction', () => {
  const s = new Counting(4, pair);
  wait(s, s.span + 1);
  const impostor = s.herd.find((o) => o.turns && o.kind === s.species);
  assert(impostor);
  assert(!s.counts(impostor) && animalProgress(impostor, crosses(impostor)) < 0.5);
  while (s.beat < s.ask) {
    const event = s.herd.some((o) => s.counts(o) && s.beat === crosses(o));
    step(s, event ? key(1) : idle);
  }
  assert.equal(s.stamps(0), s.correct);
  assert.equal(s.people[0].value, s.correct);
  step(s, key(-1));
  step(s, key(1));
  step(s);
  for (let k = 0; k < s.correct; k++) {
    step(s, idle, key(1));
    step(s);
  }
  step(s, tap(), tap());
  wait(s, s.reveal - s.beat);
  assert.equal(s.scores[0] - s.scores[1], 4 * s.correct);
});

test('25 a wrong extra answer preserves the first success but blocks guessing the other displays', () => {
  const s = new Changes(312, pair),
    p = s.people[0];
  wait(s, s.span + s.ask + 1);
  const choose = (slot: number) => {
    for (let j = 0; j < 5 && p.value !== slot; j++) {
      step(s, key(Math.sign(slot - p.value)));
      step(s);
    }
    step(s, tap());
    step(s);
  };
  choose(s.current.spots[0]);
  choose(s.current.before.findIndex((v, k) => v === s.current.after[k]));
  assert(p.lock && p.wrong);
  choose(s.current.spots[1]);
  assert.equal(p.count, 1);
  assert.equal(s.scores[0], 24);
});

test('26 kicking back reverses the shared spin, does not chain, and rewards the reacting player', () => {
  const s = new LogRoll(36, pair);
  step(s, key(-1, 0, true));
  assert(s.omega > 0 && s.people[1].threat);
  wait(s, 9);
  step(s, idle, tap());
  assert(s.omega < 0);
  assert.equal(s.people[1].parries, 1);
  assert.equal(s.scores[1] - s.scores[0], 9);
  assert(!s.people[0].threat);
  wait(s, 3, idle, tap());
  assert.equal(s.people[1].parries, 1);
  const missed = new LogRoll(36, pair);
  step(missed, key(-1, 0, true));
  wait(missed, 24);
  step(missed, idle, tap());
  assert.equal(missed.people[1].parries, 0);
});

test('26 the rescue rope allows one active recovery but never protects a second fall', () => {
  const s = new LogRoll(791, pair),
    [a, b] = s.people;
  for (const p of [a, b]) {
    p.angle = 1.078;
    p.velocity = 1.12;
  }
  step(s);
  assert(a.cling && b.cling);
  wait(s, 10, key(-1));
  assert(!a.cling && !a.rope);
  for (let k = 0; k < 55; k++) step(s, key(-Math.sign(a.angle)));
  assert(!a.out && b.out);
  assert.equal(a.rescues, 1);
  a.angle = -1.077;
  a.velocity = -1.91;
  step(s);
  assert(a.out && !a.cling);
});

test('27 leading the moving fruit can beat a bullseye with the same bow and wind', () => {
  const s = new Archery(41, pair),
    release = 112;
  // Solve two trajectories, then walk both reticles into position through
  // the actual stick and release inputs; no direct assignment of the aim.
  const target = (gold: boolean) => {
    let x = 0,
      y = bullY - bowY;
    for (let n = 0; n < 8; n++) {
      const t = targetZ / velocity(x, y, 1).vz;
      const q = gold ? s.fruit(release + Math.ceil(t * 60)) : { x: 0, y: bullY };
      x = q.x - 0.5 * s.wind * t * t;
      y = q.y - bowY + 4.905 * t * t;
    }
    return { x, y };
  };
  const goals = [target(true), target(false)];
  const stick = (i: number) => {
    const p = s.people[i],
      q = goals[i],
      x = q.x - p.x,
      y = p.y - q.y;
    return gap(x, y) > 0.035 ? aim(x, y, true) : tap();
  };
  for (let f = 0; f < release; f++) step(s, stick(0), stick(1));
  wait(s, 70);
  assert(s.people[0].gold);
  assert(!s.people[1].gold);
  assert.deepEqual(s.scores.slice(0, 2), [16, 10]);
});

test('28 scooping together hastens the alarm, the final collector can risk one last scoop, and only home is safe', () => {
  const s = new Honey(1, pair);
  const initial = s.attack;
  step(s, tap(), tap());
  assert.equal(s.attack, initial - 10);
  wait(s, s.attack - 58);
  step(s, idle, tap(false, true));
  assert(s.rattle);
  const alarm = s.attack;
  assert.equal(s.alone, 0);
  const before = s.people[0].bag;
  step(s, tap());
  assert.equal(s.people[0].bag - before, 14);
  assert.equal(s.attack, alarm);
  assert.equal(s.scores[0], 0);
  step(s, tap(false, true));
  wait(s, 32);
  assert.equal(s.scores[0], s.scores[1] + 14);
  wait(s, 30);
  assert(s.people[0].home && !s.people[0].stung);
});

test('29 one net catches a school with an extra four points per follower and cannot double count the fish', () => {
  const s = new Fishing(12, pair),
    p = s.people[0];
  Object.assign(p, { x: 0, z: 0, face: 0 });
  for (const f of s.fish) f.off = 101;
  for (let k = 0; k < 3; k++)
    Object.assign(s.fish[k], { x: (k - 1) * 0.19, z: 0.637, vx: 0, vz: 0, value: k === 0 ? 5 : 1, off: 0 });
  step(s, tap());
  wait(s, 6);
  assert.equal(p.haul, 3);
  assert.equal(p.bonus, 15);
  assert.equal(p.school, 2);
  wait(s, 29);
  step(s, tap());
  wait(s, 6);
  assert.equal(s.scores[0], 15);
  assert.equal(p.haul, 0);
});

test('30 slalom gates need a recent stroke, crossing one accelerates the canoe until a collision', () => {
  const gate = (age: number, offset: number) => {
    const s = new Canoe(5, pair),
      p = s.people[0];
    const g = s.gates[0];
    s.frame = 120;
    Object.assign(p, { x: g.x + offset, distance: g.d - 0.009, speed: 3.85, stroke: 121 - age, passed: 3 });
    step(s);
    return s;
  };
  assert(!gate(40, 0).people[0].jet);
  assert(!gate(5, 1.58).people[0].jet);
  const s = gate(39, 0),
    p = s.people[0];
  assert.equal(p.entries, 1);
  assert.equal(p.jet, 114);
  Object.assign(s.rocks[p.passed], { x: p.x, d: p.distance + 0.12 });
  step(s);
  assert(p.stun && !p.jet);
  wait(s, 5);
  assert.equal(p.entries, 1);
  const idleBoat = new Canoe(5, pair);
  wait(idleBoat, 300);
  assert(idleBoat.people.every((b) => !b.distance));
});

test('31 a release on either visible green edge charges a restart, while cautious stops and late releases differ', () => {
  for (const boundary of [33, 18]) {
    const s = new Sentinel(51, pair),
      [charged, cautious] = s.people;
    const first = s.windows[0];
    for (let f = 0; f < first.safe + first.turn + first.watch; f++) {
      if (s.before === boundary) assert(s.green);
      step(s, tap(s.before > boundary), tap(s.before > 35));
    }
    assert.equal(charged.burst, 63);
    assert.equal(cautious.burst, 0);
    assert(!charged.caught && !cautious.caught);
    wait(s, 20, tap(), tap());
    assert(charged.speed > cautious.speed);
  }
  const late = new Sentinel(51, pair);
  wait(late, late.windows[0].safe + late.windows[0].turn, tap());
  assert.equal(late.people[0].caught, 1);
  assert(!late.people[0].ready);
});

test('32 a single marked shortcut bypasses exactly the displayed rooms and a blocked runner gets a hint', () => {
  for (let seed = 0; seed < 120; seed++) {
    const s = new Maze(Math.imul(seed, 8346329), pair),
      d = s.door;
    assert(d.saved > 0);
    assert.equal(s.passages[d.from][d.dir], -1);
    assert.equal(s.lengths[d.from] - s.lengths[d.to], d.saved + 1);
  }
  const s = new Maze(65, pair),
    [a, b] = s.people;
  wait(s, s.preview);
  const blocked = s.passages[s.start].indexOf(-1);
  step(s, idle, cardinal(blocked));
  wait(s, 10);
  step(s, idle, cardinal(blocked));
  assert(b.torch > s.frame);
  while (!a.finished && !s.done) {
    step(s, cardinal(s.next(0)));
    wait(s, 16);
  }
  assert(a.finished && a.key);
  assert.equal(a.steps, s.par - s.door.saved);
});

test('33 a timely quiet hide and an accurate golden search pay off only on the public reveal', () => {
  const s = new HideSeek(419, pair),
    [p, q] = s.people;
  assert.equal(new Set(s.places.slice(0, 3)).size, 3);
  wait(s, s.breezes[0] + 1);
  assert(s.windy);
  const safe = (s.golden + 1) % 3;
  step(s, key(safe - 1, 0, true), key(s.golden - 1, 0, true));
  wait(s, 162 - s.frame);
  step(s, key(s.golden - 1, 0, true), key(s.golden - 1, 0, true));
  wait(s, 315 - s.frame);
  assert.equal(s.privateFrom, 0);
  assert.deepEqual(s.scores, [0, 0, 0, 0]);
  assert.equal(s.history[0].length, 0);
  step(s);
  assert.equal(s.privateFrom, undefined);
  assert.equal(p.silence, 12);
  assert.equal(p.scout, 6);
  assert.equal(p.treasure, 12);
  assert.equal(s.scores[0], 15 + 12 + 12 + 6 + 12);
  assert(!p.caught && q.caught);
  assert.equal(s.scores[1], 12);
  assert.equal(s.history[1][0].hide, s.golden);
});

test('33 held confirm cannot collect rewards on its own; rival CPU decisions are independent of this private vote', () => {
  const s = new HideSeek(30, pair),
    t = new HideSeek(30, pair),
    idleOnly = new HideSeek(30, pair);
  for (let f = 0; f < 315; f++) {
    const a = f === 43 || f === 221;
    s.tick([key(-1, 0, a), null, idle, idle], 3);
    t.tick([key(1, 0, a), null, idle, idle], 3);
    step(idleOnly, tap());
    assert.deepEqual(s.people[1], t.people[1]);
    assert.deepEqual(s.cues, t.cues);
  }
  step(idleOnly, tap());
  assert.equal(idleOnly.scores[0], 0);
  assert.notEqual(s.people[0].hide, t.people[0].hide);
});

test('34 dropping the cup loses the set bonus, a full bag with both treasures earns it once', () => {
  const score = (drop: boolean) => {
    const s = new Vault(83, pair),
      p = s.people[0];
    Object.assign(p, { x: 0, z: 2.37 });
    for (const t of s.treasure) t.destroyed = true;
    for (const k of [0, 1])
      Object.assign(s.treasure[k], { x: k * 0.47, z: 2.37, type: k === 0 ? 2 : 0, destroyed: false });
    step(s, tap());
    step(s);
    step(s, tap());
    assert.equal(p.weight, 5);
    assert.equal(s.bonus(0), 18);
    step(s, tap(false, drop));
    assert.equal(s.bonus(0), drop ? 0 : 18);
    wait(s, 83, key(0, 1));
    assert.equal(p.weight, 0);
    assert.equal(p.pairs, drop ? 0 : 1);
    assert.equal(s.bonus(0), 0);
    return s.scores[0];
  };
  assert.equal(score(false), 60);
  assert.equal(score(true), 36);
});

test('58 every blue jewel requires a true detour, a reversible pickup, and an attainable goal', () => {
  for (let seed = 0; seed < 90; seed++) {
    const s = new Stones(Math.imul(seed + 1, 711213), pair);
    for (const [j, r] of s.rooms.entries()) {
      const g = s.jewels[j];
      assert(g.cell >= 0 && g.cell !== r.goal && g.cell !== r.rock);
      assert(g.extra > 0 && g.extra <= 4);
      let p = { at: r.start, stone: r.rock };
      let n = 0;
      while (p.at !== g.cell && n++ < r.par + g.extra) {
        const move = g.route[p.at + p.stone * 16];
        assert(move >= 0);
        const next = pushRock(r.walls, p, move);
        assert(next);
        p = next;
      }
      assert.equal(p.at, g.cell);
      assert.equal(n + r.costs[p.at + p.stone * 16], r.par + g.extra);
    }
  }
  const s = new Stones(991, pair),
    p = s.people[0],
    g = s.jewels[0],
    r = s.rooms[0];
  const move = (d: number) => {
    step(s, cardinal(d));
    wait(s, 10);
  };
  const index = () => p.at + p.stone * 16;
  while (!p.jewel && s.frame < 400) move(g.route[index()]);
  assert(p.jewel);
  const before = s.scores[0];
  step(s, tap());
  wait(s, 10);
  assert(!p.jewel);
  move(g.route[index()]);
  assert(p.jewel && s.scores[0] === before);
  while (!p.cleared && s.frame < 600) move(r.route[index()]);
  assert.equal(p.wins, 1);
  assert.equal(s.scores[0], 36 + 64 + 43 + Math.floor((s.duration * 60 - p.cleared) / 57));
});

test('59 the early route rewards holding until the landing, late corrections survive and idle neutral never scores', () => {
  const s = new Trail(23);
  for (const r of s.routes) {
    assert.notEqual(r[0], 1);
    assert(r.every((d, j) => !j || r[j - 1] !== d));
  }
  wait(s, s.start + 1);
  const d = s.route[0],
    target = key(d - 1),
    miss = key(((d + 1) % 3) - 1);
  while (s.count < s.earlyLine) s.tick([target, miss, idle, target], 1);
  assert(s.people[0].early && s.people[3].early);
  s.tick([target, miss, idle, miss], 1);
  while (s.count < s.deadline) s.tick([target, target, idle, target], 1);
  assert.deepEqual(s.scores, [16, 10, 0, 10]);
  assert.equal(s.preview, 1);
  wait(s, s.duration * 60 - s.frame);
  assert.equal(s.scores[2], 0);
});

test('60 catching one bright star under braking needs a sufficiently low speed and cannot be repeated', () => {
  const s = new Fireflies(83);
  wait(s, 14);
  assert(!s.bright(0) && s.bright(2));
  for (const [i, p] of s.people.entries())
    Object.assign(p, s.trail[2], { next: 2, vx: i === 2 ? 5 : 2.7, vz: 0 });
  const brake = tap(false, true);
  s.tick([brake, tap(), brake, idle], 1);
  assert.deepEqual(s.scores, [25, 10, 10, 10]);
  assert.equal(s.people[0].gems, 1);
  wait(s, 11, brake);
  assert.equal(s.scores[0], 25);
});

test('61 a throw lands only once, and a player who reads the lane can intercept it for a protected counter', () => {
  for (const blocked of [true, false]) {
    const s = new Capture(2, pair),
      [carrier, rival] = s.people;
    const labels = () => pair.map((id) => s.hud(id).primary);
    assert.deepEqual(labels(), ['奪う', '奪う']);
    Object.assign(carrier, s.center);
    if (blocked) Object.assign(rival, { x: s.homes[0].x * 0.55, z: s.homes[0].z * 0.55 });
    step(s, tap());
    assert.equal(s.owner, 0);
    assert.deepEqual(labels(), ['投げる', '奪う']);
    wait(s, 3);
    step(s, tap());
    assert(!s.toss && s.owner === 0);
    wait(s, 15);
    assert.equal(s.blocked(0), blocked);
    step(s, tap());
    assert.equal(s.owner, -1);
    assert.deepEqual(labels(), ['奪う', '奪う']);
    const flight = s.flag;
    assert('duration' in flight);
    for (let k = 0; k < 80 && s.toss; k++) step(s);
    assert(!s.toss);
    if (blocked) {
      assert.equal(s.owner, 1);
      assert.deepEqual(labels(), ['奪う', '投げる']);
      assert.equal(rival.catches, 1);
      assert.equal(s.scores[1], 4);
      assert(rival.shield);
      assert.equal(s.scores[0], 0);
      Object.assign(rival, s.homes[1]);
      step(s);
      assert.equal(s.scores[1], 34);
      assert.equal(carrier.goals, 0);
    } else {
      assert.equal(s.owner, -1);
      assert.equal(carrier.thrown, 1);
      assert.equal(carrier.goals, 1);
      assert.equal(s.scores[0], 30);
    }
    assert.deepEqual(labels(), ['奪う', '奪う']);
    wait(s, 65);
    assert.equal(carrier.goals + rival.goals, 1);
  }
});

test('61 walking the same ground twice cannot farm progress points, including after a steal', () => {
  const s = new Capture(19, pair),
    [a, b] = s.people;
  Object.assign(a, s.center);
  step(s, tap());
  const g = s.homes[0],
    forward = aim(g.x, g.z),
    back = aim(-g.x, -g.z);
  wait(s, 35, forward);
  wait(s, 10);
  const best = s.scores[0];
  assert(best > 0 && best < 5);
  wait(s, 28, back);
  wait(s, 10);
  Object.assign(b, { x: a.x + 1.17, z: a.z });
  step(s, idle, tap());
  assert.equal(s.owner, 1);
  wait(s, 53);
  step(s, tap());
  assert.equal(s.owner, 0);
  wait(s, 16, forward);
  assert.equal(s.scores[0], best);
});

test('62 a later correct jump scores independently after a failed net, with a wider non-perfect window', () => {
  const s = new Pursuit(778, pair),
    p = s.people[0];
  wait(s, s.start + 1);
  step(s, tap());
  wait(s, s.period - 1);
  assert(s.choosing && !p.cast && p.correct === 0);
  while (p.slot !== s.landingSlot && s.hop < s.open) {
    step(s, key(Math.sign(s.landingSlot - p.slot)));
    step(s);
  }
  wait(s, s.open - s.hop - 1);
  step(s, tap());
  wait(s, s.landing + 8 - s.hop);
  assert.equal(s.scores[0], 12);
  assert.equal(p.correct, 1);
  assert.equal(p.perfect, 0);
});

test('63 a short rest at a flower grants one burst, staying there cannot recharge it, thorns end the burst', () => {
  const s = new Canopy(29, pair),
    [a, b] = s.people;
  for (const p of [a, b]) Object.assign(p, { y: s.flowers[0], next: 2, stamina: 0.33 });
  wait(s, 14, idle, tap());
  assert(!a.bloom && !b.bloom);
  step(s, idle, tap());
  assert.equal(a.stamina, 1);
  assert.equal(a.bloom, 1);
  assert.equal(a.surge, 126);
  wait(s, 20, idle, tap());
  assert.equal(a.surge, 106);
  assert(!b.surge);
  const branch = s.branches[2];
  Object.assign(a, { y: branch.height - 0.015, pace: 4, lane: 1, x: 0 });
  branch.thorns = 1;
  step(s, tap());
  assert(a.stun && !a.surge);
});

test('64 lit pillars survive a drain and only a fresh hit on the final one completes the set', () => {
  const s = new Pinball(91, pair),
    p = s.people[0];
  function hit(n: number) {
    const b = bumpers[n];
    Object.assign(p, { x: b.x, y: b.y - b.r - ballRadius - 0.01, vx: 0, vy: 6 });
    step(s);
  }
  p.launch = 0;
  hit(0);
  assert.equal(p.lit, 0);
  p.deflect = 1;
  hit(0);
  assert.equal(p.lit, 1);
  const earned = s.scores[0];
  wait(s, 7);
  hit(0);
  assert.equal(s.scores[0], earned);
  for (const n of [1, 2, 3]) hit(n);
  assert.equal(p.lit, 15);
  Object.assign(p, { x: 0, y: 0.281, vy: -5, vx: 0 });
  step(s);
  assert.equal(p.lit, 15);
  assert(!p.deflect && p.launch > s.frame);
  wait(s, p.launch - s.frame);
  p.deflect = s.frame;
  p.struck = 0;
  hit(4);
  assert.equal(p.sets, 1);
  assert(p.full && p.award >= 53);
  assert.equal(p.lit, 0);
});

test('64 a deliberate single stroke launches higher than a hurried retry or both flippers together', () => {
  const s = new Pinball(17),
    [ready, tired, both] = s.people;
  step(s, idle, tap());
  wait(s, 24);
  for (const p of s.people) Object.assign(p, { x: 0.635, y: 1.175, vy: -3, vx: 0, launch: 0 });
  s.tick([tap(), tap(), tap(true, true), idle], 1);
  wait(s, 2);
  assert(ready.armed[1] && !tired.armed[1]);
  assert(ready.vy > both.vy && both.vy > tired.vy);
});

test('20 the final crest rewards reading the gold wake and starts a short deadline after the first finish', () => {
  const s = new Crossing(14, pair),
    [rider, other] = s.people;
  const platform = s.fleet.findIndex((o) => o.reptile && o.row === 10);
  assert(platform >= 0);
  const o = s.fleet[platform];
  Object.assign(o, { phase: 1, crest: 9.8 });
  Object.assign(rider, { x: 0, row: 10, top: 10, z: -10 * rowStep, raft: platform, rode: 1 });
  wait(s, 19);
  assert(!s.crest(0));
  step(s);
  assert(s.crest(0));
  step(s, key(0, -1, true));
  assert.equal(rider.toRow, s.end);
  assert.equal(rider.rides, 1);
  wait(s, 42);
  assert(rider.finished && !other.finished);
  assert.equal(s.ending, s.frame + 180);
  assert.equal(s.finale, '3.0');
  wait(s, 179);
  assert(!s.done);
  step(s);
  assert(s.done);
  assert.equal(s.order[0], 0);
});

test('21 leaving a crumbling tile in time for a safe landing is worth a single escape', () => {
  const s = new Bridge(3, pair),
    p = s.people[0];
  Object.assign(p, plankPosition(12), { slat: 12 });
  s.planks[12].drop = 32;
  wait(s, 38, key(0.55, 0, true));
  assert.equal(p.slat, 13);
  assert.equal(p.escapes, 1);
  assert.equal(p.points, 5);
  wait(s, 22);
  assert.equal(p.points, 5);
});

test('62 every next-frame green or gold prediction agrees with the real press, including the edges', () => {
  for (const offset of [-18, -17, -6, -5, 5, 6, 8, 9]) {
    const s = new Pursuit(41, pair),
      p = s.people[0];
    wait(s, s.start + 1);
    while (p.slot !== s.landingSlot && s.hop < 32) {
      step(s, key(Math.sign(s.landingSlot - p.slot)));
      step(s);
    }
    wait(s, s.landing + offset - s.hop - 1);
    const preview = s.cueValue;
    step(s, tap());
    wait(s, Math.max(0, s.landing + 8 - s.hop));
    assert.equal(preview, offset < -17 || offset > 8 ? 0 : Math.abs(offset) <= 5 ? 20 : 12);
    assert.equal(s.scores[0], preview);
  }
});

test('20 a forecast of a two-row spring remains valid through its last visible frame', () => {
  for (const when of [18, 19, 20, 21, 22, 23, 62, 63, 64, 65]) {
    const s = new Crossing(331, pair);
    const raft = s.fleet.findIndex((o) => o.reptile);
    const o = s.fleet[raft];
    Object.assign(o, { row: 5, crest: 9.8, phase: o.cycle - 145 });
    s.surfaces[raft] = s.at(raft, 0);
    Object.assign(s.people[0], { x: 0, row: 5, z: -5 * rowStep, raft });
    wait(s, when, key(0, -1));
    const p = s.people[0],
      visible = s.surfaces[raft].spring;
    assert.equal(p.previewRow, visible ? 7 : 6);
    step(s, key(0, -1, true));
    assert.equal(p.toRow, visible ? 7 : 6);
  }
});
