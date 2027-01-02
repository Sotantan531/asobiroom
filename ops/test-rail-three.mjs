// Regression coverage of the three-card deal, route and local results.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { CENTER, chosenLabel, direction, lanes } from '../treasure-rail/choices.mjs'
import { bank, tripleBank, choose, deal, remember, tripleLines } from '../treasure-rail/quiz.mjs'
import { triples } from '../treasure-rail/triples.mjs'
import { Journey, Round } from '../treasure-rail/ride.mjs'
import { seed } from '../treasure-rail/surface.js'
import { legacy } from '../treasure-rail/persistence.mjs'

const directions = [-1, CENTER, 1]
function permute(row, i, reverse = false) {
  const rolls = [0, (i + 0.5) / 3, reverse ? 0.25 : 0.75]
  return choose([row], [], () => rolls.shift())
}

test('five pools of three-card questions have concise, different distractors and matching artwork in all six orders', () => {
  assert.deepEqual(
    tripleBank.map((g) => g.length),
    [85, 85, 85, 85, 85],
  )
  const shared = bank.flat()
  const ids = new Set(shared.map((q) => q.id))
  const prompts = new Set(shared.map((q) => q.q.normalize('NFKC')))
  const trios = new Set()
  const photos = [0, 0, 0, 0, 0],
    distinct = [0, 0, 0, 0, 0]
  for (const [level, id, category, images, q, correct, wrong, other, note] of triples) {
    const row = tripleBank[level - 1].find((x) => x.id === id)
    assert.deepEqual(row, { id, category, q, correct, wrong, other, note })
    assert(id.startsWith('tri-') && !ids.has(id), id)
    ids.add(id)
    assert(!prompts.has(q.normalize('NFKC')), id)
    prompts.add(q.normalize('NFKC'))
    const labels = [correct, wrong, other]
    assert.equal(new Set(labels).size, 3)
    for (const label of labels) {
      const lines = tripleLines(label)
      assert.equal(lines.join(''), label)
      assert(
        lines.length <= 2 && lines.every((v) => v && v.length <= 7 && !/^[ァィゥェォャュョッー]/.test(v)),
        label,
      )
    }
    const trio = [...labels].sort().join('/')
    assert(!trios.has(trio), trio)
    trios.add(trio)
    assert(q.endsWith('？') && q.length <= 20, id)
    assert(
      labels.every((s) => s.trim() === s && s.length && s.length <= 8),
      id,
    )
    assert(note.length >= 14 && note.length <= 56 && note.endsWith('。'), id)
    assert(!/木星|衛星|[＋＝÷×][０-９]|[０-９][＋＝÷×]/.test(q + trio), id)
    const keys = images.split('/')
    if (images) {
      photos[level - 1]++
      assert(keys.length === 1 || keys.length === 3, id)
      assert.equal(keys.length, new Set(keys).size, id)
      if (keys.length === 3) distinct[level - 1]++
      for (const key of keys)
        assert(statSync(new URL('../treasure-rail/answers/' + key + '.webp', import.meta.url)).size > 0, key)
    }
    const variants = new Set()
    directions.forEach((side, i) => {
      for (const swap of [false, true]) {
        const card = permute(row, i, swap)
        assert.equal(card.right, side)
        assert.equal(card.options[i], correct)
        assert.deepEqual(new Set(card.options), new Set(labels))
        variants.add(card.options.join('/'))
        for (const [index, label] of card.options.entries()) {
          assert.equal(chosenLabel({ ...card, side: directions[index] }), label)
          if (images)
            assert.equal(
              card.images[index],
              './answers/' + (keys.length === 1 ? images : keys[labels.indexOf(label)]) + '.webp',
            )
          else assert(!card.images)
        }
        assert.equal(chosenLabel({ ...card, side: 0 }), undefined)
      }
    })
    assert.equal(variants.size, 6)
    assert(!row.options && !row.right)
  }
  assert.deepEqual(photos, [60, 59, 60, 60, 59])
  assert.deepEqual(distinct, [49, 28, 19, 21, 21])
  assert.equal(ids.size, 1925)
  assert.equal(prompts.size, 1925)
  assert.deepEqual(tripleLines('遠慮がいらない'), ['遠慮が', 'いらない'])
  assert.deepEqual(tripleLines('オーストリア'), ['オーストリア'])
  assert.deepEqual(tripleLines('約１８０ｋｇ'), ['約１８０ｋｇ'])
})

test('the first ride covers common knowledge, a surprise and progressively closer calls', () => {
  const open = [
    ['tri-pouch', 'tri-princess', 'tri-wool'],
    ['tri-giveup', 'tri-tail', 'tri-rockpaper'],
    ['tri-ghost', 'tri-reversi', 'tri-bean'],
    ['tri-dates', 'tri-glue'],
    ['tri-pitch', 'tri-towerball', 'tri-goldleaf'],
  ]
  const songs = tripleBank.map((g) => g.filter((q) => q.id.startsWith('tri-encore-')))
  assert.deepEqual(
    songs.map((g) => g.length),
    [0, 2, 3, 4, 5],
  )
  assert.deepEqual(
    songs.flat().map((q) => q.id.slice(11)),
    [
      'usse',
      'future',
      'dry',
      'kaiju',
      'march',
      'sakura',
      'iris',
      'kabuto',
      'xmas',
      'bansan',
      'benji',
      'official',
      'show',
      'aonatsu',
    ],
  )
  const seen = open.map(() => new Set())
  let rng = seed(4)
  for (let n = 0; n < 500; n++) {
    const cards = deal([], rng, true)
    cards.forEach((q, i) => {
      seen[i].add(q.id)
      assert.equal(q.options.length, 3)
      assert(remember([], q.id).includes(q.id))
    })
    assert([3, 4].includes(cards.filter((q) => q.images?.length).length))
  }
  assert.deepEqual(
    seen,
    open.map((g) => new Set(g)),
  )
})

test('a committed centre and an unanswered straight approach cannot be mistaken for each other', () => {
  assert.deepEqual(lanes(true), directions)
  assert.deepEqual(lanes(false), [-1, 1])
  assert.deepEqual(directions.map(direction), [-1, 0, 1])
  const row = tripleBank[0][0]
  const q = permute(row, 1)
  for (const time of [0, 7500, 9999.99]) {
    const r = new Round(q, 0, 0)
    for (const side of [0, -2, 3, undefined, '2', null, NaN]) assert(!r.lock(time, side))
    assert(r.lock(time, CENTER) && r.ok)
    assert(!r.lock(time, -1) && !r.lock(10000))
    assert.equal(r.points, time === 0 ? 2000 : 1000)
    assert.equal(r.side, CENTER)
  }
  const idle = new Round(q, 0, 0)
  assert(!idle.lock(10000, CENTER))
  assert(idle.lock(10000) && !idle.ok)
  assert.equal(idle.side, 0)
  assert.equal(idle.points, 0)
  const classic = new Round(choose([bank[0][0]]), 0, 0)
  assert(!classic.lock(0, CENTER))
  assert(classic.lock(0, classic.question.right) && classic.ok)
})

function advance(j) {
  const next = j.since + Math.round(j.limit() * 1000)
  assert(Number.isFinite(next))
  j.tick(next)
  return next
}
test('all 243 successful paths reach the treasure in both areas, with four ordinary verdicts', () => {
  for (const ice of [true, false])
    for (let i = 0; i < 3 ** 5; i++) {
      const cards = tripleBank.map((pool, stage) =>
        permute(pool[0], Math.floor(i / 3 ** stage) % 3, i % 2 === 0),
      )
      const path = []
      const phases = []
      const j = new Journey(
        (phase) => phases.push(phase),
        (stage) => cards[stage],
      )
      j.start(0, 0, false, ice, true)
      for (let guard = 0; j.phase !== 'RESULT' && guard < 60; guard++) {
        if (j.phase !== 'ANSWERING') {
          advance(j)
          continue
        }
        const time = j.since
        const side = cards[j.stage].right
        const frame = j.frame(time)
        assert.deepEqual(frame.routes, path)
        assert(frame.triple && frame.ice === ice)
        for (const bad of [0, 3, -2]) assert(!j.select(bad, time))
        assert(j.select(side, time))
        path.push(side)
        assert.deepEqual(frame.routes, path.slice(0, -1))
        for (const duplicate of directions) assert(!j.select(duplicate, time + 20))
        assert.deepEqual(j.routes, path)
        assert.equal(j.limit(), 4)
      }
      assert.equal(j.phase, 'RESULT')
      assert.equal(j.score, 10000)
      assert.equal(path.length, 5)
      assert(j.history.every((q) => q.ok && chosenLabel(q) === q.correct))
      for (const p of ['CORRECT', 'TRANSITION']) assert.equal(phases.filter((x) => x === p).length, 4)
      assert.deepEqual(phases.slice(phases.indexOf('PLUNGE'), phases.indexOf('PLUNGE') + 3), [
        'PLUNGE',
        'RESCUE',
        'CORRECT',
      ])
      assert.deepEqual(phases.slice(-5), ['CROSSING', 'ARRIVAL', 'VAULT', 'FINISH', 'RESULT'])
      j.start(300000)
      assert(!j.triple && j.score === 0 && !j.history.length && !j.routes.length)
    }
})

test('every stage distinguishes both wrong choices and a timeout, for temple and ice', () => {
  for (const ice of [true, false])
    for (const [stage, pool] of tripleBank.entries())
      for (const [i, good] of directions.entries()) {
        const card = permute(pool[0], i)
        for (const side of [0, ...directions.filter((x) => x !== good)]) {
          const phases = []
          const j = new Journey(
            (p) => phases.push(p),
            () => card,
          )
          j.start(0, stage, true, ice, true)
          while (j.phase !== 'ANSWERING') advance(j)
          if (side) assert(j.select(side, j.since + 9999))
          else advance(j)
          assert.equal(j.round.side, side)
          assert.equal(j.limit(), side ? 4 : 1.05)
          while (j.phase !== 'RESULT') advance(j)
          assert(phases.includes('WRONG') && !phases.includes('RESCUE') && !phases.includes('VAULT'))
          assert.equal(phases.includes('PLUNGE'), stage === 3)
          assert.equal(phases.includes('CROSSING'), stage === 4)
          assert.equal(j.history.length, 1)
          assert.equal(j.score, 0)
          assert.equal(chosenLabel(j.history[0]), card.options[directions.indexOf(side)])
        }
      }
})

test('an existing two-choice save, device ranks and both result modes stay separate across reloads', async () => {
  const old = { v: 1, best: 8920, clears: 4, recent: ['deck'], ranking: [{ name: '探検家', score: 8920 }] }
  const events = []
  let json = JSON.stringify(old)
  const key = 'asobiroom.dev.treasure-rail.v1'
  globalThis.localStorage = {
    getItem: (k) => (k === key ? json : null),
    setItem: (k, v) => {
      assert.equal(k, key)
      json = v
    },
  }
  globalThis.window = { AsobiNext: { finish: (e) => events.push(e) } }
  try {
    const r = await import('../treasure-rail/records.js?legacy')
    assert.deepEqual(r.data, old)
    const round = { stage: 4, score: 6100, history: [{ ok: true }], triple: true }
    r.data.triple = true
    r.records(true).recent = ['tri-pitch']
    r.record(round, 100)
    assert.deepEqual(r.ranks(false), old.ranking)
    assert.deepEqual(r.records(false).recent, old.recent)
    assert.equal(events.length, 1)
    assert.equal(events[0].mode, 'triple')
    let stored = json
    r.record({ ...round, practice: true, score: 9999 }, 101)
    assert.equal(events.length, 1)
    assert.equal(json, stored)
    const replay = await import('../treasure-rail/records.js?loaded')
    assert.equal(replay.warning(), '')
    assert(replay.data.triple)
    assert.deepEqual(replay.records(true), {
      recent: ['tri-pitch'],
      clears: 1,
      best: 6100,
      ranking: [{ name: '探検家', score: 6100 }],
    })
    replay.record({ ...round, triple: false, score: 9933 }, 102)
    assert.deepEqual(
      events.map((e) => e.mode),
      ['triple', 'classic'],
    )
    assert.equal(replay.records(false).clears, 5)
    assert.equal(replay.records(false).best, 9933)
    assert.equal(replay.records(true).best, 6100)
    assert.deepEqual(replay.records(true).recent, ['tri-pitch'])
    assert(legacy(JSON.parse(json)))
    for (const bad of [{ triple: '1' }, { three: null }, { three: { best: -1 } }, { three: { recent: [2] } }])
      assert(!legacy(bad))
    stored = json = JSON.stringify({ ...old, three: { best: 90001 } })
    const broken = await import('../treasure-rail/records.js?broken')
    assert(broken.warning() && !broken.save())
    assert.equal(json, stored)
  } finally {
    delete globalThis.window
    delete globalThis.localStorage
  }
})
