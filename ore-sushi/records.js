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
const idKey = 'ore-sushi-dev-id'
let anonymous = read(idKey, '')
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i
if (!uuid.test(anonymous)) {
  anonymous =
    crypto.randomUUID?.() ||
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (t) => {
      const r = crypto.getRandomValues(new Uint8Array(1))[0]
      return (t === 'x' ? r & 15 : (r & 3) | 8).toString(16)
    })
  write(idKey, anonymous)
}
export function profile() {
  const profile = window.asobiPlayer?.get?.() || read('asobiroom-player-v1', {})
  const dev = read('asobiroom.dev.profile.v2', {})
  const linked = !profile.loggedOut && uuid.test(profile.id)
  const name =
    (typeof dev.name === 'string' && dev.name.trim()) ||
    (linked && typeof profile.name === 'string' && profile.name.trim()) ||
    '寿司職人' + anonymous.slice(0, 4)
  return { player: linked ? profile.id : anonymous, name: [...name].slice(0, 16).join('') }
}
export function sharedRecords() {
  try {
    const common = window.asobiPlayer
    return (
      !read('asobiroom-player-v1', {}).loggedOut &&
      common?.publishCommunity?.() !== false &&
      localStorage.getItem('asobiroom-community-publish-v1') !== 'off'
    )
  } catch {
    return false
  }
}
export function enabled() {
  return sharedRecords() && read('ore-sushi-v1-prefs', {}).publish !== false
}
async function api(path, body) {
  const ctl = new AbortController(),
    timer = setTimeout(() => ctl.abort(), 6500)
  try {
    const res = await fetch('./ranks' + path, {
      signal: ctl.signal,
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
export function begin(fish, seed) {
  if (!enabled()) return null
  const { player } = profile()
  return {
    player,
    ticket: api('/start', { fish, player, seed }).then(
      (a) => a.ticket,
      () => null,
    ),
  }
}
export async function finish(session, run, inputs) {
  if (!session || !enabled()) return '非公開'
  if (run.ticks > 864000 || inputs.length > 65000) return '端末に保存'
  const who = profile(),
    ticket = await session.ticket
  if (!ticket || who.player !== session.player || !enabled()) return '未登録'
  try {
    const { rank } = await api('', {
      ...who,
      ticket,
      fish: run.fish,
      ticks: run.ticks,
      score: run.score,
      inputs,
    })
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
