// node darts/test-rules.mjs
// The game is loaded as classic scripts. Give it inert paint, timers and
// storage so we can exercise its actual scoring path without a browser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
const skip = () => {};
const nodes = new Map();
function element(id) {
  if (!nodes.has(id))
    nodes.set(id, {
      style: { setProperty: skip },
      classList: { toggle: skip, add: skip, remove: skip },
      dataset: {},
      children: [],
      setAttribute: skip,
      addEventListener: skip,
      closest: () => element('root'),
      querySelectorAll: () => [],
      insertAdjacentHTML: skip,
      append: skip,
      remove: skip,
      getContext: () => ({ save: skip, resetTransform: skip, clearRect: skip, restore: skip }),
    });
  return nodes.get(id);
}
const context = createContext({
  window: { addEventListener: skip },
  document: {
    addEventListener: skip,
    getElementById: element,
    createElement: element,
    body: element('body'),
    documentElement: element('html'),
    querySelectorAll: () => [],
  },
  matchMedia: () => ({ matches: true }),
  addEventListener: skip,
  requestAnimationFrame: skip,
  cancelAnimationFrame: skip,
  ResizeObserver: class {
    observe() {}
  },
  setTimeout: () => 1,
  clearTimeout: skip,
  crypto,
  AbortController,
  performance,
  assert,
});
for (const name of [
  'party',
  'board',
  'workshop',
  'rival',
  'flight',
  'modes',
  'ranking',
  'arena',
  'sound',
  'game',
]) {
  runInContext(readFileSync(new URL('./' + name + '.js', import.meta.url), 'utf8'), context, {
    filename: name + '.js',
  });
}
runInContext('(' + tests.toString() + ')()', context);
console.log('Darts — 22 modes, sectors, out rules, scoring, party, medals, input timing and flight passed');
function tests() {
  const start = (entry, opponent = 'local', out = 'open', bull = 'fat') => {
    rules = { entry, opponent, out, bull, bonus: [0, 0] };
    reset();
  };
  const fire = (n = 25, m = 2) => play(...targetCenter(n, m));
  assert.equal(Object.keys(names).length, 22);
  for (const entry of Object.keys(names)) {
    start(entry);
    assert.equal(cap(), is01() ? (+mode >= 701 ? 20 : 15) : cricket() || mode === 'balloon' ? 20 : 8);
    assert.equal(player, 0);
    assert.equal(round, 1);
    fire(20, 3);
    if (mode !== 'balloon') {
      fire(20, 1);
      fire(4, 2);
    }
    assert(busy && waiting);
    assert(finishPause());
    assert.equal(player, 1);
    assert.equal(round, 1);
    assert(!finishPause());
  }
  for (let i = 0; i < nums.length; i++) {
    const n = nums[i];
    for (const [key, lo, hi, m] of bands) {
      for (const frac of [-0.499, 0, 0.499]) {
        const h = hit(...polar((lo + hi) / 2, (i + frac) * rad));
        assert.equal(h.key, key + n);
        assert.equal(h.v, n * m);
      }
    }
  }
  assert.equal(hit(0, -170).key, 'D20');
  assert.equal(hit(0, -170.01).label, 'MISS');
  assert.equal(hit(0, boardSize.innerBull).key, 'SB');
  assert.equal(hit(0, boardSize.bull).key, 'I3');
  for (const kind of ['open', 'double', 'master']) {
    for (const bull of ['fat', 'split']) {
      start('501', 'local', kind, bull);
      assert.equal(pointsOf(hit(9, 0)), bull === 'fat' ? 50 : 25);
      assert.equal(finishes(hit(9, 0)), kind !== 'double');
      assert.equal(finishes(hit(0, -100)), kind !== 'double');
      assert.equal(finishes(hit(0, -132)), kind === 'open');
      // Independent reachable totals: start with every legal finishing
      // dart, prepend 0-2 ordinary hits, compare all possible checkouts.
      const hs = [hit(0, 0), hit(10, 0), ...nums.flatMap((n) => [1, 2, 3].map((m) => hit(...targetCenter(n, m))))];
      let totals = new Set(hs.filter(finishes).map(pointsOf));
      for (let count = 1; count <= 3; count++) {
        for (let total = 1; total <= 181; total++) {
          const path = checkoutRoute(total, count);
          assert.equal(!!path.length, totals.has(total));
          if (path.length) {
            assert(path.length <= count && finishes(path.at(-1)));
            assert.equal(
              path.reduce((n, h) => n + pointsOf(h), 0),
              total,
            );
          }
        }
        totals = new Set([...totals, ...[...totals].flatMap((a) => hs.map((h) => a + pointsOf(h)))]);
      }
    }
  }
  start('301', 'local', 'double', 'split');
  fire(20, 3);
  fire(20, 3);
  fire(20, 3);
  assert.equal(impacts[2].award, 'TON 80');
  finishPause();
  fire();
  fire();
  fire();
  assert.equal(impacts[5].award, 'THREE IN THE BLACK');
  finishPause();
  fire(20, 3);
  fire(20, 3);
  assert.equal(scores[0], 121);
  assert(darts.at(-1).bust);
  for (const kind of ['cr', 'cut']) {
    start(kind);
    fire(20, 3);
    fire(19, 3);
    fire(18, 3);
    assert.equal(impacts[2].award, 'WHITE HORSE');
    finishPause();
    fire(17, 3);
    fire(17, 1);
    assert.equal(scores[kind === 'cut' ? 0 : 1], 17);
  }
  start('cc');
  fire(19, 3);
  fire(20, 3);
  assert.equal(scores[0], 60);
  start('center');
  fire();
  play(9, 0);
  play(0, 171);
  assert.equal(scores[0], 1100);
  start('eagle');
  fire();
  play(9, 0);
  fire(20, 3);
  assert.equal(scores[0], 75);
  start('multi');
  fire(20, 3);
  fire(20, 3);
  fire(20, 3);
  assert.equal(scores[0], 360);
  start('jack');
  fire(20, 3);
  assert.equal(pot, 70);
  fire();
  assert.equal(scores[0], 130);
  assert.equal(pot, 50);
  start('exact');
  party.goals[0] = 100;
  fire();
  fire(20, 2);
  fire(10, 1);
  assert.equal(scores[0], 150);
  start('treasure');
  party.maps[0] = { 1: 'gold', 2: 'steal', 3: 'trap' };
  scores[1] = 40;
  fire(1, 1);
  fire(2, 1);
  fire(3, 1);
  assert.deepEqual(scores, [70, 10]);
  start('territory');
  fire(7, 3);
  fire(7, 2);
  fire(11, 2);
  finishPause();
  fire(7, 2);
  assert.equal(party.owners[7].shield, 1);
  fire(7, 1);
  assert.deepEqual(scores, [11, 7]);
  start('balloon');
  party.pressure = party.limit - 14;
  play(0, 200);
  assert(party.popped);
  assert.deepEqual(scores, [0, 0]);
  const samples = [
    { t: 0, x: 0, y: 0 },
    { t: 40, x: 80, y: 0 },
    { t: 110, x: 150, y: 140 },
  ];
  assert.deepEqual(releaseSpeed(samples), [110 / 90, 140 / 90]);
  assert.deepEqual(releaseSpeed([...samples, { ...samples.at(-1), t: 220 }]), [0, 0]);
  assert.deepEqual(
    releaseSpeed([
      { x: 0, y: 0, t: 0 },
      { x: 16, y: 0, t: 5 },
    ]),
    [0.5, 0],
  );
  // Group on the exact same point, including both sides of every wire.
  // Seating and small deflections may move the mesh, never the segment.
  const tangent = [313, 546, 8320];
  for (const edge of [0, ...Object.values(boardSize), 194.999]) {
    for (const delta of [-1e-6, 1e-6]) {
      for (let sector = 0; sector < 20; sector++) {
        for (const fraction of [-.499999, 0, .499999]) {
          const [x,y] = polar(Math.max(0, edge + delta), (sector + fraction) * rad);
          const pins = [];
          for (let n=0; n<3; n++) {
            const pose = landingPose(x, y, tangent, pins);
            assert(pose, 'No socket at ' + [x,y,n]);
            const {seat,dir} = pose;
            assert.equal(hit(seat.x,seat.y).key,hit(x,y).key);
            assert(seat.offset <= 64 && (!n ? seat.offset < 20 : true));
            if (!n) assert(Math.hypot(...dir.map((v,i)=>v-norm(tangent)[i]))<1e-8);
            assert(pins.every(pin=>pin.seat.x !== seat.x || pin.seat.y !== seat.y));
            pins.push(pose);
          }
        }
      }
    }
  }
  assert.equal(landingPose(195,0,tangent,[]),null);
  assert.equal(landingPose(90,-300,tangent,[]),null);
  let previous = -Infinity;
  for (let weight = 14; weight <= 26; weight++) {
    kit.weight = weight;
    const start = hold({ x: -11, y: 62 });
    swipeFlight(start, 0.5, -1.6);
    const { seconds, velocity, last } = flight;
    const f = (6200 + (3100 * Math.hypot(0.5, 1.6)) / (Math.hypot(0.5, 1.6) + 1.2)) * Math.sqrt(20 / weight);
    assert(Math.abs(velocity[2] - f) < 1e-8);
    assert(Math.abs(last.pos[2] - 2400) < 1e-8);
    assert(seconds > previous);
    previous = seconds;
    const steer = 370 / (1 + Math.hypot(0.5, 1.6) / 3.5);
    const y = (start[1] * 2400) / start[2] + seconds * (-1.6 * steer - 759 + 3300 * seconds);
    assert(Math.abs(last.pos[1] - y) < 1e-8);
    for (const hz of [30, 60, 90, 120]) {
      const frames = Math.ceil(seconds * hz);
      const p = atTime(flight, Math.min(frames / hz, seconds));
      assert.deepEqual(p, last);
    }
  }
}

// Cross-check the production referee without network or live storage.
const referee = readFileSync(new URL('../ops/multiplayer-worker.js', import.meta.url), 'utf8')
  .replace(/^import .*$/gm, '')
  .replace('export default', 'const worker =')
  .replaceAll('export class', 'class');
const GameRoom = runInContext('class DurableObject {}\n' + referee + '\nGameRoom', createContext({ crypto }));
const room = new GameRoom();
const { boardSize, hit, polar, rad } = runInContext('({ boardSize, hit, polar, rad })', context);
for (const radius of Object.values(boardSize)) {
  for (const offset of [-1e-6, 0, 1e-6]) {
    for (let i = 0; i < 40; i++) {
      const [x, y] = polar(radius + offset, i * rad / 2);
      const r = { options: { mode: 'cu', bull: 'split' } };
      room.start(r);
      room.dartMove(r, {x, y});
      const h = hit(x, y);
      assert.deepEqual([h.n, h.m, h.key === 'SB' ? 25 : h.v], [r.last.n, r.last.m, r.last.v]);
    }
  }
}
let stored;
room.ctx = { storage: {
  put: (_, r) => { stored = structuredClone(r); },
  get: () => structuredClone(stored),
  setAlarm: skip,
} };
const options = { mode: 'cr', bull: 'split' };
await room.create({ game: 'darts', options, name: 'P1', token: 'A' });
let state = await room.action({ type: 'join', game: 'darts', name: 'P2' }, 'B');
const tokens = ['A','B'];
const firstSeat = state.turn;
const move = (seat, x, y, seq = state.seq) => room.action({ type: 'move', seq, move: {x,y} }, tokens[seat]);
await assert.rejects(move(1-firstSeat,0,0));
await assert.rejects(move(firstSeat,NaN,0));
context.state = state;
context.structuredClone = structuredClone;
runInContext(`
  window.AsobiOnline = class {
    constructor(game, cb) { this.cb = cb; this.active = true; this.seat = 0; this.panel = {}; }
    canPlay() { return this.seat === player; }
  };
  online = connect();
  online.cb.start(state);
  paintPins = () => {};
`, context);
function sync() {
  context.state = state;
  runInContext('online.seq = state.seq; online.cb.state(state)', context);
}
sync();
for (const n of [20,19,18]) {
  const [x,y] = runInContext('targetCenter(' + n + ',3)', context);
  state = await move(firstSeat,x,y);
  sync();
  assert.equal(state.darts.marks[firstSeat][n],3);
  await assert.rejects(move(firstSeat,x,y,state.seq-1));
  const poll = await room.action({ type:'poll' }, tokens[1-firstSeat]);
  assert.deepEqual(structuredClone(poll.darts), structuredClone(state.darts));
}
assert.equal(state.turn,1-firstSeat);
assert.equal(runInContext('impacts.at(-1).award',context),'WHITE HORSE');
assert.equal((await room.action({type:'leave'},'B')).winner,0);
console.log('720 referee boundary samples, room sync, turn, invalid moves, WHITE HORSE and leave passed');

// No network. Verify profile binding, ranking key and retry deduplication.
const posts = [];
context.asobiApi = (url) => url;
context.fetch = async (url, options) => {
  assert.equal(url, '/api/ranks');
  posts.push(JSON.parse(options.body));
  return {ok: posts.length > 1};
};
await runInContext(`(async () => {
  online = null;
  window.asobiPlayer = {get: () => ({id:'local-test',name:'試投'})};
  rules = {entry:'501', opponent:'solo', out:'double', bull:'split', bonus:[0,0]};
  reset();
  scores[0] = 0;
  rankedThrows[0] = 12;
  recordResults(0);
  await sending;
  assert.equal(pending.length, 1);
  await syncRanks();
  assert.equal(pending.length, 0);
})()`,context);
assert.equal(posts.length, 2);
assert.deepEqual(posts[0],posts[1]);
assert.deepEqual([posts[0].board,posts[0].score,posts[0].playerId,posts[0].name],
  ['501-double-split',-12,'local-test','試投']);
console.log('Profile, ranking key, failed upload and retry with same record ID passed');
