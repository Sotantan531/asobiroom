import test from 'node:test';
import assert from 'node:assert/strict';
import { cookie, harness, site, mount } from '../../ops/preview-harness.mjs';
import { Table, type Peer } from '../../server/table';
import { protocol, type Command, type EventData, type Frame } from '../../src/net/protocol';
import { encode } from '../../src/game/tape';
const hello = { type: 'hello' as const, protocol };
const cfg = { game: 9, humans: 1, mode: 'free' as const, level: 2, heroes: [0, 1, 2, 3] };
const key = encode({ a: true, b: false, x: 0.5, y: 0 });

test('real workerd portal, protected websocket, 2 seats, ready vote, resume token and host handoff', async (t) => {
  const mf = await harness(() => new Response(''));
  t.after(() => mf.dispose());
  const open = async (code: string, origin = site, c = cookie()) =>
    mf.dispatchFetch(site + mount + 'online/' + code, {
      headers: { Upgrade: 'websocket', Origin: origin, cookie: c },
    });
  assert.equal((await open('new', 'https://other.test')).status, 403);
  assert.notEqual((await open('new', site, '')).status, 101);
  assert.equal((await open('missing')).status, 404);
  const connect = async (code = 'new', ticket?: string) => {
    const res = await open(code);
    assert.equal(res.status, 101);
    const s = res.webSocket!;
    s.accept();
    const mail: EventData[] = [];
    s.addEventListener('message', (e: { data: string }) => mail.push(JSON.parse(e.data)));
    const send = (m: Command) => s.send(JSON.stringify(m));
    const expect = async (check: (m: EventData) => boolean) => {
      for (let i = 0; i < 240; i++) {
        const p = mail.findIndex(check);
        if (p !== -1) return mail.splice(p, 1)[0];
        await new Promise((r) => setTimeout(r, 10));
      }
      throw Error('Message missing, received ' + mail.map((m) => m.type).join(' '));
    };
    send({ ...hello, ticket });
    const welcome = await expect((m) => m.type === 'welcome');
    assert.ok(welcome.type === 'welcome');
    return { ...welcome, send, expect, close: () => s.close(1000, 'end') };
  };
  const a = await connect(),
    b = await connect(a.code);
  assert.notEqual(a.ticket, b.ticket);
  assert.equal(b.seat, 1);
  a.send({ type: 'config', config: cfg });
  const got = await b.expect((m) => m.type === 'lobby' && m.lobby.config.mode === 'free');
  assert.ok(!JSON.stringify(got).includes(a.ticket));
  a.send({ type: 'ready' });
  b.send({ type: 'ready' });
  await a.expect(
    (m) => m.type === 'lobby' && m.lobby.members.length === 2 && m.lobby.members.every((p) => p.ready),
  );
  a.send({ type: 'start' });
  for (const p of [a, b]) {
    const msg = await p.expect((m) => m.type === 'frame' && m.state?.stage.type === 'brief');
    assert.ok(msg.type === 'frame' && msg.state!.seed === 0);
    p.send({ type: 'act', roundId: msg.roundId, seq: msg.seq, decision: { kind: 'next' } });
  }
  await b.expect((m) => m.type === 'frame' && m.state?.stage.type === 'play');
  a.close();
  await b.expect((m) => m.type === 'lobby' && m.lobby.host === 1);
  const c = await connect(a.code, a.ticket);
  assert.equal(c.seat, a.seat);
  assert.notEqual(c.ticket, a.ticket);
  await c.expect((m) => m.type === 'frame' && m.state?.stage.type === 'play');
  b.send({ type: 'leave' });
  c.send({ type: 'leave' });
});
function setup(id: number) {
  const t = new Table('ABCDEF');
  let time = 10000;
  const inbox: EventData[][] = [[], [], [], []];
  const peers: Peer[] = inbox.map((list) => ({ send: (m) => list.push(structuredClone(m)), close: () => {} }));
  const send = (i: number, cmd: Command) => t.receive(peers[i], cmd, time);
  for (let i = 0; i < 4; i++) send(i, hello);
  send(0, { type: 'config', config: { ...cfg, game: id } });
  for (let i = 0; i < 4; i++) send(i, { type: 'ready' });
  send(0, { type: 'start' });
  const packet = () => ({ roundId: t.roundId, seq: t.session!.s.seq });
  const vote = () => peers.forEach((_, i) => send(i, { type: 'act', ...packet(), decision: { kind: 'next' } }));
  const advance = (ms: number) => {
    for (let n = 0; n < ms; n += 50) {
      time += 50;
      t.tick(time);
      if (time % 10000 === 0) peers.forEach((_, i) => send(i, { type: 'ping' }));
    }
  };
  return { t, inbox, peers, packet, send, vote, advance };
}
test('server owns entropy, results, input identity, stage, rematch and CPU substitution', () => {
  const { t, inbox, peers, packet, send, vote, advance } = setup(9);
  const q = t.session!;
  const old = packet();
  send(1, {
    type: 'act',
    ...old,
    decision: { kind: 'played', result: { order: [1, 0, 2, 3] } },
  } as unknown as Command);
  assert.equal(q.s.stage.type, 'brief');
  vote();
  advance(3360);
  assert.equal(q.s.stage.type, 'play');
  send(1, { type: 'input', ...packet(), value: 65535 });
  send(2, { type: 'input', ...old, value: key });
  send(3, { type: 'input', ...packet(), value: key });
  advance(50);
  assert.equal(q.recorder.prev[3], key);
  assert.notEqual(q.recorder.prev[2], key);
  assert.notEqual(q.recorder.prev[1], 65535);
  t.disconnect(peers[2], true);
  advance(100);
  assert.equal(q.recorder.prev[2], -1);
  advance(60000);
  assert.equal(q.s.stage.type, 'finish');
  assert.ok(inbox[0].some((m) => m.type === 'frame' && m.state?.stage.type === 'podium'));
  send(1, { type: 'rematch' });
  assert.equal(t.session, q);
  send(0, { type: 'rematch' });
  assert.equal(t.session, undefined);
});
for (const id of [15, 33, 45, 49])
  test('hidden choices #' + id + ' stay private until reveal', () => {
    const { inbox, packet, send, vote, advance } = setup(id);
    vote();
    advance(3500);
    send(1, { type: 'input', ...packet(), value: key });
    advance(100);
    const saw = (seat: number) =>
      inbox[seat].some((m) => m.type === 'frame' && m.tape?.changes.some(([, i, v]) => i === 1 && v === key));
    assert.ok(saw(1));
    assert.ok(!saw(0));
    advance(12000);
    assert.ok(saw(0));
  });
