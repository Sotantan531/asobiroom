// Node 24. Run only against the isolated local workerd described in KYUDO-ONLINE.md.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { PROTOCOL } from '../kyudo-range/online-rules.js?v=20261224r1';
import { TEMPO } from '../kyudo-range/flight.js?v=20261224r1';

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
async function client(id, authenticated = true) {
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
  send('auth', { protocol: PROTOCOL, ticket: id.ticket });
  if (authenticated) {
    const s = await listen((x) => x.type === 'state');
    assert.equal(s.code, id.code);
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
console.log('PASS: independent workerd clients, origin checks, private and random matchmaking, ready, rosters, synchronized aim, server scoring, invalid inputs, seat replacement, reconnect and leave.');
