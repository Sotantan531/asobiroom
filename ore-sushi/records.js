export function read(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (
      value === null ||
      typeof value !== typeof fallback ||
      Array.isArray(value) !== Array.isArray(fallback)
    )
      return fallback
    return value
  } catch {
    return fallback
  }
}
export function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {}
}

// A missing, logged-out or private profile keeps scores on this device.
// Use the site's authenticated identity, never generate a second player ID.
export function profile() {
  const user = window.asobiPlayer?.get()
  return { player: user?.id, name: user?.name || '', loggedOut: user?.loggedOut }
}
export function sharedRecords() {
  try {
    const user = profile()
    return !!user.player && !user.loggedOut && window.asobiPlayer.publishCommunity() === true
  } catch {
    return false
  }
}
export function enabled() {
  return sharedRecords() && read('ore-sushi-v1-prefs', {}).publish !== false
}
async function api(path, body) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8500)
  try {
    const res = await fetch(window.asobiApi('/api/ore-sushi' + path), {
      signal: controller.signal,
      credentials: 'omit',
      cache: 'no-store',
      ...(body && {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    })
    if (!res.ok) throw new Error('ranking offline')
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

function identity(player) {
  const user = profile()
  const credentials = window.asobiPlayer?.credentials?.()
  if (!enabled() || player !== user.player || player !== credentials?.playerId) return null
  return { ...credentials, name: user.name, publish: true }
}
export function begin(fish, seed, rice = 0, plate = 0) {
  if (!enabled()) return null
  const { player } = profile()
  // The shared player already synchronizes on page load. Send its current
  // credentials immediately so a second profile round trip cannot cut into
  // the timing window. The Worker authenticates both ends of the run.
  const who = identity(player)
  if (!who) return null
  const ticket = api('/start', { ...who, fish, seed, rice, plate }).then(
    data => data.ticket,
    () => null,
  )
  return { player, ticket }
}
export async function finish(session, run, inputs) {
  if (!session || !enabled()) return '非公開'
  if (run.ticks > 864000 || inputs.length > 65000) return '端末に保存'
  try {
    const ticket = await session.ticket
    const who = identity(session.player)
    if (!ticket || !who) return '未登録'
    const { rank } = await api('', {
      ...who,
      ticket,
      fish: run.fish,
      ticks: run.ticks,
      score: run.score,
      inputs,
    })
    if (!Number.isSafeInteger(rank) || rank < 1) return '未登録'
    cache.clear()
    return rank + '位'
  } catch {
    return '未登録'
  }
}
const cache = new Map()
export function board(period, fish) {
  const key = '?period=' + period + '&fish=' + fish
  const now = Date.now(),
    record = cache.get(key)
  const week = Math.floor((now + 9 * 3600000 - 4 * 86400000) / (7 * 86400000))
  if (record && record.week === week && now < record.until) return record.load
  const load = api(key).catch((error) => {
    if (cache.get(key)?.load === load) cache.delete(key)
    throw error
  })
  cache.set(key, { week, until: now + 15000, load })
  return load
}
