// Browser storage, privacy and API contract. All fetches are synthetic.
import test from 'node:test'
import assert from 'node:assert/strict'
const storage = new Map()
globalThis.localStorage = { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) }
globalThis.window = {}
const requests = []
let online = true
globalThis.fetch = async (url, opts) => {
  requests.push([url, opts])
  if (!online) throw Error('offline')
  return Response.json(
    url.includes('start') ? { ticket: crypto.randomUUID() } : opts.body ? { rank: 4 } : { rows: [] },
  )
}
const { profile, enabled, read, write, board, begin, finish } = await import('../../ore-sushi/records.js')
const pref = 'ore-sushi-v1-prefs',
  community = 'asobiroom-community-publish-v1',
  common = 'asobiroom-player-v1'
const run = { fish: 0, ticks: 330, score: 28 }
test('malformed storage, stable identity and name precedence', () => {
  const id = crypto.randomUUID()
  assert.equal(profile().player, profile().player)
  storage.set(common, 'broken')
  storage.set('asobiroom.catalog.favorites.v1', '123')
  assert.deepEqual(read('asobiroom.catalog.favorites.v1', []), [])
  write(common, { id, name: '親方' })
  assert.deepEqual(profile(), { player: id, name: '親方' })
  write('asobiroom.dev.profile.v2', { name: '板前' })
  assert.deepEqual(profile(), { player: id, name: '板前' })
})
test('shared and game privacy switches, logout, and opting out mid-session', async () => {
  const id = crypto.randomUUID()
  for (const setup of [
    () => storage.set(community, 'off'),
    () => write(pref, { publish: false }),
    () => write(common, { id, loggedOut: true }),
  ]) {
    storage.clear()
    setup()
    assert(!enabled())
    assert.equal(begin(0), null)
    assert.equal(await finish(null, run, []), '非公開')
  }
  assert.equal(requests.length, 0)
  storage.clear()
  write(common, { id })
  const attempt = begin(0)
  storage.set(community, 'off')
  assert.equal(await finish(attempt, run, []), '非公開')
  assert.equal(requests.length, 1)
  storage.clear()
})
test('a new identity cannot claim an old run, and an oversized replay stays on device', async () => {
  const attempt = begin(0)
  write(common, { id: crypto.randomUUID() })
  assert.equal(await finish(attempt, run, []), '未登録')
  assert.equal(await finish(begin(0), { ...run, ticks: 864001 }, []), '端末に保存')
  assert.deepEqual(
    requests.map(([name]) => name),
    Array(3).fill('./ranks/start'),
  )
})
test('one GET for the same board, invalidation after a PB, and no sticky errors', async () => {
  const before = requests.length
  await Promise.all([board('week', 1), board('week', 1), board('week', 1)])
  assert.equal(requests.length, before + 1)
  const attempt = begin(0)
  assert.equal(await finish(attempt, run, []), '4位')
  assert.equal(requests.length, before + 3)
  await board('week', 1)
  assert.equal(requests.length, before + 4)
  online = false
  await assert.rejects(board('all', 3))
  assert.equal(await finish(begin(0), run, []), '未登録')
  online = true
  assert.deepEqual(await board('all', 3), { rows: [] })
  assert(requests.every(([name]) => name.startsWith('./ranks')))
})
test('a shuffled run sends its seed at start only, with no additional network traffic', async () => {
  const before = requests.length
  const attempt = begin(0, 0x9d22836a)
  assert.equal(await finish(attempt, run, [13, 144]), '4位')
  const pair = requests.slice(before)
  assert.deepEqual(
    pair.map((r) => r[0]),
    ['./ranks/start', './ranks'],
  )
  assert.equal(JSON.parse(pair[0][1].body).seed, 0x9d22836a)
  const finishBody = JSON.parse(pair[1][1].body)
  assert(!('seed' in finishBody))
  assert.equal(finishBody.ticket, await attempt.ticket)
})
