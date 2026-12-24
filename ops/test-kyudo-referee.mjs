import assert from 'node:assert/strict';
import {
  createRoom, joinRoom, presence, referee, publicRoom, nextEvent, expireRoom, releaseShot,
} from './kyudo-referee.mjs';
import {
  matchOptions, onlineRoster, displayName, equipment, sampleDraw, REJOIN_MS, TURN_MS, WAIT_MS, HYBRID_END,
} from '../kyudo-range/online-rules.js?v=20261224r1';
import { TEMPO, MODELS, flightAt, targetContains } from '../kyudo-range/flight.js?v=20261224r1';
const fixed = () => 0.5;
const identities = [0, 1].map((seat) => ({ name: '射手' + seat, ticket: crypto.randomUUID(), kind: 'private' }));
const fresh = (options) => createRoom({ code: 'KKYY2233', ...identities[0], options }, 0);
const send = (r, seat, type, now, fields = {}) => referee(r, seat, { type, ...fields }, now, fixed);

function play(options = {}, genders = []) {
  const r = fresh(options);
  assert(joinRoom(r, identities[1], 0));
  assert(!joinRoom(r, identities[1], 0));
  for (let s = 0; s < 2; s++) presence(r, s, true, 10);
  for (let s = 0; s < 2; s++) {
    const roster = Array.from({ length: r.options.lanes }, (_, lane) => ({
      name: '選手' + s + '-' + lane,
      gender: genders[s]?.[lane] || 'male',
      style: lane % 2 ? 'shamen' : 'shomen',
      kg: 13, model: 'shiranagi', arrow: 'dural',
    }));
    assert.equal(send(r, s, 'ready', 100, { roster }), 'state');
    assert.equal(r.phase, s ? 'playing' : 'lobby');
  }
  assert(!JSON.stringify(publicRoom(r, 1, 100)).includes('ticket'));
  return r;
}

function shoot(r, aim, delay = 8000) {
  const turn = r.turn;
  const { at, id, seat } = turn;
  const beginAt = at + TEMPO.prep * 1000 + 650;
  assert.equal(send(r, seat, 'begin', beginAt, { id }), 'state');
  const cfg = equipment(r.players[seat].roster[turn.lane]);
  const now = beginAt + delay;
  const input = typeof aim === 'function' ? aim(turn, cfg, now) : aim;
  if (delay > 500) assert.equal(send(r, seat, 'aim', beginAt + 500, { id, ...input }), 'aim');
  assert.equal(send(r, seat, 'release', now, { id, ...input }), 'state');
  const { last } = r;
  assert.equal(last.turn.id, id);
  assert.equal(last.verdict.target, turn.target);
  assert(Number.isFinite(last.until));
  const s = last.shot;
  assert.deepEqual(flightAt(s, s.contactTime), s.contact);
  assert.equal(last.verdict.hit, !s.ground && targetContains(turn.target, s.impact.x, s.impact.y, s.target));
  if (r.turn) assert.equal(r.turn.at, last.until);
  return last;
}
const mark = (x, y = 0) => (turn, cfg, now) => {
  const { sway } = sampleDraw(turn, cfg, now);
  return { x: x / 27.2 - sway.x, y: y / 27.2 - sway.y };
};
const centre = mark(0);
const outside = mark(0.34);
const dirt = { x: 0, y: -0.11 };

for (const name of ['x@y.net', '123456789', 'ＷＷＷ.test', 'テ\u200bスト', '<b>']) {
  assert.equal(displayName(name), 'ゲスト');
}
assert.equal(displayName('　東京 Ａ　'), '東京 A');
assert.equal(onlineRoster([], matchOptions(), '西'), null);
const clean = onlineRoster([{ name: '<img>', kg: -2, style: 'invalid', bow: 'constructor', model: '__proto__', sessionToken: 'x' }], matchOptions(), '西')[0];
assert.equal(clean.name, '西');
assert.equal(clean.model, 'shiranagi');
assert.equal(clean.kg, 10);
assert.equal(clean.bow, 'glass');
assert.equal(clean.sessionToken, undefined);
assert.equal(matchOptions({ tie: 'hybrid', izumeSmallAt: 9 }).izumeSmallAt, 0);
assert.equal(matchOptions({ tie: 'izume', izumeSmallAt: 9 }).izumeSmallAt, 9);

// Rendering at any cadence must yield the same draw and eventual trajectory
// as the server which observes a turn only at packet boundaries.
for (const cadence of [24, 30, 60, 90, 144]) {
  const { turn } = play();
  turn.began = turn.movedAt = turn.at + 2010;
  turn.speed = 4.8;
  const cfg = equipment({ ...clean, model: 'gengaku', kg: 40 });
  for (let elapsed = 0; elapsed < 18_000; elapsed += 1000 / cadence) {
    sampleDraw(turn, cfg, turn.began + elapsed);
  }
  for (const elapsed of [18_000, 4100, 9325, 9326, 12550, 13800, 21000]) {
    const now = turn.began + elapsed;
    assert.deepEqual(sampleDraw(turn, cfg, now), sampleDraw(structuredClone(turn), cfg, now));
    assert.deepEqual(releaseShot(turn, cfg, now, fixed), releaseShot(structuredClone(turn), cfg, now, fixed));
  }
}

{
  const r = fresh({});
  assert.equal(nextEvent(r), REJOIN_MS);
  presence(r, 0, true, 10);
  assert.equal(nextEvent(r), WAIT_MS);
  assert(!expireRoom(r, WAIT_MS - 1));
  assert(expireRoom(r, WAIT_MS));
  assert.equal(r.winner, null);
  assert.equal(r.reason, 'waiting');
}
{
  const r = play();
  const { id, seat, at } = r.turn;
  assert.equal(nextEvent(r), at + TURN_MS);
  const baseline = structuredClone(r);
  const now = at + TEMPO.prep * 1000;
  for (const p of [
    { type: 'ready' }, { type: 'release', id, x: 0, y: 0 }, { type: 'begin', id: id - 1 },
    { type: 'begin', id, focus: 1 }, { type: 'setScore', score: 99 }, null,
  ]) assert.equal(referee(r, seat, p, now, fixed), 'invalid');
  assert.equal(send(r, seat, 'begin', now - 1, { id }), 'invalid');
  assert.equal(send(r, 1 - seat, 'begin', now, { id }), 'invalid');
  assert.deepEqual(r, baseline);
  assert.equal(send(r, seat, 'begin', now, { id }), 'state');
  const wait = structuredClone(r);
  for (const extra of [
    { id, x: 0.2, y: 0 }, { id, x: 0, y: -0.15 }, { id, x: 0, y: null }, { id, x: Infinity, y: 0 },
    { id, x: 0, y: 0, hit: true }, { id, x: 0, y: 0, charge: 100 }, { id, x: 0, y: 0, speed: 100 },
  ]) assert.equal(send(r, seat, 'release', now + 1200, extra), 'invalid');
  assert.deepEqual(r, wait);
  assert.equal(send(r, seat, 'release', now + 1200, { id, x: 0.04, y: 0 }), 'state');
  assert(!r.last.verdict.hit);
  assert.equal(r.last.verdict.charge, 0);
  assert.equal(send(r, seat, 'release', now + 1300, { id, x: 0, y: 0 }), 'invalid');
  assert.equal(r.round.cursor, 1);
  assert(expireRoom(r, r.expires));
  assert.equal(r.reason, 'time');
  assert.equal(r.winner, seat);
}
{
  const r = play();
  const t = r.turn;
  send(r, t.seat, 'begin', t.at + 2100, { id: t.id });
  presence(r, t.seat, false, t.at + 2300);
  assert(!expireRoom(r, t.at + 2300 + REJOIN_MS - 1));
  presence(r, t.seat, true, t.at + 2300 + REJOIN_MS - 1);
  assert.equal(t.began, t.at + 2100);
  presence(r, 1 - t.seat, false, t.at + 47000);
  assert(expireRoom(r, t.at + TURN_MS));
  assert.equal(r.reason, 'time');
}
{
  const r = play();
  const { seat, at } = r.turn;
  presence(r, seat, false, at + 1000);
  assert.equal(send(r, seat, 'begin', at + 4500, { id: r.turn.id }), 'invalid');
  assert(expireRoom(r, at + 1000 + REJOIN_MS));
  assert.equal(r.reason, 'disconnect');
  assert.equal(r.winner, 1 - seat);
}
for (const size of [3, 4, 5, 6]) {
  for (const tieArrows of [1, 2]) {
    const mixed = Array.from({ length: size }, (_, i) => i % 2 ? 'male' : 'female');
    const r = play({ battle: 'team', lanes: size, division: 'separate', arrows: 2, tieArrows, target: 'star' }, [mixed]);
    const order = [[], []];
    const expected = (roster, arrows) => ['male', 'female'].flatMap((g) =>
      Array.from({ length: arrows }, () => roster.map((p, i) => p.gender === g ? i : -1).filter((n) => n >= 0)).flat(),
    );
    const regular = r.round;
    for (let i = 0; i < 4 * size; i++) {
      const t = r.turn;
      assert.equal(t.target, 'star');
      order[t.seat].push(t.lane);
      const shot = shoot(r, centre);
      assert(shot.verdict.hit);
    }
    assert.deepEqual(regular.hits, [size * 2, size * 2]);
    for (let seat = 0; seat < 2; seat++) assert.deepEqual(order[seat], expected(r.players[seat].roster, 2));
    assert.equal(r.round.kind, 'team');
    assert.equal(r.round.arrows, tieArrows);
    for (let i = 0; i < tieArrows * size * 2; i++) {
      assert.equal(r.turn.target, 'star');
      shoot(r, r.turn.seat === 1 ? centre : outside);
    }
    assert.equal(r.phase, 'ended');
    assert.equal(r.reason, 'team');
    assert.equal(r.winner, 1);
    assert.deepEqual(r.history.map((h) => h.hits), [[size * 2, size * 2], [0, size * tieArrows]]);
  }
}
for (const smallAt of [0, 4, 5, 6, 9]) {
  const r = play({ arrows: 2, target: 'star', division: 'female', tie: 'hybrid', izumeSmallAt: smallAt });
  for (let i = 0; i < 4; i++) {
    assert.equal(r.turn.target, 'star');
    assert.equal(r.turn.gender, 'female');
    shoot(r, centre);
  }
  for (let n = 1; n <= HYBRID_END; n++) {
    assert.equal(r.round.kind, 'izume');
    assert.equal(r.round.no, n);
    for (let i = 0; i < 2; i++) {
      const small = smallAt > 0 && n >= smallAt;
      assert.equal(r.turn.target, small ? 'small' : 'star');
      assert.equal(shoot(r, mark(0.15)).verdict.hit, !small);
    }
  }
  assert.equal(r.round.kind, 'enkin');
  assert.equal(r.turn.target, 'star');
  for (let i = 0; i < 2; i++) assert.equal(shoot(r, dirt).distance, null);
  assert.equal(r.round.no, 2);
  for (let i = 0; i < 2; i++) assert(shoot(r, centre).distance < 5);
  assert.equal(r.round.no, 3);
  const leader = r.turn.seat;
  const a = shoot(r, mark(0.23));
  const b = shoot(r, outside);
  assert(!a.verdict.hit && !b.verdict.hit && a.distance < b.distance);
  assert.equal(r.reason, 'enkin');
  assert.equal(r.winner, leader);
}
{
  const r = play({ arrows: 2, tie: 'enkin' });
  for (let i = 0; i < 4; i++) shoot(r, outside);
  const loser = r.turn.seat;
  shoot(r, dirt);
  shoot(r, outside);
  assert.equal(r.winner, 1 - loser);
}
{
  const r = play({ arrows: 2, tie: 'izume', izumeSmallAt: 9 });
  for (let i = 0; i < 4; i++) shoot(r, outside);
  for (let i = 0; i < 40; i++) {
    assert.equal(r.turn.target, i < 16 ? 'standard' : 'small');
    shoot(r, centre);
  }
  assert.equal(r.phase, 'playing');
  assert.equal(r.history.length, 14);
  assert.equal(r.history[0].kind, 'regular');
  const leader = r.turn.seat;
  shoot(r, centre);
  shoot(r, outside);
  assert.equal(r.winner, leader);
}
{
  const r = play({ arrows: 2 });
  for (let i = 0; i < 4; i++) shoot(r, r.turn.seat === 0 ? centre : outside);
  assert.equal(r.winner, 0);
  assert.equal(r.reason, 'regular');
}
let probes = 0;
for (const model of Object.keys(MODELS)) for (const kg of [10, 13, 20, 40]) for (const arrow of ['dural', 'carbon', 'bamboo']) {
  const cfg = equipment({ ...clean, model, kg, arrow });
  for (const ms of [0, 100, 1000, 2500, 3999, 4000, 8000, 18000, 38000, 62000]) {
    for (const x of [-0.1, 0.1]) for (const y of [-0.12, 0.1]) {
      const turn = { aim: { x, y }, wind: 1.35, at: 0, began: 1650, target: 'standard', speed: 0, movedAt: 1650, charge: 0, focus: 0 };
      const last = releaseShot(turn, cfg, ms + 1650, () => 0);
      assert(Number.isFinite(last.shot.contactTime) && last.shot.contactTime > 0 && Number.isFinite(last.shot.error));
      probes++;
    }
  }
}
console.log('PASS: authoritative match lifecycle, registration, all line sizes and genders, individual and team ties, millimetre distances, invalid input, timeout, disconnect and ' + probes + ' trajectory cases.');
