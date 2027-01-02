import { questions } from './questions.mjs'
import { triples } from './triples.mjs'
import { lanes } from './choices.mjs'

// The correct answer is first in the source. Indexing the art by name
// lets us shuffle every card, including both distractors on a three-way fork.
const byId = new Map()
const photos = Object.create(null)
const illustrations = Object.create(null)
const labelsOf = (row) => (row.other ? [row.correct, row.wrong, row.other] : [row.correct, row.wrong])
function buildBank(source) {
  const pools = Array.from({ length: 5 }, () => [])
  for (const [stage, id, category, image, q, ...answers] of source) {
    const note = answers.pop()
    const [correct, wrong, other] = answers
    const row = { id, category, q, correct, wrong, note }
    if (other) row.other = other
    pools[stage - 1].push(row)
    byId.set(id, row)
    if (!image) continue
    const files = image.split('/')
    const art = files[0].endsWith('.svg') ? illustrations : photos
    art[id] = files.length > 1 ? Object.fromEntries(answers.map((label, i) => [label, files[i]])) : image
  }
  return pools
}
export const bank = buildBank(questions)
export const tripleBank = buildBank(triples)

// A first visit samples a familiar face, a playful fact and three closer
// calls. Unseen alternatives rejoin the normal shuffle on subsequent visits.
const featured = new Set([
  'day-popcorn',
  'day-race',
  'arms',
  'pet-018',
  'bio-048',
  'desk-015',
  'encore-dry',
  'encore-usse',
  'deck',
  'shop-001',
  'bio-016',
  'close-001',
  'tri-pouch',
  'tri-princess',
  'tri-wool',
  'tri-rockpaper',
  'tri-tail',
  'tri-giveup',
  'tri-ghost',
  'tri-bean',
  'tri-reversi',
  'tri-dates',
  'tri-glue',
  'tri-towerball',
  'tri-goldleaf',
  'tri-pitch',
])
const isCount = (q) => /^(?:encore-|tri-encore-|song-0(?:03|05|15)$)/.test(q.id)
function topics(pools) {
  const rows = pools.flat()
  return {
    pools,
    size: rows.length,
    counts: new Set(rows.filter(isCount).map((q) => q.id)),
    ordinary: pools.map((pool) => pool.filter((q) => !isCount(q))),
  }
}
const modes = [topics(bank), topics(tripleBank)]
const wide = new Set(['bio-016', 'wild-001'])
const rose = new Set(['昔話', '童話', '本の記憶', 'ことば', 'ことばの勘違い', '名前の由来', 'お菓子'])
const red = new Set(['食べ物', 'スポーツ', 'ヒット曲', '歌の記憶', 'テレビ', '音楽', '遊び', '漢字と読み'])
const blue = new Set([
  '乗り物',
  '世界',
  '英語',
  '地理',
  '先に登場',
  'からだ',
  '画面の記憶',
  '映画',
  'どっちが上',
])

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
// On three smaller cards a word like エッフェル塔 is easier to read on one
// line. Give longer phrases a stable break even on browsers without a
// Japanese dictionary. Keep the legacy two-card captions untouched.
const threeLines = new Map(
  [
    'バレー|ボール',
    'スノー|ボード',
    '時計の|文字盤',
    '身長の|目盛り',
    'くつの|サイズ',
    'シート|ベルト',
    '立って|おじぎ',
    '岩に|かみつく',
    '各駅に|停まる',
    '各自で|止める',
    'つけまつ毛|つき',
    '持ち主の|指紋',
    '並んだ|ポテト',
    '社長の|まゆ毛',
    'ひとりっ子|丼',
    '空の|パイロット',
    '自分の|チーム',
    'ライン|ダンス',
    '１０本に|１本',
    '３０本に|１本',
    'レッサー|パンダ',
    '前後の|入れ替え',
    'ゴール|キック',
    'スカイ|ツリー',
    '給油口の|位置',
    '残量の|減る向き',
    '炭酸ガスの|圧力',
    '油断|できない',
    '忘れ|られない',
    'あとで|答える',
    '字がよく|消える',
    '平等院|鳳凰堂',
    'コーヒー|ポット',
    '箱を|開ける音',
    '紙を|とじる音',
    'くじで|決める',
    'とがった|ほう',
    '真ん中の|横腹',
    '冬毛に|変わる',
    'おなかの|皮膚',
    '８の字|ダンス',
    '足踏み|リレー',
    '皮ごとの|レモン',
    '茎の上に|のる',
    '枝から|下がる',
    'ヒレの|付け根',
    '光を|反射する',
    '得点|取り消し',
    'バスケ|７号球',
    'サッカー|５号球',
    'バレー|５号球',
    '古い|携帯電話',
    '使用済み|切符',
    'エベレスト|登頂',
    'ストップ|ウォッチ',
    'カセット|テープ',
    '結論が|出そう',
    'けんかに|なった',
    '晩秋から|初冬',
    '小説の|ヒロイン',
    'お菓子|職人の姓',
    'テニス|ボール',
    'ゴルフ|ボール',
    'カーリング|の石',
    'ボウリング|の球',
    '壊れた|足かせ',
    '手をつなぐ|２人',
    '楽器を|弾く人',
    '線路の|真ん中',
    '舞い上がり|防止',
    '移動式の|風呂',
    '湯を|届ける船',
    '湯たんぽ|売り',
    '約半分に|減少',
    '約２倍に|増加',
    'ほぼ|変化なし',
    '巣の|屋根作り',
    '手のひらの|筋肉',
    '朝露の|冷たさ',
    '羊肉の|スープ',
    '羊乳の|プリン',
    '羊の形の|パン',
    'カップ|ヌードル',
    '英語の|つかむ',
    '木の|削りくず',
    '投手板〜|本塁',
    '反則線〜|１番ピン',
    '６人制|バレーの縦',
    '壁に|固定する',
    '役が|軽すぎる',
    '役が|重すぎる',
    '配役が|足りない',
    '本質を|見抜く',
    '疑って|かかる',
    '大げさに|見る',
    '前例の|ないこと',
    '型破りな|性格',
    '荒っぽい|言動',
    '一番の|聞かせ所',
    '左の|手のひら',
    '田んぼの|肥料',
    '牛乳瓶の|ふた',
    '決まって|いない',
    '夏の|ロンドン',
    '冬の|シャモニー',
  ].map((text) => [text.replace('|', ''), text.split('|')]),
)
export function tripleLines(text) {
  return threeLines.get(text) || answerLines(text)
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
}

// Only preload the opening subject. Keep decoded images across retries.
const pictures = new Map()
export function warmAnswers(pool, recent = []) {
  const row = introductions(pool, historyIndex(recent))?.[0]
  if (!row || !(photos[row.id] || illustrations[row.id]) || typeof Image === 'undefined') return
  for (const label of labelsOf(row)) {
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
  const options = labelsOf(q)
  const index = Math.floor(random() * options.length)
  const right = lanes(options.length === 3)[index]
  // Choose a lane uniformly, then independently permute the incorrect cards.
  options.shift()
  if (options.length === 2 && random() < 0.5) options.reverse()
  options.splice(index, 0, q.correct)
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
  const tags = [row.q, ...labelsOf(row)].flatMap((s) => s.match(recurring) || [])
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
  [
    'ことば',
    ['漢字', '四字熟語', '外来語', '英語', 'ことばの勘違い', '漢字と読み', '名前の由来', 'あの名前'],
  ],
  ['旅', ['地理', '世界', '探検', '日本の旅', '世界の旅', '建物', 'お出かけ']],
  ['生き物', ['動物', '海の生き物']],
  ['季節', ['年中行事']],
  ['自然', ['自然のふしぎ', '植物']],
  ['遊び', ['おもちゃ', 'あのゲーム']],
  ['食べ物', ['お菓子', '飲み物']],
  ['物語', ['童話', '昔話', '本の記憶']],
  ['歴史', ['時代くらべ', '先に登場', 'あの時代']],
  ['芸術', ['美術', '音楽', '歌の記憶', 'ヒット曲']],
  ['テレビ', ['映画']],
  ['スポーツ', ['五輪']],
  ['暮らし', ['身近なもの', '身近な道具', '身近なしくみ', '文房具', '学校', '誕生秘話', '見た目の記憶']],
]) {
  for (const category of list) themeGroups.set(category, group)
}
function theme(q) {
  return themeGroups.get(q.category) || q.category
}

// Reserve at most one slot for a song count. Spread them across the
// first cycle, then pace repeats by the number of questions actually seen.
// A returner may have exhausted every old card, leaving only songs unseen.
function planTopics({ pools, counts, size, ordinary }, recent, random) {
  const choices = pools.map((pool, stage) => {
    const intro = introductions(pool, recent)
    const rows = intro || available(pool, recent, false)
    return { stage, intro, rows, songs: rows.filter(isCount) }
  })
  const debut = choices.find((leg) => leg.intro && leg.songs.length)
  let pick = debut && random() < debut.songs.length / debut.rows.length ? debut : null
  if (!debut && counts.size) {
    let since = 0,
      heard = 0
    for (const id of recent.keys()) {
      if (counts.has(id)) {
        heard++
        since = 0
      } else since++
    }
    const due = recent.size * counts.size >= heard * size
    if (since >= 2 * pools.length && (due || since >= 6 * pools.length)) {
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
function planCards(mode, recent, random) {
  const { ordinary } = mode
  const legs = planTopics(mode, recent, random).map(({ rows, share }, stage) => {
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
      for (const key of [...subjects.get(row.id), ...labelsOf(row)]) {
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

export function deal(recent = [], random = Math.random, triple = false) {
  const mode = modes[Number(triple)]
  const { ordinary } = mode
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
  for (const { stage, rows, withPhoto, shared } of planCards(mode, issued, random).sort(
    (a, b) => rank(a) - rank(b),
  )) {
    function distinct(q) {
      if (labelsOf(q).some((x) => labels.has(x))) return false
      const picture = (withPhoto && photos[q.id]) || illustrations[q.id]
      return !picture || labelsOf(q).every((label) => !artwork.has(imageFor(picture, label)))
    }
    let unused = rows.filter(distinct)
    if (!unused.length) {
      // The last unseen text card can share a label with the only photo
      // left in another stage. Try an unseen photo as text before replaying
      // an old card. Filter collisions before checking which IDs are fresh.
      const alternatives = ordinary[stage].filter((q) => (!withPhoto || photos[q.id]) && distinct(q))
      unused = available(alternatives, issued, false)
    }
    const independent = withoutOverlap(unused, current)
    const competing = shared.size
      ? independent.filter((q) => [...subjects.get(q.id), ...labelsOf(q)].some((key) => shared.has(key)))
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
