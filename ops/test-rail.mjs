// Run with node ops/test-rail.mjs. No rendering context or system clock needed.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bank } from '../treasure-rail/quiz.mjs'
import { statSync } from 'node:fs'
import { choose, gate, Journey, legs, pose, Round, tuning, zones } from '../treasure-rail/ride.mjs'
import { readFileSync } from 'node:fs'
import {
  routeFrame,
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
import { trackKit } from '../treasure-rail/track.js'
import { Group, MeshBasicMaterial, PerspectiveCamera } from '../billiards/vendor/three.module.min.js'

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
    function frame(phase, age, pattern = 0) {
      const f = { phase, stage, age, pattern, time: age, side: 0, reduced: true, ...pose(stage, phase, age) }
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
  let template
  for (let time = 3350; time < 8350; time += 50) {
    j.round.select(time % 100 ? -1 : 1, time)
    const frame = j.frame(time)
    track(group, frame)
    assert.deepEqual(frame.routes, [])
    assert.equal(frame.speed, 22)
    near(station(frame.d).f.x, 0)
    const visible = group.children.filter((o) => o.visible)
    assert.equal(visible.length, 8)
    template ??= visible[0].geometry
    assert.equal(template, visible[0].geometry)
  }
  j.round.select(-1, 8349)
  j.tick(8350)
  assert.deepEqual(j.routes, [-1])
  assert.equal(j.round.select(1, 8351), false)
  track(group, j.frame(8350))
  assert(group.children.filter((o) => o.visible).every((o) => o.geometry !== template))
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
        const mid = station((l.fork + l.straight) / 2)
        assert(mid.f.x * side > 0.62)
        near(station(l.fork).f.x, 0)
        near(station(l.straight).f.x, 0)
        near((center(l.straight).x - center(l.fork).x) * side, forkX)
        assert(l.verdict - l.straight > 12)
        let t = 1,
          bent = false
        for (const [phase, span] of [
          ['ANSWERING', 5],
          ['ANSWER_LOCKED', 1.05],
          ['SUSPENSE', 3.4],
          ['FAKE_OUT', 1.5],
          ['WRONG', 2.65],
          ['CORRECT', 1.4],
          ['TRANSITION', 2.8],
        ]) {
          if (phase === 'FAKE_OUT' && stage !== 3) continue
          for (let age = 0; age < span; age += 0.025) {
            const f = { phase, age, side, stage, time: (t += 0.025), ...pose(stage, phase, age) }
            direct(f, false)
            cam.updateMatrixWorld()
            const horizontalY = cam.matrixWorld.elements[1]
            if (phase === 'SUSPENSE' && f.d > l.fork && f.d < l.straight) {
              if (Math.abs(horizontalY) > 0.15) bent = true
              assert(horizontalY * side <= 0)
            } else {
              near(f.bank, 0)
              near(horizontalY, 0)
            }
          }
        }
        assert(bent)
        routeFrame()
      },
    )
  }
}
test('Q4 both see the ledge, only a correct answer continues across the ravine', () => {
  for (const rescue of [false, true]) {
    const group = new Group(),
      mat = new MeshBasicMaterial(),
      track = trackKit(mat)
    function reach(age) {
      const f = {
        phase: 'FAKE_OUT',
        stage: 3,
        routes: [-1, 1, 1, 1],
        rescue,
        age,
        ...pose(3, 'FAKE_OUT', age),
      }
      track(group, f)
      const base = center(legs[3].takeoff)
      return group.children
        .filter((o) => o.visible)
        .some((m) => {
          m.geometry.computeBoundingBox()
          return m.geometry.boundingBox.min.z + m.position.z < base.z - 54
        })
    }
    assert(!reach(0.7))
    assert.equal(reach(1.2), rescue)
    for (const mesh of group.children) mesh.geometry.dispose()
    mat.dispose()
  }
})
