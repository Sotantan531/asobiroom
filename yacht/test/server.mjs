// node build.mjs --server && node --test test/server.mjs
import { play, start } from './roll-fixture.mjs'
import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { once, on } from 'node:events'
import { WebSocket } from 'ws'
import { Miniflare } from 'miniflare'
import { localServer, localOptions } from '../serve.mjs'
import { currentPhysics } from '../src/dimensions.ts'
import { initPhysics, simulate } from '../src/physics.ts'
import { create, roll, commit, toggle, validate } from '../src/rules.ts'

const release = process.env.YACHT_TEST_PUBLIC === '1'
const mf = release ? new Miniflare(localOptions(0, true)) : localServer()
const base = (await mf.ready).href
const sockets = new Set()
const code = 'YACHT123'
const tokens = Array.from({ length: 6 }, () => crypto.randomUUID())
let sample

async function connect(room = code, url = base) {
  const ws = new WebSocket(
    url.replace('http:', 'ws:') + 'room/' + room,
    release ? { origin: 'https://asobiroom.net' } : {},
  )
  sockets.add(ws)
  const messages = on(ws, 'message')
  ws.on('message', (bytes) => {
    if (sample) {
      sample.download += bytes.byteLength
      sample.received++
    }
  })
  await once(ws, 'open')
  return {
    closed: once(ws, 'close'),
    send(message) {
      const payload = JSON.stringify(message)
      if (sample) {
        sample.upload += Buffer.byteLength(payload)
        sample.sent++
      }
      ws.send(payload)
    },
    async read(accept = () => true) {
      let timeout
      const expired = new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error('No expected room response')), 5000)
      })
      try {
        for (;;) {
          const {
            value: [data],
          } = await Promise.race([messages.next(), expired])
          const raw = data.toString()
          for (const token of tokens) assert.ok(!raw.includes(token))
          const snapshot = JSON.parse(raw)
          if (accept(snapshot)) return snapshot
        }
      } finally {
        clearTimeout(timeout)
      }
    },
    async drop() {
      const closed = once(ws, 'close')
      ws.close(1000)
      await closed
    },
  }
}

const identity = (n, op) => ({ op, token: tokens[n], name: 'P' + n })
const meter = () => ({ sent: 0, received: 0, upload: 0, download: 0 })

try {
  await initPhysics()
  if (release) {
    await test('Rooms only • require the site origin and a WebSocket', async () => {
      for (const route of ['standings', '', 'room/xyz', 'room/ABCDEFGH/extra']) {
        assert.equal((await fetch(base + route)).status, 404)
      }
      assert.equal((await fetch(base + 'room/' + code)).status, 426)
      for (const origin of ['https://example.org', 'https://asobiroom-dev.aza106302.workers.dev', '']) {
        const ws = new WebSocket(base.replace('http:', 'ws:') + 'room/' + code, { origin })
        const [, response] = await once(ws, 'unexpected-response')
        assert.equal(response.statusCode, 403)
        response.resume()
      }
    })
  } else
    await test('Miniflare • solo validation, isolation, deduplication, upgrades and sorted personal bests', async () => {
      const path = base + 'standings'
      const read = async () => (await fetch(path)).json()
      const post = async (record, status = 200) => {
        const response = await fetch(path, { method: 'POST', body: JSON.stringify(record) })
        assert.equal(response.status, status)
        if (status === 200) return response.json()
      }
      assert.deepEqual(await read(), [])
      const same = (n) => Array(5).fill(n)
      const record = (samples) => samples.map((dice, index) => [index, dice]).reverse()
      const a = { id: tokens[0], name: 'P0', hands: record(Array(12).fill(same(1))), score: 999999 }
      const b = { ...a, id: tokens[1], name: 'P1', hands: record(Array(12).fill(same(6))) }
      await post({ ...a, hands: [] }, 400)
      await post({ ...a, hands: [...a.hands.slice(1), [11, same(7)]] }, 400)
      await post({ ...a, hands: [...a.hands.slice(1), a.hands[1]] }, 400)
      await post({ ...a, id: 'no-id' }, 400)
      await post({ ...a, name: ' '.repeat(2000) }, 413)
      assert.deepEqual(await read(), [])
      await post(a, 400)
      async function finish(playerId, name, n, physics = currentPhysics) {
        const req = start(playerId)
        const ticket = await post(physics === 1 ? req : { ...req, physics })
        assert.equal(ticket.v, physics)
        return { ...(await play(ticket, req, n)), name }
      }
      for (const physics of [null, '3', 0, currentPhysics + 1])
        await post({ ...start(tokens[0]), physics }, 400)
      const x = await finish(tokens[0], 'P0', 3)
      const y = await finish(tokens[0], 'P0', 1, 1)
      const z = await finish(tokens[1], 'P1', 0, 2)
      for (const game of [x, y, z]) {
        for (const v of [1, 2, 3]) {
          if (v !== game.proof.v) await post({ ...game, proof: { ...game.proof, v } }, 400)
        }
      }
      assert(Buffer.byteLength(JSON.stringify({ ...x, name: '海'.repeat(16) })) < 1800)
      for (const invalid of [
        { score: x.score + 1 },
        { id: tokens[4] },
        { playerId: tokens[1] },
        { proof: null },
        { hands: x.hands.with(0, x.hands[1]) },
        { mode: 'cpu' },
        { board: 'other' },
      ])
        await post({ ...x, ...invalid }, 400)
      const altered = structuredClone(x)
      altered.proof.turns[0][0][3] ^= 1
      await post(altered, 400)
      assert.deepEqual(await read(), [])
      const [lo, hi] = [x, y].sort((a, b) => a.score - b.score)
      const row = ({ name, score }) => ({ name, score })
      assert.deepEqual(await post(lo), [row(lo)])
      assert.deepEqual(await post(lo), [row(lo)])
      assert.deepEqual(await post(hi), [row(hi)])
      assert.deepEqual(await post(lo), [row(hi)])
      const result = [row(hi), row(z)].sort((a, b) => b.score - a.score)
      assert.deepEqual(await post(z), result)
      assert.deepEqual(await read(), result)
    })

  for (const count of [2, 3, 4]) {
    await test(
      'Miniflare • ' + count + ' players and spectator, room controls and deterministic replay',
      async (t) => {
        const id = code.slice(0, 7) + count
        const names = Array.from({ length: count }, (_, i) => 'P' + i)
        const members = []
        let latest
        let expected
        const watcher = count
        const latency = []

        async function sync(predicate, skip = -1) {
          const results = await Promise.all(
            members.map((client, i) => (i === skip ? null : client.read((s) => predicate(s) || s.error))),
          )
          const first = results.find(Boolean)
          for (let i = 0; i < results.length; i++) {
            if (i === skip) continue
            const response = results[i]
            assert.ok(response.joined)
            assert.ok(!response.error, response.error)
            assert.equal(response.seat, i === watcher ? -1 : i)
            assert.deepEqual(response, { ...first, seat: response.seat })
          }
          latest = first
        }
        async function blocked(actor, message) {
          members[actor].send({ seq: latest.seq, ...message })
          const s = await members[actor].read((x) => !!x.error)
          assert.equal(s.seq, latest.seq)
          assert.deepEqual(s.game, latest.game)
        }
        async function action(actor, message, repeat = false) {
          const seq = latest.seq
          const start = performance.now()
          const event = { seq, ...message }
          members[actor].send(event)
          if (repeat) members[actor].send(event)
          await sync((s) => s.seq > seq)
          assert.equal(latest.seq, seq + 1)
          if (repeat) {
            const rejected = await members[actor].read((s) => !!s.error)
            assert.equal(rejected.seq, latest.seq)
          }
          if (message.op === 'throw') {
            latency.push(performance.now() - start)
            const { kind, seed, strength } = latest.event
            assert.equal(latest.event.version, currentPhysics)
            assert.equal(kind, 'throw')
            assert.equal(strength, message.strength)
            assert.ok(Number.isInteger(seed))
            const n = expected.held.filter((h) => !h).length
            // Production Worker computes capture=false. Independently run the
            // browser's frame-capturing path using the same seed, then score it.
            const replay = simulate(seed, n, strength, true)
            assert.ok(replay.frames.length)
            expected = roll(expected, replay.faces)
          } else if (message.op === 'toggle') expected = toggle(expected, message.index)
          else if (message.op === 'commit') expected = commit(expected, message.index)
          else if (message.op === 'start') expected = create(names)
          else if (message.op === 'rematch' && !latest.game.over) expected = create(names)
          assert.ok(validate(latest.game))
          assert.deepEqual(latest.game, expected)
        }
        async function denied(op) {
          const peer = await connect(id)
          peer.send(identity(5, op))
          const response = await peer.read()
          assert.equal(response.joined, false)
          assert.ok(response.error)
        }

        await denied('join')
        for (let i = 0; i <= watcher; i++) {
          const peer = await connect(id)
          members.push(peer)
          peer.send(identity(i, i === 0 ? 'create' : i === watcher ? 'watch' : 'join'))
          await sync((s) => s.names.length === Math.min(i + 1, count))
          if (i === 0) {
            await blocked(0, { op: 'start' })
            await denied('create')
          }
        }
        assert.deepEqual(latest.names, names)
        await blocked(1, { op: 'start' })
        await blocked(watcher, { op: 'start' })
        await action(0, { op: 'start' })
        const match = latest.match
        await denied('join')
        await blocked(1, { op: 'throw', strength: 0.5 })
        await blocked(watcher, { op: 'throw', strength: 0.5 })
        await blocked(0, { op: 'commit', index: 0 })
        await blocked(0, { op: 'toggle', index: 2 })
        await blocked(0, { op: 'throw', strength: 2 })
        await action(0, { op: 'throw', strength: 0.2, faces: [6, 6, 6, 6, 6] }, true)
        await blocked(0, { op: 'toggle', index: -1 })
        await blocked(0, { op: 'toggle', index: 5 })
        for (let i = 0; i < 5; i++) await action(0, { op: 'toggle', index: i })
        await blocked(0, { op: 'throw', strength: 0.7 })
        await action(0, { op: 'toggle', index: 2 })

        // Reconnect both the active and inactive seats. Held dice and
        // remaining rolls must survive even when the host connection drops.
        for (const seat of [0, 1]) {
          const saved = latest
          await members[seat].drop()
          await sync((s) => !s.connected[seat], seat)
          members[seat] = await connect(id)
          members[seat].send(identity(seat, 'join'))
          await sync((s) => s.connected[seat])
          assert.equal(latest.seq, saved.seq)
          assert.deepEqual(latest.game, saved.game)
          assert.equal(latest.match, match)
        }

        await action(0, { op: 'throw', strength: 1 })
        await action(0, { op: 'throw', strength: 0 })
        await blocked(0, { op: 'throw', strength: 0.6 })
        await blocked(0, { op: 'toggle', index: 1 })
        const zero = new Set(latest.game.dice).size === 1 ? 10 : 11
        await action(0, { op: 'commit', index: zero, score: 999 }, true)
        assert.equal(latest.game.players[0].card[zero], 0)
        await blocked(0, { op: 'commit', index: 0 })
        await blocked(1, { op: 'throw', strength: 0.3, seq: latest.seq - 1 })
        for (let i = 1; i < count; i++) {
          await action(i, { op: 'throw', strength: 0.5 })
          await action(i, { op: 'commit', index: 0 })
        }
        await action(0, { op: 'throw', strength: 0.2 })
        await blocked(0, { op: 'commit', index: zero })
        await action(0, { op: 'commit', index: 0 })
        while (!latest.game.over) {
          const { turn, players } = latest.game
          await action(turn, { op: 'throw', strength: 0.5 })
          await action(turn, { op: 'commit', index: players[turn].card.indexOf(null) })
        }
        await blocked(0, { op: 'throw', strength: 0.2 })
        await blocked(watcher, { op: 'rematch', match })
        await blocked(0, { op: 'rematch', match: crypto.randomUUID() })
        await blocked(0, { op: 'rematch', match, seq: latest.seq + 1 })
        // Every client saw the same result. Submit votes concurrently, before
        // reading any updates. Even the last voter must not have to retry.
        const ballot = { op: 'rematch', seq: latest.seq, match }
        for (let i = 0; i < count; i++) members[i].send(ballot)
        for (let votes = 1; votes <= count; votes++) {
          await sync((s) => s.seq > latest.seq)
          assert.equal(latest.seq, ballot.seq + votes)
          if (votes < count) {
            assert.equal(latest.match, match)
            assert.equal(latest.game.over, true)
            assert.equal(latest.ready.filter(Boolean).length, votes)
          }
        }
        expected = create(names)
        assert.notEqual(latest.match, match)
        assert.deepEqual(latest.game, create(names))
        assert.deepEqual(
          latest.ready,
          names.map(() => false),
        )
        // Measure a full rematch, excluding lobby and deliberately invalid requests.
        sample = meter()
        while (!latest.game.over) {
          const { turn, round } = latest.game
          await action(turn, { op: 'throw', strength: 0.5 })
          await action(turn, { op: 'toggle', index: 1 })
          await action(turn, { op: 'throw', strength: 0.8 })
          await action(turn, { op: 'commit', index: round - 1 })
        }
        assert.equal(sample.sent, 48 * count)
        assert.equal(sample.received, sample.sent * (count + 1))
        t.diagnostic(JSON.stringify({ clients: count + 1, ...sample }))
        sample = undefined
        // A retry for the just-finished game is idempotent. Older matches,
        // turns before game over, stale anonymous votes and non-votes fail.
        const retry = { op: 'rematch', seq: latest.seq, match: latest.match }
        await action(0, retry)
        members[0].send(retry)
        assert.deepEqual(await members[0].read(), latest)
        await blocked(1, { ...retry, match })
        await blocked(1, { ...retry, seq: retry.seq - 1 })
        await blocked(1, { ...retry, match: undefined })
        await blocked(1, { ...retry, op: 'throw', strength: 0.5 })
        latency.sort((a, b) => a - b)
        t.diagnostic(
          JSON.stringify({
            throws: latency.length,
            localRoundTripMs: {
              p50: latency[Math.floor(latency.length / 2)],
              p95: latency[Math.floor(latency.length * 0.95)],
            },
          }),
        )
        members[1].send({ op: 'leave' })
        const reset = await members[0].read((s) => s.names.length === count - 1)
        assert.equal(reset.game, null)
        assert.deepEqual(
          reset.names,
          names.filter((_, i) => i !== 1),
        )
        await Promise.all(members.filter((_, i) => i !== 1).map((m) => m.drop()))
      },
    )
  }

  // Test-only subclass brings the alarm forward; lifetime, fetch and alarm
  // logic in the packaged worker remain unchanged. An early alarm must re-arm.
  await test('Miniflare • instrumented short deadline, expiry and cleanup', { timeout: 10000 }, async () => {
    const opts = localOptions(0, release)
    const worker = release ? 'rooms.js' : 'worker.js'
    opts.modules.unshift({
      type: 'ESModule',
      path: opts.modulesRoot + 'expiry-test.js',
      contents: `
        import { YachtRoom as Original } from './${worker}'
        export { default } from './${worker}'
        export class YachtRoom extends Original {
          save(event) {
            super.save(event)
            this.table.expires = Date.now() + 600
            this.ctx.storage.kv.put('table',this.table)
            this.ctx.storage.setAlarm(Date.now() + 50)
          }
        }
      `,
    })
    const expiring = new Miniflare(opts)
    try {
      const url = (await expiring.ready).href
      const peer = await connect(code, url)
      const began = performance.now()
      peer.send(identity(0, 'create'))
      assert.ok((await peer.read()).joined)
      const [status, reason] = await peer.closed
      assert.equal(status, 4001)
      assert.equal(reason.toString(), 'expired')
      assert.ok(performance.now() - began >= 500)
      const visitor = await connect(code, url)
      visitor.send(identity(1, 'join'))
      assert.equal((await visitor.read()).joined, false)
    } finally {
      await expiring.dispose()
    }
  })
} finally {
  for (const ws of sockets) ws.terminate()
  await mf.dispose()
}
