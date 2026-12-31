import { key, player, prefs, profile, read, save, update } from './common.ts'
import type { Standing } from './protocol.ts'
import type { Ticket } from './roll-input.ts'
import { currentPhysics, isPhysicsVersion } from './dimensions.ts'
import type { Session } from './storage.ts'

const board = 'yacht-solo-v1'
type Entry = {
  id: string
  board: typeof board
  mode: 'solo'
  score: number
  hands: Session['hands']
  proof?: Session['proof']
}
type Sports = {
  startYacht(id: string, physics: typeof currentPhysics): Promise<Ticket>
  submitSports(entry: Entry): Promise<{ queued: boolean; private?: boolean }>
  getSportsRankings(board: string): Promise<Standing[]>
  isSportsPending(id: string): boolean
  flushSports(): Promise<void>
}
type Receipt = {
  entry: Entry
  owner: string
  state: 'local' | 'sending' | 'queued' | 'saved' | 'failed'
  flight?: Promise<void>
}

let recent: Receipt | undefined
let shared: Sports | undefined
export const boardTitle = __YACHT_PUBLIC__ ? 'ソロランキング' : 'DEVランキング'
export const boardEvent = 'yacht:ranking'
const changed = () => window.dispatchEvent(new Event(boardEvent))

// Keep the site's credential handling and offline queue in the shared module.
// No public module is loaded on the authenticated developer portal.
async function sports(): Promise<Sports> {
  if (!__YACHT_PUBLIC__) throw Error('Private preview')
  if (!shared) {
    const path = '/sports-ranking.js?v=yacht-rolls3'
    shared = (await import(path)) as Sports
  }
  return shared
}

export function initRankings() {
  if (!__YACHT_PUBLIC__) return
  // Load before a possible offline finish, and retry outstanding sends.
  void sports().catch(() => {})
  window.addEventListener('sports-rank-status', (event) => {
    const receipt = recent
    if (!shared || receipt?.state !== 'queued' || shared.isSportsPending(receipt.entry.id)) return
    const msg = (event as CustomEvent).detail
    receipt.state = unavailable(receipt)
      ? 'local'
      : msg?.id === receipt.entry.id && msg.error
        ? 'failed'
        : 'saved'
    changed()
  })
}

function unavailable(receipt?: Receipt) {
  if (!__YACHT_PUBLIC__)
    return prefs.share ? '' : '参加すると次の試合から名前・端末別ID・投球履歴をDEVに送信します。'
  const account = player()?.get()
  if (!account?.id || account.loggedOut) return 'プロフィールを確認できないため端末にのみ記録します。'
  if (receipt && receipt.owner !== account.id) return 'プロフィールが変わったため端末にのみ記録しました。'
  if (!player()?.publishCommunity?.()) return '公開設定がオフのため端末にのみ記録します。'
  return ''
}

let device: string | undefined
function deviceId() {
  if (!device) {
    device = read(key + 'id', crypto.randomUUID())
    save(key + 'id', device)
  }
  return device
}

export async function startRolls(s: Session): Promise<Ticket | undefined> {
  if (s.mode !== 'solo' || unavailable()) return
  try {
    let ticket: Ticket
    if (__YACHT_PUBLIC__) {
      const api = await sports()
      if (unavailable() || s.owner !== player()?.get().id) return
      ticket = await api.startYacht(s.id, currentPhysics)
    } else {
      const response = await fetch('./standings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(2500),
        body: JSON.stringify({
          action: 'start',
          board,
          mode: 'solo',
          id: s.id,
          playerId: deviceId(),
          physics: currentPhysics,
        }),
      })
      if (!response.ok) return
      ticket = await response.json()
    }
    if (
      isPhysicsVersion(ticket.v) &&
      Number.isSafeInteger(ticket.time) &&
      atob(ticket.draws).length === 64 &&
      atob(ticket.axes).length === 72
    )
      return ticket
  } catch {
    /* Long outages must never block a local game. */
  }
}

function ownerKey() {
  return key + 'soloBest.' + (player()?.get().id || 'device')
}
export function soloBest() {
  const score = read<number>(ownerKey(), 0)
  return Number.isInteger(score) && score >= 5 && score <= 325 ? score : 0
}

function checkRows(data: Standing[]): Standing[] {
  if (
    !Array.isArray(data) ||
    data.some(
      (row) =>
        !row ||
        typeof row.name !== 'string' ||
        !Number.isInteger(row.score) ||
        row.score < 5 ||
        row.score > 325,
    )
  )
    throw Error('Ranking response')
  return data.slice(0, 20)
}

async function bounded<T>(promise: Promise<T>) {
  let timer = 0
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => reject(Error('Timeout')), 10000)
    })
    return await Promise.race([promise, timeout])
  } finally {
    clearTimeout(timer)
  }
}

async function saveScore(receipt: Receipt) {
  if (!receipt.entry.proof || unavailable(receipt)) return
  const entry = receipt.entry
  const retry = receipt.state === 'queued'
  receipt.state = 'sending'
  try {
    if (__YACHT_PUBLIC__) {
      const api = await bounded(sports())
      if (unavailable(receipt)) {
        receipt.state = 'local'
        return
      }
      if (retry && api.isSportsPending(entry.id)) {
        await bounded(api.flushSports())
        receipt.state = api.isSportsPending(entry.id) ? 'queued' : 'saved'
      } else {
        const result = await bounded(api.submitSports(entry))
        receipt.state = result.private ? 'local' : result.queued ? 'queued' : 'saved'
      }
    } else {
      const res = await fetch('./standings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...entry, playerId: deviceId(), name: profile() }),
        signal: AbortSignal.timeout(8000),
      })
      if (!res.ok) throw Error('DEV ranking')
      checkRows(await res.json())
      receipt.state = 'saved'
    }
  } catch {
    receipt.state = shared?.isSportsPending(entry.id) ? 'queued' : 'failed'
  }
}

export function submitSolo(s: Session, score: number) {
  if (s.mode !== 'solo' || !s.game.over || s.hands.length !== 12 || recent?.entry.id === s.id) return
  const receipt: Receipt = {
    owner: s.owner ?? player()?.get().id ?? '',
    entry: { board, mode: 'solo', id: s.id, hands: s.hands, score, proof: s.proof },
    state: 'local',
  }
  recent = receipt
  if (!receipt.owner || receipt.owner === player()?.get().id) save(ownerKey(), Math.max(soloBest(), score))
  receipt.flight = saveScore(receipt)
}

export function retryScore() {
  if (!recent || !['queued', 'failed'].includes(recent.state)) return
  recent.flight = saveScore(recent)
}

export function joinPreview() {
  if (__YACHT_PUBLIC__) return
  prefs.share = true
  update()
  changed()
}

export function rankStatus() {
  const blocked = unavailable(recent)
  if (blocked) return { text: blocked, retry: false, join: !__YACHT_PUBLIC__ }
  const state = recent?.state
  const messages = {
    local: 'この試合は端末にのみ記録しました。',
    sending: 'ランキングに登録中…',
    queued: '送信待ちです。再接続時に自動で送信します。',
    saved: '登録完了。自己ベストが順位に反映されます。',
    failed: '登録できませんでした。記録は端末に保存しました。',
  }
  return {
    text: state ? messages[state] : '',
    retry: state === 'queued' || state === 'failed',
    join: false,
  }
}

export async function standings() {
  // Read after the best-score update, even if the result dialog opens first.
  if (recent?.flight) await recent.flight
  const rows = __YACHT_PUBLIC__
    ? checkRows(await bounded(sports().then((api) => api.getSportsRankings(board))))
    : await devRows()
  // Public names are unique after shared profile synchronization. A developer
  // name alone is not an identity, so never infer a DEV rank from that name.
  const account = player()?.get()
  const mine =
    account && !account.loggedOut && account.name !== '非公開ユーザー'
      ? rows.findIndex((row) => row.name === account.name)
      : -1
  const place = (i: number) => 1 + rows.findIndex((r) => r.score === rows[i].score)
  return { rows, mine, place, confirmed: recent?.state === 'saved' && !unavailable(recent) }
}

async function devRows() {
  const response = await fetch('./standings', { cache: 'no-store', signal: AbortSignal.timeout(8000) })
  if (!response.ok) throw Error('DEV ranking')
  return checkRows(await response.json())
}
