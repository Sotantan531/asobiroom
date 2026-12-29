// Run with node ops/test-rail.mjs. No rendering context or system clock needed.
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { bank } from '../treasure-rail/quiz.mjs'
import { statSync } from 'node:fs'
import { choose, gate, Journey, legs, pose, Round, tuning, zones } from '../treasure-rail/ride.mjs'
import { readFileSync } from 'node:fs'
import {
  routeFrame,
  forkAngle,
  forkShortening,
  forkX,
  center,
  end,
  forest,
  lens,
  mine,
  pit,
  ruins,
  shrine,
  station,
} from '../treasure-rail/course.js'
import { sightline, trackKit } from '../treasure-rail/track.js'
import { Group, MeshBasicMaterial, PerspectiveCamera, Vector3 } from '../billiards/vendor/three.module.min.js'

afterEach(() => routeFrame())

function near(value, expected, tolerance = 1e-8) {
  assert(Math.abs(value - expected) <= tolerance, `${value} should be within ${tolerance} of ${expected}`)
}

test('each of the five destinations has distinct questions, concise signs and a reveal', () => {
  assert.equal(zones.length, 5)
  assert.equal(new Set(zones).size, 5)
  assert.equal(bank.length, zones.length)
  const ids = new Set()
  const prompts = new Set()
  for (const [zone, pool] of bank.entries()) {
    assert(pool.length >= 30, zones[zone])
    for (const row of pool) {
      for (const field of ['id', 'category', 'q', 'correct', 'wrong', 'note']) {
        assert.equal(typeof row[field], 'string', field)
        assert(row[field].length && row[field].trim() === row[field], `${row.id} ${field}`)
      }
      const prompt = row.q.normalize('NFKC')
      assert(!ids.has(row.id), row.id)
      assert(!prompts.has(prompt), row.q)
      ids.add(row.id)
      prompts.add(prompt)
      assert([...row.q].length <= 29 && row.q.endsWith('？'), row.id)
      assert.notEqual(row.correct.normalize('NFKC'), row.wrong.normalize('NFKC'), row.id)
      for (const sign of [row.correct, row.wrong]) assert([...sign].length <= 8, row.id)
    }
  }
})

test('choice order and random boundaries place the correct answer on either sign', () => {
  for (const pool of bank) {
    for (const [roll, index] of [
      [0, 0],
      [1 - Number.EPSILON, pool.length - 1],
    ]) {
      for (const [coin, side] of [
        [0.49999, -1],
        [0.5, 1],
      ]) {
        const sequence = [roll, coin]
        const question = choose(pool, [], () => sequence.shift(), false)
        const row = pool[index]
        assert.equal(question.id, row.id)
        assert.equal(question.right, side)
        assert.deepEqual(question.options, side === -1 ? [row.correct, row.wrong] : [row.wrong, row.correct])
        assert(!('options' in row) && !('right' in row), 'drawing should leave the bank unchanged')
      }
    }
  }
})

test('repeat journeys avoid recent questions and can restart an exhausted pool', () => {
  let seed = 413
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
  const recent = []
  for (let run = 0; run < 100; run++) {
    const draw = bank.map((pool) => choose(pool, recent, random).id)
    assert.equal(new Set(draw).size, zones.length)
    assert(draw.every((id) => !recent.includes(id)))
    recent.push(...draw)
    if (recent.length > 120) recent.splice(0, zones.length)
  }
  for (const pool of bank) {
    const all = pool.map((row) => row.id)
    assert.equal(choose(pool, all.slice(1), random).id, all[0])
    assert(all.includes(choose(pool, all, random).id))
  }
})

const start = 12345.25
for (const [mode, practice, duration] of [
  ['normal', false, 5000],
  ['practice', true, 5000],
]) {
  const end = start + duration
  const fresh = (side = 1) =>
    new Round(
      choose(bank[2], [], () => (side === 1 ? 0.75 : 0.25)),
      2,
      start,
      practice,
    )
  test(`${mode}: change answers within [start, end) and lock only once`, () => {
    for (const side of [-1, 1]) {
      const round = fresh(side)
      assert.equal(round.zone, 2)
      assert.equal(round.end, end)
      assert.equal(round.side, 0)
      assert(!round.select(side, start - 0.001))
      assert(!round.lock(start - 0.001))
      for (const invalid of [0, 2, -2, '1', true, null]) assert(!round.select(invalid, start))
      assert(!round.lock(start))
      assert(round.select(-side, start))
      assert(round.select(side, end - 0.001))
      assert(!round.select(-side, end))
      assert(!round.select(-side, start))
      assert(round.lock(end))
      assert(!round.select(-side, end - 0.001))
      assert(!round.lock(end + 1000))
      assert(round.ok && round.locked)
      assert.equal(round.side, side)
      assert.equal(round.points, 1000)
      assert.equal(round.at, end)
    }
  })

  test(`${mode}: invalid timestamps cannot create a choice, lock a round or poison the score`, () => {
    const round = fresh()
    const invalidTimes = [NaN, Infinity, -Infinity, undefined, String(start)]
    for (const time of invalidTimes) assert(!round.select(-1, time))
    assert.equal(round.side, 0)
    assert(round.select(1, start))
    for (const time of invalidTimes) assert(!round.lock(time))
    assert(!round.locked)
    assert(!round.lock(start + 100))
    assert(round.lock(end))
    assert.equal(round.points, 2000)
  })

  test(`${mode}: late frames retain a timely choice, while no choice times out`, () => {
    for (const lag of [0, 0.001, 60000]) {
      for (const side of [-1, 0, 1]) {
        const round = fresh()
        if (side) assert(round.select(side, end - 1))
        else assert(!round.lock(end - 0.001))
        assert(!round.select(1, end + lag))
        assert(round.lock(end + lag))
        assert.equal(round.at, end)
        assert.equal(round.ok, side === 1)
        assert.equal(round.points, side === 1 ? 1000 : 0)
        assert(!round.lock(end + lag + 1))
      }
    }
  })

  test(`${mode}: last genuine change sets the time bonus, no early confirmation`, () => {
    for (const remaining of [duration, duration / 2, 10, 9.999, 0.001]) {
      for (const correct of [true, false]) {
        const round = fresh(-1)
        const side = correct ? -1 : 1
        assert(round.select(-side, start))
        assert(round.select(side, end - remaining))
        assert(!round.select(side, end - remaining / 2))
        assert(!round.lock(end - remaining / 2))
        assert(round.lock(end + 1))
        assert.equal(round.at, end)
        assert.equal(round.points, correct ? 1000 + Math.floor((1000 * remaining) / duration) : 0)
        assert.equal(round.ok, correct)
      }
    }
  })

  test(`${mode}: rail distance advances continuously for the full answering duration`, () => {
    for (const [stage, leg] of legs.entries()) {
      const seconds = duration / 1000
      let previous = pose(stage, 'ANSWERING', 0, seconds)
      near(previous.d, leg.ask)
      for (let i = 1; i <= 100; i++) {
        const current = pose(stage, 'ANSWERING', (seconds * i) / 100, seconds)
        assert(current.speed > 0 && current.d > previous.d)
        near(current.d - previous.d, (current.speed * seconds) / 100)
        previous = current
      }
      near(previous.d, leg.lock)
      near(pose(stage, 'ANSWERING', seconds + 15, seconds).d, leg.lock)
    }
  })
}

test('all 150 existing IDs and answer pairs remain playable', () => {
  const rows = new Map(bank.flat().map((q) => [q.id, q]))
  const priorBank = JSON.parse(readFileSync(new URL('rail-legacy-answers.json', import.meta.url), 'utf8'))
  assert.equal(priorBank.length, 150)
  for (const [id, correct, wrong] of priorBank) {
    const q = { id, correct, wrong }
    const current = rows.get(q.id)
    assert(current, q.id)
    assert.equal(current.correct, q.correct)
    assert.equal(current.wrong, q.wrong)
  }
})

test('first five scenes use the intended subjects with independent side randomization', () => {
  const ids = ['river', 'oak', 'whale', 'ruby', 'dust']
  const art = ['shinano', 'acorn', 'blue-whale', 'sapphire', 'mercury']
  for (const [stage, pool] of bank.entries()) {
    for (const coin of [0, 0.85]) {
      const q = choose(pool, [], () => coin)
      assert.equal(q.id, ids[stage])
      assert(q.images[(q.right + 1) / 2].endsWith('/' + art[stage] + '.webp'))
      assert.notEqual(choose(pool, [q.id], () => coin).id, q.id)
    }
    for (const row of pool) {
      const a = choose([row], [], () => 0)
      const b = choose([row], [], () => 0.99)
      assert.equal(!!a.images, !!b.images)
      if (!a.images) continue
      assert.equal(a.images.length, 2)
      assert.notEqual(a.images[0], a.images[1])
      assert.deepEqual(a.images, [...b.images].reverse())
      for (const src of a.images) {
        assert.match(src, /^\.\/answers\/[a-z0-9-]+\.(webp|svg)$/)
        assert(statSync(new URL('../treasure-rail/' + src, import.meta.url)).size > 0)
      }
    }
  }
})

test('slow first render of a question leaves the full answer interval', () => {
  const j = new Journey(undefined, (stage) => choose(bank[stage], []))
  j.start(start)
  j.tick(start + 25000, true)
  assert.equal(j.phase, 'QUESTION_INTRO')
  j.tick(start + 40000, true)
  assert.equal(j.phase, 'ANSWERING')
  near(j.frame(start + 40000).remaining, 5)
  assert(j.round.select(j.q.right, start + 44999))
  j.tick(start + 60000, true)
  assert.equal(j.phase, 'ANSWER_LOCKED')
  assert.equal(j.round.at, start + 45000)
  assert.equal(j.score, 0)
})

function journey({ miss = -1, empty = false, practice = -1 }) {
  const log = []
  const j = new Journey(
    (phase) => log.push(phase),
    (stage) => choose(bank[stage], [], () => (stage % 2) * 0.75),
  )
  j.start(start, Math.max(0, practice), practice >= 0)
  let score = 0,
    answers = 0,
    expected = true
  for (let n = 0; n < 80 && j.phase !== 'RESULT'; n++) {
    const { since, phase, stage, round } = j
    const duration = j.limit() * 1000
    const t = since + duration
    if (phase === 'ANSWERING') {
      answers++
      expected = stage !== miss
      if (expected || !empty) assert(round.select(j.q.right * (expected ? 1 : -1), since + duration / 2))
      assert(!round.lock(t - 0.001))
    }
    if (['ANSWER_LOCKED', 'SUSPENSE', 'FAKE_OUT'].includes(phase)) {
      assert(round.locked)
      assert.equal(round.ok, expected)
      assert(!round.select(-round.side, since - 1))
      assert.equal(j.score, score)
      assert.equal(j.history.length, answers - 1)
      assert(!j.frame(since).win)
      if (phase === 'SUSPENSE') {
        near(duration, stage === 3 ? 5280 : 6000)
        for (const ms of [0, 3030, 4500, duration - 1]) {
          assert(!j.frame(since + ms).cliff, 'no cliff before the straight finishes')
        }
      }
      if (phase === 'FAKE_OUT') {
        assert.equal(stage, 3)
        assert.equal(j.routes[3], round.side)
        assert.equal(j.frame(t - 1).rescue, expected)
      }
    }
    if (phase === 'CORRECT' || phase === 'WRONG') {
      assert.equal(phase === 'CORRECT', expected)
      const result = j.history.at(-1)
      assert.equal(result.id, j.q.id)
      assert.equal(result.side, empty && stage === miss ? 0 : j.q.right * (expected ? 1 : -1))
      assert.equal(result.ok, expected)
      if (expected) score += 1500
      assert.equal(j.score, score)
    }
    j.tick(t - 0.001)
    assert.equal(j.phase, phase)
    const prev = j.frame(t)
    j.tick(t)
    assert.notEqual(j.phase, phase)
    if (j.phase !== 'RESULT') near(j.frame(t).d, prev.d)
  }
  assert.equal(j.phase, 'RESULT')
  assert.equal(j.score, score)
  assert.equal(j.history.length, practice >= 0 ? 1 : miss < 0 ? 5 : miss + 1)
  assert.equal(j.history.length, answers)
  assert.equal(log.filter((p) => p === 'FINISH').length, practice < 0 && miss < 0 ? 1 : 0)
  assert.equal(log.filter((p) => p === 'WRONG').length, miss < 0 ? 0 : 1)
  assert.equal(
    log.filter((p) => p === 'FAKE_OUT').length,
    practice >= 0 ? Number(practice === 3) : Number(miss < 0 || miss >= 3),
  )
  assert.equal(log.filter((p) => p === 'ANSWER_LOCKED').length, answers)
  assert.equal(log.filter((p) => p === 'SUSPENSE').length, answers)
  j.tick(j.since + 120000)
  assert.equal(log.filter((p) => p === 'RESULT').length, 1)
  assert.equal(j.history.length, answers)
  j.start(j.since + 130000)
  assert.equal(j.score, 0)
  assert.equal(j.history.length, 0)
  assert.equal(j.phase, 'INTRO')
  assert.equal(j.stage, 0)
  return log.slice(0, -1)
}

test('Q4: success and loss take the same path until the cliff', () => {
  const clear = journey({})
  const fail = journey({ miss: 3 })
  assert.deepEqual(clear.slice(0, clear.indexOf('FAKE_OUT') + 1), fail.slice(0, fail.indexOf('FAKE_OUT') + 1))
  assert.equal(fail.at(-2), 'WRONG')
  assert.equal(clear.at(-2), 'FINISH')
})

for (const stage of zones.keys()) {
  test(`stage ${stage + 1}: wrong choice, timeout, practice and retry`, () => {
    journey({ miss: stage })
    journey({ miss: stage, empty: true })
    journey({ practice: stage })
    journey({ practice: stage, miss: stage })
  })
}

test('arc length, unit tangents, constant gauge and seamless turns on the committed route', () => {
  assert(
    0 < mine && mine < forest && forest < ruins && ruins < pit && pit < shrine && shrine < gate && gate < end,
  )
  routeFrame([-1, 1, 1, -1, -1])
  let previous = center(0)
  for (let d = 0.25; d <= end; d += 0.25) {
    const row = station(d)
    const a = row.at(-tuning.gauge / 2),
      b = row.at(tuning.gauge / 2)
    near(a.distanceTo(b), tuning.gauge)
    near(a.lerp(b, 0.5).distanceTo(row.origin), 0)
    near(row.f.length(), 1)
    near(row.r.length(), 1)
    near(row.u.length(), 1)
    near(row.f.dot(row.r), 0)
    near(row.f.dot(row.u), 0)
    near(row.r.dot(row.u), 0)
    const delta = row.origin.clone().sub(previous)
    near(delta.length(), 0.25, 0.00002)
    assert(delta.normalize().dot(row.f) > 0.999)
    previous = row.origin
  }
})

test('first-person lens stays at rider height, opens on acceleration and looks down during a fall', () => {
  const cam = new PerspectiveCamera(60, 16 / 9, 0.05, 200)
  const direct = lens(cam)
  for (const stage of zones.keys()) {
    function frame(phase, age) {
      const f = { phase, stage, age, time: age, side: 0, reduced: true, ...pose(stage, phase, age) }
      direct(f, true)
      assert(cam.position.toArray().every(Number.isFinite))
      near(cam.quaternion.length(), 1)
      return f
    }
    const f = frame('ANSWERING', 3)
    near(cam.position.distanceTo(center(f.d)), tuning.eye)
    const base = cam.fov
    assert(base >= 50 && base <= 60)
    frame('CORRECT', 1.2)
    assert(cam.fov > base + 5)
    const loss = frame('WRONG', 1.3)
    assert(cam.position.y < center(loss.d).y)
    assert(cam.getWorldDirection(cam.position.clone()).y < -0.56)
  }
})

test('straight sections loop without any fork until the 5 second deadline', () => {
  const group = new Group(),
    mat = new MeshBasicMaterial(),
    track = trackKit(mat)
  const j = new Journey(undefined, (i) => choose(bank[i], []))
  j.start(0)
  j.tick(3350)
  assert.equal(j.round.duration, 5000)
  const templates = new Set()
  let front = null
  let advances = 0
  for (let time = 3350; time < 8350; time += 50) {
    j.round.select(time % 100 ? -1 : 1, time)
    const frame = j.frame(time)
    track(group, frame)
    assert.deepEqual(frame.routes, [])
    assert.equal(frame.speed, 22)
    near(station(frame.d).f.x, 0)
    // Only the immediate straight should exist. Its front advances in pairs of
    // sleepers while the sections behind the camera return to the pool.
    const visible = group.children.filter((o) => o.visible)
    for (const mesh of visible) templates.add(mesh.geometry)
    const span = 2 * tuning.tie
    const { min, max } = straightExtent(group, station(frame.d))
    near(max - min, visible.length * span, 0.02)
    assert(min <= -2 + 0.02 && min >= -2 - span - 0.02, min)
    assert(max >= 15 - 0.02 && max <= 15 + span + 0.02, max)
    const next = frame.d + max
    if (front !== null && Math.abs(next - front) > 0.001) {
      near(next - front, span, 0.001)
      advances++
    }
    front = next
  }
  assert(advances > 70)
  assert.equal(templates.size, 1, 'straight geometry must be reused')
  j.round.select(-1, 8349)
  j.tick(8350)
  assert.deepEqual(j.routes, [-1])
  assert.equal(j.round.select(1, 8351), false)
  track(group, j.frame(8350))
  assert(hasRails(group, station(legs[0].lock + 9)))
  assert(!hasRails(group, station(legs[0].fork)))
  for (const mesh of group.children) mesh.geometry.dispose()
  mat.dispose()
})
for (const side of [-1, 1]) {
  for (const stage of zones.keys()) {
    test(
      'stage ' +
        (stage + 1) +
        ' side ' +
        side +
        ': level until fork, bank only through turn, level on straight and fall',
      () => {
        const cam = new PerspectiveCamera(60, 16 / 9, 0.05, 200),
          direct = lens(cam),
          l = legs[stage]
        routeFrame(Array(stage).fill(0).concat(side))
        near(station(l.fork).f.x, 0)
        near(station(l.straight).f.x, side * Math.sin(forkAngle))
        assert(l.verdict > l.straight)
        let t = 1,
          peak = 0
        for (const [phase, span] of [
          ['ANSWERING', 5],
          ['ANSWER_LOCKED', 1.05],
          ['SUSPENSE', l.hold],
          ['FAKE_OUT', 1.5],
          ['WRONG', 2.65],
          ['CORRECT', 1.4],
          ['TRANSITION', 2.8],
        ]) {
          if (phase === 'FAKE_OUT' && stage !== 3) continue
          for (let i = 0; i / 40 < span; i++) {
            const age = i / 40
            const f = { phase, age, side, stage, time: (t += 0.025), ...pose(stage, phase, age) }
            direct(f, false)
            cam.updateMatrixWorld()
            const horizontalY = cam.matrixWorld.elements[1]
            if (phase === 'SUSPENSE' && f.d > l.fork && f.d < l.straight) {
              peak = Math.max(peak, Math.abs(f.bank))
              assert(horizontalY * side <= 1e-12)
              near(horizontalY, Math.sin(f.bank), 0.003)
            } else {
              near(f.bank, 0)
              near(horizontalY, 0)
            }
          }
        }
        near((peak * 180) / Math.PI, 11, 1.1)
      },
    )
  }
}

// Measure horizontal angles relative to this junction, including when the
// accumulated heading has crossed +/- pi or the rider is looking down.
function bearing(direction, incoming) {
  return Math.atan2(direction.dot(incoming.r), direction.dot(incoming.f))
}

function checkStraight(first, last) {
  const start = station(first)
  for (let i = 1; i <= 16; i++) {
    const d = ((last - first) * i) / 16
    const row = station(first + d)
    near(row.origin.distanceTo(start.at(0, 0, d)), 0)
    near(row.f.distanceTo(start.f), 0)
  }
}

test('after lock, every ride turns for 3.5 s then runs straight for 1.5 s before the verdict', () => {
  for (const [stage, leg] of legs.entries()) {
    for (const success of [false, true]) {
      const ride = new Journey(undefined, () => choose(bank[stage], [], () => 0))
      ride.start(start, stage, true)
      const prompt = start + (stage === 0 ? 1600 : 0) + 800 + 950
      ride.tick(prompt)
      assert.equal(ride.phase, 'ANSWERING')
      assert(ride.round.select(success ? -1 : 1, prompt))
      const begin = prompt + 5000 + 1050
      function at(ms, phase) {
        ride.tick(begin + ms)
        const frame = ride.frame(begin + ms)
        assert.equal(frame.phase, phase, 'phase at ' + ms + ' ms, Q' + (stage + 1))
        if (ms < 6000) {
          assert(!frame.win)
          assert.equal(!!frame.cliff, phase === 'FAKE_OUT')
          assert.equal(ride.history.length, 0)
          assert.equal(frame.score, 0)
        }
        return frame
      }
      at(-1, 'ANSWER_LOCKED')
      near(at(0, 'SUSPENSE').age, 0)
      assert(at(999, 'SUSPENSE').d < leg.fork)
      for (let ms = 1000; ms <= 4500; ms += 125) {
        const { d, speed } = at(ms, 'SUSPENSE')
        near(d, leg.fork + (12 * (ms - 1000)) / 1000)
        near(speed, 12)
      }
      near(leg.straight, leg.fork + 42)
      assert(at(4501, 'SUSPENSE').d > leg.straight)
      const verdict = success ? 'CORRECT' : 'WRONG'
      if (stage === 3) {
        // The bridge, not the later stamp, is the first visible verdict.
        at(5279, 'SUSPENSE')
        near(at(5280, 'FAKE_OUT').age, 0)
        assert(at(5999, 'FAKE_OUT').age < tuning.bridge)
        const edge = at(6000, 'FAKE_OUT')
        near(edge.age, tuning.bridge)
        assert.equal(edge.rescue, success)
        at(6779, 'FAKE_OUT')
        at(6780, verdict)
      } else {
        at(5999, 'SUSPENSE')
        at(6000, verdict)
      }
      assert.equal(ride.history.length, 1)
      assert.equal(ride.history[0].ok, success)
    }
  }
})

test('42 m turn eases in and out, with constant angular speed through the middle 70%', () => {
  near(tuning.turn, 42)
  near((forkAngle * 180) / Math.PI, 68)
  const { fork, straight } = legs[0]
  const rate = forkAngle / (tuning.turn * 0.85)
  for (const side of [-1, 1]) {
    routeFrame([side])
    const incoming = station(fork)
    const yaw = (d) => side * bearing(station(d).f, incoming)
    for (let i = 1; i < 40; i++) {
      const d = fork + (tuning.turn * i) / 40
      const edge = Math.min(d - fork, straight - d)
      const u = Math.min(1, edge / (tuning.turn * 0.15))
      const measured = (yaw(d + 0.125) - yaw(d - 0.125)) / 0.25
      near(measured, rate * u ** 2 * (3 - 2 * u), 0.001)
    }
  }
})

const allRoutes = Array.from({ length: 2 ** legs.length }, (_, mask) =>
  legs.map((_, i) => ((mask >> i) & 1 ? 1 : -1)),
)

test('all 32 routes retain the chosen heading and gauge across all five junctions', () => {
  for (const routes of allRoutes) {
    let heading = 0
    for (const [stage, leg] of legs.entries()) {
      const side = routes[stage]
      const { ask, fork, straight } = leg
      near(straight - fork, tuning.turn)
      routeFrame(routes.slice(0, stage))
      // The loop and a timeout both continue along the incoming heading.
      checkStraight(ask, straight)
      const incoming = station(fork)
      near(incoming.f.x, Math.sin(heading))
      near(incoming.f.z, -Math.cos(heading))
      routeFrame(routes)
      checkStraight(ask, fork)
      near(station(fork).origin.distanceTo(incoming.origin), 0)
      // Include the exact split: an unused exit must not start on the
      // discarded alternate path of the preceding junction.
      near(station(fork, -1).origin.distanceTo(incoming.origin), 0)
      let previous = 0
      let prevPoint = incoming.origin
      const samples = tuning.turn / 0.25
      for (let i = 0; i <= samples; i++) {
        const d = fork + i * 0.25
        const row = station(d)
        const yaw = side * bearing(row.f, incoming)
        assert(yaw >= previous - 1e-8, 'a committed curve cannot steer back')
        previous = yaw
        if (i) near(row.origin.distanceTo(prevPoint), 0.25, 0.00002)
        prevPoint = row.origin
        near(row.at(-tuning.gauge / 2).distanceTo(row.at(tuning.gauge / 2)), 1.5)
        near(row.f.dot(row.r), 0)
        near(row.f.length(), 1)
        if (i === samples / 2) near(yaw, forkAngle / 2, 0.0001)
      }
      near(previous, forkAngle)
      const advance = center(straight).sub(incoming.origin)
      near(side * advance.dot(incoming.r), forkX)
      near(advance.dot(incoming.f), tuning.turn - forkShortening)
      heading += side * forkAngle
      near(station(straight).f.x, Math.sin(heading))
      near(station(straight).f.z, -Math.cos(heading))
      checkStraight(straight, legs[stage + 1]?.fork ?? end)
      // The unused branch must mirror this choice locally, without undoing
      // the player's earlier turns.
      const other = station(straight, -1)
      near(bearing(other.f, incoming), -side * forkAngle)
      near(other.origin.sub(incoming.origin).dot(incoming.r), -side * forkX)
    }
  }
})

test('first-person view turns once and holds its new bearing through the suspense on all 32 routes', () => {
  const cam = new PerspectiveCamera(60, 16 / 9, 0.05, 200)
  const look = new Vector3()
  for (const routes of allRoutes) {
    routeFrame(routes)
    for (const [stage, leg] of legs.entries()) {
      const direct = lens(cam)
      const incoming = station(leg.fork)
      const side = routes[stage]
      let previous = 0
      let peakLead = 0
      for (let i = 0; i <= 120; i++) {
        const time = i * 0.05
        const onCliff = stage === 3 && time >= leg.hold
        const phase = onCliff ? 'FAKE_OUT' : 'SUSPENSE'
        const age = onCliff ? time - leg.hold : time
        const frame = { phase, stage, time, age, side, routes, ...pose(stage, phase, age) }
        direct(frame, false)
        const yaw = side * bearing(cam.getWorldDirection(look), incoming)
        if (frame.d <= leg.fork) near(yaw, 0)
        if (frame.d >= leg.straight) near(yaw, forkAngle)
        const lead = yaw - side * bearing(station(frame.d).f, incoming)
        assert(lead >= -1e-7, 'camera points behind the current heading')
        peakLead = Math.max(peakLead, lead)
        assert(yaw >= previous - 1e-7 && yaw <= forkAngle + 1e-7, 'camera reversed or overshot the turn')
        previous = yaw
      }
      assert(peakLead > 0.04 && peakLead < 0.26, 'look ahead between 2 and 15 degrees')
    }
  }
})

// Start after the verdict. Q4 can look down at the ledge in FAKE_OUT, but
// must have settled by CORRECT. Include every seam through the next prompt.
function* afterCorrect(stage, step) {
  const final = stage === legs.length - 1
  const onward = final
    ? [[stage, 'FINISH', tuning.finish]]
    : [
        [stage + 1, 'RUNNING', tuning.run],
        [stage + 1, 'QUESTION_INTRO', tuning.board],
      ]
  let elapsed = 0
  for (const [zone, phase, duration] of [
    [stage, 'CORRECT', tuning.correct],
    [stage, 'TRANSITION', final ? 2.85 : tuning.transition],
    ...onward,
  ]) {
    const count = Math.ceil(duration / step)
    for (let i = 0; i <= count; i++) {
      const age = (duration * i) / count
      yield { stage: zone, phase, age, time: elapsed + age, ...pose(zone, phase, age) }
    }
    elapsed += duration
  }
}

test('all 32 wins hold the chosen heading, rider height and camera pitch through the next area or vault', () => {
  const camera = new PerspectiveCamera(60, 16 / 9, 0.05, 200)
  const look = new Vector3()
  for (const routes of allRoutes) {
    routeFrame(routes)
    for (const [stage, leg] of legs.entries()) {
      const axis = station(leg.straight)
      near(axis.f.y, 0)
      for (const reduced of [false, true]) {
        const direct = lens(camera)
        let pitch,
          last = leg.takeoff
        for (const frame of afterCorrect(stage, 0.05)) {
          assert(frame.d >= last - 1e-8)
          last = frame.d
          const expected = axis.at(0, 0, frame.d - leg.straight)
          near(center(frame.d).distanceTo(expected), 0)
          const shot = { ...frame, routes, reduced, side: frame.stage === stage ? routes[stage] : 0 }
          direct(shot, false)
          camera.getWorldDirection(look)
          pitch ??= look.y
          near(look.y, pitch)
          near(look.dot(axis.r), 0)
          assert(look.dot(axis.f) > 0.98)
          near(camera.matrixWorld.elements[1], 0)
          near(shot.bank, 0)
          near(camera.position.x, expected.x)
          near(camera.position.z, expected.z)
          near(camera.position.y - expected.y, 1.43, reduced ? 1e-8 : 0.025)
        }
        near(last, legs[stage + 1]?.ask ?? leg.end)
      }
    }
  }
})

// Probe the actual rail heads in world space. Projecting onto the current
// track axis works even after repeated turns wrap the heading past +/- pi.
function inspectRails(group, probe) {
  const point = new Vector3()
  group.updateMatrixWorld(true)
  for (const mesh of group.children) {
    if (!mesh.visible) continue
    const vertices = mesh.geometry.getAttribute('position')
    const finish = mesh.geometry.getAttribute('finish')
    for (let i = 0; i < vertices.count; i++) {
      if (finish.getX(i) !== 16 + 2) continue // Depth-limited, polished steel only.
      point.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld)
      if (probe(point)) return true
    }
  }
  return false
}

function straightExtent(group, row) {
  let min = Infinity,
    max = -Infinity
  inspectRails(group, (point) => {
    const distance = point.sub(row.origin).dot(row.f)
    min = Math.min(min, distance)
    max = Math.max(max, distance)
  })
  return { min, max }
}

function hasRails(group, row) {
  const left = row.at(-tuning.gauge / 2),
    right = row.at(tuning.gauge / 2)
  let a = false,
    b = false
  return inspectRails(group, (point) => {
    if (Math.abs(point.y - row.origin.y) > 0.075) return false
    // Adjacent rail vertices may be up to 0.88 m apart.
    a ||= point.distanceToSquared(left) < 0.25
    b ||= point.distanceToSquared(right) < 0.25
    return a && b
  })
}

test('both rail heads are continuous after every correct answer, including the former jungle jump', () => {
  const group = new Group(),
    mat = new MeshBasicMaterial(),
    track = trackKit(mat)
  for (const [stage, leg] of legs.entries()) {
    const routes = [1, 1, -1, 1, -1].slice(0, stage + 1)
    routeFrame(routes)
    const axis = station(leg.takeoff)
    const length = Math.floor((legs[stage + 1]?.ask ?? leg.end) - leg.takeoff)
    const coverage = new Uint8Array(length)
    // Record both rails in each metre actually crossed by the cart. The
    // transition samples overlap, including the gap formerly at 98–107 m.
    for (const frame of afterCorrect(stage, 0.25)) {
      assert(sightline(frame) <= 34)
      track(group, { ...frame, routes })
      assert(hasRails(group, station(frame.d + 1)), 'missing rail immediately in front of the rider')
      inspectRails(group, (point) => {
        point.sub(axis.origin)
        const metre = Math.floor(point.dot(axis.f))
        if (metre < 0 || metre >= length || Math.abs(point.y) > 0.06) return
        const across = point.dot(axis.r)
        if (Math.abs(Math.abs(across) - tuning.gauge / 2) < 0.065) coverage[metre] |= across < 0 ? 1 : 2
      })
    }
    for (const [metre, rails] of coverage.entries()) {
      assert.equal(rails, 3, 'missing rail after Q' + (stage + 1) + ' at ' + metre + ' m')
    }
  }
  for (const mesh of group.children) mesh.geometry.dispose()
  mat.dispose()
})

test('recycled straight meshes line up with the rider after every prior turn', () => {
  const group = new Group(),
    mat = new MeshBasicMaterial(),
    track = trackKit(mat)
  for (const stage of zones.keys()) {
    for (let mask = 0; mask < 1 << stage; mask++) {
      const routes = Array.from({ length: stage }, (_, i) => ((mask >> i) & 1 ? 1 : -1))
      const frame = { phase: 'ANSWERING', stage, routes, age: 4.999, ...pose(stage, 'ANSWERING', 4.999) }
      track(group, frame)
      for (const ahead of [4, 13]) {
        assert(hasRails(group, station(frame.d + ahead)), 'loop missed rider on route ' + routes)
      }
    }
  }
  for (const mesh of group.children) mesh.geometry.dispose()
  mat.dispose()
})

test('short sightline hides distant rails without hinting at the answer', () => {
  for (const stage of zones.keys()) {
    for (const phase of ['ANSWERING', 'ANSWER_LOCKED', 'SUSPENSE']) {
      const duration = phase === 'ANSWERING' ? 5 : phase === 'ANSWER_LOCKED' ? 1.05 : legs[stage].hold
      for (let age = 0; age < duration; age += 0.025) {
        const frame = { phase, stage, age }
        const reach = sightline(frame)
        const miss = sightline({ ...frame, side: -1, rescue: false })
        near(reach, miss)
        assert(reach > 0)
        assert(reach <= 15)
        if (phase === 'SUSPENSE' && age >= 2.82) near(reach, 11)
      }
    }
    const open = sightline({ stage, phase: 'CORRECT', age: 0.9 })
    assert(open > 30 && open <= 34)
  }
})

test('rendered fork has two local approaches, then only the chosen track and no early exit', () => {
  const group = new Group(),
    mat = new MeshBasicMaterial(),
    track = trackKit(mat)
  mat.uniforms = { sight: { value: 0 } }
  for (const [stage, leg] of legs.entries()) {
    const routes = [1, 1, -1, 1, -1].slice(0, stage + 1)
    for (const age of [1, 1.3, 1 + 15.9 / 12, 1 + 16.1 / 12, 2.6, 3.65, 4.5, 5.2, leg.hold - 0.001]) {
      const frame = { phase: 'SUSPENSE', stage, age, routes, ...pose(stage, 'SUSPENSE', age) }
      track(group, frame)
      near(mat.uniforms.sight.value, sightline(frame))
      for (const offset of [2, 7, 10]) {
        assert(
          hasRails(group, station(frame.d + offset)),
          'Q' + (stage + 1) + ' missing rail at ' + age + ' s, ' + offset + ' m ahead',
        )
      }
      const ahead = frame.d + 7
      assert.equal(hasRails(group, station(ahead, -1)), frame.d < leg.fork + 16)
      for (const branch of [-1, 1]) assert(!hasRails(group, station(frame.d + 20, branch)))
    }
  }
  for (const mesh of group.children) mesh.geometry.dispose()
  mat.dispose()
})

test('no visible gap until the last millisecond and only a wrong answer drops the track', () => {
  const group = new Group(),
    mat = new MeshBasicMaterial(),
    track = trackKit(mat)
  for (const stage of [0, 1, 2, 4]) {
    const routes = [1, -1, -1, 1, 1].slice(0, stage + 1)
    for (const [phase, age] of [
      ['SUSPENSE', 5.999],
      ['WRONG', 0.01],
      ['CORRECT', 0.01],
    ]) {
      track(group, { phase, stage, age, routes, cliff: phase === 'WRONG', ...pose(stage, phase, age) })
      assert.equal(hasRails(group, station(legs[stage].takeoff + 8)), phase !== 'WRONG')
    }
  }
  for (const mesh of group.children) mesh.geometry.dispose()
  mat.dispose()
})

test('Q4 both see the ledge, only the correct track continues at 720 ms', () => {
  const group = new Group(),
    mat = new MeshBasicMaterial(),
    track = trackKit(mat)
  for (const routes of [
    [-1, 1, 1, 1],
    [1, -1, -1, -1],
  ]) {
    for (const rescue of [false, true]) {
      for (const age of [0.719, 0.72, 1.2]) {
        track(group, { phase: 'FAKE_OUT', stage: 3, routes, rescue, age, ...pose(3, 'FAKE_OUT', age) })
        const edge = legs[3].takeoff
        assert(hasRails(group, station(edge)))
        assert.equal(hasRails(group, station(edge + 8)), rescue && age >= 0.72)
      }
    }
  }
  for (const mesh of group.children) mesh.geometry.dispose()
  mat.dispose()
})
