import { questions } from './questions.mjs'

// Stage changes never invalidate the saved history. A pair of pictures is
// stored in correct / wrong order and follows the labels when they swap.
export const bank = Array.from({ length: 5 }, () => [])
const byId = new Map()
const photos = Object.create(null)
const illustrations = Object.create(null)
for (const [stage, id, category, image, q, correct, wrong, note] of questions) {
  const row = { id, category, q, correct, wrong, note }
  bank[stage - 1].push(row)
  byId.set(id, row)
  if (image) {
    const [a, b] = image.split('/')
    const art = a.endsWith('.svg') ? illustrations : photos
    art[id] = b ? { [correct]: a, [wrong]: b } : a
  }
}

// The second leg introduces one of four recent hits, including on older saves.
// Once one has been reached, the others join the regular shuffle.
const featured = new Set([
  'close-001',
  'encore-iris', 'encore-otonoke', 'encore-love', 'encore-dry',
  'shop-001',
  'bio-016',
  'then-001',
])
const counts = new Set([
  ...[...byId.keys()].filter((key) => key.startsWith('encore-')),
  'song-001', 'song-002', 'song-003', 'song-004', 'song-005', 'song-015', 'refrain-001', 'refrain-002',
])
const isCount = (row) => counts.has(row.id)
const ordinary = bank.map((pool) => pool.filter((row) => !isCount(row)))
const classic = ['deck', 'noodles', 'teeth', 'expedition', 'lake-size']
const wide = new Set(['bio-016', 'wild-001'])
const rose = new Set(['昔話', '童話', '本の記憶', 'ことば', 'ことばの勘違い', '名前の由来', 'お菓子'])
const red = new Set(['食べ物', 'スポーツ', 'ヒット曲', '歌の記憶', 'テレビ', '音楽', '遊び', '漢字と読み'])
const blue = new Set(['乗り物', '世界', '英語', '地理', '先に登場', 'からだ', '画面の記憶', '映画', 'どっちが上'])

// Only break at natural Japanese phrase boundaries. The unbroken text is
// still used in results, for matching pictures and by assistive technology.
const lines = new Map(
  [
    'お世話になって|おります',
    '東京|ディズニーランド',
    '初代|ファミコン',
    'あべの|ハルカス',
    '横浜|ランドマーク',
    '陸上トラック|１周',
    '仁徳天皇陵の|全長',
    '東京駅の|赤レンガ',
    '東京タワーの|高さ',
    '口に移して|飲む',
    '鼻から直接|飲む',
    '生の|パイン入り',
    '缶詰の|パイン入り',
    '遠慮が|いらない',
    '油断が|できない',
    '天井から|つる',
    '４本の柱で|支える',
    'ハンマーで|打つ',
    'つめで|はじく',
    '１つ|開いている',
    '全部|閉じている',
    '白を表す|英語',
    'えりの|Ｙ字形',
    '相手を|甘やかす',
  ].map((text) => [text.replace('|', ''), text.split('|')]),
)
export function answerLines(text) {
  return lines.get(text) || [text]
}
function imageFor(picture, label) {
  const file = typeof picture === 'string' ? picture : picture[label]
  return './answers/' + file + (file.endsWith('.svg') ? '' : '.webp')
}

function historyIndex(recent) {
  return new Map(recent.map((id, index) => [id, index]))
}

function introductions(pool, recent) {
  const openers = pool.filter((q) => featured.has(q.id))
  if (openers.length && openers.every((q) => !recent.has(q.id))) return openers
  const next = pool.find((q) => classic.includes(q.id))
  if (next && !recent.has(next.id)) return [next]
}

// Only preload pairs about to be shown. Keep decoded images across retries.
const pictures = new Map()
export function warmAnswers(pool, recent = []) {
  const row = introductions(pool, historyIndex(recent))?.[0]
  if (!row || !(photos[row.id] || illustrations[row.id]) || typeof Image === 'undefined') return
  for (const label of [row.correct, row.wrong]) {
    const src = imageFor(photos[row.id] || illustrations[row.id], label)
    if (pictures.has(src)) continue
    const img = new Image()
    pictures.set(src, img)
    img.onerror = () => pictures.delete(src)
    img.src = src
  }
}

function available(pool, recent, debut) {
  const first = debut && introductions(pool, recent)
  if (first) return first
  const fresh = pool.filter((q) => !recent.has(q.id))
  if (fresh.length) return fresh
  // Once every question has appeared, draw from the least recent quarter.
  return [...pool]
    .sort((a, b) => recent.get(a.id) - recent.get(b.id))
    .slice(0, Math.max(1, Math.floor(pool.length / 4)))
}

function artFor(id, images) {
  if (!images) return 'text'
  if (id === 'greeting') return 'caption'
  if (wide.has(id)) return 'wide'
  if (id === 'biwa' || id === 'deck' || images[0].includes('/pic-')) return 'photo'
  return images[0].endsWith('.svg') ? 'diagram' : 'photo'
}

function inkFor(q, images) {
  if (images) return q.id === 'noodles' ? 'vermilion' : ''
  if (rose.has(q.category)) return 'rose'
  if (red.has(q.category)) return 'vermilion'
  if (blue.has(q.category)) return 'blue'
  return ''
}

function draw(candidates, random, withPhoto = true) {
  const q = candidates[Math.floor(random() * candidates.length)]
  const right = random() < 0.5 ? -1 : 1
  const options = right === 1 ? [q.wrong, q.correct] : [q.correct, q.wrong]
  const picture = (withPhoto && photos[q.id]) || illustrations[q.id]
  const images = picture && options.map((label) => imageFor(picture, label))
  return { ...q, right, options, images, art: artFor(q.id, images), tone: inkFor(q, images) }
}

// Different questions about the same thing can spoil one another, including
// text-only questions. Match recurring subjects once when building the bank.
const subjects = new Map()
const recurring = new RegExp(
  [
    'トランプ|花札|オセロ|将棋|サイコロ|ボウリング|リカちゃん|ファミコン|ウォークマン|たまごっち',
    '琵琶湖|大仏|エッフェル塔|東京タワー|東京駅|東京ドーム|富士山|太陽の塔|スカイツリー',
    'セブン|ローソン|スタバ|スターバックス|マクドナルド|マック|モスバーガー|コメダ|ユニクロ',
    'パンダ|キリン|クジラ|コアラのマーチ|コアラ|バナナ|ダチョウ|アジアゾウ|カメレオン',
    '赤ずきん|ブレーメン|シンデレラ|かぐや姫|サザエさん|ジブリ|ディズニー|ゴジラ|紅白歌合戦',
    'Ａｄｏ|ＹＯＡＳＯＢＩ|米津玄師|スピッツ|さくらんぼ|だんご３兄弟|いきものがかり',
    'オトノケ|怪獣の花唄|うっせぇわ|新宝島|ケセラセラ|アナ雪|乃木坂|ＨＡＮＡ|ａｉｋｏ|ベイビー',
    'フリクション|ＭＯＮＯ|消しゴム|ケロリン|一万円札|二千円札|５円玉|５０円玉|色鉛筆',
    'チキンラーメン|カップヌードル|缶ビール|ポッキー|じゃがりこ|カルピス|きのこの山|たけのこの里',
    'チロルチョコ|ガリガリ君|カレーパン|ビスコ|カルビー|たいやき|キユーピー|ペットボトル|ヤクルト',
  ].join('|'),
  'g',
)
const aliases = new Map([
  ['スタバ', 'スターバックス'],
  ['マック', 'マクドナルド'],
])
for (const row of byId.values()) {
  const tags = [row.q, row.correct, row.wrong].flatMap((s) => s.match(recurring) || [])
  const art = photos[row.id]
  if (art) tags.push(...(typeof art === 'string' ? [art] : Object.values(art)))
  subjects.set(row.id, [...new Set(tags.map((tag) => aliases.get(tag) || tag))])
}

function withoutOverlap(rows, used) {
  const fresh = rows.filter((row) => !subjects.get(row.id)?.some((tag) => used.has(tag)))
  return fresh.length ? fresh : rows
}

function lastSubjects(recent) {
  return new Set(recent.slice(-10).flatMap((id) => subjects.get(id) || []))
}

export function choose(pool, recent = [], random = Math.random, debut = true) {
  const rows = available(pool, historyIndex(recent), debut)
  return draw(rows.length > 1 ? withoutOverlap(rows, lastSubjects(recent)) : rows, random)
}

const themeGroups = new Map()
for (const [group, list] of [
  ['ことば', ['漢字', '四字熟語', '外来語', '英語', 'ことばの勘違い', '漢字と読み', '名前の由来', 'あの名前']],
  ['旅', ['地理', '世界', '探検', '日本の旅', '世界の旅', '建物']],
  ['生き物', ['動物']],
  ['自然', ['自然のふしぎ', '植物']],
  ['遊び', ['おもちゃ', 'あのゲーム']],
  ['食べ物', ['お菓子', '飲み物']],
  ['物語', ['童話', '昔話', '本の記憶']],
  ['歴史', ['時代くらべ', '先に登場', 'あの時代']],
  ['芸術', ['美術', '音楽', '歌の記憶', 'ヒット曲']],
  ['テレビ', ['映画']],
  ['スポーツ', ['五輪']],
  ['暮らし', ['身近なもの', '身近なしくみ', '文房具', '学校', '誕生秘話', '見た目の記憶']],
]) {
  for (const category of list) themeGroups.set(category, group)
}
function theme(q) {
  return themeGroups.get(q.category) || q.category
}

// Reserve at most one slot for a song count. Spread them across the
// first cycle, then pace repeats by the number of questions actually seen.
// A returner may have exhausted every old card, leaving only songs unseen.
function planTopics(recent, random) {
  const choices = bank.map((pool, stage) => {
    const intro = introductions(pool, recent)
    const rows = intro || available(pool, recent, false)
    return { stage, intro, rows, songs: rows.filter(isCount) }
  })
  let pick = choices.find((leg) => leg.intro && leg.songs.length)
  if (!pick) {
    let since = 0, heard = 0
    for (const id of recent.keys()) {
      if (counts.has(id)) {
        heard++
        since = 0
      } else since++
    }
    const due = recent.size * counts.size >= heard * byId.size
    if (since >= 2 * bank.length && (due || since >= 4 * bank.length)) {
      // A completely played leg can offer more repeats than another
      // leg has unheard songs. Finish the latter before replaying any.
      const fresh = choices.filter((leg) => leg.songs.some((q) => !recent.has(q.id)))
      const slots = fresh.length ? fresh : choices
      const most = Math.max(...slots.map((leg) => leg.songs.length))
      const ready = slots.filter((leg) => leg.songs.length === most)
      if (most) pick = ready[Math.floor(random() * ready.length)]
    }
  }
  return choices.map((leg) => {
    const cards = leg === pick ? leg.songs : leg.rows.filter((q) => !isCount(q))
    // The remaining photo budget must include the songs saved for later.
    return {
      rows: cards.length ? cards : available(ordinary[leg.stage], recent, false),
      share: leg.rows.filter((q) => photos[q.id]).length / leg.rows.length,
    }
  })
}

// Plan the five slots before shuffling the choices. Counting actual WebP
// subjects here keeps diagram cards from displacing a photo. Drawing more
// often from the fullest pools spreads the photos across a complete cycle.
function planCards(recent, random) {
  const legs = planTopics(recent, random).map(({ rows, share }, stage) => {
    const photo = rows.filter((q) => photos[q.id])
    const plain = rows.filter((q) => !photos[q.id])
    // Keep fixed introductions at the ends. A little variation between
    // mixed pools keeps the same three legs from always getting a photo.
    let priority
    if (!plain.length) priority = featured.has(rows[0].id) ? 3 : 2
    else if (!photo.length) {
      const reserved = rows.length === 1 && featured.has(rows[0].id)
      priority = random() - (reserved ? 4 : rows.length === 1 ? 3 : 2)
    } else priority = photo.length / rows.length + (random() - 0.5) * 0.3
    return { stage, rows, photo, plain, share, priority }
  })
  // Deal one of any competing subjects or labels while alternatives exist.
  // Otherwise the final two cards in different legs can force the same
  // picture onto the last trip, even if the full bank was well balanced.
  const owners = new Map()
  const shared = new Set()
  for (const leg of legs) {
    if (leg.rows.length > 8) continue
    for (const row of leg.rows) {
      for (const key of [...subjects.get(row.id), row.correct, row.wrong]) {
        if (owners.has(key) && owners.get(key) !== leg.stage) shared.add(key)
        owners.set(key, leg.stage)
      }
    }
  }
  const expected = legs.reduce((n, leg) => n + leg.share, 0)
  const count = Math.min(4, Math.max(3, Math.floor(expected + random())))
  return legs
    .sort((a, b) => b.priority - a.priority)
    .map(({ stage, rows, photo, plain }, index) => {
      const withPhoto = index < count
      // A migrated or heavily practised history may leave only one type.
      // Photo cards all work as text or diagrams too. In the opposite case,
      // take the oldest eligible subject only when three can't be dealt.
      let choices = withPhoto ? photo : plain
      if (!choices.length) {
        const pool = ordinary[stage].filter((q) => photos[q.id])
        choices = withPhoto ? available(pool, recent, false) : rows
      }
      return { stage, rows: choices, withPhoto, shared }
    })
}

export function deal(recent = [], random = Math.random) {
  const deck = []
  const issued = historyIndex(recent)
  const previous = lastSubjects(recent)
  const current = new Set()
  const themes = new Set(),
    labels = new Set(),
    artwork = new Set()
  // Carry the fractional chance forward so comparisons and shared
  // subjects both get slots, without exhausting the rarer type first.
  let pairOffset = random()
  // Reserve first visits before constrained replays (e.g. two lake cards).
  const rank = ({ rows }) => (rows.every((q) => featured.has(q.id)) ? 0 : rows.length)
  for (const { stage, rows, withPhoto, shared } of planCards(issued, random).sort((a, b) => rank(a) - rank(b))) {
    function distinct(q) {
      if (labels.has(q.correct) || labels.has(q.wrong)) return false
      const picture = (withPhoto && photos[q.id]) || illustrations[q.id]
      return !picture || [q.correct, q.wrong].every((label) => !artwork.has(imageFor(picture, label)))
    }
    let unused = rows.filter(distinct)
    if (!unused.length && rows.length === 1)
      unused = available(ordinary[stage], issued, false).filter(
        (q) => !!photos[q.id] === withPhoto && distinct(q),
      )
    const independent = withoutOverlap(unused, current)
    const competing = shared.size
      ? independent.filter((q) => [...subjects.get(q.id), q.correct, q.wrong].some((key) => shared.has(key)))
      : []
    const eligible = competing.length ? competing : independent
    const different = eligible.filter((q) => !themes.has(theme(q)))
    const unique = different.length ? different : eligible
    let candidates = withoutOverlap(unique.length ? unique : rows, previous)
    if (withPhoto) {
      const comparisons = candidates.filter((q) => typeof photos[q.id] === 'object')
      pairOffset += comparisons.length / candidates.length
      candidates = pairOffset >= 1 ? comparisons : candidates.filter((q) => typeof photos[q.id] === 'string')
      pairOffset %= 1
    }
    const q = draw(candidates, random, withPhoto)
    for (const tag of subjects.get(q.id)) current.add(tag)
    themes.add(theme(q))
    for (const label of q.options) labels.add(label)
    if (q.images) for (const file of q.images) artwork.add(file)
    deck[stage] = q
  }
  return deck
}

// Track only issued questions, including single-leg practice. IDs are moved
// to the end on replay, so the history stays bounded even on long-lived saves.
export function remember(recent = [], id) {
  // Keep the order of the latest play, dropping retired IDs from older saves.
  const unique = new Set(byId.has(id) ? [id] : [])
  for (let i = recent.length - 1; i >= 0; i--) {
    if (byId.has(recent[i])) unique.add(recent[i])
  }
  return [...unique].reverse()
}
