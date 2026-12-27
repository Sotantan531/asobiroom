// node test-route.mjs /private/scratch/build/kanji-travelers
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { itinerary, jstDay, dateLabel, seedOn, themes, points, ticket, invitation } from './route.mjs'
import { readings, keysFor, keyGroups, kana, find, plan, summary } from './study.mjs'
import { registry, oldAreas, observe, validLegacy } from './progress.mjs'
const { bank } = await import(pathToFileURL(resolve(process.argv[2], 'questions.mjs')))
function check(value, ...why) {
  assert.ok(value, why.join(' '))
}
function testRoutes(bank, check) {
  check(validLegacy('kt.history', ['kt-学校', 'kt-次回作', 'kt-桜']), 'recognise old and future words')
  check(
    validLegacy('kt.records', { missed: ['kt-桜'], 1: { best: 31, fastest: 30.2, extras: 'ok' } }),
    'legacy course',
  )
  for (const sample of [
    null,
    [],
    'bad',
    { v: 2 },
    { version: 1 },
    { missed: ['ok', ''] },
    { 0: null },
    { 1: { reached: 11 } },
    { 2: { perfect: -1 } },
    { 3: { fastest: NaN } },
  ])
    check(!validLegacy('kt.records', sample), 'protect malformed or unknown save')
  for (const sample of [null, {}, [null], [false], [1], 'kt-桜', [{ id: 1 }]])
    check(!validLegacy('kt.history', sample), 'protect malformed or unknown history')
  check(validLegacy('other-key', { v: 1 }), 'leave unrelated values alone')
  const day = 21000,
    entries = bank.flat(),
    topics = new Set(),
    paths = new Set(),
    ids = new Set()
  const change = Date.UTC(2026, 11, 31, 15)
  check(jstDay(change) === jstDay(change - 1) + 1 && dateLabel(jstDay(change)) === '2027.01.01', 'JST')
  for (let date = day; date < day + 4_000; date++) {
    const d = itinerary(bank, date),
      replay = itinerary(bank, date)
    check(new Set(d.path).size === 4 && d.path.slice().sort().join('') === '0123', 'course', date)
    check(
      d.path.join('') === replay.path.join('') && d.questions.every((q, i) => q === replay.questions[i]),
      'repeat',
    )
    check(seedOn(date) !== seedOn(date + 1) && d.path[0] !== itinerary(bank, date + 1).path[0], 'new route')
    check(
      d.questions.length === 10 && d.questions.every((q, i) => q.level === 1 + Math.floor(i / 3)),
      'level',
    )
    check(new Set(d.questions.map((q) => q.id)).size === 10, 'duplicate question')
    for (let n = 0; n < 3; n++) {
      const items = d.questions.slice(n * 3, n * 3 + 3)
      check(items.filter((q) => ['人物名', '地名'].includes(q.category)).length === 1, 'proper name')
      check(
        items.some((q) => q.category === d.topic),
        'theme',
        d.topic,
      )
    }
    for (const name of ['人物名', '地名'])
      check(
        d.questions.slice(0, 6).some((q) => q.category === name),
        name,
        date,
      )
    for (const q of d.questions) ids.add(q.id)
    topics.add(d.topic)
    paths.add(d.path.join(''))
  }
  check(ids.size === entries.length && paths.size === 24 && topics.size === themes.length, 'coverage')
  const good = { wrong: [], losses: 0, time: 0 },
    wrong = { wrong: ['お'], losses: 0, time: 7300 },
    hit = { wrong: [], losses: 1 }
  const top = points(Array(10).fill(good)),
    sample = points([good, good, wrong, hit, good])
  check(top.score === 14_000 && top.longest === 10, 'maximum')
  check(sample.score === 5287 && sample.longest === 2 && sample.exact === 3 && sample.right === 4, 'scoring')
  for (let n = 1; n <= 5; n++) {
    const link = ticket(itinerary(bank, day), n, top)
    const valid = invitation(link)
    check(valid?.day === day && valid.crew === n && valid.score === 14_000 && link.historyOnly, 'invite', n)
    for (const bad of [
      null,
      {},
      { ...link, mode: 'unrelated' },
      { ...link, seed: 0 },
      { ...link, score: 14001 },
      { ...link, score: 10000.1 },
      { ...link, params: { ...link.params, day: day + 1 } },
      { ...link, params: { ...link.params, crew: 6 } },
      { ...link, params: { ...link.params, rules: 2 } },
    ])
      check(invitation(bad) === null, 'bad invite')
  }
  check(!ticket(null, 1, sample) && !ticket(itinerary(bank, day), 1, sample), 'incomplete')
  const writes = new Map()
  const store = { getItem: (k) => writes.get(k), setItem: (k, v) => writes.set(k, v) }
  const log = registry(bank, store),
    q = entries[0]
  check(!observe(null, { wrong: ['あ'], losses: 0 }), 'incomplete response')
  check(log.answer(q, good, true, true, day), 'hinted practice')
  const word = (at = day) => log.shelf({}, [], at)[0]
  check(word().seen && !word().solved && word().due && word().w.lessons === 1, 'hint is no mastery')
  check(log.answer(q, wrong, false, false, day) && word().due && word().solved, 'right after retry')
  check(log.answer(q, good, true, false, day) && !word().due && word().w.step === 1, 'learn')
  check(
    log.answer(q, good, true, false, day) && word().w.step === 1 && word(day + 1).due,
    'no same day promotion',
  )
  let at = day
  for (const [step, delta] of [
    [2, 1],
    [3, 3],
    [4, 7],
    [4, 21],
  ]) {
    at += delta
    check(word(at).due && log.answer(q, good, false, false, at) && word(at).w.step === step, 'spacing', step)
  }
  check(log.answer(q, hit, false, false, at) && word(at).due && word(at).w.step === 0, 'retry')
  for (const question of entries) check(log.answer(question, good, false, false, at), question.id)
  check(
    log.shelf({}, [], at).every((item) => item.solved && !item.due),
    'all stored',
  )
  check(log.charm({}) === -1 && !log.wear({}, 5), 'locked')
  check(
    log.wear({ 1: { clears: 1 } }, 5) && log.charm({}) === -1 && log.charm({ 1: { clears: 1 } }) === 5,
    'legacy unlock',
  )
  const all = Array(10).fill(good)
  for (let c = 0; c < 4; c++) {
    check(!log.seal(c, 1, all) && !log.seal(c, 5, [good]), 'unfinished zone')
    for (const end of [2, 5, 8, 9]) {
      const failed = all.slice()
      failed[end] = wrong
      check(log.seal(c, end, failed) && log.seal(c, end, all) && !log.seal(c, end, all), 'one crest')
    }
  }
  check(
    log.areas({}).every((v) => v === 2),
    'sixteen areas',
  )
  const old = { 0: { reached: 10 }, 1: { clears: 1 }, 2: { clears: 2, perfect: 1 }, 3: { reached: 3 } }
  check(oldAreas(old).join('') === '1110111122220000', 'legacy')
  for (let d = day; d < day + 60; d++)
    for (let n = 1; n <= 5; n++) {
      log.finish(d, n, true, 11_900)
      log.finish(d, n, true, 10_101)
      log.finish(d, n, false, 1000)
    }
  const dates = log.history()
  check(
    dates.length === 150 &&
      dates.every((r) => r.day >= day + 30 && r.plays === 3 && r.clears === 2 && r.best === 11900),
    '30 days',
  )
  const restore = registry(bank, store)
  check(
    !restore.temporary && restore.history().length === 150 && restore.areas().every((v) => v === 2),
    'reload',
  )
  check(
    restore.charm({}) === 5 &&
      restore.wear({}, 15) &&
      !restore.wear({}, -2) &&
      log.charm({}) === 15 &&
      log.wear({}, -1) &&
      restore.charm({}) === -1,
    'equipment',
  )
  check(
    [...writes].length === 7 &&
      [...writes].every(([k, v]) => k.startsWith('kt.atlas.v1.') && v.length < 31_000),
    'bounded',
  )
  const before = JSON.stringify([...writes])
  const lab = registry(bank, store, true)
  lab.answer(q, hit, true, false, at)
  lab.finish(day, 1, true, 12_000)
  check(JSON.stringify([...writes]) === before, 'test mode')
  for (const raw of ['{"v":99,"data":{}}', 'broken', '{"v":1,"data":{"other":42}}']) {
    const k = 'kt.atlas.v1.words.1'
    writes.set(k, raw)
    const safe = registry(bank, store)
    check(
      safe.answer(q, good, false, false, at) && safe.temporary && writes.get(k) === raw,
      'protect old data',
    )
    check(safe.shelf({}, [], at)[0].solved, 'session fallback')
  }
  for (const blocked of [false, true]) {
    const denied = registry(bank, {
      getItem() {
        if (blocked) throw Error()
        return null
      },
      setItem() {
        throw Error()
      },
    })
    check(denied.answer(q, good, false, false, day) && denied.temporary && denied.shelf()[0].solved, 'quota')
  }
  for (const v of entries.flatMap(readings)) {
    const strokes = keysFor(v)
    check(
      strokes.join('').replaceAll('゛', '\u3099').replaceAll('゜', '\u309a').normalize('NFC') === v,
      'keys',
      v,
    )
    check(
      keyGroups(v)
        .map((g) => g.kana)
        .join('') === v,
      'groups',
      v,
    )
  }
  const dummy = registry(bank, { getItem: () => null }, true),
    samples = entries.filter((q) => q.level === 2).slice(0, 14)
  for (const q of samples.slice(0, 7)) dummy.answer(q, good, true, false, day)
  for (const q of samples.slice(7)) dummy.answer(q, hit, false, false, day)
  const allRows = dummy.shelf({}, [], day)
  check(kana('ｶﾞｯｺｳ') === 'がっこう' && find(allRows, { query: 'サクラ 春' })[0].q.text === '桜', 'search')
  check(
    find(allRows, { level: 1, status: 'seen' }).length === 0 &&
      find(allRows, { status: 'today' }).length === 7,
    'filters',
  )
  check(
    find(allRows, { status: 'waiting' }).length === 7 && find(allRows, { status: 'new' }).length === 445,
    'filters 2',
  )
  check(
    find(allRows, { category: '人物名' }).length === 72 && find(allRows, { category: '地名' }).length === 72,
    'category',
  )
  const next = plan(allRows)
  check(
    next.length === 5 && new Set(next).size === 5 && next.every((q) => samples.slice(7).includes(q)),
    'queue',
  )
  const stats = summary(allRows)
  check(stats.met === 14 && stats.due === 7 && stats.solved === 7 && stats.suggestion === next[0], 'summary')
  return { routes: 4000, orders: paths.size, words: ids.size, topics: topics.size, history: dates.length }
}
console.log('PASS', testRoutes(bank, check))
