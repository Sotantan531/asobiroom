import assert from 'node:assert/strict';
import {
  BASE,
  LIMIT,
  H,
  base,
  swing,
  speed,
  start,
  place,
  evaluate,
  tolerance,
  position,
  debris,
  zone,
} from './sky-stack/floors.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`);
const line = (s, d = 0) => s.moving.start + (1000 * (LIMIT + d)) / s.moving.speed;
for (let n = 0; n < 120; n++) {
  const p = base(),
    m = swing(p, n, 937);
  assert.equal(m.axis, n % 2 ? 'z' : 'x');
  assert.equal(m.sign, n % 4 < 2 ? -1 : 1);
  assert.equal(speed(n), 3.15 + Math.min(n * 0.115, 9));
  assert.equal(zone(n), Math.min(4, Math.floor(n / 15)));
  for (const width of [BASE, 2.7, 1, 0.011]) {
    const k = m.axis === 'x' ? 'a' : 'b';
    const prev = { ...p, [k]: width };
    near(tolerance(width), Math.min(0.1, Math.max(0.025, width * 0.065)));
    for (const delta of [0, 0.91, -0.37, 0.012, -3.4999, 3.6, -4.5]) {
      const q = { ...m, [m.axis]: m.anchor + delta, dir: 1 };
      const event = evaluate(prev, q, 4);
      assert.equal(event.miss, Math.abs(delta) >= width);
      assert.equal(event.perfect, Math.abs(delta) <= tolerance(width) && !event.miss);
      assert.equal(event.bonus, event.perfect);
      if (event.miss) continue;
      if (event.perfect) {
        near(event.q[k], Math.min(BASE, width + 0.36));
        near(event.q[m.axis] + event.q[k] / 2, prev[m.axis] + width / 2);
      } else {
        near(event.q[k] + event.cut[k], width);
        near(event.q[m.axis], Math.max(prev[m.axis], q[m.axis]));
        near(event.cut[m.axis], delta > 0 ? prev[m.axis] + width : q[m.axis]);
        near(debris({ cut: event.cut, axis: m.axis, delta }, 0.5).y, H - 1.5);
      }
    }
  }
  // Probe both directions and reversals, including a long running tab.
  for (const sweep of [0, 1, 12, 10000])
    for (const frac of [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]) {
      const at = m.start + ((4 * sweep + frac) * LIMIT * 1000) / m.speed;
      const pos = position(m, at);
      near(pos[m.axis], m.anchor + LIMIT * m.sign * (Math.abs(2 - frac) - 1));
      const event = evaluate(p, pos, 0);
      near(position(m, at + (event.early ? 1 : -1) * event.milliseconds)[m.axis], m.anchor);
    }
}
let common;
for (const hz of [24, 30, 60, 90, 120, 144]) {
  const s = start(4321);
  let t = s.since;
  for (let n = 1; n <= 100; n++) {
    const at = line(s);
    while (t < at) {
      position(s.moving, t);
      t += 1000 / hz;
    }
    assert.ok(place(s, at).perfect);
    assert.equal(place(s, at + 74.999), undefined);
    assert.equal(s.floor, n);
    assert.equal(s.combo, n);
    near(s.stack.at(-1).y, H * n);
  }
  assert.equal(s.stack.length, 65);
  assert.equal(s.log.length, 65);
  common ??= s;
  assert.deepEqual(s, common);
}
const game = start(0);
place(game, line(game, 0.8));
place(game, line(game, -0.28));
for (let i = 0; i < 5; i++) place(game, line(game));
assert.equal(game.restore, 1);
near(game.stack.at(-1).a, 3.06);
near(game.stack.at(-1).b, BASE);
assert.equal(place(game, game.earliest).miss, true);
assert.equal(place(game, 1e6), undefined);
assert.equal(game.floor, 7);
assert.equal(game.maxCombo, 5);
assert.equal(debris(game.log.at(-1), 2.21), null);
console.log('PASS SKY STACK · 120 speeds × 32 phases · 3360 contacts · six rates × 100 floors · recovery and miss');
