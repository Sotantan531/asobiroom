// Route 1 stays deterministic for links shared from this build. Its question
// pools and ordering use the original four difficulty blocks verbatim.
export const routeMode = 'traveler-route'
export const themes = ['自然', '生き物', '暮らし', '旅と乗り物', '科学', '文化と遊び', '心と行動']
export const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max
export const jstDay = (ms = Date.now()) => Math.floor((ms + 9 * 3600_000) / 86400_000)
export const dateLabel = (day) => new Date(86400_000 * day).toISOString().slice(0, 10).replaceAll('-', '.')
export function seedOn(day) {
  if (!integer(day, 0, 1_000_000)) throw RangeError('Unrecognised departure date')
  return ((day * 36637 + 74731) % 2147483646) + 1
}
function draws(seed) {
  return (length) => {
    if (!length) throw Error('Question pool empty')
    seed = (seed + 0x6d2b79f5) >>> 0
    let t = seed
    t = Math.imul(t ^ (t >>> 15), 1 | t)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * length)
  }
}
export function itinerary(bank, day = jstDay()) {
  const seed = seedOn(day),
    pick = draws(seed)
  const path = [seed % 4]
  const rest = [0, 1, 2, 3].filter((v) => v !== path[0])
  while (rest.length) path.push(...rest.splice(pick(rest.length), 1))
  const topic = themes[seed % themes.length]
  const names = ['人物名', '地名'],
    who = pick(2)
  const questions = []
  for (let level = 0; level < 3; level++) {
    const target = names[level === 0 ? who : level === 1 ? 1 - who : pick(2)]
    const pool = bank[level]
    const choose = (type) => {
      const available = pool.filter((q) => q.category === type)
      return available[pick(available.length)]
    }
    const other = themes.filter((t) => t !== topic)
    const pair = [choose(topic), choose(other[pick(other.length)])]
    if (pick(2)) pair.reverse()
    pair.splice(pick(3), 0, choose(target))
    questions.push(...pair)
  }
  questions.push(bank[3][pick(bank[3].length)])
  return { day, seed, path, topic, questions }
}

// Only route scores are comparable. A practice invitation must reproduce
// the date, crew size and deck. The URL cannot supply questions or rewards.
export function invitation(value) {
  const p = value?.params
  if (
    !p ||
    p.rules !== 1 ||
    value.mode !== routeMode ||
    !integer(p.day, 0, 1_000_000) ||
    value.seed !== seedOn(p.day) ||
    !integer(p.crew, 1, 5) ||
    !integer(value.score, 10_000, 14_000)
  )
    return null
  return { day: p.day, crew: p.crew, score: value.score }
}
export function clean(entry) {
  return (
    !!entry &&
    Number.isFinite(entry.time) &&
    entry.time >= 0 &&
    entry.time < 16_000 &&
    entry.wrong.length === 0 &&
    entry.losses === 0
  )
}
export function points(entries) {
  let right = 0,
    exact = 0,
    speed = 0,
    chain = 0,
    longest = 0
  for (const item of entries) {
    if (Number.isFinite(item?.time) && item.time >= 0 && item.time < 16_000) {
      right++
      speed += Math.floor((16_000 - item.time) / 100)
    }
    if (clean(item)) {
      exact++
      longest = Math.max(longest, ++chain)
    } else chain = 0
  }
  return { right, exact, speed, longest, score: 1000 * right + 240 * exact + speed }
}
export function ticket(route, crew, result) {
  if (
    !route ||
    !integer(route.day, 0, 1_000_000) ||
    route.seed !== seedOn(route.day) ||
    !integer(crew, 1, 5) ||
    result?.right !== 10 ||
    !integer(result.score, 10_000, 14_000)
  )
    return null
  return {
    mode: routeMode,
    label: '星渡り航路',
    score: result.score,
    unit: '点',
    seed: route.seed,
    params: { rules: 1, day: route.day, crew },
    historyOnly: true,
    won: true,
    highlight: result.exact === 10,
  }
}
