import { additions } from './questions.mjs'

// One pool per leg of the journey. IDs stay stable when a row is moved.
const item = (id, category, q, correct, wrong, note) => ({ id, category, q, correct, wrong, note })

// Each pair is keyed by the answer text. Order is assigned only after the draw.
const illustrations = {
  'cu-first-flight': { 飛行機: 'pic-airplane.svg', 飛行船: 'pic-airship.svg' },
  'sc-soda': { 冷えたもの: 'pic-cold-soda.svg', ぬるいもの: 'pic-mild-soda.svg' },
  'wd-flip': { 裏向き: 'pic-map-back.svg', 表向き: 'pic-map-front.svg' },
  'wd-spread': { '２ページ': 'pic-book-open.svg', '１ページ': 'pic-book-one.svg' },
  'cu-bowling': { ストライク: 'pic-strike.svg', スペア: 'pic-spare.svg' },
  'sc-salt-ice': { 温度が下がる: 'pic-down.svg', 温度が上がる: 'pic-up.svg' },
  hawaii: { 日曜の午後１時: 'pic-sunday.svg', 月曜の午後１時: 'pic-monday.svg' },
  'sc-cone': { かさが閉じる: 'pic-cone-shut.svg', かさが開く: 'pic-cone-open.svg' },
  milk: { 牛乳: 'pic-milk.svg', '果汁１００％': 'pic-juice.svg' },
  'sc-summit': { '１００℃より低い': 'pic-down.svg', '１００℃より高い': 'pic-up.svg' },
  'sc-drop': { 下側: 'pic-drop-base.svg', 上側: 'pic-drop-top.svg' },
  'sc-lunar-drift': { 長くなる: 'pic-drift-out.svg', 短くなる: 'pic-drift-in.svg' },
  'wd-book': { とじ目の側: 'pic-spine.svg', めくる側: 'pic-edge.svg' },
  'sc-water': { '４℃の水': 'pic-four-degrees.svg', '０℃の水': 'pic-zero-degrees.svg' },
  'cu-court-games': { バスケットボール: 'pic-basketball.svg', バレーボール: 'pic-volleyball.svg' },
  'cu-red-white': { '１月３日': 'pic-jan-3.svg', '１２月３１日': 'pic-dec-31.svg' },
  'wd-bag': { ランドセル: 'pic-satchel.svg', リュックサック: 'pic-rucksack.svg' },
  deck: { トランプ: 'playing-cards.svg', 花札: 'hanafuda.svg' },
  lights: { 赤: 'red.svg', 青: 'blue.svg' },
  'sc-mars-dusk': { 青: 'blue.svg', 赤: 'red.svg' },
  'sc-stars': { 青い星: 'blue.svg', 赤い星: 'red.svg' },
  panda: { 白: 'white.svg', 黒: 'black.svg' },
  'sc-polar-bear': { 黒: 'black.svg', 白: 'white.svg' },
  'cu-sun-tower': { 黒色: 'black.svg', 金色: 'gold.svg' },
  'cu-bullseye': { 黄色: 'yellow.svg', 赤色: 'red.svg' },
  'cu-makeup': { 赤色: 'red.svg', あい色: 'indigo.svg' },
  'cu-send-off': { レッドカード: 'red-card.svg', イエローカード: 'yellow-card.svg' },
  'cu-triangle': { '１つ開いている': 'triangle-open.svg', 全部閉じている: 'triangle-shut.svg' },
  'cu-home-plate': { 五角形: 'plate-5.svg', 四角形: 'plate-4.svg' },
  'cu-go-stones': { 黒石: 'stone-black.svg', 白石: 'stone-white.svg' },
  'cu-silver': { 銀メダル: 'medal-silver.svg', 金メダル: 'medal-gold.svg' },
  'coin-weight': { '５０円玉': 'yen-50.svg', '５円玉': 'yen-5.svg' },
  'wd-corner': { 三角形と四角形: 'cut-top.svg', 三角形が２つ: 'cut-two.svg' },
  'wd-folds': { '７本': 'fold-7.svg', '８本': 'fold-8.svg' },
  'sc-magnet': { 鉄のくぎ: 'iron-nail.svg', 銅のくぎ: 'copper-nail.svg' },
  'sc-solar-eclipse': { 日食: 'solar-eclipse.svg', 月食: 'lunar-eclipse.svg' },
  'sc-pepper': { 白こしょう: 'pepper-white.svg', 黒こしょう: 'pepper-black.svg' },
  'sc-oil': { サラダ油: 'top-oil.svg', 水: 'top-water.svg' },
  'sc-jupiter': { 木星: 'jupiter.svg', 地球: 'earth.svg' },
  'sc-sun-size': { 太陽: 'sun.svg', 地球: 'earth.svg' },
  die: { '１': 'die-1.svg', '２': 'die-2.svg' },
  'two-dice': { '６': 'dice-6.svg', '９': 'dice-9.svg' },
  'stars-flag': { オーストラリア: 'australia.svg', ニュージーランド: 'new-zealand.svg' },
  biwa: { 琵琶湖: 'biwa.svg', 陸地: 'fields.svg' },
}

// Keys name a question's subject or the two objects being compared.
// A shared subject keeps the photos neutral for answers such as numbers.
const photos = {
  river: { 信濃川: 'shinano', 利根川: 'tone' },
  patrol: { パトカー: 'patrol', 白バイ: 'police-bike' },
  agari: { お茶: 'green-tea', しょうゆ: 'soy' },
  arms: { スルメイカ: 'squid', マダコ: 'octopus' },
  post: 'post',
  fuji: 'fuji',
  panda: 'panda',
  'sc-koala': { コアラ: 'koala', パンダ: 'panda' },
  'sc-popcorn': { トウモロコシ: 'corn', 大豆: 'soybeans' },
  'sc-pouch': 'kangaroo',
  'sc-sun-size': { 太陽: 'sun', 地球: 'earth' },
  'sc-trunk': 'elephant',
  'sc-chrysalis': { さなぎ: 'cocoon', 青虫: 'caterpillar' },
  'sc-rice': 'rice',
  'sc-moonlight': 'moon',
  'wd-curtain': { カーテン: 'curtain', カーペット: 'carpet' },
  'wd-sparks': 'fireworks',
  'cu-baton': { バトン: 'baton', たすき: 'sash' },
  'cu-snowboard': { スノーボード: 'snowboard', スキー: 'skis' },
  'cu-stocking': { くつ下: 'stocking', 手ぶくろ: 'gloves' },
  'cu-spooky': { ハロウィン: 'halloween', イースター: 'easter' },
  'cu-maracas': { マラカス: 'maracas', カスタネット: 'castanets' },
  'cu-melodica': { 鍵盤ハーモニカ: 'melodica', 電子ピアノ: 'keyboard' },
  'cu-easel': { パレット: 'palette', イーゼル: 'easel' },

  noodles: 'ramen',
  greeting: 'greeting',
  buns: 'burger',
  sunrise: { 東京: 'tokyo-wards', 大阪: 'osaka' },
  honshu: { 四国: 'shikoku', 北海道: 'hokkaido' },
  dollar: { カナダ: 'toronto', メキシコ: 'mexico' },
  nozomi: 'bullet-train',
  'mud-boat': { タヌキ: 'tanuki', ウサギ: 'rabbit' },
  'sc-spider': { クモ: 'spider', アリ: 'ant' },
  'sc-meringue': { 卵白: 'egg-white', 卵黄: 'yolk' },
  'sc-dolphin': 'dolphin',
  'sc-peanuts': 'peanuts',
  'sc-tadpole': 'tadpole',
  'sc-camel': 'camel',
  'sc-yeast': 'bread',
  'wd-ticket': 'ticket',
  'wd-pencils': 'pencils',
  'wd-hat': { 笠: 'kasa', 傘: 'umbrella' },
  'wd-piano': 'piano',
  'wd-lights': 'stage',
  'wd-gift': 'gift',
  'cu-bowling': 'bowling',
  'cu-voices': 'choir',
  'cu-august': { 山の日: 'alps', 海の日: 'ocean' },
  'cu-votive': { 絵馬: 'ema', おみくじ: 'fortune' },
  'cu-gate-pine': 'kadomatsu',
  'cu-tap': 'tap',

  whale: { シロナガスクジラ: 'blue-whale', アフリカゾウ: 'elephant' },
  teeth: { 豚: 'pig', 牛: 'cow' },
  sausage: 'frankfurter',
  milk: { 牛乳: 'milk', '果汁１００％': 'juice' },
  hawaii: 'beach',
  metro: { 地下鉄: 'subway', 新幹線: 'bullet-train' },
  'sc-broccoli': 'broccoli',
  'sc-polar-bear': 'polar-bear',
  'sc-jelly': { 生のパイン入り: 'pineapple', 缶詰のパイン入り: 'canned' },
  'sc-summit': 'everest',
  'sc-sound': { 海水の中: 'reef', 空気の中: 'sky' },
  'sc-tea': 'tea-field',
  'sc-workers': 'bee',
  'sc-banana': 'bananas',
  'wd-kara': 'microphone',
  'wd-shower': 'autumn-rain',
  'wd-drum': { 太鼓: 'taiko', 笛: 'flute-jp' },
  'wd-autumns': 'maple',
  'cu-bells': 'bell',
  'cu-photo-finish': 'stadium',
  'cu-yosakoi': { 鳴子: 'naruko', 扇子: 'fan' },
  'cu-songkran': 'songkran',
  'cu-lilies': 'lilies',
  'cu-piano-hammer': 'piano',
  'cu-tug': { 綱引き: 'tug', 玉入れ: 'beanbags' },

  expedition: { 南極点到達: 'south-pole', エベレスト登頂: 'everest' },
  'north-city': { ニューヨーク: 'new-york', 東京: 'tokyo-wards' },
  tower: { 東京タワー: 'tokyo-wards', エッフェル塔: 'eiffel' },
  udon: { 揚げ玉: 'tenkasu', 油揚げ: 'tofu' },
  emergency: { '１１９番': 'firetruck', '１１０番': 'patrol' },
  equator: { シンガポール: 'singapore', ジャカルタ: 'jakarta' },
  'seven-days': 'calendar',
  'sc-sugar': { 砂糖: 'sugar', 食塩: 'salt' },
  'sc-rhino': { サイの角: 'rhino', ゾウの牙: 'tusk' },
  'sc-jupiter': { 木星: 'jupiter', 地球: 'earth' },
  'sc-pepper': { 白こしょう: 'white-pepper', 黒こしょう: 'black-pepper' },
  'sc-egg-spin': { 生卵: 'egg', 固ゆで卵: 'boiled' },
  'sc-sweet': { イヌ: 'dog', ネコ: 'cat' },
  'sc-white-chocolate': 'chocolate',
  'wd-shirt': 'shirt',
  'wd-role': 'stage',
  'wd-spring': { 晩秋から初冬: 'maple', 晩冬から初春: 'sakura' },
  'wd-scope': 'kaleidoscope',
  'cu-corner': { コーナーキック: 'corner', スローイン: 'throw-in' },
  'cu-sumo-roof': 'sumo',
  'cu-puppets': 'bunraku',
  'cu-poplar': { 木の板: 'oak-panel', 布のキャンバス: 'canvas' },
  'cu-tuning': { オーボエ: 'oboe', バイオリン: 'violin' },
  'cu-basket': 'basketball',
  'cu-finale': 'orchestra',
  'cu-monuments': { 自由の女神: 'liberty', エッフェル塔: 'eiffel' },

  'lake-size': { 琵琶湖: 'lake-biwa', 東京２３区: 'tokyo-wards' },
  'island-count': { 宮古島: 'miyako', 石垣島: 'ishigaki' },
  austria: { オーストリア: 'vienna', 北海道: 'hokkaido' },
  roe: 'roe',
  cleopatra: { 初の月面着陸: 'moon-landing', 大ピラミッド完成: 'giza' },
  billion: 'clock',
  friday: 'calendar',
  'sc-fungi': 'shiitake',
  'sc-humidity': { 乾いた空気: 'desert', 湿った空気: 'mist' },
  'sc-vitamin': { 赤ピーマン: 'red-pepper', 皮つきレモン: 'lemon' },
  'sc-flamingo': 'flamingo',
  'sc-cricket': 'cricket',
  'sc-lightning': { 雷の通り道: 'lightning', 火山の溶岩: 'lava' },
  'sc-yolk': { 黄身: 'yolk', 白身: 'egg-white' },
  'wd-bag': { ランドセル: 'satchel', リュックサック: 'backpack' },
  'wd-reading': 'jubako',
  'wd-plug': { 同意: 'handshake', 差し込み口: 'socket' },
  'wd-pass': { 峠: 'pass', 峰: 'alps' },
  'wd-sewing': 'sewing',
  'wd-pole': 'boat',
  'wd-chips': { 木の削りくず: 'shavings', 舞台の幕: 'curtain' },
  'cu-silver': { 銀メダル: 'silver', 金メダル: 'gold' },
  'cu-hotline': 'tape',
  'cu-red-white': 'radio',
  'cu-lowest': 'piano',
  'cu-pavilion': { 銀閣: 'ginkaku', 金閣: 'kinkaku' },
  'cu-court-games': { バスケットボール: 'basketball', バレーボール: 'volleyball' },
}
const featured = ['deck', 'noodles', 'teeth', 'expedition', 'lake-size']
const classic = ['river', 'wild-001', 'whale', 'local-019', 'orbit-009']
const wide = new Set(['whale', 'local-019', 'wild-001'])
const rose = new Set([
  '昔話',
  'ことば',
  'ことば遊び',
  '慣用句',
  '行事',
  '季節',
  'ことばの勘違い',
  '名前の由来',
])
const red = new Set(['食べ物', 'スポーツ', '音楽', '漢字', '四字熟語', '遊び', '漢字と読み'])
const blue = new Set(['ひらめき', '算数', '乗り物', '世界', '英語', '地理', '時代くらべ', 'からだ'])

// Only break at natural Japanese phrase boundaries. The unbroken text is
// still used in results, for matching pictures and by assistive technology.
const lines = new Map(
  [
    'お世話になって|おります',
    '日曜の|午後１時',
    '月曜の|午後１時',
    '口に移して|飲む',
    '鼻から直接|飲む',
    '生の|パイン入り',
    '缶詰の|パイン入り',
    '１００℃|より低い',
    '１００℃|より高い',
    '借金の|分割返済',
    '計画の|取り消し',
    '遠慮が|いらない',
    '油断が|できない',
    '三角形と|四角形',
    '三角形が|２つ',
    '天井から|つる',
    '４本の柱で|支える',
    'ハンマーで|打つ',
    'つめで|はじく',
    '１つ|開いている',
    '全部|閉じている',
    '白を表す|英語',
    'えりの|Ｙ字形',
    '自分にも|返る',
    '相手を|甘やかす',
    '音読み→|訓読み',
    '訓読み→|音読み',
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

function firstQuestion(pool, recent) {
  // Let returning players see the new picture set without clearing their history.
  const opener = pool.find((q) => featured.includes(q.id))
  if (opener && !recent.has(opener.id)) return opener
  if (!pool.some((q) => q !== opener && recent.has(q.id))) {
    return pool.find((q) => classic.includes(q.id))
  }
  // Follow the first jungle question with the lake comparison on a replay.
  if (recent.has('whale') && !recent.has('biwa')) {
    return pool.find((row) => row.id === 'biwa')
  }
}

// Only preload pairs about to be shown. Keep decoded images across retries.
const pictures = new Map()
export function warmAnswers(pool, recent = []) {
  const row = firstQuestion(pool, historyIndex(recent))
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
  const first = debut && firstQuestion(pool, recent)
  if (first) return [first]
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
  if (/^orbit-00[1-9]$/.test(id)) return 'space'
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

export function choose(pool, recent = [], random = Math.random, debut = true) {
  return draw(available(pool, historyIndex(recent), debut), random)
}

function theme(q) {
  if (
    [
      '正しい表記',
      '四字熟語',
      '漢字',
      '国語',
      'ことば遊び',
      '外来語',
      '英語',
      'ことばの勘違い',
      '漢字と読み',
      '名前の由来',
    ].includes(q.category)
  )
    return 'ことば'
  if (['地理', '世界', '日本', '旅', '世界の旅'].includes(q.category)) return '地理'
  if (['動物', '生き物'].includes(q.category)) return '生き物'
  if (['自然のふしぎ', '天気', '自然'].includes(q.category)) return '自然'
  if (['歴史', '時代くらべ'].includes(q.category)) return '歴史'
  if (['美術', '音楽', '芸術'].includes(q.category)) return '芸術'
  if (q.category === '算数') return 'ひらめき'
  return q.category
}

// Plan the five slots before shuffling the choices. Counting actual WebP
// subjects here keeps diagram cards from displacing a photo. Drawing more
// often from the fullest pools spreads the photos across a complete cycle.
function planCards(recent, random) {
  const legs = bank.map((pool, stage) => {
    const rows = available(pool, recent, true)
    const photo = rows.filter((q) => photos[q.id])
    const plain = rows.filter((q) => !photos[q.id])
    const share = photo.length / rows.length
    // Keep fixed introductions at the ends. A little variation between
    // mixed pools keeps the same three legs from always getting a photo.
    let priority
    if (!plain.length) priority = featured.includes(rows[0].id) ? 3 : 2
    else if (!photo.length) priority = random() - (rows.length === 1 ? 3 : 2)
    else priority = share + (random() - 0.5) * 0.3
    return { stage, rows, photo, plain, share, priority }
  })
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
        const pool = bank[stage].filter((q) => photos[q.id])
        choices = withPhoto ? available(pool, recent, false) : rows
      }
      return { stage, rows: choices, withPhoto }
    })
}

export function deal(recent = [], random = Math.random) {
  const deck = []
  const issued = historyIndex(recent)
  // Avoid reusing a subject on the next trip, even for a different question.
  const lastPhotos = new Set(
    recent.slice(-10).flatMap((id) => {
      const pic = photos[id]
      return typeof pic === 'string' ? [pic] : Object.values(pic || {})
    }),
  )
  const themes = new Set(),
    labels = new Set(),
    artwork = new Set()
  // Carry the fractional chance forward so comparisons and shared
  // subjects both get slots, without exhausting the rarer type first.
  let pairOffset = random()
  // Reserve first visits before constrained replays (e.g. two lake cards).
  const rank = ({ rows }) => (rows.length === 1 && featured.includes(rows[0].id) ? 0 : rows.length)
  for (const { stage, rows, withPhoto } of planCards(issued, random).sort((a, b) => rank(a) - rank(b))) {
    function distinct(q) {
      if (labels.has(q.correct) || labels.has(q.wrong)) return false
      const picture = (withPhoto && photos[q.id]) || illustrations[q.id]
      return !picture || [q.correct, q.wrong].every((label) => !artwork.has(imageFor(picture, label)))
    }
    let unused = rows.filter(distinct)
    if (!unused.length && rows.length === 1)
      unused = available(bank[stage], issued, false).filter(
        (q) => !!photos[q.id] === withPhoto && distinct(q),
      )
    const different = unused.filter((q) => !themes.has(theme(q)))
    let candidates = different.length ? different : unused.length ? unused : rows
    if (withPhoto) {
      const unseen = candidates.filter((q) => {
        const pic = photos[q.id]
        return typeof pic === 'string'
          ? !lastPhotos.has(pic)
          : !Object.values(pic).some((k) => lastPhotos.has(k))
      })
      if (unseen.length) candidates = unseen
      const comparisons = candidates.filter((q) => typeof photos[q.id] === 'object')
      pairOffset += comparisons.length / candidates.length
      candidates = pairOffset >= 1 ? comparisons : candidates.filter((q) => typeof photos[q.id] === 'string')
      pairOffset %= 1
    }
    const q = draw(candidates, random, withPhoto)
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
  const unique = new Set([id])
  for (let i = recent.length - 1; i >= 0; i--) {
    if (ids.has(recent[i])) unique.add(recent[i])
  }
  return [...unique].reverse()
}

export const bank = [
  [
    item(
      'river',
      '地理',
      '日本で一番長い川は？',
      '信濃川',
      '利根川',
      '長野県では千曲川と呼ばれ、全長は３６７ｋｍ。流域面積は利根川が日本一です。',
    ),
    item(
      'deck',
      '遊び',
      '１組の枚数が多いのは？',
      'トランプ',
      '花札',
      '花札は１２か月×４枚で４８枚。トランプはジョーカーなしでも１３枚×４種類で５２枚です。',
    ),
    item(
      'ryugu',
      '昔話',
      '浦島太郎を竜宮城で迎えたのは？',
      'おとひめ',
      'おりひめ',
      '浦島太郎をもてなすのは乙姫。織姫は七夕に天の川で彦星と出会います。',
    ),
    item(
      'patrol',
      '乗り物',
      '２０２６年４月、大阪府警で多いのは？',
      'パトカー',
      '白バイ',
      '４月１日時点でミニパトを含むパトカーが４６５台。白バイは１２７台でした。',
    ),
    item(
      'agari',
      '食べ物',
      'すし屋で「あがり」といえば？',
      'お茶',
      'しょうゆ',
      '「あがり」はお茶のこと。しょうゆには「むらさき」という呼び名があります。',
    ),
    item(
      'arms',
      '生き物',
      'ふつう、腕の数が多いのは？',
      'スルメイカ',
      'マダコ',
      'スルメイカは獲物を捕まえる長い２本を合わせて１０本。マダコは８本です。',
    ),
    item(
      'lights',
      '暮らし',
      '日本の横型３色信号、一番右は？',
      '赤',
      '青',
      '正面から見ると左から青・黄・赤。縦型では一番上が赤です。',
    ),
    item(
      'post',
      '暮らし',
      '郵便番号、ハイフンの前は何桁？',
      '３桁',
      '４桁',
      '「１２３－４５６７」のように、先に３桁、後ろに４桁を書きます。',
    ),
    item(
      'fuji',
      '地理',
      '富士山があるのは静岡県と何県？',
      '山梨県',
      '長野県',
      '富士山は山梨・静岡の２県にまたがります。北側が山梨県で、南側が静岡県です。',
    ),
    item(
      'panda',
      '生き物',
      'ジャイアントパンダのしっぽは何色？',
      '白',
      '黒',
      '耳や目のまわりは黒。でも、お尻からしっぽまでは白い毛でつながっています。',
    ),
    item(
      'sc-koala',
      '動物',
      'ユーカリの葉が大好物なのは？',
      'コアラ',
      'パンダ',
      'コアラはユーカリの葉を選んで食べます。パンダの大好物は竹です。',
    ),
    item(
      'sc-popcorn',
      '食べ物',
      'ポップコーンに変身するのは？',
      'トウモロコシ',
      '大豆',
      '専用のトウモロコシを使います。粒の中で水蒸気がふくらみ、皮がポンとはじけます。',
    ),
    item(
      'sc-pouch',
      '動物',
      'カンガルーのお母さんの袋はどこ？',
      'おなか',
      '背中',
      '生まれたての赤ちゃんは、自分の力でお母さんのおなかの袋まで登ります。',
    ),
    item(
      'sc-sun-size',
      '宇宙',
      '実際に直径が大きいのは？',
      '太陽',
      '地球',
      '太陽の直径は、地球を横に約１０９個並べた長さです。',
    ),
    item(
      'sc-magnet',
      '科学',
      '磁石にピタッとくっつくのは？',
      '鉄のくぎ',
      '銅のくぎ',
      'どちらも電気を通す金属ですが、磁石にくっつくのは鉄のくぎです。',
    ),
    item(
      'sc-trunk',
      '動物',
      '鼻で水を吸ったゾウ、どう飲む？',
      '口に移して飲む',
      '鼻から直接飲む',
      'ゾウの長い鼻は水をくむ道具。鼻で吸い上げた水を、口に流しこんで飲みます。',
    ),
    item(
      'sc-chrysalis',
      '生き物',
      'モンシロチョウの成虫になる直前は？',
      'さなぎ',
      '青虫',
      'キャベツの葉を食べて育った青虫がさなぎになり、やがてチョウが出てきます。',
    ),
    item(
      'sc-oil',
      '科学',
      '水とサラダ油、上にくるのは？',
      'サラダ油',
      '水',
      '同じ体積なら、サラダ油のほうが水より軽いので上に浮かびます。',
    ),
    item(
      'sc-rice',
      '食べ物',
      '炊くとより強くねばるお米は？',
      'もち米',
      'うるち米',
      'もち米のでんぷんは、ほとんどがねばりを生むアミロペクチンです。',
    ),
    item(
      'sc-moonlight',
      '宇宙',
      '満月の光のもとはどっち？',
      '太陽の光',
      '月自身の光',
      '月は太陽の光をはね返しています。明るい面が丸く見えるのが満月です。',
    ),
    item(
      'wd-roof',
      '漢字',
      '「宝」の屋根の下にある字は？',
      '玉',
      '王',
      '右下の点が目印。「宝」から屋根を取ると「玉」が出てきます。',
    ),
    item(
      'wd-ending',
      'ことば遊び',
      'ふつうのしりとり、言うと負けるのは？',
      'しんかんせん',
      'しんごうき',
      '途中の「ん」は平気。最後が「ん」だと、そこでおしまいです。',
    ),
    item(
      'wd-curtain',
      '暮らし',
      '窓につるして使うのは？',
      'カーテン',
      'カーペット',
      '窓にかけるのがカーテン。床にしくのがカーペットです。',
    ),
    item(
      'wd-steps',
      'ひらめき',
      '３人で片足立ち。床に足は何本？',
      '３本',
      '６本',
      '１人につき片方の足だけ。３人なら１＋１＋１で３本です。',
    ),
    item(
      'wd-sparks',
      '漢字',
      '夜空に上がる「はなび」は？',
      '花火',
      '火花',
      '「花火」の字を入れ替えると「火花」。こちらは「ひばな」と読みます。',
    ),
    item(
      'wd-neck',
      'ことば',
      '待ち遠しいとき、長くするのは？',
      '首',
      '鼻',
      '「まだかな」と遠くをのぞくように、首を長くして待ちます。',
    ),
    item(
      'wd-circles',
      'ことば遊び',
      '「はは」に丸を１つずつ足すと？',
      'ぱぱ',
      'ばば',
      '「は」に小さな丸をつけると「ぱ」。点を２つなら「ば」です。',
    ),
    item(
      'wd-queue',
      'ひらめき',
      '乗り場で前から５番目。前に何人？',
      '４人',
      '５人',
      '１番目から４番目までの４人。自分も数えると５人です。',
    ),
    item(
      'wd-air',
      '漢字',
      '「寒い」の反対の「あつい」は？',
      '暑い',
      '熱い',
      '気温なら「暑い・寒い」。手でさわった物なら「熱い・冷たい」です。',
    ),
    item(
      'wd-backwards',
      'ことば遊び',
      '後ろから読んでも同じなのは？',
      'しんぶんし',
      'しんぶんや',
      '「ぶ」を中心に左右へ「ん、し」と並びます。こんな言葉を回文といいます。',
    ),
    item(
      'cu-send-off',
      'スポーツ',
      'サッカーで退場を示すカードは？',
      'レッドカード',
      'イエローカード',
      'イエローは警告。１試合で同じ選手に２枚出ると、レッドで退場です。',
    ),
    item(
      'cu-baton',
      'スポーツ',
      '陸上の４００ｍリレーで渡すのは？',
      'バトン',
      'たすき',
      'トラックのリレーではバトンを手に走ります。たすきをつなぐのは駅伝です。',
    ),
    item(
      'cu-snowboard',
      'スポーツ',
      '雪の上で１枚の板に横乗りするのは？',
      'スノーボード',
      'スキー',
      '両足を同じ板に固定して、ストックを持たずに雪の斜面を滑ります。',
    ),
    item(
      'cu-funny-face',
      '文化',
      '目かくしで目や鼻を並べる遊びは？',
      '福笑い',
      'にらめっこ',
      'お正月の遊びです。目かくしを外して、できあがったおかしな顔を見て笑います。',
    ),
    item(
      'cu-stocking',
      '文化',
      'サンタを待つ夜、だんろにつるすのは？',
      'くつ下',
      '手ぶくろ',
      'アメリカでは、サンタがくつ下の中にプレゼントを入れてくれるといわれます。',
    ),
    item(
      'cu-spooky',
      '文化',
      '１０月、おばけの仮装をする行事は？',
      'ハロウィン',
      'イースター',
      '１０月３１日。昔はこわい姿に変身して、悪い霊を追い払おうとしました。',
    ),
    item(
      'cu-maracas',
      '音楽',
      '振ると中の粒がシャカシャカ鳴るのは？',
      'マラカス',
      'カスタネット',
      'マラカスにはビーズ入りのものも。カスタネットは２枚の板を打ち合わせます。',
    ),
    item(
      'cu-melodica',
      '音楽',
      '息を吹きこみながら鍵盤を弾くのは？',
      '鍵盤ハーモニカ',
      '電子ピアノ',
      '鍵盤を押すと息の通り道が開き、中の「リード」という板がふるえて鳴ります。',
    ),
    item(
      'cu-easel',
      '美術',
      '絵の具を並べて色を混ぜる道具は？',
      'パレット',
      'イーゼル',
      'パレットで色を作ります。イーゼルは絵を描くキャンバスを立てる台です。',
    ),
    item(
      'cu-first-flight',
      '歴史',
      'ライト兄弟が空に飛ばした乗り物は？',
      '飛行機',
      '飛行船',
      '１９０３年、最初の飛行はわずか１２秒。その日のうちに５９秒まで伸びました。',
    ),
  ],
  [
    item(
      'kana-spelling',
      '正しい表記',
      '「続く」を現代仮名遣いで書くと？',
      'つづく',
      'つずく',
      '「つ」が続いて後ろが濁るため、同じ行の「づ」で書きます。',
    ),
    item(
      'noodles',
      '食べ物',
      '博多ラーメン、ふつう麺が硬いのは？',
      'はりがね',
      'ばりかた',
      '一般には、ばりかたよりも短くゆでるのが「はりがね」。硬さの呼び方や時間は店によって違います。',
    ),
    item(
      'greeting',
      'ことば',
      '取引先へのメール、書き出しの定番は？',
      'お世話になっております',
      'お世話様です',
      '社外へのメールには「お世話になっております」。「お世話様です」は少しくだけたお礼にも使います。',
    ),
    item(
      'buns',
      '食べ物',
      'ハンバーガーのパンの呼び名は？',
      'バンズ',
      'パティ',
      '上と下のパンがバンズ。その間に挟む、ひき肉などを焼いたものがパティです。',
    ),
    item(
      'sunrise',
      '地理',
      '２０２６年、初日の出が早かったのは？',
      '東京',
      '大阪',
      '国立天文台の計算では東京が朝６時５１分。大阪はその１４分後の７時５分です。',
    ),
    item(
      'honshu',
      '地理',
      '本州から橋を渡って行けるのは？',
      '四国',
      '北海道',
      '四国へは瀬戸大橋など３ルート。北海道と本州を鉄道でつなぐのは海底の青函トンネルです。',
    ),
    item(
      'dollar',
      '世界',
      'お金の単位に「ドル」がつく国は？',
      'カナダ',
      'メキシコ',
      'アメリカの北隣はカナダ・ドル。南隣で使われているのはメキシコ・ペソです。',
    ),
    item(
      'nozomi',
      '乗り物',
      '東海道新幹線「のぞみ」が止まるのは？',
      '品川駅',
      '横浜駅',
      '東京の次は品川。横浜市で止まるのは、横浜駅から離れた新横浜駅です。',
    ),
    item(
      'mud-boat',
      '昔話',
      '「かちかち山」で泥舟に乗るのは？',
      'タヌキ',
      'ウサギ',
      'ウサギは木の舟、タヌキは泥の舟。水に浮かべると泥の舟は崩れ始めます。',
    ),
    item(
      'die',
      '遊び',
      'ふつうのサイコロ、６の裏の目は？',
      '１',
      '２',
      '向かい合う面の合計は７。１と６、２と５、３と４がペアです。',
    ),
    item(
      'sc-spider',
      '生き物',
      '脚の数が多いのは？',
      'クモ',
      'アリ',
      'アリの足は６本、クモは８本。クモは昆虫の仲間には入りません。',
    ),
    item(
      'sc-meringue',
      '食べ物',
      'メレンゲに使うのは卵のどの部分？',
      '卵白',
      '卵黄',
      '卵白のたんぱく質が空気を包み、ふわふわの泡を保ちます。',
    ),
    item(
      'sc-dolphin',
      '動物',
      'イルカが呼吸に使うのは？',
      '肺',
      'えら',
      'イルカは哺乳類。頭のてっぺんにある鼻の穴を水面に出し、肺に空気を取りこみます。',
    ),
    item(
      'sc-peanuts',
      '自然',
      'ピーナッツの実が育つのは？',
      '土の中',
      '枝の先',
      '花がしぼむと、花のつけ根から細い柄が伸び、土にもぐった先に実ができます。',
    ),
    item(
      'sc-solar-eclipse',
      '宇宙',
      '月が太陽を隠すのはどっち？',
      '日食',
      '月食',
      '日食は月が太陽を隠す現象。月食では、月が地球の影に入ります。',
    ),
    item(
      'sc-tadpole',
      '生き物',
      'オタマジャクシ、先に出てくる足は？',
      '後ろ足',
      '前足',
      'しっぽのつけ根に小さな後ろ足が出て、そのあとに前足が出てきます。',
    ),
    item(
      'sc-soda',
      '科学',
      '同じサイダー、炭酸が抜けにくいのは？',
      '冷えたもの',
      'ぬるいもの',
      'サイダーの泡の正体は二酸化炭素。冷たい水ほどよく溶けて、抜けにくくなります。',
    ),
    item(
      'sc-camel',
      '動物',
      'ラクダのこぶにたまっているのは？',
      '脂肪',
      '水',
      'こぶにたくわえた脂肪は、食べ物が少ないときのエネルギー源です。',
    ),
    item(
      'sc-salt-ice',
      '科学',
      '０℃の氷水に塩を混ぜると？',
      '温度が下がる',
      '温度が上がる',
      '塩を混ぜると水が凍る温度が下がります。氷がとけてまわりの熱をうばい、０℃より下に。',
    ),
    item(
      'sc-yeast',
      '食べ物',
      'パン酵母が作る泡の中身は？',
      '二酸化炭素',
      '酸素',
      '酵母が糖を分解すると、二酸化炭素の泡ができてパン生地がふくらみます。',
    ),
    item(
      'wd-ticket',
      '漢字',
      '機械で切符を発行。「はっけん」は？',
      '発券',
      '発見',
      '切符を発行したら「発券」。落とした切符を見つけたら「発見」です。',
    ),
    item(
      'wd-friends',
      'ことば',
      '知り合いが多い人を何という？',
      '顔が広い',
      '顔が大きい',
      'あちこちに顔なじみがいる人。広いのは、つきあいの範囲です。',
    ),
    item(
      'wd-pencils',
      '算数',
      '鉛筆１ダース。１０本配ると残りは？',
      '２本',
      '０本',
      '１ダースは１２本。１０本配っても、まだ２本あります。',
    ),
    item(
      'wd-hat',
      '漢字',
      '頭にかぶる「かさ」は？',
      '笠',
      '傘',
      '頭にかぶるのが「笠」。手で持ってさすのは「傘」です。',
    ),
    item(
      'wd-flip',
      'ひらめき',
      '表向きの地図を３回裏返すと？',
      '裏向き',
      '表向き',
      '１回で裏、２回で表。もう１回ひっくり返すので裏向きです。',
    ),
    item(
      'wd-piano',
      '漢字',
      'ピアノを演奏する「ひく」は？',
      '弾く',
      '引く',
      'ピアノやギターを鳴らすなら「弾く」。辞書や線なら「引く」です。',
    ),
    item(
      'wd-yes',
      'ことば',
      '頼みごとに「二つ返事」。近いのは？',
      'ぜひやるよ！',
      '仕方ないなあ',
      '「二つ返事で引き受ける」とは、迷わず喜んで引き受けることです。',
    ),
    item(
      'wd-spread',
      '暮らし',
      '絵本の見開き１つは何ページ分？',
      '２ページ',
      '１ページ',
      '絵が１枚につながっていても、開いた左と右で２ページです。',
    ),
    item(
      'wd-lights',
      '漢字',
      '舞台を明るくする「しょうめい」は？',
      '照明',
      '証明',
      '光で照らすのは「照明」。正しいと示すのは「証明」です。',
    ),
    item(
      'wd-gift',
      '漢字',
      '「みやげ」と読めるのは？',
      '土産',
      '名産',
      '「土産」は旅先から持ち帰る品。「名産」は「めいさん」で、その土地の名物です。',
    ),
    item(
      'cu-bowling',
      'スポーツ',
      'ボウリングで１投目に全部倒すと？',
      'ストライク',
      'スペア',
      '１０本を１投で倒すとストライク。２投目で残りを全部倒すとスペアです。',
    ),
    item(
      'cu-home-plate',
      'スポーツ',
      '野球のホームベースの形は？',
      '五角形',
      '四角形',
      '正方形の角を２つ切り落とした五角形。家の屋根のようにとがった方を捕手に向けます。',
    ),
    item(
      'cu-voices',
      '音楽',
      '混声四部合唱で一番高いパートは？',
      'ソプラノ',
      'アルト',
      '高い順にソプラノ、アルト、テノール、バスの４つに分かれます。',
    ),
    item(
      'cu-triangle',
      '音楽',
      '楽器のトライアングル、３つの角は？',
      '１つ開いている',
      '全部閉じている',
      '金属の棒を三角に曲げ、角を１つ開けておくと、きらきらした響きが生まれます。',
    ),
    item(
      'cu-venus',
      '美術',
      '「ミロのビーナス」にないのは？',
      '両腕',
      '頭',
      '左腕と右腕の大部分が失われています。腕を作り直す案もありました。',
    ),
    item(
      'cu-kamakura',
      '歴史',
      '鎌倉幕府の初代将軍は？',
      '源頼朝',
      '源義経',
      '頼朝は兄、義経は弟。兄が鎌倉を拠点にし、弟は平氏との戦いで活躍しました。',
    ),
    item(
      'cu-august',
      '文化',
      '日本の祝日法で８月１１日は何の日？',
      '山の日',
      '海の日',
      '山の日は２０１６年からの祝日。海の日は７月の第３月曜日です。',
    ),
    item(
      'cu-votive',
      '文化',
      '神社で願いごとを書く絵入りの板は？',
      '絵馬',
      'おみくじ',
      '合格を願って納める絵馬のほかに、願いがかなったお礼の絵馬もあります。',
    ),
    item(
      'cu-gate-pine',
      '文化',
      '年神さまを迎える門松の役目は？',
      '家の目印',
      'お供え物',
      '年神さまが家を見つけられるように、門や玄関先に門松を立てます。',
    ),
    item(
      'cu-tap',
      '音楽',
      'タップダンスの靴底で音を出すのは？',
      '金属の板',
      '木の板',
      'つま先とかかとに付けた金具で床を打ち、足でリズムを刻みます。',
    ),
  ],
  [
    item(
      'whale',
      '動物',
      '今、地球上で最も大きな動物は？',
      'シロナガスクジラ',
      'アフリカゾウ',
      'シロナガスクジラは全長が３０ｍを超えることもあります。陸上最大はアフリカゾウです。',
    ),
    item(
      'biwa',
      '地理',
      '滋賀県の中で広いのは？',
      '陸地',
      '琵琶湖',
      '琵琶湖の面積は県全体の約６分の１。湖をぐるっと囲む陸地はその約５倍です。',
    ),
    item(
      'strokes',
      '漢字',
      '漢字、画数が多いのは？',
      '議',
      '曜',
      '「議」は言偏７画と義１３画で２０画。「曜」は１８画です。',
    ),
    item(
      'teeth',
      '生き物',
      '永久歯の本数が多いのは？',
      '豚',
      '牛',
      '全部そろうと豚は４４本、牛は３２本。牛の上あごの前には歯の代わりに硬い板があります。',
    ),
    item(
      'sausage',
      '食べ物',
      '人工の皮のソーセージ、太い規格は？',
      'フランクフルト',
      'ウインナー',
      '日本農林規格では、人工の皮なら直径２０ｍｍ未満がウインナー。２０ｍｍ以上３６ｍｍ未満がフランクフルトです。',
    ),
    item(
      'area-two',
      '地理',
      '北海道の次に広い都道府県は？',
      '岩手県',
      '長野県',
      '２位は岩手県。続いて福島県、長野県の順です。',
    ),
    item(
      'stars-flag',
      '世界',
      '国旗に描かれた星が多いのは？',
      'オーストラリア',
      'ニュージーランド',
      'オーストラリアは左下の大きな星も数えて白い星が６つ。ニュージーランドは赤い星が４つです。',
    ),
    item(
      'milk',
      '暮らし',
      '紙パックの上の半円の切り欠き、何の印？',
      '牛乳',
      '果汁１００％',
      '触って牛乳と分かる印です。切り欠きの反対側が開け口。すべての牛乳にあるわけではありません。',
    ),
    item(
      'one-yen',
      'ひらめき',
      '１円玉を５０枚ぴったり並べた長さは？',
      '１ｍ',
      '５０ｃｍ',
      '１円玉の直径はちょうど２ｃｍ。５０枚を横一列に並べると１００ｃｍ、つまり１ｍです。',
    ),
    item(
      'hawaii',
      '世界',
      '日本が月曜の朝８時。ハワイは？',
      '日曜の午後１時',
      '月曜の午後１時',
      'ハワイは日本より１９時間遅れ。月曜の朝８時から１９時間戻すと日曜の午後１時です。',
    ),
    item(
      'metro',
      '乗り物',
      '日本で開業が早かったのは？',
      '地下鉄',
      '新幹線',
      '浅草と上野を結ぶ地下鉄が１９２７年。東海道新幹線の開業は３７年後の１９６４年です。',
    ),
    item(
      'sc-broccoli',
      '食べ物',
      'ブロッコリーの先のつぶつぶは？',
      'つぼみ',
      '種',
      '緑の粒がひとつずつ開くと、黄色い花がたくさん咲きます。',
    ),
    item(
      'sc-polar-bear',
      '動物',
      'ホッキョクグマ、毛の下の肌は何色？',
      '黒',
      '白',
      '肌は黒く、毛は透明。毛の中で光が散らばるので、白く見えます。',
    ),
    item(
      'sc-jelly',
      '食べ物',
      'ゼラチンが固まりにくいゼリーは？',
      '生のパイン入り',
      '缶詰のパイン入り',
      '生のパインにはゼラチンを分解する酵素があり、缶詰にするときの熱で働きを失います。',
    ),
    item(
      'sc-summit',
      '科学',
      '富士山頂で水が沸騰する温度は？',
      '１００℃より低い',
      '１００℃より高い',
      '富士山の頂上は気圧が低く、水は約８７℃で沸騰します。',
    ),
    item(
      'sc-sound',
      '科学',
      '同じ距離、音が先に届くのは？',
      '海水の中',
      '空気の中',
      '１秒間に音が進む距離は、海水中で約１５００ｍ、空気中で約３４０ｍです。',
    ),
    item(
      'sc-digest',
      'からだ',
      '人の腸、長いのは？',
      '小腸',
      '大腸',
      '大人の小腸は約６～７ｍ、大腸は約１～２ｍ。細い小腸のほうがずっと長いのです。',
    ),
    item(
      'sc-tea',
      '食べ物',
      '緑茶と紅茶、原料の植物は？',
      '同じ種類',
      '別の種類',
      'どちらもチャノキの葉。葉の酵素による酸化を止めると緑茶、進めると紅茶になります。',
    ),
    item(
      'sc-workers',
      '生き物',
      'ミツバチの働きバチはどっち？',
      'メス',
      'オス',
      '女王バチも、花の蜜を集めたり幼虫の世話をしたりする働きバチもメスです。',
    ),
    item(
      'sc-cone',
      '自然',
      '松ぼっくり、雨にぬれると？',
      'かさが閉じる',
      'かさが開く',
      '雨にぬれると閉じ、乾くとまた開きます。乾いた日は種が遠くへ飛びやすいのです。',
    ),
    item(
      'sc-banana',
      '自然',
      'バナナが実るのは木と草のどっち？',
      '草',
      '木',
      'バナナは大きな草。木の幹のように見えるのは、葉の根元が重なった部分です。',
    ),
    item(
      'wd-kara',
      'ことば',
      'カラオケの「カラ」を漢字で書くと？',
      '空',
      '殻',
      '歌声が入っていないので「空」。「オケ」はオーケストラの略です。',
    ),
    item(
      'wd-childish',
      '漢字',
      '子どもっぽい「大人気ない」の読みは？',
      'おとなげない',
      'だいにんきない',
      '「大人」らしさがないという意味。「大人気の店」なら、だいにんきです。',
    ),
    item(
      'wd-age',
      'ひらめき',
      '２人で合計１２歳。２年後の合計は？',
      '１６歳',
      '１４歳',
      '２人とも２歳ずつ年を取るので、合計は４歳増えます。',
    ),
    item(
      'wd-hair',
      '四字熟語',
      '四字熟語「危機いっぱつ」は？',
      '危機一髪',
      '危機一発',
      'あと髪の毛１本分ずれたら危ない。そんなぎりぎりの場面です。',
    ),
    item(
      'wd-shower',
      '漢字',
      '秋の終わりに降る「時雨」の読みは？',
      'しぐれ',
      'さみだれ',
      '時雨は秋の終わりから冬の初めの通り雨。「さみだれ」は五月雨です。',
    ),
    item(
      'wd-corner',
      'ひらめき',
      '三角形の２辺の中点を結んで切ると？',
      '三角形と四角形',
      '三角形が２つ',
      '切り取る角は１つ。残りの角２つと、切り口の両端で四角形ができます。',
    ),
    item(
      'wd-part',
      '漢字',
      '「カタカナ」の「カタ」はどの字？',
      '片',
      '型',
      '「片仮名」と書きます。漢字の一部分を取り出して作った文字です。',
    ),
    item(
      'wd-drum',
      'ことば',
      'てんてこ舞いの「てんてこ」は何の音？',
      '太鼓',
      '笛',
      'テンテコと鳴る太鼓に合わせて踊る姿から、大忙しの様子を表します。',
    ),
    item(
      'wd-mora',
      '国語',
      '「しゅっぱつ」は全部で何拍？',
      '４拍',
      '５拍',
      '「しゅ・っ・ぱ・つ」で４拍。「しゅ」は２文字で１拍、小さな「っ」も１拍です。',
    ),
    item(
      'wd-autumns',
      '四字熟語',
      '「一日千秋」の「千秋」は何年？',
      '１０００年',
      '２５０年',
      'ここでの「秋」は１年。１日が千年にも感じるほど待ち遠しいのです。',
    ),
    item(
      'cu-bells',
      '文化',
      '除夜の鐘、ふつうは何回つく？',
      '１０８回',
      '８８回',
      '人を悩ませる「煩悩」の数が１０８とされ、それを払う願いが込められています。',
    ),
    item(
      'cu-bullseye',
      'スポーツ',
      '五輪のアーチェリー、的の中心は何色？',
      '黄色',
      '赤色',
      '中心の黄色が１０点と９点。そのすぐ外側の赤色は８点と７点です。',
    ),
    item(
      'cu-photo-finish',
      'スポーツ',
      '１００ｍ走でゴールの判定に使うのは？',
      '胴体',
      '頭',
      '頭や手足が先に線を越えても、順位を決めるのは胴体が届いた順です。',
    ),
    item(
      'cu-makeup',
      '文化',
      '歌舞伎で勇気と正義を表す隈取の色は？',
      '赤色',
      'あい色',
      '力強い正義の味方には赤い隈取。大物の敵役には深い青のあい色を使います。',
    ),
    item(
      'cu-yosakoi',
      '文化',
      '高知のよさこいで必ず鳴らす道具は？',
      '鳴子',
      '扇子',
      '鳴子（なるこ）をカチャカチャと鳴らしながら、前に進むのが踊りの決まりです。',
    ),
    item(
      'cu-songkran',
      '文化',
      'タイの水かけ祭りは何のお祝い？',
      'お正月',
      '収穫祭',
      'タイの伝統のお正月は４月。水をかけるのには、身を清める意味もあります。',
    ),
    item(
      'cu-lilies',
      '美術',
      '自宅の池で「睡蓮」を描き続けたのは？',
      'モネ',
      'ゴッホ',
      'モネは庭に大きな池を造り、時間とともに表情を変える水面を何度も描きました。',
    ),
    item(
      'cu-piano-hammer',
      '音楽',
      'グランドピアノの中で弦をどう鳴らす？',
      'ハンマーで打つ',
      'つめではじく',
      '鍵盤を押すと下からハンマーが弦を打ちます。つめではじくのはチェンバロです。',
    ),
    item(
      'cu-banknote',
      '歴史',
      '日本で最初の一万円札の顔は？',
      '聖徳太子',
      '福沢諭吉',
      '聖徳太子の一万円札は１９５８年、福沢諭吉の一万円札は１９８４年に登場しました。',
    ),
    item(
      'cu-tug',
      'スポーツ',
      'かつて五輪の正式種目だったのは？',
      '綱引き',
      '玉入れ',
      '綱引きは１９００年のパリ大会から１９２０年まで、５回の五輪で行われました。',
    ),
  ],
  [
    item(
      'expedition',
      '探検',
      '人類が先に達成したのは？',
      '南極点到達',
      'エベレスト登頂',
      '南極点にアムンセン隊が到達したのは１９１１年。エベレストの初登頂は４０年以上あと、１９５３年です。',
    ),
    item(
      'north-city',
      '地理',
      '北にある都市は？',
      'ニューヨーク',
      '東京',
      'ニューヨークは北緯約４１度。東京は約３６度なので、ニューヨークの方が５度ほど北です。',
    ),
    item(
      'tower',
      '建物',
      '２０２４年、アンテナ込みで高いのは？',
      '東京タワー',
      'エッフェル塔',
      '東京タワーは３３３ｍ。パリのエッフェル塔は２０２２年にアンテナを追加して３３０ｍです。',
    ),
    item(
      'volume',
      '暮らし',
      '水の量が多いのは？',
      '２リットル',
      '１升',
      '１升は約１．８リットル。２リットルの方がコップおよそ１杯分多くなります。',
    ),
    item(
      'two-dice',
      'ひらめき',
      'サイコロ２個、出やすい合計は？',
      '６',
      '９',
      '合計６は１と５、２と４、その逆と３のゾロ目で５通り。合計９は４通りです。',
    ),
    item(
      'coin-weight',
      '暮らし',
      '今の日本の硬貨、１枚が重いのは？',
      '５０円玉',
      '５円玉',
      '５０円玉は４ｇ、５円玉は３．７５ｇ。直径は５円玉の方が１ｍｍ大きいんです。',
    ),
    item(
      'udon',
      '食べ物',
      '東京のたぬきうどん、定番の具は？',
      '揚げ玉',
      '油揚げ',
      '東京で「たぬき」は揚げ玉。「きつね」にのるのが甘く煮た油揚げです。',
    ),
    item(
      'emergency',
      '歴史',
      '東京の緊急通報、番号が先に決まったのは？',
      '１１９番',
      '１１０番',
      '火災通報が１１９番になったのは１９２７年。警察の１１０番通報は１９４８年に始まりました。',
    ),
    item(
      'equator',
      '地理',
      '赤道に近い都市は？',
      'シンガポール',
      'ジャカルタ',
      'シンガポールは北緯約１度、ジャカルタは南緯約６度。赤道を挟んで南北に分かれます。',
    ),
    item(
      'seven-days',
      '歴史',
      '昭和で７日間しかなかった年は何回？',
      '２回',
      '１回',
      '元年は１２月２５日から３１日まで。６４年は１月１日から７日まで。最初と最後の２回です。',
    ),
    item(
      'sc-sugar',
      '科学',
      '２０℃の水１００ｇに多く溶けるのは？',
      '砂糖',
      '食塩',
      '水１００ｇに溶ける量は、砂糖が約２００ｇ、食塩が約３６ｇです。',
    ),
    item(
      'sc-rhino',
      '動物',
      '人の爪と主成分が同じなのは？',
      'サイの角',
      'ゾウの牙',
      'サイの角の主成分は爪と同じケラチン。ゾウの牙は前歯が伸びたものです。',
    ),
    item(
      'sc-drop',
      '天気',
      '直径３ｍｍの雨粒、落下中に平らなのは？',
      '下側',
      '上側',
      '下から空気に押されて上が丸く、下が平らに。ハンバーガーの上のパンのような形です。',
    ),
    item(
      'sc-jupiter',
      '宇宙',
      '自転１回にかかる時間が短いのは？',
      '木星',
      '地球',
      '地球は約２４時間。地球の約１１倍の直径がある木星は、約１０時間で１回転します。',
    ),
    item(
      'sc-pepper',
      '食べ物',
      '実の皮をむいて作るこしょうは？',
      '白こしょう',
      '黒こしょう',
      '白こしょうは熟した実の皮をむいて乾燥。黒こしょうは皮ごと乾かします。',
    ),
    item(
      'sc-lunar-drift',
      '宇宙',
      '月と地球の平均距離は年々どうなる？',
      '長くなる',
      '短くなる',
      'レーザーで測った結果、月は今、年に約３．８ｃｍずつ地球から遠ざかっています。',
    ),
    item(
      'sc-egg-spin',
      '科学',
      '回る卵を一瞬止めた後、また回るのは？',
      '生卵',
      '固ゆで卵',
      '生卵は殻を止めても、中身がまだ回っています。すぐに手を離すと殻もまた回りだします。',
    ),
    item(
      'sc-stars',
      '宇宙',
      '表面温度が高い恒星は？',
      '青い星',
      '赤い星',
      '自分で光る星は、表面の温度が低いと赤く、高くなると白や青に見えます。',
    ),
    item(
      'sc-sweet',
      '動物',
      '砂糖の甘みを感じ取れるのは？',
      'イヌ',
      'ネコ',
      'イヌには甘みを受け取るセンサーがあります。ネコではそのセンサーが働きません。',
    ),
    item(
      'sc-white-chocolate',
      '食べ物',
      'ホワイトチョコにカカオ豆の成分は？',
      '入っている',
      '入っていない',
      '茶色いカカオマスは入れず、カカオ豆から取った油脂のココアバターを使います。',
    ),
    item(
      'wd-shirt',
      '外来語',
      'ワイシャツの「ワイ」の由来は？',
      '白を表す英語',
      'えりのＹ字形',
      '英語で白いシャツを指す「ホワイトシャツ」が、ワイシャツになりました。',
    ),
    item(
      'wd-role',
      'ことば',
      '「役不足」の本来の意味は？',
      '役が軽すぎる',
      '役が重すぎる',
      '本人の力に比べて役が小さいこと。もっと大きな役も務まる人です。',
    ),
    item(
      'wd-times',
      '算数',
      '九九の答えに出てこないのは？',
      '５２',
      '５４',
      '６×９は５４。５２は４×１３で、１から９の数どうしでは作れません。',
    ),
    item(
      'wd-book',
      'ことば',
      '本を開くと「のど」はどちら側？',
      'とじ目の側',
      'めくる側',
      '見開きの真ん中、とじ目に近い余白が「のど」。外側は「小口」です。',
    ),
    item(
      'wd-spring',
      'ことば',
      '「小春日和」はいつごろの陽気？',
      '晩秋から初冬',
      '晩冬から初春',
      '「小春」は旧暦１０月の呼び名。寒くなるころの、春のように穏やかな晴天です。',
    ),
    item(
      'wd-folds',
      'ひらめき',
      '左へ半分に３回折る。開くと折り目は？',
      '７本',
      '８本',
      '紙は２等分、４等分、８等分に。８つを仕切る線は７本です。',
    ),
    item(
      'wd-easy',
      'ことば',
      '本来の「気が置けない」相手は？',
      '遠慮がいらない',
      '油断ができない',
      '「気を置く」は遠慮すること。気を置かずにすむほど親しい仲間です。',
    ),
    item(
      'wd-scope',
      '外来語',
      '「万華鏡」を英語で言うと？',
      'カレイドスコープ',
      'ホロスコープ',
      '回すと模様が変わるのがカレイドスコープ。ホロスコープは星占いの図です。',
    ),
    item(
      'wd-laugh',
      'ことば',
      '「失笑した」とは、本来どっち？',
      '思わず笑った',
      '笑いが消えた',
      'こらえきれずに吹き出したこと。「失言」のように、つい出てしまうのです。',
    ),
    item(
      'wd-white',
      'ことば',
      '「白寿」を祝うのは何歳？',
      '９９歳',
      '１００歳',
      '「百」からいちばん上の「一」を取ると「白」。だから百より１つ手前です。',
    ),
    item(
      'cu-corner',
      'スポーツ',
      'サッカーで直接得点できるのは？',
      'コーナーキック',
      'スローイン',
      'コーナーキックなら直接得点できます。スローインが誰にも触れず相手ゴールへ入ると、相手のゴールキックです。',
    ),
    item(
      'cu-sumo-roof',
      'スポーツ',
      '両国国技館の土俵の屋根、支え方は？',
      '天井からつる',
      '４本の柱で支える',
      '１９５２年に柱をなくしてつり屋根に。今は柱の代わりに４色の房が下がります。',
    ),
    item(
      'cu-puppets',
      '文化',
      '文楽で主役の人形１体を操るのは？',
      '３人',
      '２人',
      '頭と右手を動かす人、左手の人、足の人。３人が息を合わせて１人を演じます。',
    ),
    item(
      'cu-poplar',
      '美術',
      '「モナ・リザ」が描かれたのは？',
      '木の板',
      '布のキャンバス',
      'ポプラの板に描かれました。長い年月で板が反り、ひびも入っています。',
    ),
    item(
      'cu-sun-tower',
      '美術',
      '「太陽の塔」の背中の太陽は何色？',
      '黒色',
      '金色',
      '背中の黒い太陽は過去、正面の顔は現在、てっぺんの金色の顔は未来を表します。',
    ),
    item(
      'cu-tuning',
      '音楽',
      'オーケストラで音合わせの基準になるのは？',
      'オーボエ',
      'バイオリン',
      'ふつうはオーボエが「ラ」を吹き、その音にほかの楽器が高さを合わせます。',
    ),
    item(
      'cu-composers',
      '歴史',
      '先に生まれた作曲家は？',
      'モーツァルト',
      'ベートーヴェン',
      'モーツァルトは１７５６年、ベートーヴェンは１７７０年生まれ。１４年違いです。',
    ),
    item(
      'cu-basket',
      'スポーツ',
      'バスケ誕生当時、シュートが入ると？',
      'かごに残る',
      '下に抜ける',
      '初めのゴールは底のあるかご。得点のたびに、係の人がボールを取り出しました。',
    ),
    item(
      'cu-finale',
      '音楽',
      'ベートーヴェン「第九」の合唱は？',
      '第４楽章',
      '第３楽章',
      '合唱が入るのは最後の楽章。まず１人で歌い始め、やがて大勢の声が響きます。',
    ),
    item(
      'cu-monuments',
      '歴史',
      '完成を祝う式典が先に開かれたのは？',
      '自由の女神',
      'エッフェル塔',
      '自由の女神は１８８６年、塔は１８８９年。女神像の骨組みにもエッフェルが関わりました。',
    ),
  ],
  [
    item(
      'lake-size',
      '地理',
      '面積が広いのは？',
      '琵琶湖',
      '東京２３区',
      '琵琶湖は約６６９．２ｋｍ²、東京２３区は合わせて約６２７．５ｋｍ²。湖の方が約４２ｋｍ²広いんです。',
    ),
    item(
      'island-count',
      '地理',
      '２０２０年、島の人口が多かったのは？',
      '宮古島',
      '石垣島',
      '国勢調査では宮古島が４７，６７６人、石垣島が４７，６３７人。島ごとに比べると、わずか３９人差です。',
    ),
    item(
      'austria',
      '世界',
      '面積の差は１％未満。広いのは？',
      'オーストリア',
      '北海道',
      'オーストリアは約８万３９００ｋｍ²。北方領土を含めた北海道は約８万３４００ｋｍ²です。',
    ),
    item(
      'east',
      '地理',
      '地図で見ると、より東にあるのは？',
      '東京都庁',
      '新潟県庁',
      '東京都庁は東経約１３９度４２分、新潟県庁は約１３９度１分。東京の方が少し東です。',
    ),
    item(
      'bills',
      '暮らし',
      '新しい一万円札で１００万円。厚さは約？',
      '１ｃｍ',
      '１０ｃｍ',
      '１００万円は一万円札１００枚。１枚の厚さは約０．１ｍｍなので、帯を除くと約１ｃｍです。',
    ),
    item(
      'roe',
      '食べ物',
      'おせちの数の子、親はどっち？',
      'ニシン',
      'スケトウダラ',
      '数の子はニシンの卵。スケトウダラの卵からは、たらこや辛子明太子を作ります。',
    ),
    item(
      'cleopatra',
      '歴史',
      'クレオパトラ７世の時代に近いのは？',
      '初の月面着陸',
      '大ピラミッド完成',
      '女王が生きた紀元前１世紀を基準にすると、大ピラミッド完成は約２５００年前。月面着陸は約２０００年後です。',
    ),
    item(
      'billion',
      'ひらめき',
      '生まれて１０億秒。何歳？',
      '３１歳',
      '４１歳',
      '１年は約３１５６万秒。１０億秒は約３１年と８か月で、３２歳の誕生日の少し前です。',
    ),
    item(
      'friday',
      'ひらめき',
      '１３日の金曜日、１年に最大何回？',
      '３回',
      '２回',
      '１３日が金曜になるのは１日が日曜の月。２０２６年は２月、３月、１１月の３回です。',
    ),
    item(
      'sc-hand-foot',
      'からだ',
      '大人の手と足、骨が多いのは？',
      '片手',
      '片足',
      '片手は２７個、片足は２６個。手首にある手根骨は８個、足の足根骨は７個で１個差です。',
    ),
    item(
      'sc-fungi',
      '生き物',
      '進化の上でシイタケに近いのは？',
      'ヒト',
      'タケノコ',
      'シイタケは菌類。ＤＮＡを調べると、菌類は植物より動物に近いことがわかります。',
    ),
    item(
      'sc-humidity',
      '天気',
      '同じ気温と気圧で、密度が高いのは？',
      '乾いた空気',
      '湿った空気',
      '水蒸気の分子は窒素や酸素の分子より軽いので、湿った空気ほど密度が下がります。',
    ),
    item(
      'sc-mars-dusk',
      '宇宙',
      '火星の夕日の周りに出やすい色は？',
      '青',
      '赤',
      '火星のちりで散らばった青い光は、ほかの色より太陽の近くに集まって見えます。',
    ),
    item(
      'sc-vitamin',
      '食べ物',
      '生のまま１００ｇ、ビタミンＣが多いのは？',
      '赤ピーマン',
      '皮つきレモン',
      '食品成分表では、赤ピーマンは１７０ｍｇ、皮つきのレモンは１００ｍｇです。',
    ),
    item(
      'sc-flamingo',
      '動物',
      'フラミンゴの脚、後ろに出た関節は？',
      '足首',
      'ひざ',
      'フラミンゴは、いわばつま先立ち。ひざはもっと上の羽毛に隠れています。',
    ),
    item(
      'sc-cricket',
      '生き物',
      'エンマコオロギの耳はどこ？',
      '前足',
      '触角',
      '左右の前足に小さな鼓膜があり、仲間の鳴き声を聞き取ります。',
    ),
    item(
      'sc-lightning',
      '天気',
      '太陽の表面より高温になるのは？',
      '雷の通り道',
      '火山の溶岩',
      '雷の通り道は一瞬で約３万℃に達することも。太陽の表面は約５５００℃、ハワイの溶岩は約１２００℃です。',
    ),
    item(
      'sc-water',
      '科学',
      '同じ気圧で水１Ｌ、重いのは？',
      '４℃の水',
      '０℃の水',
      '水は約４℃で密度が最大に。そこから０℃まで冷やすと、少しふくらみます。',
    ),
    item(
      'sc-yolk',
      '食べ物',
      '生卵、たんぱく質の割合が高いのは？',
      '黄身',
      '白身',
      '食品成分表では、１００ｇあたり黄身は１６．５ｇ、白身は１０．１ｇです。',
    ),
    item(
      'wd-return',
      '四字熟語',
      '「閑話休題」のあとに続くのは？',
      '本題',
      '余談',
      '「閑話」はむだ話。「それはさておき」と、話を本筋に戻す合図です。',
    ),
    item(
      'wd-bag',
      '外来語',
      'オランダ語から来たかばんの名は？',
      'ランドセル',
      'リュックサック',
      'ランドセルは背負いかばんを指すランセルから。リュックサックはドイツ語です。',
    ),
    item(
      'wd-near',
      '算数',
      '計算すると１だけ大きいのは？',
      '５０×５０',
      '４９×５１',
      '５０×５０を４９×５０にすると５０減り、４９×５１にしても増えるのは４９だけです。',
    ),
    item(
      'wd-reading',
      '国語',
      '「重箱読み」はどっちの順？',
      '音読み→訓読み',
      '訓読み→音読み',
      '「じゅう」は音読み、「ばこ」は訓読み。逆は湯桶読み（ゆとうよみ）です。',
    ),
    item(
      'wd-pierce',
      'ことば',
      '「うがった見方」の本来の意味は？',
      '本質を見抜く',
      '疑ってかかる',
      '「うがつ」は穴を開けること。表面の奥にある真実まで見通すイメージです。',
    ),
    item(
      'wd-plug',
      '英語',
      '英語の「ＣＯＮＳＥＮＴ」の意味は？',
      '同意',
      '差し込み口',
      '電気のコンセントは、アメリカ英語なら「アウトレット」といいます。',
    ),
    item(
      'wd-pass',
      '漢字',
      '日本で作られた漢字はどっち？',
      '峠',
      '峰',
      '山道の上りと下りの境目が峠。「山」「上」「下」を組み合わせた字です。',
    ),
    item(
      'wd-sewing',
      '外来語',
      '「ミシン」と同じ英語から来たのは？',
      'マシン',
      'ミッション',
      '英語でミシンはソーイングマシン。後ろの「マシン」がミシンに変わりました。',
    ),
    item(
      'wd-pole',
      'ことば',
      '「流れにさおさす」の本来の意味は？',
      '勢いをつける',
      '勢いを止める',
      '川の流れに乗って、さらにさおで舟を押し進める様子にたとえています。',
    ),
    item(
      'wd-chips',
      'ことば',
      '「こけら落とし」の「こけら」は？',
      '木の削りくず',
      '舞台の幕',
      'こけらは木を削ると出るくず。新しい劇場での初公演を「こけら落とし」と呼びます。',
    ),
    item(
      'cu-mask',
      '文化',
      '仮面「モレッタ」の昔のつけ方は？',
      '口でくわえる',
      'ひもで結ぶ',
      'ベネチアの仮面。内側の小さなボタンを歯でくわえるので、声まで隠せました。',
    ),
    item(
      'cu-go-stones',
      '文化',
      '標準的な碁石、直径が大きいのは？',
      '黒石',
      '白石',
      '同じ大きさだと白石が大きく見えるため、黒石の直径を０．３ミリ大きくしています。',
    ),
    item(
      'cu-silver',
      'スポーツ',
      '第１回近代五輪の優勝メダルは？',
      '銀メダル',
      '金メダル',
      '１８９６年のアテネ大会。優勝者には銀メダルとオリーブの枝、そして賞状が贈られました。',
    ),
    item(
      'cu-hotline',
      '歴史',
      '初代ウォークマンのマイクは何用？',
      '会話用',
      '録音用',
      '録音機能はありません。ボタンを押すと、２人がヘッドホンをしたまま話せました。',
    ),
    item(
      'cu-penny',
      '歴史',
      '世界初の郵便切手になかった表示は？',
      '国名',
      '金額',
      '１８４０年、切手を出したのはイギリスだけ。どこの国の切手か書く必要がなかったのです。',
    ),
    item(
      'cu-thinker',
      '美術',
      'ロダンの「考える人」、右ひじはどこ？',
      '左ひざ',
      '右ひざ',
      'ロダンの彫刻です。体をひねって右ひじを左ひざに置き、右手の甲にあごをのせています。',
    ),
    item(
      'cu-red-white',
      '文化',
      '第１回ＮＨＫ紅白歌合戦の放送日は？',
      '１月３日',
      '１２月３１日',
      '１９５１年１月３日にラジオでスタート。大みそかに移ったのは第４回からです。',
    ),
    item(
      'cu-lowest',
      '音楽',
      '８８鍵のピアノで一番低い音は？',
      'ラ',
      'ド',
      '左端の一番低い音は「ラ」。反対側の右端にある一番高い音が「ド」です。',
    ),
    item(
      'cu-pavilion',
      '歴史',
      '今の建物がより古いのはどっち？',
      '銀閣',
      '金閣',
      '銀閣は室町時代の建物。金閣は火事で焼け、今の建物は１９５５年に再建されました。',
    ),
    item(
      'cu-court-games',
      'スポーツ',
      '先に生まれた球技は？',
      'バスケットボール',
      'バレーボール',
      'バスケットボールは１８９１年、バレーボールは１８９５年。わずか４年違いです。',
    ),
  ],
]

for (const [stage, id, category, image, question, correct, wrong, note] of additions) {
  bank[stage - 1].push(item(id, category, question, correct, wrong, note))
  if (image) {
    const [a, b] = image.split('/')
    photos[id] = b ? { [correct]: a, [wrong]: b } : a
  }
}
const ids = new Set(bank.flat().map((q) => q.id))
