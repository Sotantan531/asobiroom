import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../../src/game/session';
import { encode } from '../../src/game/tape';
import { Table, type Peer } from '../../server/table';
import { protocol, type Frame, type Command } from '../../src/net/protocol';
import { receiveFrame } from '../../src/net/playback';
import { available } from '../../src/mini/catalog';
import { simulate } from '../../src/mini/factory';

for (const game of available)
  test('Room ' + game + ' — committed input stream, mid-match recovery and final score parity', () => {
    let now = 100000,
      results = false,
      client: Session | undefined;
    const table = new Table('DEVRUN');
    const replay = (msg: Frame) => {
      if (msg.state?.stage.type === 'podium') {
        assert.ok(client?.sim?.done);
        assert.deepEqual(client.sim.scores, msg.state.stage.scores);
        assert.deepEqual(client.sim.order, msg.state.stage.order);
        results = true;
        return;
      }
      if (msg.state?.stage.type === 'play') {
        client = new Session(msg.state, true);
        client.playback = true;
        client.setupSim(simulate);
      }
      if (!client || client.s.seq !== msg.seq) return;
      assert.ok(receiveFrame(client, msg));
    };
    const peer: Peer = {
      send: (m) => {
        if (m.type === 'frame') replay(JSON.parse(JSON.stringify(m)));
      },
      close: () => {},
    };
    const other: Peer = { send: () => {}, close: () => {} };
    const cmd = (c: Command, p = peer) => table.receive(p, c, now);
    const phase = () => ({ roundId: table.roundId, seq: table.session!.s.seq });
    for (const p of [peer, other]) cmd({ type: 'hello', protocol }, p);
    cmd({ type: 'config', config: { game, level: game % 4, mode: 'free', humans: 2, heroes: [0, 1, 2, 3] } });
    for (const p of [peer, other]) cmd({ type: 'ready' }, p);
    cmd({ type: 'start' });
    for (const p of [peer, other]) cmd({ ...phase(), type: 'act', decision: { kind: 'next' } }, p);
    for (let index = 0; index < 1200 && !results; index++) {
      now += 100;
      if (index === 91) cmd({ type: 'sync' });
      for (const [i, p] of [peer, other].entries()) {
        cmd(
          {
            type: 'input',
            ...phase(),
            value: encode({
              x: (index + i) % 13 < 7 ? -1 : 1,
              y: index % 5 === 1 ? 0.65 : 0,
              a: (index + i) % 3 === 1,
              b: (index + 2 * i) % 17 === 1,
            }),
          },
          p,
        );
      }
      table.tick(now);
    }
    assert.ok(results);
  });

test('Room preserves game ownership, disconnect takeover and soft turn limit', () => {
  const room = new Table('ONLAND');
  let time = 10000;
  const a: Peer = { send: () => {}, close: () => {} },
    b = { ...a };
  for (const p of [a, b]) room.receive(p, { type: 'hello', protocol }, time);
  for (const p of [a, b]) room.receive(p, { type: 'ready' }, time);
  room.receive(a, { type: 'start' }, time);
  const q = room.session!;
  q.s.stage = { type: 'turn' };
  q.s.active = 0;
  q.init();
  const roll: Command = { type: 'act', seq: q.s.seq, roundId: room.roundId, decision: { kind: 'roll' } };
  room.receive(b, roll, time);
  assert.equal(q.s.stage.type, 'turn');
  for (let i = 0; i < 113; i++) room.tick((time += 250));
  assert.equal(q.s.stage.type, 'dice');
  const first = JSON.stringify(q.s.stage);
  room.receive(a, roll, time);
  assert.equal(JSON.stringify(q.s.stage), first);
  room.disconnect(a);
  assert.ok(q.auto(0));
  assert.equal(room.host, 1);
});
