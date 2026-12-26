// Node 24. Run only against the isolated local workerd described in KYUDO-ONLINE.md.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { PROTOCOL } from '../kyudo-range/online-rules.js?v=kyudo20261227';
import { TEMPO } from '../kyudo-range/flight.js?v=kyudo20261227';

const base = 'http://127.0.0.1:8791/kyudo-online/';
const origin = 'http://127.0.0.1:3000';
const headers = { Origin: origin, 'Content-Type': 'application/json' };
const players = [0, 1].map((seat) => Array.from({ length: 6 }, (_, i) => ({
  name: (seat ? '東' : '西') + (i + 1), gender: seat ? 'female' : 'male',
  model: i % 2 ? 'chikucho' : 'sojin', kg: i % 2 ? 40 : 16, style: i % 2 ? 'shamen' : 'shomen',
})));
const post = async (body, path = 'match', status = 200) => {
  const response = await fetch(base + path, {
    headers, method: 'POST', body: JSON.stringify({ protocol: PROTOCOL, ...body }),
  });
  const value = await response.json();
  assert.equal(response.status, status, value.error);
  return value;
};
async function client(id, authenticated = true, protocol = PROTOCOL) {
  const ws = new WebSocket(base.replace('http', 'ws') + 'socket/' + id.code, { headers: { Origin: origin } });
  const send = (type, other = {}) => ws.send(JSON.stringify({ type, ...other }));
  const packets = [];
  let last = null;
  ws.addEventListener('message', (e) => {
    if (e.data === 'pong') return;
    const msg = JSON.parse(e.data);
    if (msg.type === 'state') last = msg;
    packets.push(msg);
  });
  const listen = async (check) => {
    for (let i = 0; i < 500; i++) {
      const index = packets.findIndex(check);
      if (index >= 0) return packets.splice(0, index + 1).pop();
      await delay(10);
    }
    assert.fail('No matching packet. Last state ' + JSON.stringify(last));
  };
  const ready = (n = 1) => send('ready', { roster: players[last.seat].slice(0, n) });
  await once(ws, 'open', { signal: AbortSignal.timeout(5000) });
  send('auth', { protocol, ticket: id.ticket });
  if (authenticated) {
    const s = await listen((x) => x.type === 'state');
    assert.equal(s.code, id.code);
    assert.equal(s.protocol, protocol);
    assert(!JSON.stringify(s).includes('ticket'));
  } else {
    const [closed] = await once(ws, 'close', { signal: AbortSignal.timeout(5000) });
    assert.equal(closed.code, 4003);
  }
  return { ws, ready, send, listen, get state() { return last; } };
}

const v = await (await fetch(base + 'version')).json();
assert.deepEqual(v, { game: 'kyudo', protocol: PROTOCOL, channel: 'local' });
for (const Origin of ['https://asobiroom.net', 'https://asobiroom-dev.aza106302.workers.dev', 'https://invalid.example']) {
  assert.equal((await fetch(base + 'match', { method: 'POST', headers: { Origin } })).status, 403);
}
const preflight = await fetch(base + 'match', { method: 'OPTIONS', headers });
assert.equal(preflight.status, 204);
assert.equal(preflight.headers.get('access-control-allow-origin'), origin);
await post({ kind: 'private', protocol: 0 }, 'match', 409);
await post({ kind: 'join', code: 'invalid' }, 'match', 409);
await post({ kind: 'random', name: 'a'.repeat(2050) }, 'match', 400);

// Private code, an invalid key, preparation barrier and team roster.
{
  const options = { battle: 'team', target: 'star', lanes: 6, arrows: 2, division: 'separate' };
  const host = await post({ kind: 'private', options, name: '弓手' });
  const a = await client(host);
  assert.equal(a.state.seat, 0);
  await client({ ...host, ticket: crypto.randomUUID() }, false);
  a.ready(6);
  await a.listen((s) => s.rejected);
  const guest = await post({ kind: 'join', code: host.code, name: '妻手' });
  await post({ kind: 'join', code: host.code }, 'match', 409);
  const b = await client(guest);
  assert.equal(b.state.seat, 1);
  assert.equal(b.state.options.lanes, 6);
  assert.equal(b.state.options.target, 'star');
  a.ready(5);
  await a.listen((s) => s.rejected);
  a.ready(6);
  const one = await b.listen((s) => s.players?.[0].ready);
  assert.equal(one.phase, 'lobby');
  a.send('unready');
  await b.listen((s) => !s.players?.[0].ready);
  b.ready(6);
  a.ready(6);
  const [started, mirrored] = await Promise.all([a, b].map((c) => c.listen((s) => s.phase === 'playing')));
  assert.deepEqual(started.turn, mirrored.turn);
  assert.deepEqual(started.players, mirrored.players);
  assert.equal(mirrored.players[0].roster[1].kg, 40);
  assert.equal(mirrored.players[1].roster[0].gender, 'female');
  const t = started.turn;
  const [player, observer] = t.seat ? [b, a] : [a, b];
  player.send('release', { id: t.id, x: 0, y: 0, hit: true });
  await player.listen((s) => s.rejected);
  await delay(Math.max(0, t.at + TEMPO.prep * 1000 - started.now + 100));
  observer.send('begin', { id: t.id });
  await observer.listen((s) => s.rejected);
  player.send('begin', { id: t.id });
  await observer.listen((s) => s.turn?.began);
  player.send('aim', { id: t.id, x: 0.028, y: 0 });
  const sample = await observer.listen((s) => s.type === 'aim');
  assert.equal(sample.turn.id, t.id);
  player.ws.close();
  await observer.listen((s) => s.players?.[t.seat].absentUntil > s.now);
  const resume = await client(t.seat ? guest : host);
  assert.deepEqual(resume.state.turn, sample.turn);
  await observer.listen((s) => s.players?.[t.seat].absentUntil === null);
  resume.send('release', { id: t.id, x: 0.08, y: 0, points: 200 });
  await resume.listen((s) => s.rejected);
  resume.send('release', { id: t.id, x: 0.08, y: 0 });
  const [shot, view] = await Promise.all([resume, observer].map((c) => c.listen((s) => s.last?.turn.id === t.id)));
  assert.deepEqual(shot.last, view.last);
  assert.equal(shot.last.verdict.hit, false);
  assert.equal(shot.last.early, true);
  assert.equal(shot.turn.id, 2);
  assert(Number.isFinite(shot.turn.at));
  assert.equal(shot.turn.seat, 1 - t.seat);
  resume.send('release', { id: t.id, x: 0, y: 0 });
  await resume.listen((s) => s.rejected);
  resume.send('leave');
  const result = await observer.listen((s) => s.phase === 'ended');
  assert.equal(result.reason, 'leave');
  assert.equal(result.winner, 1 - t.seat);
  assert.equal(result.round.cursor, 1);
  resume.ws.close();
  observer.ws.close();
}

// Different options must never share queues. Concurrent requests only
// create one pair, and an old socket must not keep a reclaimed seat.
{
  const kind = 'random';
  const [a, b, c] = await Promise.all([
    post({ kind, options: { target: 'standard' } }),
    post({ kind, options: { target: 'star' } }),
    post({ kind, options: { target: 'standard' } }),
  ]);
  assert.equal(a.code, c.code);
  assert.notEqual(a.code, b.code);
  const old = await client(a);
  const dropped = once(old.ws, 'close', { signal: AbortSignal.timeout(5000) });
  const resumed = await client(a);
  assert.equal((await dropped)[0].code, 4001);
  const other = await client(c);
  resumed.ready();
  other.ready();
  await resumed.listen((s) => s.phase === 'playing');
  await post({ code: b.code, ticket: b.ticket }, 'leave');
  await post(a, 'leave');
  const end = await other.listen((s) => s.phase === 'ended');
  assert.equal(end.winner, other.state.seat);
  resumed.ws.close();
  other.ws.close();
}
// A cached near client can still play with an updated one. It must never
// reserve a seat in a 60 m room it cannot display.
{
  const host = await post({ kind: 'private', protocol: 1 });
  const guest = await post({ kind: 'join', code: host.code });
  const a = await client(host, true, 1);
  const b = await client(guest);
  a.ready();
  b.ready();
  const [legacy, current] = await Promise.all([a, b].map((c) => c.listen((s) => s.phase === 'playing')));
  assert.equal(legacy.protocol, 1);
  assert.equal(current.protocol, PROTOCOL);
  assert.equal(legacy.turn.target, 'standard');
  assert.deepEqual(legacy.turn, current.turn);
  await post({ ...host, protocol: 1 }, 'leave');
  a.ws.close();
  b.ws.close();
}

// Matching keeps 28 m, 60 m points and 60 m hits distinct while ignoring
// irrelevant near shoot-off preferences on an otherwise identical far team.
{
  const targets = ['standard', 'enteki', 'entekiKasumi'];
  const queue = (target, tieArrows) => post({ kind: 'random', options: {
    battle: 'team', lanes: 3, arrows: 4, division: 'female', target, tieArrows,
  } });
  const first = await Promise.all(targets.map((t) => queue(t, 1)));
  assert.equal(new Set(first.map((s) => s.code)).size, targets.length);
  const second = await Promise.all(targets.map((t) => queue(t, t === 'standard' ? 1 : 2)));
  for (const [i, host] of first.entries()) {
    assert.equal(host.code, second[i].code);
    const a = await client(host);
    const b = await client(second[i]);
    assert.equal(a.state.options.target, targets[i]);
    assert.equal(a.state.options.tieArrows, 1);
    assert.deepEqual(a.state.options, b.state.options);
    a.ready(3);
    b.ready(3);
    const playing = await b.listen((s) => s.phase === 'playing');
    assert.equal(playing.turn.target, targets[i]);
    assert.equal(playing.round.arrows, 4);
    assert.equal(playing.round.scores[0].length, 3);
    await post(host, 'leave');
    a.ws.close();
    b.ws.close();
  }
}

async function farShootOff(target) {
  const host = await post({ kind: 'private', options: { target, arrows: 2, tie: 'enkin' } });
  await post({ kind: 'join', protocol: 1, code: host.code }, 'match', 409);
  await client(host, false, 1);
  const guest = await post({ kind: 'join', code: host.code });
  const pair = [await client(host), await client(guest)];
  for (const c of pair) c.ready();
  const waitBoth = (check) => Promise.all(pair.map((c) => c.listen(check)));
  let [state] = await waitBoth((s) => s.phase === 'playing');
  assert.equal(state.options.tie, 'enteki');
  // Force a regulation tie with four premature releases. Shoot the same
  // face in overtime, this time with one full draw from the 16 kg bow.
  for (let id = 1; id <= 6; id++) {
    const t = state.turn;
    const archer = pair[t.seat];
    const full = id > 4 && t.seat === 1;
    assert.equal(t.id, id);
    assert.equal(t.target, target);
    assert.equal(t.kind, id <= 4 ? 'regular' : 'enteki');
    await delay(Math.max(0, t.at + TEMPO.prep * 1000 - Date.now() + 100));
    archer.send('skip', { id });
    const skipped = await waitBoth(s => s.turn?.id === id && s.turn.skipped);
    assert(skipped.every(s => s.turn.began === null && s.expires === state.expires));
    archer.send('begin', { id });
    await waitBoth((s) => s.turn?.id === id && s.turn.began != null);
    const aim = { id, x: -t.wind * 0.00465, y: 0 };
    if (full) {
      await delay(150);
      archer.send('aim', aim);
      await delay(8200);
    }
    archer.send('release', aim);
    const [shot, view] = await waitBoth((s) => s.last?.turn.id === id);
    assert.deepEqual(shot.last, view.last);
    assert.deepEqual(shot.round, view.round);
    assert.equal(shot.last.shot.target.z, -60);
    assert.equal(shot.last.shot.target.y, 0.97);
    const { hit, points } = shot.last.verdict;
    assert.equal(hit, full);
    if (full && target === 'enteki') assert([3, 5, 7, 9, 10].includes(points));
    else assert.equal(points, Number(hit));
    const round = id === 4 ? shot.history[0] : shot.round;
    assert.equal(round.rows[t.seat][0].at(-1), hit);
    assert.equal(round.scores[t.seat][0].at(-1), points);
    assert.equal(round.points[t.seat], points);
    assert.equal(shot.winner, view.winner);
    state = shot;
  }
  assert.equal(state.phase, 'ended');
  assert.equal(state.reason, 'enteki');
  assert.equal(state.winner, 1);
  assert.equal(state.round.arrows, 1);
  assert.deepEqual(state.history[0].points, [0, 0]);
  assert.deepEqual(state.round.hits, [0, 1]);
  for (const c of pair) c.ws.close();
}

await Promise.all(['enteki', 'entekiKasumi'].map(farShootOff));
console.log('PASS: independent workerd clients, origin and protocol checks, private and random matchmaking, ready, rosters, synchronized aim, 28 m and 60 m scoring, shoot-offs, invalid inputs, seat replacement, reconnect and leave.');
