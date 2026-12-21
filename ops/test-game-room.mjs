/* node ops/test-game-room.mjs — no external dependencies, no network. */
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { readFileSync } from 'node:fs';
const read = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const timers = new Map(),
  store = new Map();
let tick = 13,
  serial = 0;
function after(fn, ms = 0) {
  const id = ++serial;
  timers.set(id, { fn, at: tick + ms });
  return id;
}
function advance(ms) {
  const next = tick + ms;
  while (timers.size) {
    const [id, { fn, at }] = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
    if (at > next) break;
    tick = at;
    timers.delete(id);
    fn(tick);
  }
  tick = next;
}
class Audio {
  destination = {};
  state = 'running';
  currentTime = 1;
  async suspend() {
    this.state = 'suspended';
  }
  async resume() {
    this.state = 'running';
  }
  createGain() {
    return {
      gain: {
        cancelScheduledValues() {},
        setValueAtTime(value) {
          this.value = value;
        },
        setTargetAtTime(value) {
          this.value = value;
        },
      },
      connect(dest) {
        this.out = dest;
      },
    };
  }
}
const factory = () => {
  const scope = {
    performance: { now: () => tick },
    setTimeout: after,
    clearTimeout: (id) => timers.delete(id),
    requestAnimationFrame: (fn) => after(fn, 16),
    cancelAnimationFrame: (id) => timers.delete(id),
    localStorage: { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) },
    document: Object.assign(new EventTarget(), { currentScript: { dataset: { game: 'test' } } }),
    addEventListener() {},
    Event,
    URL,
  };
  runInNewContext(read('asobi-runtime.js'), scope);
  return scope.AsobiRoom;
};
const r = factory(),
  c = r.clock;
let log = [];
const push = (k) => log.push([k, c.performance.now()]);
const loop = c.setInterval(push, 10, 'beat');
c.setTimeout(push, 15, 'bell');
c.requestAnimationFrame((t) => {
  assert.equal(t, c.performance.now());
  push('frame');
});
advance(7);
const ctx = new Audio();
const main = r.output(ctx),
  fx = r.output(ctx, 'effects'),
  music = r.output(ctx, 'music');
assert.equal(r.output(ctx, 'effects'), fx);
assert.equal(fx.out, main);
assert.equal(music.out, main);
assert.equal(main.out, ctx.destination);
r.setVolume('effects', 40);
r.setVolume('music', 20);
r.setVolume('master', 75);
assert.deepEqual([main.gain.value, fx.gain.value, music.gain.value], [0.75, 0.4, 0.2]);
r.setVolume('muted', true);
assert.equal(main.gain.value, 0);
assert.equal(factory().levels.muted, true);
r.setVolume('muted', false);
assert.equal(main.gain.value, 0.75);
r.pause();
r.pause();
assert.equal(ctx.state, 'suspended');
advance(124000);
assert.equal(c.performance.now(), 20);
assert.equal(log.length, 0);
assert.equal(timers.size, 0);
const doomed = c.setTimeout(() => assert.fail(), 25);
c.clearTimeout(doomed);
c.setTimeout(push, 5, 'menu');
r.resume();
r.resume();
assert.equal(ctx.state, 'running');
// RAF waits for the next display refresh. Timers keep only the time remaining.
advance(16);
assert.deepEqual(log, [
  ['beat', 23],
  ['menu', 25],
  ['bell', 28],
  ['beat', 33],
  ['frame', 36],
]);
assert.equal(c.stamp(tick - 3), 33);
c.clearInterval(loop);
for (let i = 0; i < 100; i++) {
  const f = c.requestAnimationFrame(() => assert.fail());
  r.pause();
  advance(56400);
  c.cancelAnimationFrame(f);
  r.resume();
}
assert.equal(timers.size, 0);
r.connect({ online: () => true });
assert.equal(r.pause(), false);
assert.equal(c.paused, false);
advance(32);
assert.equal(c.performance.now(), 68);
assert.equal(factory().levels.effects, 40);
const { default: catalog } = await import('../home-catalog.js');
const scope = { window: {} };
runInNewContext(read('asobi-guides.js'), scope);
for (const game of catalog.games) {
  const guide = scope.window.AsobiGuides[game.id];
  assert.equal(guide?.[1]?.length, 3, game.id);
}
console.log(
  'PASS game clock, 100 pause cycles, event timestamps, live matches, audio mix and ' +
    catalog.games.length +
    ' guides',
);
