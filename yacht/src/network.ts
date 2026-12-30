import { el, button, profile, esc } from './common.ts'
import { panel, option } from './panels.ts'
import type { Snapshot } from './protocol.ts'
export const invite = new URL(location.href).searchParams.get('room') ?? ''
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const code = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => alphabet[b % 32]).join('')
type Join = 'create' | 'join' | 'watch'
export function lobby(enter: (id: string, op: Join) => void, problem = '') {
  const open = (op: Join) => {
    const id = op === 'create' ? code() : el<HTMLInputElement>('code').value.trim().toUpperCase()
    if (/^[A-Z0-9]{8}$/.test(id)) enter(id, op)
    else el('problem').textContent = '8文字のルームコードを入力してください'
  }
  panel(
    'オンライン対戦',
    `<p>2〜4人で対戦。${__YACHT_PUBLIC__ ? 'コードや招待URLを友だちに送って遊べます。' : '招待相手にもDEVのログインが必要です。'}</p>
 <p id="problem">${esc(problem)}</p>` +
      option('make', 'ルーム作成', 'gold') +
      `<label>ルームコード<input id="code" maxlength="8" autocapitalize="characters" placeholder="8文字" value="${esc(invite.slice(0, 8))}"></label>` +
      option('join', 'コードで参加') +
      option('watch', '観戦する'),
    { make: () => open('create'), join: () => open('join'), watch: () => open('watch') },
  )
}
export class Connection {
  state?: Snapshot
  socket?: WebSocket
  stopped = false
  joined = false
  private retry = 0
  private delay = 0
  private response = 0
  private token: string
  private code: string
  private op: Join
  private onState: (next: Snapshot) => void
  private onFail: (msg: string) => void
  constructor(id: string, op: Join, change: (s: Snapshot) => void, fail: (message: string) => void) {
    this.code = id
    this.op = op
    this.onState = change
    this.onFail = fail
    let token = crypto.randomUUID() as string
    try {
      const key = (__YACHT_PUBLIC__ ? 'asobiroom.yacht.room.' : 'yacht.room.') + id
      token = sessionStorage.getItem(key) || token
      sessionStorage.setItem(key, token)
    } catch {}
    this.token = token
    this.open()
  }
  open() {
    if (this.stopped) return
    const url = __YACHT_PUBLIC__
      ? new URL('wss://asobiroom-yacht.aza106302.workers.dev/room/' + this.code)
      : new URL('./room/' + this.code, location.href)
    if (!__YACHT_PUBLIC__) url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const ws = (this.socket = new WebSocket(url))
    const timer = setTimeout(() => {
      if (ws.readyState === 0) ws.close()
    }, 7500)
    ws.onopen = () => {
      clearTimeout(timer)
      if (this.stopped || this.socket !== ws) return
      ws.send(JSON.stringify({ op: this.op, name: profile(), token: this.token }))
      this.expectReply(ws)
    }
    ws.onmessage = (e) => {
      if (this.stopped || this.socket !== ws) return
      const state: Snapshot = JSON.parse(e.data)
      clearTimeout(this.response)
      if (!state.joined) {
        this.stop(false)
        this.onFail(state.error || '接続できませんでした')
        return
      }
      this.joined = true
      this.retry = 0
      if (this.op === 'create') this.op = 'join'
      this.state = state
      this.onState(state)
    }
    ws.onclose = (e) => {
      clearTimeout(timer)
      if (this.stopped || this.socket !== ws) return
      clearTimeout(this.response)
      if (e.code === 4001 || this.retry >= 5) {
        this.stop(false)
        this.onFail(
          e.code === 4001 ? 'この接続は終了しました' : '通信に失敗しました。ルームコードで再接続できます',
        )
        return
      }
      this.delay = window.setTimeout(() => this.open(), Math.min(8000, 650 * 2 ** this.retry++))
    }
  }
  // An open socket can go silent after switching mobile networks. Ask
  // for the authoritative card once. Never resend a throw, toggle or score.
  private expectReply(ws: WebSocket, sync = false) {
    clearTimeout(this.response)
    this.response = window.setTimeout(
      () => {
        if (this.stopped || this.socket !== ws) return
        if (sync && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ op: 'sync' }))
          this.expectReply(ws)
          return
        }
        ws.close()
      },
      sync ? 4000 : 7500,
    )
  }
  send(op: string, details = {}) {
    if (this.socket?.readyState !== 1) return false
    const match = op === 'rematch' ? this.state?.match : undefined
    this.socket.send(JSON.stringify({ op, seq: this.state?.seq, ...details, match }))
    if (op === 'throw' || op === 'toggle' || op === 'commit') this.expectReply(this.socket, true)
    return true
  }
  stop(leave = true) {
    if (leave) this.send('leave')
    this.stopped = true
    clearTimeout(this.delay)
    clearTimeout(this.response)
    this.socket?.close()
  }
  waiting(exit: () => void) {
    const state = this.state
    const url = new URL('./', location.href)
    url.searchParams.set('room', this.code)
    const list = state?.names
      .map(
        (n, i) =>
          `<p>${i + 1}. ${esc(n)}　${i === state.seat ? '（あなた）' : ''}${!state.connected[i] ? '再接続待ち' : ''}</p>`,
      )
      .join('')
    panel(
      'ルーム　' + this.code,
      (list || '<p>接続中…</p>') +
        (state ? option('copy', '招待URLをコピー') : '') +
        (state && state.seat === 0 && state.names.length >= 2 && state.connected.every(Boolean)
          ? option('start', '対戦開始', 'gold')
          : '<p>2人以上そろうと作成者が開始できます。</p>') +
        option('leave', '退室'),
      {
        copy: async () => {
          try {
            await navigator.clipboard.writeText(url.href)
            button('copy').textContent = 'コピーしました'
          } catch {
            el('copy').outerHTML = '<input readonly value="' + esc(url.href) + '">'
          }
        },
        start: () => this.send('start'),
        leave: exit,
      },
      exit,
    )
  }
}
