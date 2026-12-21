// Exercise the deployed GameRoom handler with local, copy-on-read storage.
// No Worker credentials, live records or calls to external services.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
let clock = 2000000;
const code = await readFile(new URL('multiplayer-worker.js', import.meta.url), 'utf8');
const source = code
  .replace(/^import .*;$/gm, '')
  .replace('export default', 'const worker =')
  .replaceAll('export class', 'class');
const GameRoom = runInNewContext(source + '\nGameRoom', {
  crypto,
  DurableObject: class {},
  Date: { now: () => clock },
});
const game = 'gravity-crash';
const host = crypto.randomUUID(),
  guest = crypto.randomUUID();
async function create(stage = 'normal') {
  const room = new GameRoom();
  const store = new Map();
  room.ctx = {
    storage: {
      get: async (k) => structuredClone(store.get(k)),
      put: async (k, v) => store.set(k, structuredClone(v)),
      setAlarm: async () => {},
    },
  };
  await room.create({ code: '01234567', game, options: { stage }, token: host, name: '青' });
  const send = (token, type, params = {}) => room.action({ type, ...structuredClone(params) }, token);
  const blue = (type, data) => send(host, type, data),
    red = (type, data) => send(guest, type, data);
  assert.equal((await blue('poll')).phase, 'waiting');
  await assert.rejects(send('', 'join', { game }));
  assert.equal((await red('join', { game, name: '赤' })).turn, 0);
  return { blue, red };
}
function make(deck = false) {
  const body = [0, 4, 0, 0, 0, 0, 1, 0, 1];
  return {
    n: deck ? 8 : 0,
    variant: 0,
    seed: 42,
    side: 0,
    phase: 'turn',
    used: 0,
    time: 60,
    winner: -1,
    bodies: Array.from({ length: deck ? 40 : 16 }, () => body.slice()),
    posts: Array.from({ length: 64 }, (_, i) => (i < (deck ? 24 : 16) ? [0, 1.005] : [2, -0.065])),
  };
}
function down(s, i) {
  s.phase = 'sink';
  s.used++;
  s.posts[i] = [1, 0.54];
  s.time = Math.max(0, s.time - 0.7);
}
{
  const { blue, red } = await create();
  const snapshot = make();
  const sync = (ack = 0) => blue('sync', { ack, snapshot });
  await assert.rejects(red('sync', { ack: 0, snapshot }));
  await assert.rejects(blue('sync', { ack: 0, snapshot: make(true) }));
  await sync();
  for (const invalid of [
    { bodies: [] },
    { posts: [] },
    { variant: 27 },
    { seed: 19 },
    { side: 1 },
    { time: 75 },
    { phase: 'ended', winner: 1 },
  ]) {
    await assert.rejects(blue('sync', { ack: 0, snapshot: { ...snapshot, ...invalid } }));
  }
  await assert.rejects(red('move', { move: { kind: 'down', i: 2 } }));
  await assert.rejects(blue('move', { move: { kind: 'down', i: 63 } }));
  const move = { kind: 'down', i: 2, round: 0, serial: 0 };
  const [a, b] = await Promise.allSettled([blue('move', { move }), blue('move', { move })]);
  assert.equal(a.value.pending.id, 1);
  assert.equal(b.status, 'rejected');
  assert.equal((await red('poll')).pending.i, 2);
  const fake = structuredClone(snapshot);
  down(fake, 3);
  await assert.rejects(blue('sync', { ack: 1, snapshot: fake }));
  down(snapshot, 2);
  await sync(1);
  assert.equal((await red('poll')).pending, null);
  snapshot.posts[2] = [2, -0.019];
  snapshot.phase = 'safe';
  await sync(1);
  snapshot.phase = 'turn';
  await sync(1);
  await assert.rejects(blue('move', { move }));
  await assert.rejects(blue('move', { move: { kind: 'down', i: 2 } }));
  await assert.rejects(blue('sync', { ack: 1, snapshot: { ...snapshot, phase: 'crash' } }));
  const change = await blue('move', { move: { kind: 'change' } });
  snapshot.phase = 'change';
  await sync(change.pending.id);
  Object.assign(snapshot, { phase: 'turn', time: 60, side: 1, used: 0 });
  assert.equal((await sync(2)).turn, 1);
  const redMove = { kind: 'down', i: 4, round: 1, serial: 2 };
  assert.equal((await red('move', { move: redMove })).pending.seat, 1);
  down(snapshot, 4);
  await sync(3);
  snapshot.phase = 'crash';
  snapshot.bodies[1][1] = 2.75;
  await sync(3);
  snapshot.phase = 'ended';
  snapshot.winner = 1;
  await assert.rejects(sync(3));
  snapshot.winner = 0;
  assert.equal((await sync(3)).winner, 0);
  assert.equal((await red('leave')).winner, 0);
}
for (const auto of ['deadline', 'change']) {
  const { blue, red } = await create('deck');
  const snapshot = make(true);
  let ack = 0;
  const sync = () => blue('sync', { ack, snapshot });
  await sync();
  if (auto === 'deadline') {
    clock += 30000;
    await red('poll');
    await blue('poll');
    clock += 30020;
    snapshot.time = 0;
    await assert.rejects(blue('move', { move: { kind: 'down', i: 4 } }));
  } else ack = (await blue('move', { move: { kind: 'change' } })).pending.id;
  for (const i of [5, 8, 6]) {
    down(snapshot, i);
    await sync();
    snapshot.posts[i] = [2, -0.02];
    snapshot.phase = 'safe';
    await sync();
  }
  snapshot.phase = 'change';
  await sync();
  Object.assign(snapshot, { phase: 'turn', time: 60, side: 1, used: 0 });
  await sync();
  await assert.rejects(red('move', { move: { kind: 'down', i: 5 } }));
  assert.equal((await red('move', { move: { kind: 'down', i: 4 } })).pending.i, 4);
  assert.equal((await red('leave')).winner, 0);
}
{
  const { blue } = await create();
  clock += 45001;
  const done = await blue('poll');
  assert.equal(done.phase, 'ended');
  assert.equal(done.winner, 0);
}
// The host can miss the short change phase when a poll spans the deadline.
// Never accept an early pass or silently skip an automatic three-post penalty.
for (const drops of [0, 1, 2]) {
  const { blue, red } = await create();
  const snapshot = make();
  const sync = (ack) => blue('sync', { ack, snapshot });
  await sync(0);
  clock += 30000;
  await red('poll');
  snapshot.time = 30;
  await sync(0);
  for (let i = 0; i < drops; i++) {
    const { pending } = await blue('move', { move: { kind: 'down', i } });
    down(snapshot, i);
    await sync(pending.id);
    snapshot.posts[i] = [2, -0.02];
    snapshot.phase = 'turn';
    await sync(pending.id);
  }
  clock += 26000;
  snapshot.time = 4;
  await sync(drops);
  Object.assign(snapshot, { side: 1, time: 60, used: 0 });
  await assert.rejects(sync(drops));
  clock += 6000;
  if (!drops) await assert.rejects(sync(0));
  else {
    const state = await sync(drops);
    assert.equal(state.turn, 1);
    assert.equal(state.round, 1);
    assert.equal((await red('move', { move: { kind: 'down', i: 4 } })).pending.seat, 1);
  }
}
console.log(
  'PASS. Gravity rooms, host and guest permissions, automatic drops, deadlines, replays, duplicates, winner, leave and timeout.',
);
