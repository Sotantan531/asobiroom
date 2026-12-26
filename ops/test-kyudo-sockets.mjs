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
    headers, method: 'POST', body: JSON.stringify({ protocol: 2, ...body }),
  });
  const value = await response.json();
  assert.equal(response.status, status, value.error);
  return value;
};
async function client(id, authenticated = true, protocol = 2) {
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
// A cached near client can still play with a v2 client. It must never
// reserve a seat in a 60 m room it cannot display.
{
  const host = await post({ kind: 'private', protocol: 1 });
  await post({ kind: 'join', code: host.code, protocol: PROTOCOL }, 'match', 409);
  const guest = await post({ kind: 'join', code: host.code });
  const a = await client(host, true, 1);
  const b = await client(guest);
  a.ready();
  b.ready();
  const [legacy, current] = await Promise.all([a, b].map((c) => c.listen((s) => s.phase === 'playing')));
  assert.equal(legacy.protocol, 1);
  assert.equal(current.protocol, 2);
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

async function simultaneous(target) {
  const lanes = target === 'enteki' ? 3 : 2;
  const options = { battle: 'team', target, lanes: 2, arrows: 1, spectators: true, reconnect: 30 };
  const request = (kind, code) => post({ protocol: PROTOCOL, kind, code, options, team: 0, name: kind });
  const host = await request('private');
  const join = kind => request(kind, host.code);
  const attach = identity => client(identity, true, PROTOCOL);
  const ids = [host, await join('join'), await join('support'), await join('watch')];
  const [a,b,c,d] = await Promise.all(ids.map(attach));
  const all = [a,b,c,d];
  const shared = predicate => Promise.all(all.map(client => client.listen(predicate)));
  assert.equal(c.state.seat,0);
  assert(d.state.spectator);
  d.send('ready',{roster:players[0].slice(0,2)});
  await d.listen(s=>s.rejected);
  const roster = players[0].slice(0,lanes);
  roster[0] = {...roster[0],shooting:{glove:4,twist:12,skill:1}};
  a.send('ready',{roster,controls:[0,2,0].slice(0,lanes)});
  b.ready(lanes);
  const [start] = await shared(s => s.phase === 'playing');
  assert.deepEqual(start.players[0].roster[0].shooting, {glove:4,twist:1});
  assert.equal(start.options.progress,'independent');
  const [one,two] = start.turns;
  assert.equal(one.at,two.at);
  const stamp = one.at + TEMPO.prep*1000 + 100;
  await delay(Math.max(0,stamp-Date.now()));
  d.send('begin',{id:one.id});
  await d.listen(s=>s.rejected);
  a.send('begin',{id:one.id,at:stamp});
  b.send('begin',{id:two.id,at:stamp});
  await shared(s=>s.turns?.every(t=>t?.began === stamp));
  a.send('stroke',{id:one.id,at:stamp,events:[[stamp,1,0]]});
  await d.listen(s=>s.type==='aim' && s.turn.stroke?.key===1);
  a.send('release',{id:one.id,x:0,y:0,at:stamp});
  b.send('release',{id:two.id,x:0,y:0,at:stamp});
  const results = await shared(s=>s.round?.cursor===2);
  for(const s of results){
    assert.deepEqual(s.round,results[0].round);
    assert.equal(s.lasts[0].at,s.lasts[1].at);
    assert.equal(s.turns[0].controller,2);
    assert.equal(s.turns[1].controller,1);
    assert(s.reuseRoster && !s.players[0].roster);
  }
  const t = results[0].turns[0];
  await delay(Math.max(0,t.at+1800-Date.now()));
  a.send('begin',{id:t.id});
  await a.listen(s=>s.rejected);
  c.send('begin',{id:t.id});
  await shared(s=>s.turns?.[0]?.began);
  c.ws.close();
  await a.listen(s=>s.members?.[0].absentUntil);
  const resumed=await attach(ids[2]);
  assert(resumed.state.turns[0].began);
  assert.equal(resumed.state.round.cursor,2);
  resumed.send('release',{id:t.id,x:0,y:0});
  let done=await d.listen(s=>s.round?.cursor===3);
  if (lanes === 3) {
    const t = done.turns[0];
    assert.equal(t.slot,2);
    assert.equal(t.targetX,5.1);
    assert.equal(t.shooterX,5.1-1.6);
    await delay(Math.max(0,t.at+1800-Date.now()));
    a.send('begin',{id:t.id});
    await d.listen(s=>s.turns?.[0]?.began);
    a.send('release',{id:t.id,x:0,y:0});
    done=await d.listen(s=>s.round?.cursor===4);
  }
  assert.equal(done.turns[0],null);
  assert(done.turns[1]);
  b.send('leave');
  await a.listen(s=>s.reason==='leave' && s.winner===0);
  for(const client of [...all,resumed])client.ws.close();
}
async function automaticMatch() {
  const options = {battle:'individual', target:'standard', arrows:1, autoPrep:true, tieRule:'draw', first:'guest'};
  const host = await post({protocol:PROTOCOL, kind:'private', options});
  const guest = await post({protocol:PROTOCOL, kind:'join', code:host.code});
  const pair = await Promise.all([host,guest].map(identity=>client(identity,true,PROTOCOL)));
  for (const [seat,c] of pair.entries()) c.send('ready',{roster:players[seat].slice(0,1),controls:[-1]});
  let state = await pair[0].listen(s=>s.phase==='playing');
  for (const seat of [1,0]) {
    const {turn} = state;
    assert.equal(turn.controller,-1);
    assert.equal(turn.seat,seat);
    assert(!JSON.stringify(state).includes('attempt'));
    // No input or heartbeat from the captains. The room alarm itself
    // must release each arrow and advance the next controller.
    await delay(Math.max(0,turn.cpuAt-Date.now()));
    const packets = await Promise.all(pair.map(c => c.listen(s=>s.last?.turn.id===turn.id)));
    assert.deepEqual(packets[0].last,packets[1].last);
    state = packets[0];
    assert.equal(state.last.at,turn.cpuAt);
  }
  assert.equal(state.phase,'ended');
  assert.deepEqual(state.round.count,[1,1]);
  pair.forEach(c=>c.ws.close());
}
await Promise.all([farShootOff('enteki'),farShootOff('entekiKasumi'),simultaneous('standard'),simultaneous('enteki'),automaticMatch()]);
console.log('PASS: independent workerd clients, origin and protocol checks, private and random matchmaking, ready, rosters, synchronized aim, 28 m and 60 m scoring, shoot-offs, invalid inputs, seat replacement, reconnect and leave.');
