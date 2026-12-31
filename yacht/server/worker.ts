import { DurableObject } from 'cloudflare:workers'
import { initPhysics, simulate } from '../src/physics.ts'
import { currentPhysics, isPhysicsVersion } from '../src/dimensions.ts'
import { create, commit, toggle, roll, totals, type Game } from '../src/rules.ts'
import type { EventData, Snapshot } from '../src/protocol.ts'

type Env = { ROOMS: DurableObjectNamespace<YachtRoom>; ASSETS: Fetcher }
// The public room bundle must not include any solo replay tables.
const previewTables = __YACHT_PUBLIC__
  ? undefined
  : {
      2: () => import('./faces-v2.ts'),
      3: () => import('../../ops/yacht-faces-v3.mjs'),
    }
const validToken = (t: unknown): t is string => typeof t === 'string' && /^[a-f\d-]{36}$/.test(t)
const clean = (v: unknown) =>
  typeof v === 'string'
    ? v
        .replace(/[\x00-\x1f\u202a-\u202e]/g, '')
        .trim()
        .slice(0, 16)
    : ''
const fail = (status = 400) => new Response(null, { status })
export default {
  async fetch(req: Request, env: Env) {
    const { hostname, pathname: path } = new URL(req.url)
    if (__YACHT_PUBLIC__) {
      // Production only serves the room protocol. Static content lives on
      // GitHub Pages and solo records go through the shared sports API.
      if (req.method !== 'GET' || !/^\/room\/[A-Z0-9]{8}$/.test(path)) return fail(404)
      if (req.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return fail(426)
      const origin = req.headers.get('Origin')
      if (origin !== 'https://asobiroom.net' && origin !== 'https://www.asobiroom.net') return fail(403)
      return env.ROOMS.getByName(path.slice(-8)).fetch(req)
    }
    if (!['yacht.internal', 'localhost', '127.0.0.1'].includes(hostname)) return fail(404)
    if (path === '/standings' && ['POST', 'GET'].includes(req.method))
      return env.ROOMS.getByName('yacht-solo-v1').fetch(req)
    if (/^\/room\/[A-Z0-9]{8}$/.test(path) && req.headers.get('Upgrade')?.toLowerCase() === 'websocket')
      return env.ROOMS.getByName(path.slice(-8)).fetch(req)
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405)
    return env.ASSETS.fetch(req)
  },
}
type Member = { token: string; name: string; ready: boolean }
type Table = { seq: number; match: string; game: Game | null; members: Member[]; expires: number }
function empty(): Table {
  return { seq: 0, match: '', members: [], game: null, expires: 0 }
}
const expiry = 1000 * 60 * 60 * 2
// Like Asobiroom GameRoom, one room per code. Hibernation preserves sockets
// during human think time. Only a committed action writes the compact state.
export class YachtRoom extends DurableObject<Env> {
  table: Table
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.table = ctx.storage.kv.get<Table>('table') ?? empty()
    ctx.blockConcurrencyWhile(initPhysics)
  }
  async fetch(req: Request) {
    if (!__YACHT_PUBLIC__ && new URL(req.url).pathname === '/standings') return this.ranks(req)
    if (this.ctx.getWebSockets().length >= 16) return fail(429)
    const [client, ws] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(ws)
    return new Response(null, { status: 101, webSocket: client })
  }
  async ranks(req: Request) {
    const replay = __YACHT_PUBLIC__ ? undefined : await import('../../ops/yacht-replay.mjs')
    if (!replay) return fail(404)
    const { issueRolls, verifyRolls } = replay
    // Same personal-best contract as sports-ranks, isolated from production.
    // Only this isolated preview object can issue a DEV ticket.
    const sql = this.ctx.storage.sql
    sql.exec('CREATE TABLE IF NOT EXISTS solo (id TEXT PRIMARY KEY, name TEXT, score INTEGER, stamp INTEGER)')
    if (req.method === 'POST') {
      try {
        const text = await req.text()
        if (text.length > 1800) return fail(413)
        const entry = JSON.parse(text)
        const { id, playerId, name, hands, action, board, mode } = entry
        if (!validToken(id) || !validToken(playerId) || board !== 'yacht-solo-v1' || mode !== 'solo')
          return fail()
        const kv = this.ctx.storage.kv
        let secret = kv.get<string>('roll-key-v1')
        if (!secret) {
          secret = crypto.randomUUID() + crypto.randomUUID()
          kv.put('roll-key-v1', secret)
        }
        if (action === 'start') {
          if ('hands' in entry || 'score' in entry || 'proof' in entry) return fail()
          // Old pages either omit the version (v1) or request their own
          // solver. Keep all signed games on the original leaderboard.
          if (entry.physics !== undefined && !isPhysicsVersion(entry.physics)) return fail()
          return Response.json(await issueRolls(secret, playerId, id, entry.physics))
        }
        if (!clean(name)) return fail()
        await verifyRolls(secret, playerId, entry, previewTables)
        let g = create([clean(name)])
        for (const [i, dice] of hands) g = commit(roll(g, dice), i)
        const score = totals(g.players[0].card).total
        if (!g.over || score !== entry.score) return fail()
        // Synchronous transaction also protects concurrent retries. No raw rolls retained.
        const now = Date.now()
        this.ctx.storage.transactionSync(() => {
          sql.exec(
            'CREATE TABLE IF NOT EXISTS solo_receipts (event TEXT PRIMARY KEY, owner TEXT, score INTEGER, stamp INTEGER)',
          )
          sql.exec('CREATE INDEX IF NOT EXISTS solo_expiry ON solo_receipts(stamp)')
          sql.exec('DELETE FROM solo_receipts WHERE stamp < ?', now - 86400000)
          const old = sql.exec('SELECT owner, score FROM solo_receipts WHERE event=?', id).toArray()[0]
          if (old) {
            if (old.owner !== playerId || old.score !== score) throw Error('event_conflict')
            return
          }
          sql.exec('INSERT INTO solo_receipts VALUES(?,?,?,?)', id, playerId, score, now)
          sql.exec(
            'INSERT INTO solo VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET score=excluded.score,name=excluded.name,stamp=excluded.stamp WHERE excluded.score>solo.score',
            playerId,
            clean(name),
            score,
            now,
          )
        })
      } catch {
        return fail()
      }
    }
    return Response.json(
      sql.exec('SELECT name,score FROM solo ORDER BY score DESC, stamp LIMIT 20').toArray(),
    )
  }
  sockets() {
    return this.ctx.getWebSockets().filter((s) => s.readyState === 1 && s.deserializeAttachment())
  }
  seat(ws: WebSocket) {
    return this.table.members.findIndex((m) => m.token === ws.deserializeAttachment())
  }
  send(ws: WebSocket, event?: EventData, error?: string) {
    const { members, game, seq, match } = this.table
    const tokens = this.sockets().map((s) => s.deserializeAttachment())
    const payload: Snapshot = {
      seat: this.seat(ws),
      seq,
      game,
      match,
      event,
      error,
      names: members.map((m) => m.name),
      ready: members.map((m) => m.ready),
      connected: members.map((m) => tokens.includes(m.token)),
      joined: !!ws.deserializeAttachment(),
    }
    ws.send(JSON.stringify(payload))
  }
  broadcast(event?: EventData) {
    for (const socket of this.sockets()) this.send(socket, event)
  }
  save(event?: EventData) {
    this.table.seq++
    this.table.expires = Date.now() + expiry
    this.ctx.storage.kv.put('table', this.table)
    if (this.table.seq === 1) this.ctx.storage.setAlarm(this.table.expires)
    this.broadcast(event)
  }
  async alarm() {
    if (Date.now() < this.table.expires) return this.ctx.storage.setAlarm(this.table.expires)
    this.table = empty()
    for (const s of this.ctx.getWebSockets()) s.close(4001, 'expired')
    await this.ctx.storage.deleteAll()
  }
  webSocketClose(ws: WebSocket, code: number) {
    if (ws.readyState === 2) ws.close(code === 1000 ? 1000 : 4000)
    this.broadcast()
  }
  webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    const room = this.table,
      members = room.members,
      g = room.game
    try {
      if (typeof data !== 'string' || data.length > 512) throw Error()
      const { op, seq, index, strength, token, name, match } = JSON.parse(data)
      if (!ws.deserializeAttachment()) {
        if (!validToken(token) || !clean(name) || !['join', 'watch', 'create'].includes(op)) throw Error()
        const i = members.findIndex((m) => m.token === token)
        const reject = (error: string) => {
          ws.send(JSON.stringify({ error, joined: false }))
          ws.close(4001)
        }
        if (op === 'create' && members.length && i < 0) return reject('別のコードでもう一度作成してください')
        if (op !== 'create' && !members.length) return reject('ルームが見つかりません')
        if (i < 0 && op !== 'watch' && (members.length >= 4 || g))
          return reject('満員または対戦中です。観戦できます')
        for (const s of this.sockets()) if (s.deserializeAttachment() === token) s.close(4001)
        ws.serializeAttachment(token)
        if (i < 0 && op !== 'watch') {
          members.push({ token, name: clean(name), ready: false })
          this.save()
        } else this.broadcast()
        return
      }
      const i = this.seat(ws)
      if (op === 'sync') return this.send(ws)
      if (op === 'leave') {
        ws.serializeAttachment(null)
        ws.close(1000)
        if (i >= 0) {
          members.splice(i, 1)
          room.game = null
          members.forEach((m) => (m.ready = false))
          this.save()
        }
        return
      }
      if (i < 0) throw Error()
      if (op === 'rematch' && g?.over) {
        // Multiple players can vote against the same result snapshot.
        // Only first votes advance seq after completion. Never accept a
        // stale vote from before the result, or from a different match.
        const resultSeq = room.seq - members.filter((m) => m.ready).length
        const sameResult =
          match === room.match && Number.isInteger(seq) && seq >= resultSeq && seq <= room.seq
        // Older open tabs have no match field and still need the exact seq.
        if (!sameResult && !(match === undefined && seq === room.seq)) throw Error()
        if (members[i].ready) return this.send(ws)
      } else if (seq !== room.seq) throw Error()
      if (op === 'start' && !g && i === 0 && members.length >= 2) {
        const live = this.sockets()
        if (!members.every((_, n) => live.some((s) => this.seat(s) === n))) throw Error()
        room.game = create(members.map((m) => m.name))
        room.match = crypto.randomUUID()
      } else if (op === 'rematch' && g?.over) {
        members[i].ready = true
        if (members.every((m) => m.ready)) {
          members.forEach((m) => (m.ready = false))
          room.game = create(members.map((m) => m.name))
          room.match = crypto.randomUUID()
        }
      } else {
        if (!g || g.over || g.turn !== i) throw Error()
        if (op === 'throw') {
          const n = g.held.filter((h) => !h).length
          if (!n || g.rolls >= 3 || !Number.isFinite(strength) || strength < 0 || strength > 1) throw Error()
          const seed = crypto.getRandomValues(new Uint32Array(1))[0]
          room.game = roll(g, simulate(seed, n, strength, false).faces)
          return this.save({ kind: 'throw', seed, strength, version: currentPhysics })
        }
        if (op === 'toggle') room.game = toggle(g, index)
        else if (op === 'commit') room.game = commit(g, index)
        else throw Error()
        return this.save({ kind: op, index })
      }
      this.save()
    } catch {
      if (ws.deserializeAttachment()) this.send(ws, undefined, '操作できません。最新の盤面を確認してください')
      else ws.close(4001)
    }
  }
}
