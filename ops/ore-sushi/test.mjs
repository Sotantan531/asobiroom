import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { Run, LENGTH, STEP, LIMIT, track, seats, plan, types, speed, epithet } from '../../ore-sushi/rules.js'
import { ranks, verify, week } from './ranks.mjs'
import { bonusCue } from '../../ore-sushi/highlights.js'

test('simultaneous dodge feedback includes both rewards only for that step of that run', () => {
  const cue = bonusCue()
  const run = { combo: 1, ticks: 36 }
  assert.equal(cue(run, 'close', 100), 'ギリギリ！ +100')
  run.combo++
  assert.equal(cue(run, 'avoid', 55), 'ダブル！ 2 コンボ +155')
  run.ticks++
  run.combo++
  assert.equal(cue(run, 'avoid', 60), '3 コンボ +60')
  assert.equal(cue({ combo: 1, ticks: 37 }, 'avoid', 50), '+50')
})

function trace(fish = 0, laps = 0) {
  const inputs = [],
    run = new Run(fish)
  let prev = 0
  while (!run.caught) {
    let k = 0
    if (run.laps < laps) {
      const next = run.events.find((e) => !e.plate && !e.done)
      const eta = (next.contact - run.distance) / run.v
      if (eta < 0.22 && eta > 0.17 && !run.y) k |= 4
      if (!next.pair) k |= next.side > 0 ? 1 : 2
    }
    if (k !== prev) inputs.push(run.ticks * 8 + k)
    prev = k & 3
    run.step(k)
  }
  return { run, inputs, ticks: run.ticks, score: run.score, fish }
}

test('track is tangent and closed at straight / curve joins, both rails and seam', () => {
  for (const d of [0, 6, LENGTH / 2, LENGTH / 2 + 6, LENGTH])
    for (const x of [-0.26, 0, 0.26]) {
      const l = track(d - 1e-6, x),
        r = track(d + 1e-6, x)
      assert(Math.hypot(l.x - r.x, l.z - r.z) < 0.000003)
      assert(Math.cos(l.yaw - r.yaw) > 0.99999999)
    }
  for (const { d } of seats) {
    const a = track(d),
      b = track(d + 30 * LENGTH)
    assert(Math.hypot(a.x - b.x, a.z - b.z) < 1e-10)
  }
})
test('tutorial, gradual challenge and predictable attacks', () => {
  const patterns = new Set()
  for (let f = 0; f < 6; f++)
    for (let lap = 0; lap < 50; lap++) {
      const events = plan(lap, f),
        hands = events.filter((e) => !e.plate)
      for (const e of hands) {
        patterns.add(types[e.person])
        assert(e.warning >= 1)
        assert(Math.abs(e.threshold) < LIMIT)
        if (!lap) assert.equal(e.person, 0)
        if (lap < 3) assert(!e.pair)
        if (e.pair) assert(hands.some((other) => other.d === e.d && other.side !== e.side))
      }
      if (lap) assert(speed(lap, f) >= speed(lap - 1, f))
    }
  assert.equal(patterns.size, types.length)
})
test('hands, jumps, buffered input, inertia and reset', () => {
  const { run: g } = trace()
  assert.equal(g.caught.seat.index, 33)
  assert.equal(g.hits, 0)
  assert.equal(g.score, 28)
  assert.equal(epithet(g), '即完売')
  g.step(4)
  assert.equal(g.score, 28)
  const r = new Run()
  r.step(5)
  assert(r.x < 0 && r.x > -0.01 && r.y > 0)
  const v = r.vx
  r.step(0)
  assert(r.vx < 0 && r.vx > v)
  while (r.vy > -0.98) r.step(0)
  r.step(4)
  for (let j = 0; j < 11; j++) r.step(0)
  assert(r.vy > 0)
  while (!r.caught && r.distance < 2.62) r.step(0)
  r.step(4)
  while (!r.caught && r.distance < 3.22) r.step(0)
  assert.equal(r.avoids, 1)
  assert.equal(r.score, 82)
  assert.equal(r.combo, 1)
})
test('plate breaks combo once and near miss earns 100', () => {
  const r = new Run()
  while (r.distance < 2.25) r.step(0)
  r.x = -0.05
  while (!r.caught && r.distance < 3) r.step(0)
  assert.equal(r.points, 100)
  assert.equal(r.avoids, 1)
  const before = r.hits
  while (!r.caught && r.distance < 3.55) r.step(1)
  assert.equal(r.hits, before + 1)
  assert.equal(r.combo, 0)
})
test('all six sushi can reach lap 31; input replay and score are deterministic', () => {
  for (let f = 0; f < 6; f++) {
    const { run: r, inputs, ticks, score } = trace(f, 30)
    assert.equal(r.laps, 30)
    assert.equal(
      r.avoids,
      Array.from(
        { length: r.laps + 1 },
        (_, i) => plan(i, f).filter((e) => !e.plate && e.d < r.distance - 0.2).length,
      ).reduce((a, b) => a + b),
    )
    assert(r.maxCombo >= 2)
    assert.equal(verify(f, ticks, inputs, score).score, score)
    assert.equal(epithet(r), '回転寿司界の生きる伝説')
    assert(r.events.length < 110)
  }
})
test('JST week boundary', () => {
  const midnight = Date.parse('2027-01-04T00:00:00+09:00')
  assert.equal(week(midnight), week(midnight - 1) + 1)
})
const db = new DatabaseSync(':memory:')
db.exec(readFileSync(new URL('schema.sql', import.meta.url), 'utf8'))
const d1 = {
  prepare(sql) {
    const stmt = db.prepare(sql)
    return {
      bind: (...args) => ({
        first: () => stmt.get(...args),
        all: () => ({ results: stmt.all(...args) }),
        run: () => ({ meta: stmt.run(...args) }),
      }),
    }
  },
  batch: async (queries) => queries.map((q) => q.all()),
}
let now = Date.parse('2027-01-01T01:45:00Z')
const post = (path, data) =>
  ranks(
    new Request('https://localhost/ranks' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
    d1,
    now,
  )
const get = async (p = '') =>
  (await (await ranks(new Request('https://localhost/ranks' + p), d1, now)).json()).rows
async function ticketFor(player, fish, laps = 0) {
  const { ticket } = await (await post('/start', { player, fish })).json()
  const { ticks, score, inputs } = trace(fish, laps)
  return { ticket, name: '試食係', player, fish, ticks, score, inputs }
}
test('D1 in memory: reject fabricated scores, fast submissions and duplicates; personal best and week separation', async () => {
  const player = crypto.randomUUID(),
    a = await ticketFor(player, 0)
  assert.equal((await post('', a)).status, 400)
  now += 5000
  for (const invalid of [
    { inputs: [-1] },
    { inputs: [0, 0] },
    { score: 9999 },
    { fish: 6 },
    { ticks: 1 },
    { player: crypto.randomUUID() },
  ]) {
    assert.equal((await post('', { ...a, ...invalid })).status, 400)
  }
  assert.deepEqual(await get(), [])
  assert.equal((await (await post('', a)).json()).rank, 1)
  assert.equal((await post('', a)).status, 400)
  const better = await ticketFor(player, 0, 2)
  now += 65000
  assert.equal((await post('', better)).status, 200)
  const second = await ticketFor(crypto.randomUUID(), 1)
  now += 6000
  assert.equal((await (await post('', second)).json()).rank, 2)
  const list = await get()
  assert.equal(list.length, 2)
  assert.equal(list[0].score, better.score)
  assert.equal((await get('?fish=1')).length, 1)
  assert.equal((await get('?fish=0&period=week')).length, 1)
  now += 7 * 86400000
  assert.deepEqual(await get('?period=week'), [])
  assert.deepEqual(await get(), list)
})

test('sustained play, 11 laps with only the warning cues and a 400 ms reaction delay', () => {
  for (let fish = 0; fish < 6; fish++) {
    const warnings = new Map()
    let handCount = 0
    const r = new Run(fish, (name, e) => {
      if (name === 'warning') warnings.set(e, r.ticks)
      if (name === 'lap') assert.equal(e, r.laps)
    })
    const played = new Set()
    while (!r.caught && r.laps < 11) {
      const next = r.events.find((e) => !e.plate && !e.done)
      const react = next.warned && r.ticks - warnings.get(next) >= 48
      const k = !react ? 0 : next.pair ? (r.eta(next) < 0.28 && !r.y ? 4 : 0) : next.side > 0 ? 1 : 2
      r.step(k)
      if (next.done && !played.has(next)) {
        for (const e of r.events.filter((e) => !e.plate && next.d === e.d)) {
          assert(e.done && e.warned && !played.has(e))
          assert((r.ticks - warnings.get(e)) * STEP > 0.99)
          played.add(e)
          handCount++
        }
      }
    }
    assert.equal(r.laps, 11)
    assert.equal(r.avoids, handCount)
    assert(r.maxCombo >= 2)
  }
})
test('large simulation stays bounded and agrees with replay after nearly two hours', () => {
  const { run, inputs, ticks, score } = trace(0, 378)
  assert.equal(run.laps, 378)
  assert(ticks > 810000 && ticks < 864000)
  assert(run.events.length < 110)
  assert.equal(verify(0, ticks, inputs, score)?.score, score)
  assert.equal(verify(0, 864001, inputs, score), null)
  console.log({
    laps: run.laps,
    seconds: ticks * STEP,
    score,
    events: run.events.length,
    inputs: inputs.length,
  })
})
test('rank eligibility, payload bounds, name handling, race and capped starts', async () => {
  assert.equal(
    (await post('/start', { player: crypto.randomUUID(), fish: 0, pad: 'あ'.repeat(500) })).status,
    400,
  )
  const player = crypto.randomUUID(),
    entry = await ticketFor(player, 4)
  now += 8000
  entry.name = '  <\u200b握り>  '
  const replies = await Promise.all([post('', entry), post('', entry)])
  assert.deepEqual(replies.map((x) => x.status).sort(), [200, 400])
  assert.equal((await get('?fish=4'))[0].name, '握り')
  for (let i = 1; i < 120; i++) assert.equal((await post('/start', { player, fish: i % 6 })).status, 200)
  assert.equal((await post('/start', { player, fish: 1 })).status, 429)
  now += 3600001
  const stale = await ticketFor(player, 4)
  now += 86400001
  assert.equal((await post('', stale)).status, 400)
})
test('indexed top-20 and rank selection, with no sort buffer on the hot query', () => {
  const plan = (sql) =>
    db
      .prepare('EXPLAIN QUERY PLAN ' + sql)
      .all()
      .map((s) => s.detail)
      .join(' ')
  const top = plan(
    'SELECT name, score, fish FROM sushi_dev_best WHERE period=0 AND board=-1 ORDER BY score DESC,created LIMIT 20',
  )
  const better = plan('SELECT COUNT(*) FROM sushi_dev_best WHERE period=0 AND board=-1 AND score>100')
  const recent = plan("SELECT COUNT(*) FROM sushi_dev_runs WHERE player='abc' AND started>0")
  assert.match(top, /sushi_dev_order/)
  assert.doesNotMatch(top, /TEMP B-TREE/)
  assert.match(better, /COVERING INDEX sushi_dev_order/)
  assert.match(recent, /COVERING INDEX sushi_dev_recent/)
})

test('eight-second replays keep seat identity and reproduce long and short finishes without a second event', async () => {
  const { Highlights } = await import('../../ore-sushi/highlights.js')
  for (const fish of [0, 1, 2, 3, 4, 5]) {
    const recording = new Highlights()
    const log = []
    const live = new Run(fish, (name) => log.push([live.ticks, name]))
    // Checkpoint rollover and rewinding a prefix that spans a lap boundary.
    const traceData = trace(fish, fish === 0 ? 0 : 8)
    let j = 0,
      input = 0
    while (!live.caught && live.ticks < traceData.ticks) {
      if (traceData.inputs[j] >> 3 === live.ticks && j < traceData.inputs.length)
        input = traceData.inputs[j++] & 7
      recording.add(live, input)
      live.step(input)
      input &= 3
    }
    assert(live.caught && live.score === traceData.score)
    assert.equal(recording.frames.length, 1920)
    assert(recording.checkpoints.length <= 2)
    const original = JSON.stringify(live)
    for (const stride of [1 / 24, 0.141]) {
      const actual = []
      const copy = recording.replay(live, (name) => actual.push([copy.run.ticks, name]))
      const first = copy.run.ticks
      assert.equal(first, Math.max(0, live.ticks - 960))
      for (let elapsed = 0; elapsed < copy.duration; elapsed += stride) copy.advance(elapsed)
      copy.advance(copy.duration)
      copy.advance(copy.duration + 2)
      assert.equal(JSON.stringify(copy.run), original)
      assert.equal(copy.run.caught.seat, live.caught.seat)
      assert.notEqual(copy.run.caught, live.caught)
      assert.deepEqual(
        actual,
        log.filter(([t]) => t > first),
      )
      assert.equal(JSON.stringify(live), original)
    }
  }
})
