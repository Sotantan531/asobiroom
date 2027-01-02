// Run with node ops/test-rail.mjs. No rendering context or system clock needed.
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { suspension, landing } from '../treasure-rail/motion.js'
import { linksAt } from '../treasure-rail/barrier.js'
import { glacier } from '../treasure-rail/ice.js'
import { lakeBreak } from '../treasure-rail/lake.js'
import { answerLines, bank, deal, remember } from '../treasure-rail/quiz.mjs'
import { comparisons } from '../treasure-rail/comparisons.mjs'
import { statSync } from 'node:fs'
import {
  choose,
  bridgeStart,
  buzzer,
  crest,
  chute,
  timberFrames,
  shaftLight,
  startCue,
  titleCue,
  smooth,
  cues,
  finalCue,
  boardTime,
  countAt,
  gate,
  Journey,
  contactTime,
  cliffLip,
  launchTime,
  gameOverAt,
  lossDuration,
  lavaPits,
  legs,
  mouth,
  pose,
  riverRail,
  waterDepth,
  tuning,
  valley,
  zones,
} from '../treasure-rail/ride.mjs'
import { readFileSync } from 'node:fs'
import {
  routeFrame,
  riverStation,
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
import { questions as catalog } from '../treasure-rail/questions.mjs'
import { bores, canopy, garden, overhang } from '../treasure-rail/landmarks.js'
import { particles } from '../treasure-rail/atmosphere.js'
import { createWorld } from '../treasure-rail/world.js'
import { chasms } from '../treasure-rail/chasm.js'
import { basins } from '../treasure-rail/basin.js'
import { palaceDescent } from '../treasure-rail/castle.js'
import { seal } from '../treasure-rail/seal.js'
import { submerged } from '../treasure-rail/underwater.js'
import { windfall } from '../treasure-rail/treasure.js'
import { Batch, seed, surfaces } from '../treasure-rail/surface.js'
import {
  Ray,
  DoubleSide,
  Raycaster,
  Triangle,
  Vector2,
  Texture,
  TextureLoader,
  Group,
  MeshBasicMaterial,
  Mesh,
  PerspectiveCamera,
  Vector3,
} from '../billiards/vendor/three.module.min.js'

afterEach(() => routeFrame())

function near(value, expected, tolerance = 1e-8) {
  assert(Math.abs(value - expected) <= tolerance, `${value} should be within ${tolerance} of ${expected}`)
}

const perLeg = 265
const photoPerLeg = 185
const firstTrip = ['close-001', 'encore-iris', 'shop-001', 'bio-016', 'then-001']
const hitOpeners = ['encore-iris', 'encore-otonoke', 'encore-love', 'encore-dry']
const firstPhotos = ['music-iris', 'music-hall', 'music-burst', 'music-dried']
const isEncore = (q) => q.id.startsWith('encore-')
const classicTrip = ['deck', 'noodles', 'teeth', 'expedition', 'lake-size']
const isPhoto = (q) => q.images?.length === 2 && q.images.every((src) => src.endsWith('.webp'))

test('two-up verdict captions follow the correct and wrong labels in either direction', () => {
  const questions = new Map(bank.flat().map((q) => [q.id, q]))
  assert(Object.keys(comparisons).length >= 125)
  for (const [id, row] of Object.entries(comparisons)) {
    assert(questions.has(id), id)
    assert([2, 3].includes(row.length) && row.every((value) => typeof value === 'string' && value.trim()), id)
    assert.notEqual(row[0], row[1], id)
    const q = questions.get(id)
    for (const r of [0.1, 0.9]) {
      const { options, right } = choose([q], [], () => r)
      const displayed = options.map((option) => row[option === q.correct ? 0 : 1])
      assert.equal(displayed[right === -1 ? 0 : 1], row[0])
    }
  }
})

test('five quiz positions share three areas and have distinct questions, concise signs and a reveal', () => {
  assert.equal(zones.length, 5)
  assert.equal(new Set(zones).size, 5)
  assert.deepEqual(
    zones.map((zone) => zone.replace(/[\s0-9０-９]/g, '')),
    ['洞窟', '洞窟', '密林', '密林', '神殿'],
  )
  assert.equal(bank.length, zones.length)
  const ids = new Set()
  const prompts = new Set()
  for (const [zone, pool] of bank.entries()) {
    assert.equal(pool.length, perLeg, zones[zone])
    assert.equal(pool.filter((row) => isPhoto(choose([row]))).length, photoPerLeg, zones[zone])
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
      assert([...row.q].length <= 20 && row.q.endsWith('？'), row.id)
      assert.notEqual(row.correct.normalize('NFKC'), row.wrong.normalize('NFKC'), row.id)
      for (const sign of [row.correct, row.wrong]) {
        const lines = answerLines(sign)
        assert.equal(lines.join(''), sign)
        assert(lines.length <= 2 && lines.every((line) => line.length > 0 && [...line].length <= 8), row.id)
        if (!['greeting', 'then-001'].includes(row.id)) assert([...sign].length <= 8, row.id)
      }
    }
  }
})

test('the Lake Biwa question keeps the matching illustrations on either side', () => {
  const row = bank[2].find((q) => q.id === 'biwa')
  for (const side of [-1, 1]) {
    const lake = choose([row], [], () => (side < 0 ? 0.1 : 0.9))
    assert.equal(lake.right, side)
    assert.equal(lake.options[side < 0 ? 0 : 1], '陸地')
    assert.deepEqual(
      lake.images,
      lake.options.map((label) => (label === '陸地' ? './answers/fields.svg' : './answers/biwa.svg')),
    )
  }
})

test('the jungle canopy stays above the view in both directions', () => {
  for (const side of [-1, 1]) {
    routeFrame([side, side, -side])
    for (let s = Math.ceil((forest + 6) / 13) * 13; s < pit - 8; s += 13) {
      const b = new Batch()
      canopy(b, s, seed(983 + s))
      assert(b.index.length > 0)
      for (let i = 1; i < b.positions.length; i += 3) assert(b.positions[i] > 2.8)
    }
  }
})

test('the last palm leaflets clear both rails and the eye on the straight after a jungle curve', () => {
  const pos = new Vector3()
  for (const routes of [
    [1, 1, 1],
    [1, 1, -1],
    [-1, -1, -1],
    [-1, -1, 1],
    [0, 0, 1],
    [0, 0, -1],
  ]) {
    routeFrame(routes)
    const s = legs[2].verdict + 8
    const { origin, r } = station(s)
    const b = new Batch()
    overhang(b, s, seed(127 + Math.floor(s)))
    for (let i = 0; i < 25; i++) garden(b, s, seed(79 + i * 18))
    for (let i = 0; i < b.positions.length; i += 3) {
      if (b.finishes[i] !== 4) continue
      pos.fromArray(b.positions, i).sub(origin)
      if (pos.y < 2.49) {
        assert(Math.abs(pos.dot(r)) > 1, 'leaf inside the track at ' + pos.toArray().join(','))
      }
    }
  }
})

test('wheel sparks track the outside rail only during the metal sound, with no motion in comfort mode', () => {
  const g = new Group()
  const draw = particles(g)
  const sparks = g.getObjectByName('wheel-sparks')
  for (const side of [-1, 0, 1]) {
    routeFrame([side])
    for (const age of [0, 1, 1.02, 2.76, 4.48, 4.5, 5.9]) {
      const f = { ...pose(0, 'SUSPENSE', age), age, time: age, phase: 'SUSPENSE', stage: 0, side }
      draw(f, 640)
      assert.equal(sparks.visible, !!side && age > tuning.rollIn && age < tuning.rollIn + tuning.arcTime)
      if (sparks.visible) {
        const rail = station(f.d + 3.06)
        near(sparks.position.distanceTo(rail.at((-side * tuning.gauge) / 2)), 0)
      }
      for (const quiet of [{ reduced: true }, { comfort: true }, { phase: 'ANSWER_LOCKED' }]) {
        draw({ ...f, ...quiet }, 640)
        assert.equal(sparks.visible, false)
      }
    }
  }
})

test('submerged rock and coin waves reset on retries and respond to reduced motion', () => {
  const gate = seal({ uniforms: {} })
  const [stone, bubbles] = gate.children
  const update = (age, reduced) => gate.update({ ...pose(3, 'RESCUE', age), reduced })
  update(1.46, false)
  assert(gate.visible && bubbles.visible)
  near(stone.material.uniforms.t.value, 0)
  update(1.51, true)
  assert(gate.visible && !bubbles.visible)
  update(2.36, false)
  assert(!gate.visible)
  update(0, false)
  assert(!gate.visible)

  const room = new Group(),
    gem = new Group()
  const reward = windfall(room, gem, 18)
  const coins = room.children.find((obj) => obj.isInstancedMesh)
  for (const [time, count] of [
    [2.95, 0],
    [3.6, 64],
    [5, 112],
    [0, 0],
  ]) {
    reward.update(time, false)
    assert.equal(coins.count, count)
    assert.equal(coins.visible, count > 0)
    assert(coins.instanceMatrix.array.every(Number.isFinite))
  }
  reward.update(5, true)
  assert(!coins.visible)
  gem.visible = false
  reward.update(5, false)
  assert(!coins.visible)
  reward.dispose()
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
const promptMs = Math.round((tuning.run + tuning.board) * 1000)
const firstPromptMs = Math.round(tuning.intro * 1000) + promptMs
// The streaming distance is constant. Darkness can obscure nearer track.
const railReach = 19
const pace = 22.5

test('one fair draw covers both middle questions, including their forks and the whole dive', (t) => {
  const samples = [0, 0.5, 0.499999, 0.99999]
  const dice = t.mock.method(Math, 'random', () => samples.shift())
  const journey = new Journey(undefined, () => ({ right: 1 }))
  let now = 0
  for (const [index, ice] of [true, false, true, false].entries()) {
    journey.start(now)
    const phases = []
    while (journey.phase !== 'RESULT') {
      const frame = journey.frame(now)
      assert.equal(frame.ice, ice)
      phases.push([frame.stage, frame.phase])
      if (frame.phase === 'ANSWERING') journey.select(1, now)
      else journey.tick((now = journey.since + journey.limit() * 1000))
    }
    assert.equal(dice.mock.callCount(), index + 1)
    for (const i of [2, 3]) assert(phases.some(([stage, p]) => stage === i && p === 'SUSPENSE'))
    assert(phases.some(([stage, p]) => stage === 3 && p === 'RESCUE'))
    assert.deepEqual(
      phases.filter(([, p]) => p === 'CORRECT').map(([i]) => i),
      [0, 1, 2, 3],
    )
    assert.deepEqual(phases.slice(-3), [
      [4, 'ARRIVAL'],
      [4, 'VAULT'],
      [4, 'FINISH'],
    ])
  }
  for (const stage of [2, 3])
    for (const ice of [false, true]) {
      journey.start(now, stage, true, ice)
      assert.equal(journey.frame(now).ice, ice)
      assert.equal(journey.stage, stage)
    }
  assert.equal(dice.mock.callCount(), 4)
})

test('the title hits, the sign clears the gate and the two chains part before the wheels move', () => {
  assert(0 < titleCue.appear && titleCue.appear < titleCue.hit && titleCue.hit < titleCue.settle)
  const { lift, clear, snap, roll } = startCue
  assert(0 < lift && lift < clear && clear < snap && snap < roll)
  const chain = (age) => {
    const links = []
    linksAt(age - snap, (...pose) => links.push(pose))
    return links
  }
  const fixed = chain(0)
  assert.equal(fixed.length, 21)
  assert.deepEqual(chain(snap - 0.001), fixed)
  assert.deepEqual(chain(snap), fixed.slice(0, -1))
  for (const t of [0, 0.05, 0.16, 0.3, 0.48, 1, 1.4]) {
    const links = chain(snap + t)
    for (let i = 0; i < 10; i++) {
      near(links[i][0], -links[i + 10][0])
      near(links[i][1], links[i + 10][1])
      if (i) near(Math.hypot(links[i][0] - links[i - 1][0], links[i][1] - links[i - 1][1]), 0.195, 0.004)
    }
  }
  assert(chain(roll + 0.2).every(([x]) => Math.abs(x) > 1.4))
  for (const t of [lift, clear, snap, roll]) {
    near(pose(0, 'INTRO', t).d, pose(0, 'HOME', 0).d)
    near(pose(0, 'INTRO', t).speed, 0)
  }
})

test('the moving stone gate starts closed, clears both rails and resets on a replay', () => {
  routeFrame([])
  const group = new Group(),
    mat = new MeshBasicMaterial({ side: DoubleSide })
  const world = createWorld(group, mat)
  const stone = group.getObjectByName('sandstone-gate')
  const height = (age, phase = 'INTRO') => {
    world({ phase, stage: 0, age, ...pose(0, phase, age) }, 43)
    group.updateMatrixWorld(true)
    return stone.position.y
  }
  const closed = height(12, 'HOME')
  assert(stone.visible)
  assert.equal(height(startCue.snap), closed)
  const p = station(mouth)
  const beam = new Raycaster(p.at(0, tuning.eye), p.f)
  assert(beam.intersectObject(stone).length > 0)
  const lifting = height(2)
  assert(lifting > closed)
  assert.equal(lifting, height(2))
  const open = height(startCue.gate)
  assert(open > lifting)
  for (const x of [-1, 0, 1]) {
    for (const h of [0.04, tuning.eye, 2.1]) {
      beam.set(p.at(x, h), p.f)
      assert.equal(beam.intersectObject(stone).length, 0)
    }
  }
  assert.equal(height(3.54), open)
  assert(stone.visible)
  height(4.3)
  assert(!stone.visible)
  assert.equal(height(0, 'HOME'), closed)
  assert(stone.visible)
  group.traverse((o) => o.geometry?.dispose())
  mat.dispose()
})

test('the dark approach leads to a 93.4 m drop with a fast, level runout', () => {
  const home = pose(0, 'HOME', 0)
  near(valley - crest, 93.384, 0.001)
  near(chute.peak - chute.start, 3.475)
  near(mouth - home.d, 3.4)
  near(crest - mouth, 8.38)
  near(home.speed, 0)
  assert.equal(tuning.intro, 9.25)
  for (let ms = 1; ms < tuning.intro * 1000; ms += 9) {
    const at = (t) => pose(0, 'INTRO', t / 1000)
    near((at(ms + 1).d - at(ms - 1).d) * 500, at(ms).speed, 0.00002)
    if (ms > startCue.roll * 1000 && ms <= chute.peak * 1000) assert(at(ms).speed >= at(ms - 1).speed)
  }
  for (const practice of [false, true]) {
    const ride = new Journey(undefined, (stage) => choose(bank[stage], []))
    ride.start(start, 0, practice)
    const at = (ms, phase) => {
      ride.tick(start + ms)
      const f = ride.frame(start + ms)
      assert.equal(f.phase, phase)
      assert.equal(f.practice, practice)
      assert.deepEqual(f.routes, [])
      return f
    }
    const initial = at(0, 'INTRO')
    near(initial.d, home.d)
    near(initial.speed, 0)
    const portal = at(2380, 'INTRO')
    near(portal.d, mouth, 0.15)
    assert(portal.speed > 0 && portal.speed < 7)
    assert(at(3000, 'INTRO').d < crest - 4)
    assert(!ride.select(1, start + 3000))
    near(at(3600, 'INTRO').d, crest)
    near(at(4400, 'INTRO').speed, 15.046, 0.001)
    near(at(6000, 'INTRO').speed, 30.45, 0.01)
    const peak = at(7075, 'INTRO').speed
    near(peak, 39.699, 0.001)
    const tunnel = at(7320, 'INTRO')
    near(tunnel.d, valley)
    near(tunnel.speed, peak)
    near(at(7540, 'INTRO').speed, peak)
    const last = at(9249, 'INTRO')
    const run = at(9250, 'RUNNING')
    near(run.d, 5.4)
    near(run.speed, pace)
    near(run.d - last.d, pace / 1000, 0.0001)
    const mid = at(9650, 'RUNNING')
    near(mid.speed, run.speed)
    near(at(10050, 'QUESTION_INTRO').speed, pace)
    at(firstPromptMs - 1, 'QUESTION_INTRO')
    const first = at(firstPromptMs, 'ANSWERING')
    near(first.remaining, 7.5)
    near(first.speed, pace)
    near(first.d, legs[0].ask)
    near(first.d, 5.4 + 3.98 * pace)
  }
})

test('the board holds for a full 1.5 seconds of reading before the choices and timer', () => {
  assert.deepEqual(cues, { chain: 0, board: 0.42, slam: 0.64, text: 0.82, choices: 2.32 })
  near(cues.choices - cues.text, 1.5)
  near(tuning.board, 3.18)
  for (const stage of zones.keys()) {
    const j = new Journey(undefined, () => ({ right: 1 }))
    j.start(0, stage, true)
    const intro = stage === 0 ? 10050 : 800
    for (const ms of [0, 420, 640, 820, 2319, 2320, 2850, 3120]) {
      j.tick(intro + ms)
      assert.equal(j.phase, 'QUESTION_INTRO')
      assert(!j.select(1, intro + ms))
    }
    const show = intro + boardTime(stage) * 1000
    j.tick(show - 1)
    assert.equal(j.phase, 'QUESTION_INTRO')
    assert(!j.select(1, show - 1))
    j.tick(show)
    assert.equal(j.phase, 'ANSWERING')
    near(j.frame(show).remaining, 7.5)
  }
})

test('both final containers open before five complete 1.5 second beats and three buzzes', () => {
  assert.deepEqual(finalCue, { land: 4.16, open: 4.47, reveal: 4.79, ready: 5.6 })
  for (const ice of [false, true]) {
    const game = new Journey(undefined, () => ({ right: 1 }))
    game.start(0, 4, true, ice)
    for (const time of [3120, 4960, 5270, 5590, 6399]) {
      game.tick(time)
      assert(!game.select(-1, time))
      assert.equal(countAt(game.frame(time).remaining), 0)
    }
    for (let i = 0; i < 5; i++) {
      for (const fraction of [0, 1, 1499]) {
        const ms = 6400 + i * 1500 + fraction
        game.tick(ms)
        const f = game.frame(ms)
        assert.equal(f.phase, 'ANSWERING')
        assert.equal(countAt(f.remaining), 5 - i)
      }
    }
    for (const ms of [13900, 14400, 14900, 15400, 15900, 16399]) {
      game.tick(ms)
      const f = game.frame(ms)
      assert.equal(f.phase, 'ANSWERING')
      assert.equal(countAt(f.remaining), 0)
      near(f.buzzerAge, (ms - 13900) / 1000)
    }
    game.tick(16400)
    assert.equal(game.phase, 'ANSWER_LOCKED')
    assert(!game.round.ok)
    assert.equal(game.round.side, 0)
  }
})

test('only a correct fourth ice dive cracks the surface, both icy misses settle level', () => {
  for (const ice of [false, true]) {
    for (const side of [-1, 1]) {
      const game = new Journey(undefined, () => ({ right: 1 }))
      game.start(0, 3, true, ice)
      game.tick(promptMs)
      assert(game.select(side, promptMs))
      for (const age of [2859, 2860, 2930, 3119, 3120, 4580, 5480]) {
        const ms = promptMs + 10000 + age
        game.tick(ms)
        const f = game.frame(ms)
        assert.equal(f.breakIce, ice && side === 1 && age >= 2860 && age < 3120)
        if (age === 3120) assert.equal(f.phase, side === 1 ? 'RESCUE' : 'WRONG')
        if (age === 5480) assert.equal(f.phase, side === 1 ? 'CORRECT' : 'WRONG')
      }
    }
  }
  for (const stage of [2, 3, 4]) {
    const impact = landing({ stage, ice: true, phase: 'WRONG', age: gameOverAt(stage), comfort: true })
    near(impact.pitch, -tuning.ridePitch)
    near(impact.drop, tuning.eye - tuning.floors[stage] - 1.64)
    near(impact.recover, 1)
  }
})

test('ice fragments have varied outlines and thickness and only fly through the initial break', () => {
  const parent = new Group()
  const show = lakeBreak(parent, {})
  const shell = parent.getObjectByName('湖面の薄氷')
  const { position, finish, pivot } = shell.geometry.attributes
  const pieces = new Map()
  for (let i = 0; i < position.count; i++) {
    if (finish.getY(i) !== 2) continue
    const id = pivot.getW(i)
    if (!pieces.has(id)) pieces.set(id, { rim: new Set(), depth: 0 })
    const piece = pieces.get(id)
    const z = position.getZ(i)
    if (z === 0) piece.rim.add([position.getX(i), position.getY(i)].join(','))
    piece.depth = Math.max(piece.depth, -z)
  }
  const chips = [...pieces.values()]
  assert.equal(chips.length, 236)
  assert.deepEqual(new Set(chips.map((p) => p.rim.size)), new Set([3, 4, 5, 6]))
  assert(chips.every((p) => p.depth > 0 && p.depth < 0.08))
  assert(chips.some((p) => p.depth < 0.002) && chips.some((p) => p.depth > 0.025))
  for (const ice of [true, false]) {
    show({ phase: 'PLUNGE', age: 2.86, breakIce: false, ice })
    assert.equal(shell.visible, false)
    for (const age of [0, 0.12, 0.439, 0.44]) {
      show({ phase: 'RESCUE', ice, age, reduced: true })
      assert.equal(shell.visible, ice && age < 0.44)
      if (shell.visible) assert.equal(shell.material.uniforms.calm.value, 1)
    }
  }
  shell.geometry.dispose()
  shell.material.dispose()
})

test('the opening descent is an arc-length rail with a level approach and exit', () => {
  const from = pose(0, 'HOME', 0).d
  const first = station(from)
  let steepest = 0
  let previous = first
  const steps = Math.ceil(-from / 0.125)
  for (let i = 1; i <= steps; i++) {
    const d = from * (1 - i / steps)
    const row = station(d)
    near(center(d).distanceTo(row.origin), 0)
    near(row.f.length(), 1)
    near(row.u.length(), 1)
    near(row.r.length(), 1)
    near(row.u.dot(row.f), 0)
    near(row.r.dot(row.f), 0)
    near(row.r.dot(row.u), 0)
    near(row.at(-0.75).distanceTo(row.at(0.75)), 1.5)
    near(row.f.x, 0)
    if (d <= crest || d >= valley) near(row.f.y, 0)
    const delta = row.origin.clone().sub(previous.origin)
    near(delta.length(), -from / steps, 0.0002)
    assert(delta.normalize().dot(row.f) > 0.999)
    assert(row.f.y <= 1e-8 && row.f.z < 0)
    steepest = Math.max(steepest, Math.asin(-row.f.y))
    previous = row
  }
  near((steepest * 180) / Math.PI, 79, 0.01)
  near(first.origin.y, 67.88, 0.01)
  near(previous.origin.length(), 0)
  near(previous.f.z, -1)
})

test('the first-person camera rides the slope at eye height and levels out before the first question', () => {
  const cam = new PerspectiveCamera(60, 16 / 9, 0.05, 200)
  const direct = lens(cam)
  let down = 0
  let last = null
  let widest = 0
  for (let ms = 0; ms <= tuning.intro * 1000; ms += 20) {
    const age = ms / 1000
    const phase = 'INTRO'
    const frame = { phase, age, stage: 0, time: age, side: 0, reduced: true, ...pose(0, phase, age) }
    direct(frame, false)
    widest = Math.max(widest, cam.fov)
    const row = station(frame.d)
    near(cam.position.distanceTo(row.at(0, tuning.eye)), 0)
    near(frame.bank, 0)
    const look = cam.getWorldDirection(new Vector3())
    near(look.x, 0)
    if (last) assert(last.dot(look) > 0.99, 'camera pitch snapped during descent')
    down = Math.min(down, look.y)
    last = look
  }
  assert(down < -0.96 && widest > 82)
  assert(Math.abs(last.y) < 0.1)
})

test('the gaze catches the dive, follows the river and settles with no pitch or zoom jump', () => {
  const cam = new PerspectiveCamera(60, 16 / 9, 0.05, 200)
  const camera = lens(cam)
  const aim = (age, comfort = false) => {
    const frame = { phase: 'INTRO', stage: 0, time: age, age, comfort, ...pose(0, 'INTRO', age) }
    camera(frame, false)
    return cam.getWorldDirection(new Vector3())
  }
  const times = []
  let last = aim(0),
    fov = cam.fov
  for (let ms = 10; ms <= 9250; ms += 10) {
    const age = ms / 1000
    const look = aim(age)
    assert(look.z < 0, 'inverted view at ' + age)
    assert(last.angleTo(look) < 0.04, 'sharp pitch at ' + age)
    assert(Math.abs(cam.fov - fov) < 0.25, 'zoom jump at ' + age)
    const { d } = pose(0, 'INTRO', age)
    if (d >= timberFrames[times.length]) times.push(ms)
    last = look
    fov = cam.fov
  }
  assert.equal(times.length, 6)
  for (let i = 2; i < 5; i++) assert(times[i] - times[i - 1] < times[i - 1] - times[i - 2])
  assert(Math.abs(aim(3.6).y) < 0.06)
  assert(aim(4.4).y < -0.7)
  assert(aim(5.75).y < -0.994)
  assert(aim(6.65).y < -0.9)
  assert(Math.abs(aim(7.32).y) < 0.06)
  assert(cam.fov > 80)
  assert(Math.abs(aim(7.32, true).y) < 0.06 && cam.fov < 68)
  near(shaftLight(mouth), 0)
  near(shaftLight(valley - 24), 1)
  near(shaftLight(legs[0].opening), 0)
})

for (const [mode, practice, duration] of [
  ['normal', false, 7500],
  ['practice', true, 7500],
]) {
  const countEnd = start + duration
  const end = countEnd + 2500
  function fresh(right = 1) {
    const ride = new Journey(undefined, (stage) => choose(bank[stage], [], () => (right === 1 ? 0.75 : 0.25)))
    ride.start(start - firstPromptMs, 0, practice)
    assert(!ride.select(-right, start - firstPromptMs))
    ride.tick(start)
    assert.equal(ride.phase, 'ANSWERING')
    assert.equal(ride.round.countEnd, countEnd)
    assert.equal(ride.round.end, end)
    assert.equal(ride.q.right, right)
    return ride
  }

  test(`${mode}: first valid input locks immediately and subsequent inputs cannot change it`, () => {
    for (const side of [-1, 1]) {
      for (const time of [start, start + 240, start + 3500, countEnd - 1, countEnd, end - 0.001]) {
        const ride = fresh(side)
        const before = ride.frame(time)
        assert.equal(before.side, 0)
        assert.equal(before.skippedDistance, 0)
        assert(ride.select(side, time))
        const locked = ride.frame(time)
        assert.equal(locked.phase, 'ANSWER_LOCKED')
        assert.equal(locked.age, 0)
        assert.equal(locked.remaining, 0)
        assert.equal(locked.side, side)
        assert.equal(ride.round.at, time)
        assert(ride.round.ok && ride.round.locked)
        assert.deepEqual(before.routes, [])
        assert.deepEqual(locked.routes, [side])
        near(locked.d, legs[0].lock)
        near(locked.skippedDistance, (end - time) * 0.001 * legs[0].pace)
        near(locked.d - locked.skippedDistance, before.d)
        for (const next of [time - 1, time, time + 1, end + 1]) {
          assert(!ride.select(side, next))
          assert(!ride.select(-side, next))
        }
        assert.deepEqual(ride.frame(time), locked)
        assert.equal(ride.score, 0)
        assert.equal(ride.history.length, 0)
        assert.equal(ride.limit(), 4)
        for (const ms of [1050, 2000, 3999.999]) {
          ride.tick(time + ms)
          const display = ride.frame(time + ms)
          assert.equal(display.phase, 'ANSWER_LOCKED')
          assert.equal(display.side, side)
          near(display.d - display.skippedDistance, before.d + (pace * ms) / 1000)
          assert(!ride.select(-side, time + ms))
        }
        ride.tick(time + 4000)
        const suspense = ride.frame(time + 4000)
        assert.equal(suspense.phase, 'SUSPENSE')
        near(suspense.age, 0)
        near(suspense.d, legs[0].lock + 4 * pace)
        near(suspense.d - suspense.skippedDistance, before.d + 4 * pace)
        assert.equal(suspense.side, side)
      }
    }
  })

  test(`${mode}: invalid and out-of-window inputs cannot consume a choice`, () => {
    const ride = fresh()
    for (const time of [NaN, Infinity, -Infinity, undefined, String(start), start - 0.001, end, end + 1]) {
      assert(!ride.select(-1, time))
    }
    for (const side of [0, 2, -2, '1', true, null, undefined]) assert(!ride.select(side, start))
    assert.equal(ride.phase, 'ANSWERING')
    assert.equal(ride.round.side, 0)
    assert(!ride.round.locked)
    assert(ride.select(1, start))
    assert.equal(ride.round.points, 2000)
  })

  test(`${mode}: all three warning sounds allow either answer without a time bonus`, () => {
    assert.deepEqual(buzzer.starts, [0, 1, 2])
    near(buzzer.length, 0.5)
    near(tuning.grace, 2.5)
    for (const ms of [0, 499, 500, 999, 1000, 1499, 1500, 1999, 2000, 2499]) {
      for (const side of [-1, 1]) {
        const ride = fresh(1)
        const time = countEnd + ms
        assert.equal(ride.frame(countEnd - 1).buzzerAge, -1)
        ride.tick(time)
        const f = ride.frame(time)
        assert.equal(f.phase, 'ANSWERING')
        assert.equal(f.remaining, 0)
        assert.equal(f.speed, pace)
        near(f.buzzerAge, ms / 1000)
        assert(!ride.round.lock(time, 0))
        assert(ride.select(side, time))
        assert.equal(ride.round.points, side === 1 ? 1000 : 0)
        assert.equal(ride.frame(time).buzzerAge, -1)
        assert.equal(ride.frame(time).lockedRemain, 0)
        assert(!ride.select(-side, time))
        ride.tick(time + 10000)
        assert.equal(ride.history[0].side, side)
        assert.equal(ride.score, side === 1 ? 1000 : 0)
      }
    }
  })

  test(`${mode}: timeout after all three buzzes holds the straight for just 1.05 s with no invented turn`, () => {
    for (const lag of [0, 0.001, 60000]) {
      const ride = fresh()
      ride.tick(end - 0.001)
      assert.equal(ride.phase, 'ANSWERING')
      assert(!ride.select(1, end + lag))
      ride.tick(end + lag, true)
      const frame = ride.frame(end + lag)
      assert.equal(frame.phase, 'ANSWER_LOCKED')
      assert.equal(frame.side, 0)
      assert.equal(ride.limit(), 1.05)
      near(frame.skippedDistance, 2.95 * pace)
      near(frame.d - frame.skippedDistance, legs[0].lock)
      assert.deepEqual(frame.routes, [0])
      assert.equal(ride.round.at, end)
      assert(!ride.round.ok)
      assert.equal(ride.round.points, 0)
      assert(!ride.select(1, end - 0.001))
      const since = end + lag
      for (const ms of [0, 525, 1049.999]) {
        ride.tick(since + ms)
        const timeout = ride.frame(since + ms)
        assert.equal(timeout.phase, 'ANSWER_LOCKED')
        near(timeout.skippedDistance, 2.95 * pace)
        near(timeout.d, legs[0].lock + 2.95 * pace + (pace * ms) / 1000)
      }
      ride.tick(since + 1050)
      const suspense = ride.frame(since + 1050)
      assert.equal(suspense.phase, 'SUSPENSE')
      near(suspense.age, 0)
      near(suspense.d, legs[0].lock + 4 * pace)
      ride.tick(since + 7049)
      assert.equal(ride.phase, 'SUSPENSE')
      ride.tick(since + 7050)
      assert.equal(ride.phase, 'WRONG')
      assert.equal(ride.score, 0)
    }
  })

  test(`${mode}: only the first press sets the bonus, awarded after the suspense`, () => {
    for (const remaining of [duration, duration / 2, 10, 9.999, 0.001]) {
      for (const correct of [true, false]) {
        const ride = fresh(-1)
        const side = correct ? -1 : 1
        const time = countEnd - remaining
        assert(ride.select(side, time))
        assert(!ride.select(-side, time + 0.001))
        const points = correct ? 1000 + Math.floor((1000 * remaining) / duration) : 0
        assert.equal(ride.round.points, points)
        ride.tick(time + 9999)
        assert.equal(ride.phase, 'SUSPENSE')
        assert.equal(ride.score, 0)
        assert.equal(ride.history.length, 0)
        ride.tick(time + 10000)
        assert.equal(ride.phase, correct ? 'CORRECT' : 'WRONG')
        assert.equal(ride.score, points)
        assert.equal(ride.history[0].side, side)
        if (correct) {
          ride.tick(time + 15200)
          assert.equal(ride.phase, practice ? 'RESULT' : 'RUNNING')
          if (!practice) assert.equal(ride.frame(time + 15200).skippedDistance, 0)
        }
      }
    }
  })

  test(`${mode}: rail distance advances continuously for the full answering duration`, () => {
    for (const [stage, leg] of legs.entries()) {
      const seconds = (duration + 2500) / 1000
      let previous = pose(stage, 'ANSWERING', 0, seconds)
      near(previous.d, leg.ask)
      for (let i = 1; i <= 100; i++) {
        const current = pose(stage, 'ANSWERING', (seconds * i) / 100, seconds)
        assert(current.speed === pace && current.d > previous.d)
        near(current.d - previous.d, (current.speed * seconds) / 100)
        previous = current
      }
      near(previous.d, leg.lock)
      near(pose(stage, 'ANSWERING', seconds + 15, seconds).d, leg.lock)
    }
  })
}

test('discard retired prompts and migrate only issued IDs without resetting progress', () => {
  const ids = new Set(bank.flat().map((q) => q.id))
  const old = JSON.parse(readFileSync(new URL('rail-legacy-answers.json', import.meta.url), 'utf8'))
  assert.equal(old.length, 150)
  assert.equal(catalog.length, 5 * perLeg)
  assert.equal(ids.size, catalog.length)
  for (const [id] of old) assert(!ids.has(id), id)
  const retired = ['river', 'orbit-009', 'puzzle-001', 'cu-red-white', 'ball-003']
  for (const id of retired) assert(!ids.has(id))
  const save = ['deck', ...retired, ...old.map((row) => row[0]), 'noodles', 'deck']
  assert.deepEqual(remember(save, 'teeth'), ['noodles', 'deck', 'teeth'])
  assert.deepEqual(
    deal(save, () => 0).map((q) => q.id),
    firstTrip,
  )
  assert.deepEqual(remember(save, 'puzzle-001'), ['noodles', 'deck'])
})

test('every prompt is short trivia with an explanation and the exact matching art', () => {
  for (const [level, id, category, image, prompt, answer, wrong, note] of catalog) {
    const row = bank[level - 1].find((q) => q.id === id)
    assert.deepEqual(row, { id, category, q: prompt, correct: answer, wrong, note })
    assert(!/^(?:orbit|puzzle)-/.test(id), id)
    assert(!/算数|ひらめき|計算|天体|宇宙/.test(category), id)
    assert(!/木星|衛星|[＋＝÷×][０-９]|[０-９][＋＝÷×]/.test(prompt + answer + wrong), id)
    assert(note.length >= 14 && note.length <= 56 && note.endsWith('。'), id)
    if (!image) {
      assert(!choose([row]).images, id)
      continue
    }
    const [a, b = a, extra] = image.split('/')
    assert(!extra && a && b && a.endsWith('.svg') === b.endsWith('.svg'), id)
    assert.deepEqual(
      choose([row], [], () => 0).images,
      [a, b].map((key) => './answers/' + key + (key.endsWith('.svg') ? '' : '.webp')),
      id,
    )
  }
})

test('distance and song counts are playable without arithmetic or specialist vocabulary', () => {
  const [sport, song] = deal([], () => 0)
  assert.deepEqual(sport.options, ['投手板〜ホーム', 'ライン〜１番ピン'])
  assert.deepEqual(sport.images, ['./answers/mound.webp', './answers/lane.webp'])
  assert.match(sport.note, /１５ｃｍ/)
  assert.match(sport.note, /１８．４４ｍ/)
  assert.match(sport.note, /１８．２８８ｍ/)
  assert.match(song.q, /ＩＲＩＳ　ＯＵＴ.*何回/)
  assert.equal(song.correct, '３回')
  const cat = bank[1].find((q) => q.id === 'song-001')
  assert.match(cat.q, /犬のおまわりさん.*１番.*何回/)
  assert.equal(cat.correct, '８回')
  assert(catalog.filter(([, , c, , , a]) => c === '歌の記憶' && a.includes('回')).length >= 7)
  assert(catalog.filter(([, , c]) => c === '歌の記憶').length >= 25)
})

test('the first visit to the second leg offers a recent hit even with a pre-update history', () => {
  const additions = bank.flat().filter(isEncore)
  assert.equal(additions.length, 75)
  const sources = readFileSync(new URL('treasure-rail-questions.md', import.meta.url), 'utf8')
  const references = sources.split('\n').filter((line) => line.startsWith('| `encore-'))
  assert.equal(references.length, additions.length)
  for (const q of additions) {
    const line = references.find((s) => s.includes('`' + q.id + '`'))
    assert.ok(line?.includes('https://'), q.id)
    assert.equal(q.category, 'ヒット曲')
  }
  const old = bank
    .flat()
    .filter((q) => !isEncore(q))
    .map((q) => q.id)
  assert.equal(old.length, 1250)
  for (const history of [[], ['close-001', 'song-001', ...classicTrip], old]) {
    const seen = new Set()
    for (const coin of [0, 0.26, 0.51, 0.8]) {
      const cards = deal(history, () => coin)
      const q = cards[1]
      assert.equal(cards.filter(isEncore).length, 1)
      assert.equal(q.id, hitOpeners[Math.floor(coin * 4)])
      assert(isPhoto(q))
      assert.equal(q.images[0], q.images[1])
      seen.add(q.id)
    }
    assert.equal(seen.size, 4)
  }
})

test('each leg introduces the new comparisons then a classic, with independent sides', () => {
  const openingArt = ['mound.webp', null, null, 'blue-whale.webp', null]
  const classicArt = ['playing-cards.svg', 'ramen.webp', 'pig.webp', 'south-pole.webp', 'lake-biwa.webp']
  for (const [stage, pool] of bank.entries()) {
    for (const coin of [0, 0.85]) {
      const first = choose(pool, [], () => coin)
      const pick = Math.floor(coin * hitOpeners.length)
      assert.equal(first.id, stage === 1 ? hitOpeners[pick] : firstTrip[stage])
      const art = stage === 1 ? firstPhotos[pick] + '.webp' : openingArt[stage]
      if (art) assert(first.images[(first.right + 1) / 2].endsWith('/' + art))
      else assert(!first.images)
      assert.equal(first.right, coin < 0.5 ? -1 : 1)
      const q = choose(pool, [first.id], () => coin)
      assert.equal(q.id, classicTrip[stage])
      assert(q.images[(q.right + 1) / 2].endsWith('/' + classicArt[stage]))
      assert.notEqual(choose(pool, [first.id, q.id], () => coin).id, q.id)
      assert.equal(choose(pool, classicTrip, () => coin).id, first.id, 'returning player')
    }
    for (const row of pool) {
      const a = choose([row], [], () => 0)
      const b = choose([row], [], () => 0.99)
      assert.equal(!!a.images, !!b.images)
      assert.equal(a.tone, b.tone)
      assert.equal(a.art, b.art)
      assert.deepEqual(a.options, [row.correct, row.wrong])
      assert.deepEqual(b.options, [row.wrong, row.correct])
      if (!a.images) continue
      assert.equal(a.images.length, 2)
      if (['noodles', 'greeting', 'sc-camel', 'song-001'].includes(row.id))
        assert.equal(a.images[0], a.images[1], row.id)
      if (
        !isPhoto(a) ||
        ['cu-pavilion', 'sc-jelly', 'cu-corner', 'close-001', 'bio-016', 'play-001', 'tour-072'].includes(
          row.id,
        )
      )
        assert.notEqual(a.images[0], a.images[1], row.id)
      assert.deepEqual(a.images, [...b.images].reverse())
      for (const src of a.images) {
        assert.match(src, /^\.\/answers\/[a-z0-9-]+\.(webp|svg)$/)
        assert(statSync(new URL('../treasure-rail/' + src, import.meta.url)).size > 0)
      }
    }
  }
})

test('all questions are reachable before a repeat, with bounded per-leg recency on later runs', () => {
  let seed = 96163
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
  const seen = new Set(),
    queues = bank.map(() => [])
  let recent = []
  let diverse = 0
  const photoCounts = new Set()
  for (let run = 0; run < perLeg * 2; run++) {
    const questions = deal(recent, random)
    assert.equal(questions.length, 5)
    const pictures = questions.filter(isPhoto).length
    assert([3, 4].includes(pictures))
    if (run < perLeg) photoCounts.add(pictures)
    const labels = questions.flatMap((q) => q.options)
    const art = questions.flatMap((q) => [...new Set(q.images || [])])
    assert.equal(new Set(labels).size, labels.length, 'a group of five has ten distinct labels')
    assert.equal(new Set(art).size, art.length, 'do not reuse the same photo for two different questions')
    if (new Set(questions.map((q) => q.category)).size === 5) diverse++
    for (const [stage, q] of questions.entries()) {
      assert(bank[stage].some((row) => row.id === q.id))
      if (run < perLeg) assert(!seen.has(q.id), q.id)
      assert(!queues[stage].slice(-Math.floor(perLeg * 0.75)).includes(q.id))
      queues[stage].push(q.id)
      seen.add(q.id)
      recent = remember(recent, q.id)
    }
    assert.equal(recent.length, Math.min((run + 1) * 5, catalog.length))
  }
  assert.equal(seen.size, catalog.length)
  assert.deepEqual(photoCounts, new Set([3, 4]), 'vary the number of photos between rounds')
  assert(diverse > perLeg * 2 * 0.895, 'prefer distinct themes when the remaining pool allows')
})

test('retries and uneven practice histories still give each adventure three or four photo questions', () => {
  let seed = 834
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
  for (const history of [
    [],
    bank
      .flat()
      .filter((q) => isPhoto(choose([q])))
      .map((q) => q.id),
    bank
      .flat()
      .filter((q) => !isPhoto(choose([q])))
      .map((q) => q.id),
    bank.flat().map((q) => q.id),
  ]) {
    let recent = history
    for (let run = 0; run < 95; run++) {
      const cards = deal(recent, random)
      assert([3, 4].includes(cards.filter(isPhoto).length))
      // Only cards actually reached on a partial trip are consumed.
      for (const q of cards.slice(0, 1 + Math.floor(random() * 5))) recent = remember(recent, q.id)
      const practice = choose(bank[Math.floor(random() * 5)], recent, random)
      recent = remember(recent, practice.id)
    }
  }
})

test('a long single-leg practice does not erase other legs or consume their unopened pictures', () => {
  let ids = remember(['panda', 'deck', 'panda'], 'deck')
  assert.deepEqual(ids, ['panda', 'deck'])
  const attempts = new Set()
  for (let i = 0; i < perLeg; i++) {
    const q = choose(bank[1], ids, () => 0.71)
    ids = remember(ids, q.id)
    attempts.add(q.id)
  }
  assert.equal(attempts.size, perLeg)
  assert.deepEqual(ids.slice(0, 2), ['panda', 'deck'])
  assert.deepEqual(
    deal(ids)
      .slice(2)
      .map((q) => q.id),
    firstTrip.slice(2),
  )
})

test('reaching the temple late does not cause two lake comparisons in the same round', () => {
  const played = [...firstTrip, ...classicTrip.slice(0, 4)]
  for (const coin of [0.001, 0.17, 0.52, 0.85, 0.999]) {
    const cards = deal(played, () => coin)
    assert.equal(cards[4].id, 'lake-size')
    assert.notEqual(cards[2].id, 'biwa')
    assert.equal(new Set(cards.flatMap((q) => q.options)).size, 10)
  }
})

test('only reached cards count, even across many failed first attempts', () => {
  const random = seed(101)
  let recent = []
  for (let i = 0; i < 22; i++) {
    const deck = deal(recent, random)
    assert(hitOpeners.includes(deck[1].id))
    assert.deepEqual(
      deck.slice(2).map((q) => q.id),
      firstTrip.slice(2),
    )
    assert(!recent.includes(deck[0].id))
    assert([3, 4].includes(deck.filter(isPhoto).length))
    recent = remember(recent, deck[0].id)
  }
})

test('slow first render of a question leaves the full answer interval', () => {
  const j = new Journey(undefined, (stage) => choose(bank[stage], []))
  j.start(start)
  j.tick(start + 25000, true)
  assert.equal(j.phase, 'QUESTION_INTRO')
  j.tick(start + 40000, true)
  assert.equal(j.phase, 'ANSWERING')
  near(j.frame(start + 40000).remaining, 7.5)
  assert(j.select(j.q.right, start + 47499))
  assert.equal(j.phase, 'ANSWER_LOCKED')
  assert.equal(j.round.at, start + 47499)
  j.tick(start + 51499, true)
  assert.equal(j.phase, 'SUSPENSE')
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
      assert.equal(j.frame(since).skippedDistance, 0)
      if (expected || !empty) {
        const time = since + round.duration / 2
        const before = j.frame(time)
        assert(j.select(j.q.right * (expected ? 1 : -1), time))
        const locked = j.frame(time)
        assert.equal(locked.phase, 'ANSWER_LOCKED')
        near(locked.d - locked.skippedDistance, before.d)
        continue
      }
    }
    if (['ANSWER_LOCKED', 'SUSPENSE', 'PLUNGE', 'RESCUE', 'CROSSING', 'ARRIVAL'].includes(phase)) {
      assert(round.locked)
      assert.equal(round.ok, expected)
      assert(!j.select(round.side === 1 ? -1 : 1, since + 1))
      near(j.frame(since).skippedDistance, round.side ? (3.75 + tuning.grace) * pace : 2.95 * pace)
      if (phase === 'ANSWER_LOCKED') assert.equal(duration, round.side ? 4000 : 1050)
      assert.equal(j.score, score)
      assert.equal(j.history.length, answers - 1)
      assert(!j.frame(since).win)
      if (phase === 'CROSSING' || phase === 'ARRIVAL') {
        assert.equal(stage, 4)
        near(duration, phase === 'CROSSING' ? 4600 : 3000)
        assert(!j.frame(since + duration - 1).win)
      }
      if (phase === 'SUSPENSE') {
        near(duration, 6000)
        for (const ms of [0, 3030, 4500, duration - 1]) {
          assert(!j.frame(since + ms).cliff, 'no cliff before the straight finishes')
        }
      }
      if (phase === 'PLUNGE') {
        assert.equal(stage, 3)
        assert.equal(duration, 3120)
        assert.equal(j.routes[3], round.side)
        for (const ms of [0, 720, 800, 1250, 1780, 2039, 2859, 2860, 3119]) {
          const frame = j.frame(since + ms)
          assert(frame.cliff)
          assert(!frame.win)
          assert(!Object.hasOwn(frame, 'rescue'))
          assert.equal(frame.score, score)
          near(frame.d, legs[3].verdict + (pace * ms) / 1000)
        }
      }
      if (phase === 'RESCUE') {
        assert.equal(stage, 3)
        assert(expected)
        assert.equal(duration, 2360)
        assert(!j.frame(t - 1).win)
        near(j.frame(since + 1460).d, riverRail.hit)
        assert(j.frame(t - 1).d > shrine)
      }
    }
    if (phase === 'CORRECT' || phase === 'VAULT' || phase === 'WRONG') {
      assert.equal(phase, expected ? (stage === 4 ? 'VAULT' : 'CORRECT') : 'WRONG')
      if (phase === 'VAULT') {
        assert.equal(duration, 4250)
        assert.equal(log.at(-2), 'ARRIVAL')
        near(j.frame(since).speed, tuning.bridgePace)
        near(j.frame(t).speed, 0)
      }
      assert.equal(j.frame(since).cliff, !expected)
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
    if (phase === 'ANSWERING') {
      // A timeout skips the unused part of the selected-answer straight.
      const timeout = j.frame(t)
      near(timeout.d - timeout.skippedDistance, prev.d)
    } else if (j.phase !== 'RESULT') near(j.frame(t).d, prev.d)
  }
  assert.equal(j.phase, 'RESULT')
  assert.equal(j.score, score)
  assert.equal(j.history.length, practice >= 0 ? 1 : miss < 0 ? 5 : miss + 1)
  assert.equal(j.history.length, answers)
  const cleared = (practice < 0 || practice === 4) && miss < 0
  assert.equal(log.filter((p) => p === 'FINISH').length, Number(cleared))
  assert.equal(log.filter((p) => p === 'VAULT').length, Number(cleared))
  if (cleared) assert.deepEqual(log.slice(-4), ['ARRIVAL', 'VAULT', 'FINISH', 'RESULT'])
  assert.equal(log.filter((p) => p === 'WRONG').length, miss < 0 ? 0 : 1)
  assert.equal(
    log.filter((p) => p === 'PLUNGE').length,
    practice >= 0 ? Number(practice === 3) : Number(miss < 0 || miss >= 3),
  )
  assert.equal(log.filter((p) => p === 'ANSWER_LOCKED').length, answers)
  assert.equal(log.filter((p) => p === 'SUSPENSE').length, answers)
  const fifth = practice >= 0 ? practice === 4 : miss < 0 || miss === 4
  assert.equal(log.filter((p) => p === 'CROSSING').length, Number(fifth))
  assert.equal(log.filter((p) => p === 'ARRIVAL').length, Number(fifth && miss !== 4))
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

test('Q4: success, wrong choices and timeouts all fall into the water before the verdict', () => {
  const clear = journey({})
  const fail = journey({ miss: 3 })
  const timeout = journey({ miss: 3, empty: true })
  const untilImpact = clear.slice(0, clear.indexOf('PLUNGE') + 1)
  for (const loss of [fail, timeout]) {
    assert.deepEqual(loss.slice(0, untilImpact.length), untilImpact)
    assert.equal(loss[untilImpact.length], 'WRONG')
  }
  assert.deepEqual(clear.slice(untilImpact.length, untilImpact.length + 2), ['RESCUE', 'CORRECT'])
  for (const loss of [fail, timeout]) assert(!loss.includes('RESCUE'))
  assert.equal(clear.at(-2), 'FINISH')
})

for (const stage of zones.keys()) {
  test(`stage ${stage + 1}: wrong choice, timeout, practice and retry`, () => {
    journey({ miss: stage })
    journey({ miss: stage, empty: true })
    journey({ practice: stage })
    journey({ practice: stage, miss: stage })
    journey({ practice: stage, miss: stage, empty: true })
  })
}

test('only the second and fourth correct runs cross into a new area', () => {
  assert(legs[1].takeoff < forest && forest < legs[2].ask)
  assert(legs[3].takeoff < shrine && shrine < legs[4].ask)
  near(pit, legs[3].verdict)
  const area = (d) => (d < forest ? '洞窟' : d < shrine ? '密林' : '神殿')
  for (const [stage, leg] of legs.entries()) {
    for (const d of [leg.ask, leg.lock, leg.fork, leg.straight, leg.verdict]) {
      assert(zones[stage].includes(area(d)))
    }
  }
})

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

test('first-person lens stays at rider height, keeps a steady field of view at speed and looks down during a fall', () => {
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
    assert(base >= 60 && base < 75)
    frame(stage === 4 ? 'VAULT' : 'CORRECT', 1.2)
    if (stage !== 4) near(cam.fov, base)
    else assert(cam.fov < base)
    const loss = frame(stage === 3 ? 'PLUNGE' : 'WRONG', stage < 4 ? 1.74 : 1.3)
    assert(cam.position.y < center(loss.d).y)
    assert(cam.getWorldDirection(cam.position.clone()).y < -0.56)
  }
})

test('straight sections loop without any fork until the first accepted input', () => {
  const group = new Group(),
    mat = new MeshBasicMaterial(),
    track = trackKit(mat)
  const j = new Journey(undefined, (i) => choose(bank[i], []))
  j.start(0)
  j.tick(firstPromptMs)
  assert.equal(j.round.duration, 7500)
  const deadline = j.round.end
  const templates = new Set()
  let front = null
  let advances = 0
  for (let time = firstPromptMs; time < deadline; time += 50) {
    const frame = j.frame(time)
    track(group, frame)
    assert.deepEqual(frame.routes, [])
    assert.equal(frame.speed, pace)
    near(station(frame.d).f.x, 0)
    // Only the immediate straight should exist. Its front advances in pairs of
    // sleepers while the sections behind the camera return to the pool.
    const visible = group.children.filter((o) => o.visible)
    for (const mesh of visible) templates.add(mesh.geometry)
    const span = 2 * tuning.tie
    const { min, max } = straightExtent(group, station(frame.d))
    near(max - min, visible.length * span, 0.02)
    // The leading bolt shares the polished steel finish and protrudes 26 mm behind the rail.
    assert(min <= -2 + 0.02 && min >= -2 - span - 0.026 - 0.001, min)
    assert(max >= railReach - 0.02 && max <= railReach + span + 0.02, max)
    const next = frame.d + max
    if (front !== null && Math.abs(next - front) > 0.001) {
      near(next - front, span, 0.001)
      advances++
    }
    front = next
  }
  assert(advances > 70)
  assert.equal(templates.size, 1, 'straight geometry must be reused')
  assert(j.select(-1, deadline - 1))
  assert.equal(j.phase, 'ANSWER_LOCKED')
  j.tick(deadline)
  assert.deepEqual(j.routes, [-1])
  assert.equal(j.select(1, deadline + 1), false)
  track(group, j.frame(deadline))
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
          ['ANSWERING', 10],
          ['ANSWER_LOCKED', 4],
          ['SUSPENSE', l.hold],
          ['PLUNGE', tuning.plunge],
          ['RESCUE', 2.36],
          ['WRONG', lossDuration(stage)],
          ...successPhases(stage),
        ]) {
          if ((phase === 'PLUNGE' || phase === 'RESCUE') && stage !== 3) continue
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
              // Only the impact at the wall can roll the submerged view.
              if (phase === 'RESCUE' && age > tuning.rockHit) {
                assert(Math.abs(horizontalY) < 0.071)
                if (age > 2.15) near(horizontalY, 0, 0.001)
              } else near(horizontalY, 0)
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

test('all five rides maintain 22.5 m/s from the countdown through the turn and the Q4 cliff', () => {
  for (const [stage, leg] of legs.entries()) {
    const phases = [
      ['ANSWERING', 10],
      ['ANSWER_LOCKED', 4],
      ['SUSPENSE', 6],
    ]
    if (stage === 3) phases.push(['PLUNGE', tuning.plunge])
    let startD = leg.ask
    for (const [phase, duration] of phases) {
      // Check actual distance as well as reported speed, including both
      // sides of the phase boundaries where speed ramps used to occur.
      const samples = Math.ceil(duration * 60)
      for (let i = 0; i <= samples; i++) {
        const age = (duration * i) / samples
        const { speed, d } = pose(stage, phase, age)
        near(speed, pace)
        near(d, startD + pace * age)
      }
      startD += pace * duration
    }
    near(leg.fork - leg.lock, pace * (4 + 1))
    near(leg.verdict - leg.straight, 1.5 * pace)
    if (stage === 4) {
      near(leg.verdict, startD)
      continue
    }
    near(leg.takeoff, startD)
    near(leg.takeoff - leg.verdict, stage === 3 ? 70.2 : 0)
    for (const phase of [stage === 3 ? 'RESCUE' : 'CORRECT', 'WRONG']) {
      const first = pose(stage, phase, 0)
      near(first.speed, pace)
      near(first.d, leg.takeoff)
    }
  }
})

test('all transfers hold the same rail speed and field of view outside the fourth free fall', () => {
  const cam = new PerspectiveCamera(60, 16 / 9, 0.05, 200),
    direct = lens(cam)
  let fov
  for (const [stage, leg] of legs.entries()) {
    let distance = leg.opening
    const intervals = [
      ['RUNNING', 0.8],
      ['QUESTION_INTRO', boardTime(stage)],
      ['ANSWERING', 10],
      ['ANSWER_LOCKED', 4],
      ['SUSPENSE', 6],
    ]
    if (stage === 3) intervals.push(['PLUNGE', tuning.plunge], ['RESCUE', 2.36])
    if (stage < 4) intervals.push(['CORRECT', 1.66], ['TRANSITION', 3.54])
    for (const [phase, span] of intervals) {
      for (let i = 0; i <= 60; i++) {
        const age = (span * i) / 60
        const f = { phase, age, stage, time: distance / pace + age, ...pose(stage, phase, age) }
        direct(f, true)
        fov ??= cam.fov
        near(f.speed, pace)
        near(f.d, distance + pace * age)
        const flightZoom = phase === 'PLUNGE' ? landing(f).zoom : 0
        near(cam.fov, fov + flightZoom)
        if (i === 0 || i === 60) near(cam.fov, fov)
      }
      distance += span * pace
    }
    near(distance, stage === 4 ? leg.verdict : legs[stage + 1].opening)
  }
})

test('Q5 decelerates once at the bridge, rolls slowly to the vault and stops at the treasure', () => {
  const leg = legs[4]
  near(bridgeStart, gate - 34)
  near(leg.takeoff, gate - 16.9)
  near(leg.success, gate - 3.4)
  near(leg.end, gate + 12.8)
  let last = pace
  for (let i = 0; i <= 460; i++) {
    const age = i / 100,
      frame = pose(4, 'CROSSING', age)
    assert(frame.speed <= last + 1e-7)
    if (age >= 0.8) {
      near(frame.speed, 4.5)
      near(frame.d, bridgeStart + 4.5 * (age - 0.8))
    }
    last = frame.speed
  }
  for (let i = 0; i <= 300; i++) {
    const age = i / 100
    near(pose(4, 'ARRIVAL', age).d, leg.takeoff + 4.5 * age)
    assert(pose(4, 'WRONG', age).d < gate - 13)
  }
  near(pose(4, 'VAULT', 4.25).speed, 0)
  near(pose(4, 'WRONG', 1.42).speed, 0)
})

test('after lock, every ride turns for 3.5 s then runs straight for 1.5 s before the drop or verdict', () => {
  for (const [stage, leg] of legs.entries()) {
    for (const success of [false, true]) {
      const ride = new Journey(undefined, () => choose(bank[stage], [], () => 0))
      ride.start(start, stage, true)
      const prompt = start + (stage === 0 ? firstPromptMs : 1000 * (tuning.run + boardTime(stage)))
      ride.tick(prompt)
      assert.equal(ride.phase, 'ANSWERING')
      const choice = prompt + (success ? 0 : 7499)
      assert(ride.select(success ? -1 : 1, choice))
      const begin = choice + 4000
      const revealedAt =
        stage === 4 ? (success ? 13600 : 10600) : stage === 3 ? (success ? 11480 : 9120) : 6000
      function at(ms, phase) {
        ride.tick(begin + ms)
        const frame = ride.frame(begin + ms)
        assert.equal(frame.phase, phase, 'phase at ' + ms + ' ms, Q' + (stage + 1))
        if (ms < revealedAt) {
          assert(!frame.win)
          assert.equal(frame.cliff, phase === 'PLUNGE')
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
        near(d, leg.fork + (pace * (ms - 1000)) / 1000)
        near(speed, pace)
      }
      near(leg.straight, leg.fork + 78.75)
      assert(at(4501, 'SUSPENSE').d > leg.straight)
      const verdict = success ? (stage === 4 ? 'VAULT' : 'CORRECT') : 'WRONG'
      at(5999, 'SUSPENSE')
      if (stage === 3) {
        near(at(6000, 'PLUNGE').age, 0)
        near(at(8860, 'PLUNGE').age, tuning.riverContact)
        at(9119, 'PLUNGE')
        if (success) {
          near(at(9120, 'RESCUE').d, riverRail.start)
          near(at(10580, 'RESCUE').d, riverRail.hit)
          assert(at(11180, 'RESCUE').d > shrine)
          at(11479, 'RESCUE')
        }
      }
      if (stage === 4) {
        near(at(6000, 'CROSSING').d, leg.verdict)
        near(at(6800, 'CROSSING').d, bridgeStart)
        at(10599, 'CROSSING')
        if (success) {
          near(at(10600, 'ARRIVAL').d, leg.takeoff)
          at(13599, 'ARRIVAL')
        }
      }
      const revealed = at(revealedAt, verdict)
      near(revealed.d, success ? leg.success : leg.takeoff)
      assert.equal(revealed.cliff, !success)
      assert.equal(revealed.win, success)
      assert.equal(ride.history.length, 1)
      assert.equal(ride.history[0].ok, success)
    }
  }
})

test('a switch takes its first bend close to the fork, then opens out smoothly at constant travel speed', () => {
  near(tuning.turn, 78.75)
  near((forkAngle * 180) / Math.PI, 68)
  const { fork, straight } = legs[0]
  for (const side of [-1, 1]) {
    routeFrame([side])
    const incoming = station(fork)
    const yaw = (d) => side * bearing(station(d).f, incoming)
    const at = (u) => fork + u * tuning.turn
    const rate = (d) => (yaw(d + 0.125) - yaw(d - 0.125)) / 0.25
    near(rate(fork), 0, 0.00001)
    near(rate(straight), 0, 0.00001)
    const peak = rate(at(0.15))
    assert(peak > 0.023 && peak < 0.025)
    near(rate(at(0.6)), peak * 0.63, 1e-6)
    for (let i = 1; i <= 500; ++i) {
      const change = rate(at(i / 500)) - rate(at((i - 1) / 500))
      assert(Math.abs(change) < 0.00082, 'abrupt change in curvature')
      assert(i <= 75 ? change >= -1e-8 : change <= 1e-8)
    }
    // Already room for a narrow rock spine well before the old 26 m mouth.
    const split = station(fork + 17).origin.distanceTo(station(fork + 17, -1).origin)
    assert(split > 4.3 && split < 4.6)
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
        if (i === Math.floor(samples / 2)) near(yaw, (43.48 * Math.PI) / 180, 0.0002)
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
        const phase = 'SUSPENSE'
        const age = time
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
      assert(peakLead > 0.04 && peakLead < 0.07, 'look ahead between 2 and 4 degrees')
    }
  }
})

test('the rider banks early, relaxes through the bend and levels before the straight', () => {
  const camera = new PerspectiveCamera(60, 16 / 9, 0.05, 200)
  const aim = lens(camera)
  for (const side of [-1, 1]) {
    routeFrame([side])
    const at = (t, mode = {}) => {
      const age = tuning.rollIn + t * tuning.arcTime
      const f = { stage: 0, phase: 'SUSPENSE', age, time: age, side, ...pose(0, 'SUSPENSE', age), ...mode }
      aim(f, true)
      const track = station(f.d)
      const lateral = camera.position.clone().sub(track.origin).dot(track.r)
      assert(Math.abs(lateral) < 0.21)
      return -side * f.bank
    }
    near(at(-0.01), 0)
    near(at(0), 0)
    const entry = at(0.2)
    assert(entry > 0.19 && entry < 0.2)
    near(at(0.62), 0.66 * entry)
    assert(at(0.91) < 0.04)
    near(at(1), 0)
    near(at(1.1), 0)
    for (const mode of [{ comfort: true }, { reduced: true }]) assert(at(0.2, mode) < 0.045)
  }
})

function successPhases(stage) {
  return stage === 4
    ? [['VAULT', tuning.lastRun]]
    : [
        ['CORRECT', tuning.correct],
        ['TRANSITION', tuning.transition],
      ]
}

// Start after the verdict. Q4 looks down during the plunge, but
// must have settled by CORRECT. Include every seam through the next prompt.
function* afterCorrect(stage, step) {
  const final = stage === legs.length - 1
  const onward = final
    ? [[stage, 'FINISH', tuning.finish]]
    : [
        [stage + 1, 'RUNNING', tuning.run],
        [stage + 1, 'QUESTION_INTRO', boardTime(stage + 1)],
      ]
  let elapsed = 0
  for (const [zone, phase, duration] of [
    ...successPhases(stage).map(([phase, span]) => [stage, phase, span]),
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

test('all 32 wins hold the selected heading with the suspension applied about the original eye point', () => {
  const camera = new PerspectiveCamera(60, 16 / 9, 0.05, 200)
  const look = new Vector3()
  for (const routes of allRoutes) {
    routeFrame(routes)
    for (const [stage, leg] of legs.entries()) {
      const axis = station(leg.straight)
      near(axis.f.y, 0)
      for (const reduced of [false, true]) {
        const direct = lens(camera)
        let last = leg.takeoff
        for (const frame of afterCorrect(stage, 0.05)) {
          assert(frame.d >= last - 1e-8)
          last = frame.d
          const expected = axis.at(0, 0, frame.d - leg.straight)
          near(center(frame.d).distanceTo(expected), 0)
          const shot = { ...frame, routes, reduced, side: frame.stage === stage ? routes[stage] : 0 }
          direct(shot, false)
          camera.getWorldDirection(look)
          const shock = suspension(shot, 0)
          const vault =
            stage === 4
              ? shot.phase === 'FINISH'
                ? 1
                : shot.phase === 'VAULT'
                  ? smooth((shot.age - 3.22) / 1.03)
                  : 0
              : 0
          const tilt = 0.042 + 0.205 * vault
          near(look.y, Math.sin(tilt + shock.pitch))
          assert(Math.abs(look.y - Math.sin(tilt)) < 0.018)
          near(look.dot(axis.r), 0)
          assert(look.dot(axis.f) > (vault ? 0.96 : 0.98))
          near(camera.matrixWorld.elements[1], 0)
          near(shot.bank, 0)
          near(camera.position.x, expected.x)
          near(camera.position.z, expected.z)
          near(camera.position.y - expected.y, 1.43 + shock.heave)
          assert(Math.abs(camera.position.y - expected.y - 1.43) < 0.055)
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
    right = row.at(tuning.gauge / 2),
    offset = new Vector3()
  let a = false,
    b = false
  return inspectRails(group, (point) => {
    if (Math.abs(offset.subVectors(point, row.origin).dot(row.u)) > 0.075) return false
    // Adjacent rail vertices may be up to 0.88 m apart.
    a ||= point.distanceToSquared(left) < 0.25
    b ||= point.distanceToSquared(right) < 0.25
    return a && b
  })
}

test('both rendered rail heads follow the crest, steep descent and return to the flat tunnel', () => {
  const group = new Group(),
    mat = new MeshBasicMaterial(),
    track = trackKit(mat)
  for (const age of [
    0, 1.4, 2.38, 3, 3.5, 4, 4.4, 4.9, 5.4, 5.9, 6.1, 6.5, 6.9, 7.2, 7.4, 7.7, 8.25, 9.1, 9.25,
  ]) {
    const frame = { stage: 0, phase: 'INTRO', routes: [], age, ...pose(0, 'INTRO', age) }
    track(group, frame)
    for (const offset of [0, 2, 5, 8, 11, 15]) {
      const row = station(frame.d + offset)
      assert(hasRails(group, row), 'missing rail at ' + age + ' s, ' + offset + ' m ahead')
    }
  }
  for (const mesh of group.children) mesh.geometry.dispose()
  mat.dispose()
})

test('the river backlights both rails beyond the lamp only during the opening dive', () => {
  const group = new Group(),
    mat = new MeshBasicMaterial(),
    track = trackKit(mat)
  mat.uniforms = { sight: {} }
  for (const age of [3.6, 5.8, 6.2, 6.6, 7.32, 9.25]) {
    const frame = { stage: 0, phase: 'INTRO', routes: [], age, ...pose(0, 'INTRO', age) }
    track(group, frame)
    near(mat.uniforms.sight.value, tuning.sight)
    if (age >= 5.8 && age <= 6.6) {
      // No missing rail section between the edge of the headlamp and
      // the bright pool, even while the rider is looking straight down.
      for (let d = frame.d + tuning.sight; d <= valley; d += 2) assert(hasRails(group, station(d)))
      assert(hasRails(group, station(valley)))
    } else {
      assert(!hasRails(group, station(frame.d + tuning.sight + 3)))
    }
  }
  for (const mesh of group.children) mesh.geometry.dispose()
  mat.dispose()
})

test('the walls, posts and crossbars of the opening shaft leave both running rails clear', () => {
  const land = new Group(),
    mat = new MeshBasicMaterial({ side: DoubleSide }),
    draw = createWorld(land, mat),
    ray = new Raycaster()
  routeFrame([])
  for (let d = crest - 5; d < valley + 8; d += 1) {
    draw({ phase: 'INTRO', stage: 0, d }, 43)
    land.updateMatrixWorld(true)
    const meshes = []
    land.traverseVisible((o) => {
      if (o.isMesh) meshes.push(o)
    })
    const eye = station(d).at(0, tuning.eye - 0.16)
    for (const x of [-tuning.gauge / 2, tuning.gauge / 2]) {
      const line = station(d + 5)
        .at(x)
        .sub(eye)
      ray.far = line.length()
      ray.set(eye, line.normalize())
      assert.equal(ray.intersectObjects(meshes, false).length, 0, 'obstruction at ' + d + ', side ' + x)
    }
  }
  land.traverse((o) => o.geometry?.dispose())
  mat.dispose()
})

test('both rail heads are continuous after every correct answer, including the former jungle jump', () => {
  const group = new Group(),
    mat = new MeshBasicMaterial(),
    track = trackKit(mat)
  for (const [stage, leg] of legs.entries()) {
    const routes = [1, 1, -1, 1, -1].slice(0, stage + 1)
    routeFrame(routes)
    const axis = station(leg.success)
    const length = Math.floor((legs[stage + 1]?.ask ?? leg.end) - leg.success)
    const coverage = new Uint8Array(length)
    // Record both rails in each metre actually crossed by the cart. The
    // transition samples overlap, including the gap formerly at 98–107 m.
    for (const frame of afterCorrect(stage, 0.25)) {
      assert.equal(sightline(frame), railReach)
      track(group, { ...frame, routes })
      assert(hasRails(group, station(frame.d + 1)), 'missing rail immediately in front of the rider')
      // The last pair of sleepers can straddle the cutoff. At the vault
      // the physical end of the ride may be closer than the cutoff.
      const { max } = straightExtent(group, station(frame.d))
      const target = Math.min(railReach, end - frame.d)
      assert(max >= target - 0.02 && max <= target + 2 * tuning.tie + 0.02, max)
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
      const frame = { phase: 'ANSWERING', stage, routes, age: 7.499, ...pose(stage, 'ANSWERING', 7.499) }
      track(group, frame)
      for (const ahead of [4, 13]) {
        assert(hasRails(group, station(frame.d + ahead)), 'loop missed rider on route ' + routes)
      }
    }
  }
  for (const mesh of group.children) mesh.geometry.dispose()
  mat.dispose()
})

test('the 19 m headlight never gives away a verdict, and the submerged curve gets its own daylight', () => {
  for (const stage of zones.keys()) {
    for (const [phase, duration] of [
      ['HOME', 4],
      ['INTRO', tuning.intro],
      ['RUNNING', tuning.run],
      ['QUESTION_INTRO', boardTime(stage)],
      ['ANSWERING', tuning.answer + tuning.grace],
      ['ANSWER_LOCKED', tuning.lock],
      ['SUSPENSE', legs[stage].hold],
      ['PLUNGE', tuning.plunge],
      ['RESCUE', tuning.rescue],
      ...successPhases(stage),
      ['WRONG', lossDuration(stage)],
      ['FINISH', tuning.finish],
      ['RESULT', 4],
    ]) {
      for (const age of [0, duration / 2, duration - 0.001, duration]) {
        for (const side of [-1, 0, 1]) {
          for (const right of [-1, 1]) {
            const ok = side === right
            const frame = { phase, stage, age, side, win: ok, cliff: phase === 'PLUNGE' || phase === 'WRONG' }
            assert.equal(
              sightline(frame),
              phase === 'RESCUE' ? 28 : railReach,
              'Q' + (stage + 1) + ' ' + phase + ' ' + age,
            )
          }
        }
      }
    }
  }
})

test('the rail material darkens the route without discarding rail fragments', async (t) => {
  // Use the actual shader factory. Only substitute the browser image loader.
  t.mock.method(TextureLoader.prototype, 'loadAsync', async () => new Texture())
  const surface = await surfaces()
  t.after(() => surface.dispose())
  assert.doesNotMatch(surface.material.fragmentShader, /\bdiscard\s*;/)
  assert.equal(surface.material.transparent, false)
  assert.equal(surface.material.depthWrite, true)
  assert.equal(surface.material.opacity, 1)
  assert.equal(surface.uniforms.sight.value, railReach)
})

test('shader and streaming range stay coupled in the tunnels, on the surface and in open water', () => {
  const group = new Group(),
    mat = new MeshBasicMaterial(),
    track = trackKit(mat)
  mat.uniforms = { sight: { value: 0 } }
  for (const [stage, phase, age] of [
    [0, 'HOME', 0],
    [0, 'INTRO', 0.8],
    [0, 'ANSWERING', 3],
    [0, 'ANSWER_LOCKED', 0.99],
    [0, 'SUSPENSE', 2.75],
    [0, 'WRONG', 0.4],
    [3, 'PLUNGE', tuning.riverContact],
    [3, 'RESCUE', 0.75],
    [3, 'CORRECT', 1.2],
    [3, 'TRANSITION', 1.25],
    [4, 'RUNNING', 0.4],
    [4, 'QUESTION_INTRO', 0.4],
    [4, 'FINISH', 1],
  ]) {
    const uncommitted = ['HOME', 'INTRO', 'RUNNING', 'QUESTION_INTRO', 'ANSWERING'].includes(phase)
    const routes = [1, -1, 1, 1, -1].slice(0, uncommitted ? stage : stage + 1)
    const frame = { stage, phase, age, routes, ...pose(stage, phase, age) }
    mat.uniforms.sight.value = NaN
    track(group, frame)
    assert.equal(mat.uniforms.sight.value, phase === 'RESCUE' ? 28 : railReach, phase)
    assert(!hasRails(group, station(frame.d + sightline(frame) + 2.3)), phase + ' left distant rail geometry')
  }
  for (const mesh of group.children) mesh.geometry.dispose()
  mat.dispose()
})

test('rendered fork has two local approaches, then only the chosen track and no early exit', () => {
  const group = new Group(),
    mat = new MeshBasicMaterial(),
    track = trackKit(mat)
  mat.uniforms = { sight: { value: 0 } }
  for (const [stage, leg] of legs.entries()) {
    const routes = [1, 1, -1, 1, -1].slice(0, stage + 1)
    for (const age of [
      1,
      1.3,
      1 + 16.1 / pace,
      1 + 25.9 / pace,
      1 + 26.1 / pace,
      2.6,
      3.65,
      4.5,
      5.2,
      leg.hold - 0.001,
    ]) {
      const frame = { phase: 'SUSPENSE', stage, age, routes, ...pose(stage, 'SUSPENSE', age) }
      track(group, frame)
      near(mat.uniforms.sight.value, sightline(frame))
      for (const offset of [2, 7, 10, 15]) {
        assert.equal(
          hasRails(group, station(frame.d + offset)),
          true,
          'Q' + (stage + 1) + ' rail at ' + age + ' s, ' + offset + ' m ahead',
        )
      }
      const ahead = frame.d + 7
      assert.equal(hasRails(group, station(ahead, -1)), frame.d < leg.fork + 26)
      if (stage !== 4 || frame.d + sightline(frame) + 2.3 < bridgeStart)
        for (const branch of [-1, 1])
          assert(!hasRails(group, station(frame.d + sightline(frame) + 2.3, branch)))
    }
  }
  for (const mesh of group.children) mesh.geometry.dispose()
  mat.dispose()
})

test('both switch tracks rest on a single row of long sleepers through the crossing', () => {
  const group = new Group(),
    mat = new MeshBasicMaterial({ side: DoubleSide }),
    track = trackKit(mat)
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 0.22)
  const phase = 'SUSPENSE'
  for (const [stage, { fork }] of legs.entries()) {
    for (const side of [-1, 1]) {
      const routes = Array(stage).fill(-side).concat(side)
      const age = tuning.rollIn
      track(group, { stage, phase, age, routes, ...pose(stage, phase, age) })
      const meshes = group.children.filter((m) => m.visible && Object.hasOwn(m.userData, 'high'))
      const entry = station(fork)
      for (let i = Math.ceil(fork / tuning.tie); i * tuning.tie < fork + 13.5; i++) {
        const center = station(i * tuning.tie).origin.sub(entry.origin)
        const z = center.dot(entry.f)
        const end = Math.abs(center.dot(entry.r)) + 1.03
        // Probe the center and both ends away from the diagonal seam.
        for (const x of [-end, 0.101, end]) {
          ray.ray.origin.copy(entry.at(x, 0, z + 0.02))
          const hits = ray
            .intersectObjects(meshes, false)
            .filter(({ object, face }) => object.geometry.attributes.finish.getX(face.a) === 17)
          assert.equal(hits.length, 1, 'missing or overlapping wood at sleeper ' + i)
        }
      }
    }
  }
  group.traverse((m) => m.geometry?.dispose())
  mat.dispose()
})

test('both rails and the camera stay clear of the fork divider on normal and practice routes', () => {
  const camera = new PerspectiveCamera(60, 16 / 9, 0.05, 200)
  const aim = lens(camera)
  const ray = new Ray(),
    hit = new Vector3()
  // Reproduce both bores in one mesh, including the foliage on the unchosen
  // branch. A previous turn can rotate a rock into view even on the same fork.
  for (const [stage, leg] of legs.slice(0, 4).entries()) {
    const paths = allRoutes.slice(0, 2 ** (stage + 1)).map((route) => route.slice(0, stage + 1))
    if (stage) for (const side of [-1, 1]) paths.push([...Array(stage).fill(0), side])
    for (const routes of paths) {
      routeFrame(routes)
      const batch = new Batch()
      bores(batch, leg, seed(581 + Math.ceil(leg.fork + 10)))
      // Limit the ray tests to triangles in the height range of the sightlines.
      const vertices = []
      for (let i = 0; i < batch.positions.length; i += 3)
        vertices.push(new Vector3().fromArray(batch.positions, i))
      const faces = []
      for (let i = 0; i < batch.index.length; i += 3) {
        const a = vertices[batch.index[i]],
          b = vertices[batch.index[i + 1]],
          c = vertices[batch.index[i + 2]]
        if (Math.min(a.y, b.y, c.y) <= 2.5 && Math.max(a.y, b.y, c.y) >= 0) faces.push({ a, b, c })
      }
      for (let distance = 12; distance <= 48; distance += 2) {
        const age = tuning.rollIn + distance / tuning.rolling
        const f = {
          stage,
          phase: 'SUSPENSE',
          age,
          time: age,
          side: routes[stage],
          ...pose(stage, 'SUSPENSE', age),
        }
        aim(f, true)
        const ahead = station(f.d + 9)
        const view = camera.getWorldDirection(new Vector3()).multiplyScalar(3).add(camera.position)
        for (const target of [view, ahead.at(-tuning.gauge / 2), ahead.at(tuning.gauge / 2)]) {
          const maxDistSq = target.distanceToSquared(camera.position)
          ray.set(camera.position, target.sub(camera.position).normalize())
          const blocked = faces.some(
            ({ a, b, c }) =>
              ray.intersectTriangle(a, b, c, false, hit) &&
              hit.distanceToSquared(camera.position) < maxDistSq,
          )
          assert(!blocked, `path ${routes} blocked at ${distance} m`)
        }
      }
    }
  }
})

test('streamed switches keep both banks close, conceal the far track and leave the rail heads clear', () => {
  const mat = new MeshBasicMaterial({ side: DoubleSide })
  const ray = new Raycaster()
  for (const [stage, leg] of legs.slice(0, 4).entries()) {
    for (const side of [-1, 1]) {
      routeFrame(Array(stage).fill(-side).concat(side))
      for (const ice of stage < 2 ? [false] : [false, true]) {
        const group = new Group()
        const draw = createWorld(group, mat)
        const at = (s, branch = 1) => station(leg.fork + s, branch)
        const walls = (s) => {
          draw({ stage, ice, d: leg.fork + s }, 43)
          group.updateMatrixWorld(true)
          return group.children.filter((m) => m.isGroup && m.visible)
        }
        const range = (parts, eye, dir) => {
          ray.set(eye, dir)
          return ray.intersectObjects(parts)[0]?.distance ?? Infinity
        }
        // An initial frame already in the bend must include the same
        // pair of galleries as a continuous approach and a replay.
        const later = walls(54)
        assert(later.some((m) => m.userData.lastRing >= leg.straight))
        const parts = walls(0)
        for (const y of [0.5, tuning.eye, 2.6]) {
          const nose = range(parts, at(0).at(0, y), at(0).f)
          assert(nose > 15 && nose < 18, 'divider should be just inside the headlamp')
        }
        for (const s of [0, 4, 8, 12, 16, 20]) {
          for (const branch of [-1, 1]) {
            const track = at(s, branch)
            const width = range(parts, track.at(0, tuning.eye), track.r.multiplyScalar(side * branch))
            assert(width > 1.3 && width < (stage < 2 ? 3.5 : 5.2), 'open or obstructed bank at ' + s)
          }
        }
        for (const s of [0, 5, 11, 14, 17, 21, 25, 31, 40, 60, 75]) {
          const visible = walls(s)
          for (const branch of s < 17 ? [-1, 1] : [1]) {
            const eye = at(s, branch).at(0, tuning.eye)
            for (const x of [-0.75, 0.75]) {
              const toRail = at(s + 9, branch)
                .at(x)
                .sub(eye)
              const limit = toRail.length()
              assert(range(visible, eye, toRail.normalize()) >= limit, 'terrain in line of sight at ' + s)
            }
          }
        }
        group.traverse((m) => m.geometry?.dispose())
      }
    }
  }
  mat.dispose()
})

test('glacier shelves, floes and icicles leave the full turn and both running rails in view', () => {
  const mat = new MeshBasicMaterial({ side: DoubleSide })
  const eye = new Vector3()
  const cast = new Raycaster()
  for (const stage of [2, 3])
    for (const dir of [-1, 1]) {
      routeFrame(Array(stage).fill(-dir).concat(dir))
      const batch = new Batch()
      const { fork, straight } = legs[stage]
      for (let s = Math.floor(fork) - 12; s <= straight + 16; s++) glacier(batch, s)
      const mesh = batch.build(mat)
      const { finish } = mesh.geometry.attributes
      assert(finish.count > 8000)
      for (let i = 0; i < finish.count; i++) assert.equal(finish.getX(i), 7)
      for (let s = fork - 8; s <= straight + 5; s += 1.75) {
        eye.copy(station(s).at(0, tuning.eye))
        for (const x of [-0.75, 0.75]) {
          const end = station(s + 10).at(x)
          cast.set(eye, end.sub(eye).normalize())
          cast.far = 10
          assert.equal(cast.intersectObject(mesh).length, 0, 'obstruction in Q' + (stage + 1) + ' at ' + s)
        }
      }
      mesh.geometry.dispose()
    }
  mat.dispose()
})

test('reusing a route switches the whole middle environment and its splash pool together', () => {
  const land = new Group(),
    kit = new Group(),
    material = new MeshBasicMaterial()
  material.uniforms = { gorge: {}, pool: {}, ripple: {} }
  const draw = createWorld(land, material),
    pool = basins(kit, material)
  for (const stage of [2, 3]) {
    routeFrame(Array(stage + 1).fill(1))
    for (const ice of [true, false, true]) {
      const frame = { stage, ice, phase: 'SUSPENSE', age: 2, ...pose(stage, 'SUSPENSE', 2) }
      draw(frame, 43)
      const active = land.children.filter((x) => x.isGroup && x.visible)
      assert(active.length && active.every((x) => x.userData.ice === ice))
      const kinds = new Set()
      for (const part of active)
        part.traverse((m) => {
          const finish = m.geometry?.attributes.finish
          if (finish) for (let i = 0; i < finish.count; i++) kinds.add(finish.getX(i))
        })
      assert(kinds.has(7) && kinds.has(6))
      assert.equal(kinds.has(4), !ice)
      pool(frame)
      assert(!kit.children.some((m) => m.visible))
      pool({ ...frame, phase: stage === 2 ? 'WRONG' : 'PLUNGE' })
      assert.deepEqual(
        kit.children.filter((m) => m.visible).map((m) => m.name),
        [ice ? 'ice-bank' : 'river-bank'],
      )
    }
  }
  for (const set of [land, kit]) set.traverse((x) => x.geometry?.dispose())
  material.dispose()
})

test('river and glacier fragments follow the fall, switch to spray on contact and reset on replay', () => {
  const group = new Group()
  const mat = new MeshBasicMaterial()
  mat.uniforms = { gorge: {}, pool: {}, ripple: {} }
  const show = basins(group, mat)
  const { riverLaunch: launch, riverContact: impact } = tuning
  for (const stage of [2, 3]) {
    for (const ice of [true, false]) {
      routeFrame(Array(stage + 1).fill(ice ? 1 : -1))
      const phase = stage === 3 ? 'PLUNGE' : 'WRONG'
      const draw = (age, options) => {
        show({ stage, ice, age, phase, ...options })
        return group.children.find((g) => g.visible)?.getObjectByName('rim-debris')
      }
      assert(!draw(0).visible)
      const chips = draw(launch + 0.22)
      assert(chips.visible && chips.isInstancedMesh && chips.count === 48)
      assert.equal(chips.material.uniforms.bank.value, ice ? 2 : 1)
      const positions = () => chips.instanceMatrix.array.slice(0, chips.count * 16)
      const shot = positions()
      assert(shot.every(Number.isFinite))
      draw(impact - 0.39)
      assert(chips.visible && chips.material.uniforms.heat.value === 0)
      assert.notDeepEqual(positions(), shot)
      draw(impact + 0.13)
      assert(chips.visible && chips.count > 40 && chips.material.uniforms.heat.value === 1)
      assert(positions().every(Number.isFinite))
      for (const mode of [{ comfort: true }, { reduced: true }]) {
        assert(!draw(launch + 0.22, mode).visible)
        assert(!draw(impact + 0.13, mode).visible)
      }
      assert(!draw(0, { phase: 'CORRECT' }))
      assert.equal(draw(launch + 0.22), chips)
      assert.deepEqual(positions(), shot)
    }
  }
  group.traverse((m) => {
    m.geometry?.dispose()
    if (m.isInstancedMesh) {
      m.material.dispose()
      m.dispose()
    }
  })
  mat.dispose()
})

test('Q1–3 show no gap until the last millisecond and only a wrong answer drops the track', () => {
  const group = new Group(),
    mat = new MeshBasicMaterial(),
    track = trackKit(mat)
  for (const stage of [0, 1, 2]) {
    const routes = [1, -1, -1, 1, 1].slice(0, stage + 1)
    for (const [phase, age] of [
      ['SUSPENSE', 5.999],
      ['WRONG', 0.01],
      ['CORRECT', 0.01],
    ]) {
      track(group, { phase, stage, age, routes, cliff: phase === 'WRONG', ...pose(stage, phase, age) })
      const edge = cliffLip(stage)
      const rim = pose(stage, 'WRONG', launchTime(stage)).d
      near(rim, legs[stage].takeoff + edge)
      assert(hasRails(group, station(rim - 0.36)))
      if (phase !== 'SUSPENSE') {
        track(group, {
          phase,
          stage,
          age: 0.41,
          routes,
          cliff: phase === 'WRONG',
          ...pose(stage, phase, 0.41),
        })
        assert.equal(hasRails(group, station(rim + 3)), phase !== 'WRONG')
      }
    }
  }
  for (const mesh of group.children) mesh.geometry.dispose()
  mat.dispose()
})

test('Q4 uses the same fall and water impact for either verdict on the same side', () => {
  near(tuning.plunge, 3.12)
  near(tuning.riverContact, 2.86)
  const camera = new PerspectiveCamera(60, 16 / 9, 0.05, 200)
  const leg = legs[3]
  function snapshot(side, right) {
    const ride = new Journey(undefined, () => ({ right }))
    ride.start(0, 3, true)
    ride.tick(promptMs)
    assert(ride.select(side, promptMs))
    const direct = lens(camera)
    const frames = []
    for (const ms of [0, 180, 500, 720, 1000, 1250, 1600, 1780, 2040, 2540, 2859, 2860, 2970, 3119]) {
      const time = promptMs + 4000 + 6000 + ms
      ride.tick(time)
      const frame = ride.frame(time)
      assert.equal(frame.phase, 'PLUNGE')
      assert.equal(frame.cliff, true)
      assert(!frame.win)
      assert.equal(frame.score, 0)
      assert.equal(ride.history.length, 0)
      routeFrame(frame.routes)
      direct(frame, true)
      const look = camera.getWorldDirection(new Vector3())
      near(frame.bank, 0)
      near(frame.d, leg.verdict + ms * (pace / 1000))
      if (ms === 1600) {
        assert(camera.position.y < station(leg.verdict).origin.y)
        assert(look.y < -0.56)
      }
      if (ms >= 2860) {
        assert(look.y < -0.998, 'the view rose during the splash')
        near(look.dot(station(leg.verdict).r), 0)
      }
      frames.push([frame.d, frame.speed, camera.fov, ...camera.position, ...look])
    }
    return frames
  }
  for (const side of [-1, 1]) assert.deepEqual(snapshot(side, side), snapshot(side, -side))
})

test('Q4 stays nose down through the spray, matching the vertical track before the verdict splits', () => {
  const camera = new PerspectiveCamera(60, 1, 0.05, 200)
  const direct = lens(camera)
  for (const side of [-1, 1]) {
    routeFrame([0, 0, 0, side])
    for (const options of [{}, { reduced: true }, { comfort: true }]) {
      const direction = (phase, age) => {
        direct({ stage: 3, phase, side, age, time: age, ...pose(3, phase, age), ...options }, true)
        return camera.getWorldDirection(new Vector3())
      }
      let previous = direction('PLUNGE', tuning.riverContact)
      for (let i = 1; i <= 26; i++) {
        const look = direction('PLUNGE', tuning.riverContact + i / 100)
        assert(look.y <= previous.y + 1e-8)
        previous = look
      }
      near(previous.y, -1)
      near(direction('RESCUE', 0).distanceTo(previous), 0)
      near(direction('WRONG', 0).distanceTo(previous), 0)
      near(direction('RESCUE', 0.24).y, -1)
      assert(direction('WRONG', 0.24).y > -0.9)
    }
  }
})

test('Q4 catches a vertical fall on one constant-radius quarter turn on every bearing', () => {
  const { start, arcStart, arcEnd, radius, hit, wall, threshold } = riverRail
  near(arcEnd - arcStart, (Math.PI * radius) / 2)
  assert(arcEnd < hit && hit < wall && wall < threshold && threshold < legs[3].success)
  near(waterDepth(hit), 1)
  near(waterDepth(threshold), 0)
  const cam = new PerspectiveCamera(61, 16 / 9, 0.05, 200)
  for (let mask = 0; mask < 16; mask++) {
    const routes = legs.slice(0, 4).map((_, i) => (mask & (1 << i) ? 1 : -1))
    routeFrame(routes)
    const direct = lens(cam)
    const exit = station(arcEnd)
    const centre = exit.at(0, radius)
    near(riverStation(start).f.y, -1)
    near(riverStation(start).u.dot(exit.f), 1)
    near(riverStation((arcStart + arcEnd) / 2).f.y, -Math.SQRT1_2)
    near(riverStation(arcEnd).f.dot(exit.f), 1)
    for (let i = 0; i <= 32; i++) {
      const d = arcStart + ((arcEnd - arcStart) * i) / 32
      const row = riverStation(d)
      near(row.origin.distanceTo(centre), radius)
      near(row.r.dot(exit.r), 1)
      near(row.f.dot(row.u), 0)
      const delta = riverStation(d + 0.001).origin.sub(riverStation(d - 0.001).origin)
      near(delta.length(), 0.002)
      near(delta.normalize().dot(row.f), 1)
    }
    let prev
    for (let tick = 0; tick <= 236; tick++) {
      const age = tick / 100
      const f = { stage: 3, phase: 'RESCUE', side: routes[3], age, time: age, ...pose(3, 'RESCUE', age) }
      near(f.d, start + pace * age)
      near(f.speed, pace)
      direct(f, true)
      const look = cam.getWorldDirection(new Vector3())
      const track = riverStation(f.d)
      const offset = cam.position.clone().sub(track.origin)
      near(offset.dot(track.r), 0)
      near(look.dot(track.r), 0)
      if (f.d <= hit) {
        near(offset.dot(track.f), 0)
        near(offset.dot(track.u), tuning.eye, 0.055)
        assert(look.dot(track.f) > 0.998, 'view left the rail tangent')
      }
      if (f.d <= arcStart) {
        near(look.y, -1)
        const entry = riverStation(start).at(0, tuning.eye)
        near(cam.position.x, entry.x)
        near(cam.position.z, entry.z)
        near(entry.y - cam.position.y, pace * age)
      }
      if (prev) assert(prev.dot(look) > 0.997, 'camera jumped on the quarter turn')
      if (tick === 146) {
        near(f.d, hit)
        assert(look.dot(exit.f) > 0.99)
        near(station(wall).origin.sub(cam.position).dot(exit.f), 2.85)
      }
      prev = look
    }
  }
})

test('Q4 keeps both rail heads symmetric from the vertical catch through the elbow and recoils at the wall', () => {
  for (const aspect of [16 / 9, 1, 390 / 844]) {
    for (const side of [-1, 1]) {
      routeFrame([1, -1, 1, side])
      const camera = new PerspectiveCamera(59, aspect, 0.063, 166)
      const aim = lens(camera)
      const frame = (age, options) => {
        const f = { stage: 3, phase: 'RESCUE', side, age, time: age, ...pose(3, 'RESCUE', age), ...options }
        aim(f, true)
        camera.updateMatrixWorld()
        return f
      }
      for (const options of [{}, { reduced: true }, { comfort: true }]) {
        for (const age of [0, 0.2, 0.45, 0.48, 0.655, 0.768, 0.91, 1.056, 1.17]) {
          const f = frame(age, options)
          for (const gap of [3, 5, 9]) {
            const row = riverStation(f.d + gap)
            const left = row.at(-tuning.gauge / 2).project(camera)
            const right = row.at(tuning.gauge / 2).project(camera)
            near(left.x, -right.x)
            near(left.y, right.y)
            assert(right.x > 0 && right.x < 1 && Math.abs(right.y) < 1 && Math.abs(right.z) < 1)
          }
          if (age === 0.48) {
            // The track sweeps from the lower to the upper half of the screen
            // as it bends away from vertical. No sideways camera pan is needed.
            const projectedY = (gap) => riverStation(f.d + gap).origin.project(camera).y
            assert(projectedY(3) < -0.3 && projectedY(9) > 0.4)
          }
        }
      }
      const retreat = (elapsed, options) => {
        const at = riverStation(frame(tuning.rockHit + elapsed, options).d)
        return at.origin.sub(camera.position).dot(at.f)
      }
      near(retreat(0), 0)
      near(retreat(0.09), 1.62)
      near(retreat(0.41), 0)
      near(retreat(0.09, { comfort: true }), 0)
      near(retreat(0.09, { reduced: true }), 0)
    }
  }
})

test('the underwater arch leaves the track clear and the rock blocks the exit before impact', () => {
  const mat = new MeshBasicMaterial({ side: DoubleSide })
  mat.uniforms = {}
  const scene = submerged(mat)
  const [walls, rock] = scene.children
  const [slabs] = rock.children
  const { start, arcEnd, hit } = riverRail
  const origin = station(arcEnd).origin
  const ray = new Raycaster()
  scene.update({ d: hit - 0.01 })
  scene.updateMatrixWorld(true)
  assert(rock.visible && slabs.material.uniforms.t.value < 0)
  for (const aspect of [16 / 9, 1, 390 / 844]) {
    const camera = new PerspectiveCamera(59, aspect, 0.063, 166)
    const aim = lens(camera)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 66; i++) {
        const age = i / 60
        const f = { stage: 3, phase: 'RESCUE', side, age, time: age, ...pose(3, 'RESCUE', age) }
        aim(f, true)
        for (const x of [-tuning.gauge / 2, tuning.gauge / 2]) {
          const toRail = riverStation(f.d + 7)
            .at(x, 0.1)
            .sub(camera.position)
          ray.far = toRail.length() - 0.12
          ray.set(camera.position.clone().sub(origin), toRail.normalize())
          assert.equal(ray.intersectObject(walls, false).length, 0, 'underwater sightline at ' + age)
        }
      }
    }
  }
  for (let d = start; d <= hit; d += 0.5) {
    const row = riverStation(d)
    for (const x of [-0.8, 0, 0.8]) {
      ray.set(row.at(x, tuning.eye).sub(origin), row.f)
      ray.far = 3
      assert.equal(ray.intersectObject(walls, false).length, 0, 'blocked water route at ' + (d - start))
    }
  }
  for (const x of [-1.4, -0.5, 0, 0.5, 1.4]) {
    for (const h of [0.3, tuning.eye, 2.7]) {
      ray.set(station(hit).at(x, h).sub(origin), station(hit).f)
      ray.far = 5
      const surfaces = ray.intersectObject(slabs, false)
      assert(surfaces.length && surfaces[0].distance > 1.8, 'gap or premature impact on the rock')
    }
  }
  for (const key of ['pivot', 'impulse']) {
    const a = slabs.geometry.getAttribute(key)
    assert.equal(a.count, slabs.geometry.getAttribute('position').count)
    assert(a.array.every(Number.isFinite))
  }
  scene.traverse((o) => {
    o.geometry?.dispose()
    o.material?.dispose()
  })
})

test('Q4 rails stop at the lip of the plunge and return only after a successful water landing', () => {
  const group = new Group(),
    mat = new MeshBasicMaterial(),
    track = trackKit(mat)
  mat.uniforms = { sight: { value: 0 } }
  const { verdict, takeoff } = legs[3]
  for (const side of [1, -1, 0]) {
    for (const win of side ? [true, false] : [false]) {
      const routes = [-1, 1, -1, side]
      function render(phase, age) {
        const frame = {
          phase,
          stage: 3,
          age,
          routes,
          side,
          win: phase === 'CORRECT',
          cliff: phase === 'PLUNGE' || phase === 'WRONG',
          ...pose(3, phase, age),
        }
        track(group, frame)
        assert.equal(mat.uniforms.sight.value, phase === 'RESCUE' ? 28 : railReach)
        return frame
      }
      render('SUSPENSE', 5.999)
      const lip = station(verdict)
      assert(straightExtent(group, lip).max >= 15)
      assert(hasRails(group, station(verdict + 8)))
      assert(hasRails(group, station(verdict + 3.9)))
      for (const age of [0, 0.18, 0.5, 0.72, 0.8, 1, 1.78, 2.04, 2.859, 2.86, 3.02, 3.119]) {
        render('PLUNGE', age)
        assert(straightExtent(group, lip).max <= 18.02)
        if (!age) near(straightExtent(group, lip).max, 18, 0.02)
        assert(!hasRails(group, station(takeoff + 8)))
      }
      for (const age of [0, 0.1, 0.25, 0.75, 1.2]) {
        const frame = render(win ? 'RESCUE' : 'WRONG', age)
        if (!age) assert.equal(hasRails(group, riverStation(takeoff)), win)
        if (age <= 0.25) assert.equal(hasRails(group, riverStation(takeoff + 8)), win)
        for (const offset of [1, 8, 15]) assert.equal(hasRails(group, riverStation(frame.d + offset)), win)
      }
    }
  }
  for (const mesh of group.children) mesh.geometry.dispose()
  mat.dispose()
})

test('Q5 the three centre spans physically break away only on failure, for both turns and timeout', () => {
  const mat = new MeshBasicMaterial(),
    track = trackKit(mat),
    group = new Group()
  for (const side of [-1, 1, 0]) {
    const routes = [-1, 1, 1, -1, side]
    const render = (phase, age) => track(group, { phase, stage: 4, age, routes, ...pose(4, phase, age) })
    render('CROSSING', 4.5999)
    for (let u = 0; u < 32; u += 0.3) assert(hasRails(group, station(bridgeStart + u)), u)
    const intact = group.children
      .filter((m) => m.userData.span !== undefined)
      .map((m) => m.matrixWorld.clone())
    assert.equal(intact.length, 5)
    for (const phase of ['ARRIVAL', 'WRONG']) {
      render(phase, 0)
      group.updateMatrixWorld(true)
      group.children
        .filter((m) => m.userData.span !== undefined)
        .forEach((m, i) => assert(m.matrixWorld.equals(intact[i])))
    }
    render('WRONG', 0.7)
    assert(!hasRails(group, station(legs[4].takeoff + 3)))
    assert(hasRails(group, station(gate - 3)))
    render('ARRIVAL', 1.3)
    assert(hasRails(group, station(legs[4].takeoff + 3)))
  }
  for (const m of group.children) m.geometry.dispose()
  mat.dispose()
})

test('wheel pairs deflect the camera on joints without changing speed, pitch limits or controls', () => {
  const camera = new PerspectiveCamera(60, 16 / 9, 0.05, 200),
    direct = lens(camera)
  const peaks = []
  for (const mode of [{}, { reduced: true }, { comfort: true }]) {
    const y = [],
      tilt = []
    for (let i = 0; i <= 480; i++) {
      const time = i / 120
      const f = { stage: 1, phase: 'ANSWERING', age: time, time, ...pose(1, 'ANSWERING', time), ...mode }
      direct(f, true)
      near(f.speed, pace)
      near(camera.getWorldDirection(new Vector3()).dot(station(f.d).r), 0)
      y.push(camera.position.y)
      tilt.push(camera.getWorldDirection(new Vector3()).y)
    }
    const range = (a) => Math.max(...a) - Math.min(...a)
    if (mode.reduced || mode.comfort) {
      near(range(y), 0)
      near(range(tilt), 0)
    } else {
      assert(range(y) > 0.07 && range(y) < 0.11, range(y))
      assert(range(tilt) > 0.02 && range(tilt) < 0.036, range(tilt))
    }
  }
  for (const speed of [0, 4.5, pace]) {
    let peak = 0
    for (let i = 0; i < 1200; i++) {
      const f = { speed, d: i / 16 }
      near(suspension(f, 0).sway, 0)
      peak = Math.max(peak, Math.abs(suspension(f, 1).sway))
    }
    peaks.push(peak)
  }
  near(peaks[0], 0)
  assert(peaks[1] < 0.021 && peaks[2] > 0.06 && peaks[2] < 0.08)
})

test('locking the answer preserves wheel phase at any time, including timeouts', () => {
  for (const wait of [0, 1023, 2800, 4999, 7499, 7500, 8000, 8500, 9000, 9500, 9999, 10000]) {
    const j = new Journey(undefined, () => ({ right: 1 }))
    j.start(0, 1, true)
    j.tick(promptMs)
    const time = promptMs + wait
    const prev = j.frame(time)
    if (wait === 10000) j.tick(time)
    else assert(j.select(1, time))
    const locked = j.frame(time)
    assert.equal(locked.phase, 'ANSWER_LOCKED')
    near(prev.d - prev.cut, locked.d - locked.cut)
    near(suspension(prev, 0).pitch, suspension(locked, 0).pitch)
    const end = time + 1000 * (wait === 10000 ? tuning.timeout : tuning.lock)
    j.tick(end)
    const after = j.frame(end)
    near(after.d - after.cut, prev.d + (pace * (end - time)) / 1000)
  }
})

test('both jungle flights last as long as the average of the two cave falls', () => {
  const flight = (stage) => contactTime(stage) - launchTime(stage)
  for (const stage of [2, 3]) {
    const phase = stage === 2 ? 'WRONG' : 'PLUNGE'
    near(flight(stage), (flight(0) + flight(1)) / 2)
    near(flight(stage), 2.06)
    const dive = (age) => landing({ stage, phase, age, reduced: true })
    const depth = tuning.eye - tuning.floors[stage] - 0.48
    for (const u of [0, 0.25, 0.5, 0.75, 1]) {
      near(dive(launchTime(stage) + flight(stage) * u).drop, depth * u ** 2)
    }
    assert(dive(1.78).drop < depth / 4, 'still falling at the former splash cue')
  }
  near(gameOverAt(2), 3.47)
  near(lossDuration(2), 6.07)
  near(tuning.plunge - contactTime(3), 0.26)
})

test('a last-tie lift precedes the pitch and the lens pulls the surface close on all four drops', () => {
  for (let stage = 0; stage < 4; ++stage) {
    const launch = launchTime(stage)
    const hit = contactTime(stage)
    const phase = stage === 3 ? 'PLUNGE' : 'WRONG'
    const cue = (age, options = {}) => landing({ phase, stage, age, ...options })
    const end = stage === 3 ? tuning.plunge : hit + 0.48
    near(cue(0).zoom, 0)
    near(cue(launch - 0.11).spring, 0)
    assert(cue(launch + 0.09).spring > 0.12)
    near(cue(launch + 0.09).pitch, 0)
    near(cue(launch + 0.46).spring, 0)
    assert(cue(launch).zoom > 5)
    assert(cue(launch + (hit - launch) * 0.56).zoom > 10)
    assert(cue(hit - 0.13).rush > 0.94)
    assert(cue(hit).zoom < -5)
    near(cue(end).zoom, 0)
    near(cue(end).rush, 0)
    let prev = cue(0)
    for (let i = 1; i <= 480; i++) {
      const age = (end * i) / 480
      const now = cue(age)
      assert(Math.abs(now.zoom - prev.zoom) < 0.32)
      assert(Math.abs(now.spring - prev.spring) < 0.01)
      for (const mode of [{ comfort: true }, { reduced: true }]) {
        const still = cue(age, mode)
        near(still.spring, 0)
        near(still.zoom, 0)
        near(still.rush, 0)
      }
      prev = now
    }
  }
})

test('both lava pits and river plunges look steeply down without tipping past vertical', () => {
  const cam = new PerspectiveCamera(60, 16 / 9, 0.05, 200)
  for (const stage of [0, 1, 2, 3]) {
    const phase = stage === 3 ? 'PLUNGE' : 'WRONG'
    const edge = launchTime(stage)
    const before = landing({ stage, phase, age: edge - 0.01 })
    const after = landing({ stage, phase, age: edge + 0.065 })
    near(before.drop, 0)
    near(before.pitch, 0)
    assert(after.drop > 0 && after.wheels === 0, 'the wheels must leave the cliff before the view tilts')
    near(after.pitch, 0)
    assert(landing({ stage, phase, age: edge + 0.12 }).pitch < 0)
    const direct = lens(cam)
    const angle = (u, comfort = false) => {
      const age = edge + (contactTime(stage) - edge) * u
      const frame = { stage, phase, age, time: age, comfort, ...pose(stage, phase, age) }
      direct(frame, true)
      const look = cam.getWorldDirection(new Vector3())
      assert(look.z < 0 && Math.abs(look.x) < 1e-6)
      return (Math.asin(-look.y) * 180) / Math.PI
    }
    let prev = angle(0)
    for (let i = 1; i <= 90; i++) {
      const tilt = angle(i / 100)
      assert(tilt >= prev - 0.001 && tilt < prev + 2)
      prev = tilt
    }
    assert(angle(0.5) > 65)
    near(angle(0.9), stage < 2 ? 82.4 : 87, 0.25)
    assert(angle(0.9, true) < 47)
  }
})

test('each miss lands at the actual floor, rises from the splash or stays in the cell, and holds for the title', () => {
  const cam = new PerspectiveCamera(60, 16 / 9, 0.05, 200),
    direct = lens(cam)
  for (const stage of zones.keys()) {
    const hit = gameOverAt(stage) + tuning.letterImpact + 7 * tuning.letterStep
    assert(lossDuration(stage) - hit > 1.55)
    const floor = [0.95 - 4.905 * 1.92 ** 2, 0.95 - 4.905 * 2.2 ** 2, -33, -33, -25][stage]
    function draw(age, mode = {}) {
      const f = { stage, phase: 'WRONG', age, time: age, ...pose(stage, 'WRONG', age), ...mode }
      direct(f, true)
      const pos = cam.position.clone()
      return { pos, view: cam.getWorldDirection(new Vector3()), height: pos.y - floor }
    }
    let prev = draw(0)
    const floating = []
    for (let i = 1; i <= lossDuration(stage) * 120; i++) {
      const age = i / 120,
        now = draw(age)
      assert(now.height > 0.27, JSON.stringify([stage, age, now.height]))
      assert(now.pos.distanceTo(prev.pos) < 0.64)
      if (age > gameOverAt(stage) - 0.01) {
        assert(now.height < 1.24)
        assert(Math.abs(now.view.y) < 0.2)
        floating.push(now.height)
      }
      prev = now
    }
    const still = draw(4.2, { reduced: true })
    near(still.height, stage === 4 ? 1.08 : 0.67)
    near(still.pos.distanceTo(draw(gameOverAt(stage), { comfort: true }).pos), 0)
    if (stage !== 4) assert(Math.max(...floating) - Math.min(...floating) > 0.12)
    else near(draw(4.4).height, 1.08, 1e-5)
  }
  const end = landing({ stage: 3, phase: 'PLUNGE', age: tuning.plunge })
  const start = landing({ stage: 3, phase: 'WRONG', age: 0 })
  near(end.drop, start.drop)
  near(end.pitch, start.pitch)
})

test('a cave miss runs out of supported track before free flight, then floats before the title', () => {
  for (const stage of [0, 1]) {
    const pit = lavaPits[stage]
    const start = legs[stage].takeoff
    const impact = [2.84, 3.12][stage]
    near(contactTime(stage), impact)
    near(gameOverAt(stage), impact + 0.68)
    near(lossDuration(stage), impact + 3.28)
    near(pit.floor, [-17.131792, -22.7902][stage])
    near(pose(stage, 'WRONG', 0).speed, pace)
    near(pose(stage, 'WRONG', pit.launch).d - start, 19.58)
    near(pose(stage, 'WRONG', impact).d - start, pit.landing)
    near(pose(stage, 'WRONG', impact + 0.26).d - start, pit.rest)
    const drop = (age) => landing({ stage, age, phase: 'WRONG' }).drop
    for (let i = 0; i <= 240; i++) {
      const dt = ((impact - pit.launch) * i) / 240
      const t = pit.launch + dt
      near(drop(t), 0.5 * 9.81 * dt * dt)
      near(pose(stage, 'WRONG', t).d - start, pit.lip + 14.5 * dt)
      near(pose(stage, 'WRONG', t).speed, 14.5)
    }
    near(tuning.eye - drop(impact) - pit.floor, 0.48)
    for (const side of [-1, 0, 1]) {
      const ride = new Journey(undefined, () => ({ right: side ? -side : 1 }))
      ride.start(0, stage, true)
      if (stage === 0) ride.next(0)
      ride.tick(4000)
      assert.equal(ride.phase, 'ANSWERING')
      if (side) assert(ride.select(side, 4000))
      else ride.tick(ride.round.end)
      ride.tick(ride.since + ride.limit() * 1000)
      assert.equal(ride.phase, 'SUSPENSE')
      const verdict = ride.since + 6000
      ride.tick(verdict - 1)
      assert.equal(ride.phase, 'SUSPENSE')
      ride.tick(verdict)
      assert.equal(ride.phase, 'WRONG')
      const result = verdict + [6120, 6400][stage]
      ride.tick(result - 1)
      assert.equal(ride.phase, 'WRONG')
      ride.tick(result)
      assert.equal(ride.phase, 'RESULT')
      assert.equal(ride.history.length, 1)
      assert.equal(ride.score, 0)
    }
  }
})

test('both cliffs meet the opaque rails, clear the camera, and reset spray on replay', () => {
  const scene = new Group()
  const mat = new MeshBasicMaterial({ side: DoubleSide })
  const hit = new Vector2()
  mat.uniforms = { impact: { value: hit } }
  const show = chasms(scene, mat)
  const ray = new Raycaster()
  const cam = new PerspectiveCamera(60, 16 / 9, 0.06, 166),
    aim = lens(cam)
  for (const stage of [0, 1]) {
    const pit = lavaPits[stage]
    const render = (phase, age, mode = {}) => {
      const frame = { stage, phase, age, time: age, ...pose(stage, phase, age), ...mode }
      show(frame)
      scene.updateMatrixWorld(true)
      aim(frame, true)
      return frame
    }
    for (const dir of [-1, 0, 1]) {
      routeFrame(stage ? [1, dir] : [dir])
      render('SUSPENSE', 5.999)
      assert(!scene.children.some((g) => g.visible))
      render('WRONG', 0)
      const group = scene.children.find((g) => g.visible)
      const stone = group.getObjectByName('basalt-cliffs')
      const pool = group.getObjectByName('magma-lake')
      const plume = group.getObjectByName('eruption')
      const crown = group.getObjectByName('magma-crown')
      const chips = group.getObjectByName('basalt-and-spatter')
      const base = station(legs[stage].takeoff)
      near(group.position.distanceTo(base.origin), 0)
      assert(!chips.visible && !crown.visible)
      near(hit.y, 0)
      const fire = pool.geometry.getAttribute('position')
      for (let i = 0; i < fire.count; i++) near(fire.getY(i), pit.floor, 1e-6)
      const targets = [pool, stone]
      const down = new Vector3(0, -1, 0)
      for (const height of [0, 1.43, 2.8]) {
        ray.set(base.at(0, height, pit.lip), base.f)
        assert(ray.intersectObject(stone)[0]?.distance < pit.far - pit.lip + 3, 'see-through cave wall')
      }
      for (const x of [-0.75, 0, 0.75]) {
        ray.set(base.at(x, 2, pit.lip - 1.21), down)
        assert(ray.intersectObject(stone)[0]?.distance < 3.4)
        ray.set(base.at(x, 2, pit.landing), down)
        near(ray.intersectObjects(targets)[0].distance, 2 - pit.floor, 1e-5)
      }
      for (let i = 0; i <= 60; i++) {
        const s = ((pit.far + 3) * i) / 60
        const age = s / tuning.rolling
        render(
          age < tuning.correct ? 'CORRECT' : 'TRANSITION',
          age < tuning.correct ? age : age - tuning.correct,
        )
        assert(!group.visible && !scene.children.some((g) => g.visible))
      }
      for (let i = 0; i <= 60; i++) {
        const age = (pit.contact * i) / 60
        render('WRONG', age)
        assert(group.visible)
        ray.set(cam.position, cam.getWorldDirection(new Vector3()))
        ray.far = 0.35
        assert(!ray.intersectObjects(targets).length, 'blocked descent at ' + age)
      }
      render('WRONG', 0.84)
      assert(plume.visible && chips.count > 0 && !crown.visible)
      const matrices = chips.instanceMatrix.array.slice()
      render('WRONG', pit.contact + 0.38)
      near(hit.x, 0.38)
      assert(crown.visible && chips.count > 50)
      assert(crown.geometry.attributes.position.array.every(Number.isFinite))
      for (const mode of [{ reduced: true }, { comfort: true }]) {
        render('WRONG', pit.contact + 0.38, mode)
        assert(!plume.visible && hit.y < 0.3)
      }
      render('WRONG', 0.84)
      assert.deepEqual(
        chips.instanceMatrix.array.slice(0, chips.count * 16),
        matrices.slice(0, chips.count * 16),
      )
      render('WRONG', gameOverAt(stage) + 1.03)
      assert(!plume.visible)
      render('SUSPENSE', 5.999)
      assert(!group.visible && group.getObjectByName('basalt-cliffs') === stone)
      near(hit.y, 0)
      render('RUNNING', 0)
      assert(!group.visible)
      ray.far = Infinity
    }
  }
  scene.traverse((m) => m.geometry?.dispose())
  mat.dispose()
})

test('the second broken rail pivots below the wheel path only on a failed second cave', () => {
  const group = new Group(),
    mat = new MeshBasicMaterial(),
    track = trackKit(mat)
  const get = () => group.getObjectByName('snapped-rails')
  for (const side of [-1, 0, 1]) {
    const routes = [1, side]
    const draw = (phase, age, stage = 1) => {
      track(group, { stage, phase, age, routes, ...pose(stage, phase, age) })
      return get()
    }
    assert(!draw('SUSPENSE', 5.999)?.visible)
    assert(!draw('CORRECT', 0.175)?.visible)
    const span = draw('WRONG', 0)
    const rim = station(legs[1].takeoff + lavaPits[1].lip)
    near(span.position.distanceTo(rim.origin), 0)
    let prev = 0
    for (let i = 0; i < 36; i++) {
      draw('WRONG', lavaPits[1].approach + i / 60)
      const depth = new Vector3(0, 0, -5).applyQuaternion(span.quaternion).y
      assert(span.visible && depth < prev)
      prev = depth
    }
    assert(prev < -4.4)
    assert(!draw('WRONG', 1.44)?.visible)
    assert(!draw('WRONG', 0.17, 0)?.visible)
  }
  group.traverse((m) => m.geometry?.dispose())
  mat.dispose()
})

test('the jungle drops only distant crowns, exposes them on a fall and reuses both banks on rewind', () => {
  const land = new Group(),
    material = new MeshBasicMaterial()
  const draw = createWorld(land, material)
  for (const stage of [2, 3]) {
    for (const side of [-1, 1]) {
      routeFrame(Array(stage).fill(-side).concat(side))
      const fork = legs[stage].fork
      const inspect = (step, cliff = false) => {
        const d = fork + step
        draw({ stage, d, cliff }, 52)
        const eye = station(d).at(0, tuning.eye)
        const pieces = land.children.filter((g) => g.visible).flatMap((g) => g.children)
        const leaves = pieces.filter((m) => m.name === 'curved-canopy')
        assert(leaves.length >= 8)
        if (cliff) assert(leaves.every((m) => m.visible))
        else assert(leaves.some((m) => !m.visible))
        for (const m of leaves) {
          if (m.geometry.boundingBox.distanceToPoint(eye) < tuning.jungleShade + 1)
            assert(m.visible, 'crown still in view at ' + step)
        }
        return leaves.filter((m) => m.visible).map((m) => m.id)
      }
      const first = inspect(0)
      for (let n = 1; n <= tuning.turn + 5; n += 2) inspect(n)
      inspect(12, true)
      assert.deepEqual(inspect(0), first)
    }
  }
  land.traverse((o) => o.geometry?.dispose())
  material.dispose()
})

test('the jungle riverbed stays open below both arms of each switch', () => {
  const land = new Group()
  const mat = new MeshBasicMaterial({ side: DoubleSide })
  const world = createWorld(land, mat)
  const down = new Vector3(0, -1, 0)
  const ray = new Raycaster()
  for (const stage of [2, 3])
    for (const side of [-1, 1]) {
      routeFrame(Array(stage).fill(-1).concat(side))
      const d = legs[stage].fork
      world({ stage, d }, 43)
      land.updateMatrixWorld(true)
      const parts = land.children.filter((g) => g.visible && g.isGroup)
      for (const arm of [1, -1])
        for (let t = 12; t <= tuning.forkMouth; t += 2) {
          const row = station(d + t, arm)
          ray.set(row.at(0, 1.43), down)
          const hit = ray.intersectObjects(parts)[0]
          assert(
            hit && hit.point.y < -0.86,
            'bank cuts across Q' + (stage + 1) + ' arm ' + arm + ' at ' + t + ' m',
          )
        }
    }
  land.traverse((o) => o.geometry?.dispose())
  mat.dispose()
})

test('no river cliff or stone column appears inside the shaded distance at the reveal', () => {
  const mat = new MeshBasicMaterial()
  const group = new Group()
  const update = trackKit(mat)
  const face = new Triangle()
  const nearestPoint = new Vector3()
  for (const stage of [2, 3])
    for (const side of [-1, 0, 1]) {
      const routes = Array(stage).fill(-1).concat(side)
      const phase = stage === 2 ? 'WRONG' : 'PLUNGE'
      update(group, { stage, phase, age: 0, routes, ...pose(stage, phase, 0) })
      group.updateMatrixWorld(true)
      const rim = group.children.find((o) => o.name === 'river-rim' && o.visible)
      const eye = station(legs[stage].verdict).at(0, tuning.eye)
      const vertices = rim.geometry.attributes.position
      const indices = rim.geometry.index.array
      let nearest = Infinity
      for (let i = 0; i < indices.length; i += 3) {
        face.a.fromBufferAttribute(vertices, indices[i]).applyMatrix4(rim.matrixWorld)
        face.b.fromBufferAttribute(vertices, indices[i + 1]).applyMatrix4(rim.matrixWorld)
        face.c.fromBufferAttribute(vertices, indices[i + 2]).applyMatrix4(rim.matrixWorld)
        face.closestPointToPoint(eye, nearestPoint)
        nearest = Math.min(nearest, nearestPoint.distanceTo(eye))
      }
      assert(nearest > tuning.jungleShade, 'Q' + (stage + 1) + ' rim exposed at ' + nearest + ' m')
    }
  group.traverse((o) => o.geometry?.dispose())
  mat.dispose()
})

test('the frozen floor and both side walls join the hall under the quarter circle', () => {
  const entrance = gate - 8 * Math.round((gate - shrine) / 8)
  const length = entrance - riverRail.arcEnd
  const hall = new Mesh(palaceDescent(entrance), new MeshBasicMaterial({ side: DoubleSide }))
  const ray = new Raycaster()
  const down = new Vector3(0, -1, 0)
  for (let z = 23.95; z < length + 5; z += 0.33) {
    for (const x of [-2, 0, 2]) {
      ray.set(new Vector3(x, 3, z), down)
      assert(ray.intersectObject(hall).length, 'open floor at ' + x + ', ' + z)
    }
    for (const side of [-1, 1]) {
      ray.set(new Vector3(0, 3, z), new Vector3(side, 0, 0))
      assert(ray.intersectObject(hall).length, 'open wall at ' + side + ', ' + z)
    }
  }
  hall.geometry.dispose()
  hall.material.dispose()
})

test('an early answer carries the nearby ground forward until the shortened straight meets the fork', () => {
  const land = new Group()
  const material = new MeshBasicMaterial({ side: DoubleSide })
  const world = createWorld(land, material)
  const ray = new Raycaster(),
    down = new Vector3(0, -1, 0)
  for (const stage of [0, 1, 2, 3]) {
    routeFrame(Array(stage).fill(1).concat(-1))
    const { ask, lock, pace } = legs[stage]
    for (const ice of stage < 2 ? [false] : [false, true]) {
      for (const delay of [0, 2.2, 4.13, 9.997]) {
        const picked = ask + delay * pace
        const skippedDistance = lock - picked
        world({ stage, ice, d: picked }, 52)
        const cached = land.children.filter((g) => g.visible && g.isGroup)
        for (const age of [0, 0.67, 1.31, 1.74, 3.92]) {
          const d = lock + age * pace
          world({ stage, ice, d, skippedDistance }, 52)
          land.updateMatrixWorld(true)
          const visible = land.children.filter((g) => g.visible && g.isGroup)
          if (!age) assert(cached.some((g) => g.visible && g.parent === land && g.position.length() > 0.001))
          for (const step of [0.18, 4.69, 11.26]) {
            ray.set(station(d + step).at(0, 1.43), down)
            const ground = ray.intersectObjects(visible)[0]
            assert(ground && ground.distance < 14, 'missing ground at ' + [stage, ice, delay, age, step])
          }
        }
      }
    }
  }
  land.traverse((m) => m.geometry?.dispose())
  material.dispose()
})

test('normal passes keep the narrow cave or jungle, including after a fall on the identical route', () => {
  const land = new Group()
  const material = new MeshBasicMaterial({ side: DoubleSide })
  const world = createWorld(land, material)
  const cast = new Raycaster()
  const down = new Vector3(0, -1, 0)
  for (const stage of [0, 1, 2, 3]) {
    const origin = legs[stage].verdict
    const draw = (phase, age) => {
      const cliff = phase === 'PLUNGE' || phase === 'WRONG'
      const frame = { stage, age, phase, cliff, ...pose(stage, phase, age) }
      world(frame, 43)
      land.updateMatrixWorld(true)
      const parts = land.children.filter((p) => p.visible && p.isGroup)
      // Raycast the actual bed, ignoring hidden cached chunks and foliage.
      const depth = (s) => {
        const row = station(origin + s)
        cast.set(row.at(0, 1.45), down)
        const hit = cast.intersectObjects(parts)[0]
        assert(hit, 'open seam at ' + s + ' in ' + stage + '/' + phase)
        return hit.distance - 1.45
      }
      return { parts, depth }
    }
    for (const dir of [-1, 0, 1]) {
      routeFrame(Array(stage).fill(-1).concat(dir))
      const before = draw('SUSPENSE', 5.999)
      assert(before.parts.length > 0)
      assert(before.parts.every((g) => !g.userData.falling))
      const bed = before.depth(cliffLip(stage) + 4)
      assert(bed < 12 && bed > 0)
      if (stage < 3) {
        for (let i = 0; i <= 6; i++) {
          const t = i * 0.33
          const pass = draw(
            t < tuning.correct ? 'CORRECT' : 'TRANSITION',
            t < tuning.correct ? t : t - tuning.correct,
          )
          assert(pass.parts.every((g) => !g.userData.falling))
          assert(pass.depth(pace * t + 6) < 12)
          assert(pass.depth(pace * t + 14) < 12)
        }
      }
      const fall = draw(stage === 3 ? 'PLUNGE' : 'WRONG', 0)
      assert(fall.parts.some((g) => g.userData.falling))
      if (stage >= 2) assert(fall.depth(cliffLip(stage) + 4) > 30)
      const reset = draw('SUSPENSE', 5.999)
      assert(reset.parts.every((g) => !g.userData.falling))
      near(reset.depth(cliffLip(stage) + 4), bed, 0.0001)
    }
  }
  land.traverse((m) => m.geometry?.dispose())
  material.dispose()
})

test('the river bank and daylight appear only for a real drop, including the shared fourth dive', () => {
  const group = new Group()
  const material = new MeshBasicMaterial({ side: DoubleSide })
  const uniforms = (material.uniforms = { gorge: { value: 0 }, pool: { value: 0 }, ripple: { value: 0 } })
  const update = basins(group, material)
  const draw = (stage, phase, age) => {
    update({ stage, phase, age })
    group.updateMatrixWorld(true)
    return group.children.filter((part) => part.visible)
  }
  const clear = (stage, phase, age) => {
    assert.equal(draw(stage, phase, age).length, 0)
    for (const param of Object.values(uniforms)) near(param.value, 0)
  }
  const cast = new Raycaster()
  for (const stage of [2, 3]) {
    const drop = stage === 2 ? 'WRONG' : 'PLUNGE'
    for (const dir of [1, 0, -1]) {
      routeFrame(Array(stage).fill(1).concat(dir))
      clear(stage, 'SUSPENSE', tuning.suspense - 0.001)
      const border = draw(stage, drop, 0)
      assert.equal(border.length, 1)
      near(uniforms.gorge.value, 0)
      assert.equal(draw(stage, drop, 0.62)[0], border[0])
      near(uniforms.gorge.value, 1)
      near(uniforms.pool.value, 0)
      // Above the river every sight line toward the far shore meets
      // a real wall, cascade or ledge, even high up by the canopy.
      const base = station(pose(stage, 'WRONG', tuning.wrong).d)
      for (const h of [2, 9, 16, 25, 31]) {
        for (const x of [-6, -3, 0, 3, 6]) {
          cast.set(base.at(x, tuning.floors[stage] + h), base.f)
          const hit = cast.intersectObjects(border)[0]
          assert(
            hit?.distance > 1 && hit.distance < 17,
            JSON.stringify({ stage, dir, h, x, d: hit?.distance }),
          )
        }
      }
      draw(stage, drop, tuning.plunge)
      near(uniforms.pool.value, 1)
      const ripple = uniforms.ripple.value
      if (stage === 3) {
        assert.equal(draw(stage, 'WRONG', 0)[0], border[0])
        near(uniforms.ripple.value, ripple)
        near(uniforms.pool.value, 1)
        near(uniforms.gorge.value, 1)
      }
      clear(stage, 'CORRECT', 0)
      clear(stage, 'TRANSITION', 0.25)
      clear(stage, 'RUNNING', 0)
      assert.equal(draw(stage, drop, 0.45)[0], border[0])
      clear(0, 'WRONG', 2)
    }
  }
  assert.equal(group.children.length, 2)
  group.traverse((m) => m.geometry?.dispose())
  material.dispose()
})
