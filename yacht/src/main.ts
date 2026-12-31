import { frameStep, revealTime, throwTime } from './playback.ts'
import { currentPhysics, type PhysicsVersion } from './dimensions.ts'
import { contacts } from './contacts.ts'
import { ThrowMixer } from './mixer.ts'
import { Studio } from './studio.ts'
import {
  clock,
  button,
  el,
  esc,
  profile,
  player,
  randomSeed,
  prefs,
  room,
  key,
  read,
  save,
  toast,
  track,
  update,
} from './common.ts'
import { type Game, create, roll, toggle, commit, scores, totals } from './rules.ts'
import { type Setup, type Session, record, restore, persist } from './storage.ts'
import { type Snapshot } from './protocol.ts'
import { Connection, invite, lobby } from './network.ts'
import * as sound from './audio.ts'
import { controls } from './input.ts'
import { physics, cpu } from './tasks.ts'
import { Effects, focus } from './effects.ts'
import { draw, drawBonus, initSheet, roles, summary } from './sheet.ts'
import { close, guide, panel, option, settings, setup, results, records, ranks } from './panels.ts'
import { orient } from './orient.ts'
import { plan, pack, type Ticket } from './roll-input.ts'
import { initRankings, startRolls } from './rankings.ts'

const effects = new Effects()
let stopThinking: (() => void) | undefined
let cancelReplay: (() => void) | undefined
let cancelPress: (() => void) | undefined
function interrupt() {
  cancelPress?.()
  stopThinking?.()
  cancelReplay?.()
  effects.clear()
  sound.endThrow()
  sound.endAward()
}
let studio: Studio,
  game: Game,
  session: Session | null = null
let net: Connection | undefined,
  seat = 0,
  lastSeq = -1
let chosen = -1,
  busy = false,
  locked = false,
  first = !read(key + 'learned', false)
let lastBest = false
let advanceThrow: ((now: number) => void) | undefined
let lastPerformance = ''

const speedLabels = ['通常', '2倍速', '4倍速', 'スキップ']
const speeds = [1, 2, 4, 1000]
const isCPU = () => session?.mode === 'cpu' && game.turn !== 0
// A slow peer may already have the next authoritative update. Skip the
// outdated audiovisual playback, but still verify every throw in order.
const speed = () => {
  if (net?.state && net.state.seq > lastSeq) return 1000
  return isCPU() ? prefs.speed : 1
}
const human = () => session && !game.over && !isCPU() && (!net || seat === game.turn)
const allowed = () => !!human() && !busy && !locked && !clock.paused && !el('dialog').hasAttribute('open')
const canRoll = () => allowed() && game.rolls < 3 && game.held.includes(false)

function refresh() {
  if (!session) return
  const cpuTurn = isCPU(),
    free = game.held.filter((h) => !h).length
  const blocked = !human() || busy || locked
  draw(game, chosen, blocked, !!session.pending)
  const r = button('roll')
  r.disabled = blocked || game.rolls === 3 || !free
  r.textContent = game.over
    ? '終了'
    : locked
      ? '通信中…'
      : busy
        ? 'プレイ中'
        : cpuTurn
          ? '思考中'
          : !human()
            ? '待機中'
            : !free
              ? '全てキープ'
              : game.rolls === 3
                ? '投球終了'
                : game.rolls
                  ? '振り直す'
                  : '振る'
  const hint = game.over
    ? ''
    : !human()
      ? seat < 0
        ? '観戦中'
        : game.players[game.turn].name + ' の手番'
      : locked
        ? 'ルームに確認中…'
        : busy
          ? ''
          : game.rolls === 0
            ? 'タップで投球\n長押しで強さを調整'
            : game.rolls === 3 || !free
              ? '得点表から役を選択'
              : free < 5
                ? 'キープ ' + (5 - free) + '個 ／ 残り ' + free + '個'
                : 'タップでキープ'
  const possible = game.rolls && !blocked ? scores(game.dice) : []
  const made = [11, 10, 8, 7, 9].find((i) => possible[i] && pUnused(i))
  function pUnused(i: number) {
    return game.players[game.turn].card[i] === null
  }
  el('hint').textContent =
    made !== undefined && free === 5 ? roles[made] + '　' + possible[made] + '点' : hint
  el('speed').hidden = !cpuTurn || game.over
  el('speed').textContent = speedLabels[speeds.indexOf(prefs.speed)] + ' »'
  el('coach').hidden = !first || blocked || !!net
  el('coach').querySelector('span')!.textContent =
    chosen !== -1
      ? '⑤ 点数を確認して確定'
      : !game.rolls
        ? '① 「振る」を押して始めよう'
        : game.rolls > 1
          ? '④ 空いている役を選ぼう'
          : free === 5
            ? '② 残したいサイコロをタップ'
            : '③ 残りを振り直そう'
}
function finishGuide() {
  first = false
  save(key + 'learned', true)
  el('coach').hidden = true
}
function choose(i: number) {
  if (!allowed() || !game.rolls || game.players[game.turn].card[i] !== null) return
  cancelPress?.()
  chosen = chosen === i ? -1 : i
  if (chosen < 0 || !scores(game.dice)[chosen]) studio.highlight([])
  else focus(studio, game.dice, chosen)
  refresh()
}
function send(op: string, data: object) {
  if (!net?.send(op, data)) {
    studio.shake(null)
    toast('再接続中です')
    return
  }
  locked = true
  refresh()
}
function changeHold(i: number) {
  if (!allowed() || !game.rolls || game.rolls === 3) return
  if (net) return send('toggle', { index: i })
  applyHold(toggle(game, i), i)
}
function applyHold(next: Game, i: number) {
  game = next
  chosen = -1
  studio.highlight([])
  const owner = session,
    on = game.held[i]
  studio.keep(i, on, () => {
    if (session === owner && speed() < 5 && !session?.pending && !effects.advance) sound.keep(on)
  })
  saveState()
  refresh()
}
function saveState() {
  if (session) {
    session.game = game
    persist(session)
  }
}
// Fetch once while the opening sheet is displayed. Do not attach a late
// ticket to a local game, a retry or a different restored save.
const starts = new WeakMap<Session, Promise<Ticket | undefined>>()
async function throwDice(
  power: number,
  seed = randomSeed(),
  authority?: Game,
  serverVersion?: PhysicsVersion,
) {
  const s = session
  if (!s) return
  busy = true
  chosen = -1
  sound.endAward()
  studio.highlight([])
  const firstRoll = starts.get(s)
  if (firstRoll) {
    starts.delete(s)
    refresh()
    let timer = 0
    const ticket = await Promise.race([
      firstRoll,
      new Promise<undefined>((resolve) => {
        timer = window.setTimeout(() => resolve(undefined), 1200)
      }),
    ])
    clearTimeout(timer)
    if (session !== s) return
    if (ticket) s.proof = { ...ticket, turns: [] }
    else if (__YACHT_PUBLIC__ ? player()?.publishCommunity?.() : prefs.share)
      toast('ランキングに接続できないため、今回は端末に記録します')
  }
  const t = s.hands.length
  let input: ReturnType<typeof plan> | undefined
  if (s.mode === 'solo' && s.proof) {
    try {
      input = plan(s.proof, t, game.rolls, game.held, power)
      if (
        !Array.isArray(s.proof.turns) ||
        (s.proof.turns[t]?.length ?? 0) !== game.rolls ||
        (s.proof.turns[t] !== undefined && !Array.isArray(s.proof.turns[t])) ||
        (s.pending && (input.seed !== seed || input.strength !== power))
      )
        throw Error('saved proof')
      seed = input.seed
      power = input.strength
    } catch {
      delete s.proof
      input = undefined
    }
  }
  // A saved roll with no version predates the lighter gravity. An in-flight
  // room roll always follows its server, even across a rolling deployment.
  const version = authority
    ? (serverVersion ?? 1)
    : (s.proof?.v ?? (s.pending ? (s.pending.version ?? 1) : currentPhysics))
  s.pending = { seed, strength: power, version }
  saveState()
  refresh()
  const waiting = clock.setTimeout(() => {
    if (session === s && !isCPU()) el('hint').textContent = '投球を準備中…'
  }, 650)
  const shot = await physics
    .run({ seed, strength: power, count: game.held.filter((h) => !h).length, version })
    .catch(() => undefined)
  clock.clearTimeout(waiting)
  if (session !== s) return
  if (el('hint').textContent === '投球を準備中…') el('hint').textContent = ''
  if (input && shot) orient(shot, input.axes)
  const rolled = shot ? roll(game, shot.faces) : authority
  if (!rolled) {
    studio.shake(null)
    return retryTurn(() => void throwDice(power, seed))
  }
  if (authority && (!shot || rolled.dice.some((d, i) => d !== authority.dice[i]))) {
    studio.reset(authority.dice, authority.held)
    toast('ルームの確定結果に同期しました')
  } else if (shot) {
    studio.throwStart(shot)
    const reduced = prefs.reduced
    const hits = contacts(shot.impacts, reduced)
    const mixer = new ThrowMixer(hits)
    const lastHit = hits.at(-1)?.time ?? 0
    const reveal = revealTime(shot.duration, reduced ? lastHit : throwTime(lastHit))
    let recovered = false,
      played = 0,
      last = 0,
      start = 0,
      frames = 0,
      stalled = false,
      measured = speed() === 1 && !document.hidden
    await new Promise<void>((resolve) => {
      cancelReplay = () => {
        cancelReplay = advanceThrow = undefined
        resolve()
      }
      // Advance on the very frame that will draw the pose. A second rAF
      // would let the soundtrack run one frame ahead of the visible throw.
      advanceThrow = (now: number) => {
        if (session !== s) {
          advanceThrow = undefined
          return resolve()
        }
        if (!frames++) {
          start = last = now
          if (speed() <= 4) sound.leather()
        }
        if (speed() !== 1 || document.hidden) measured = false
        if (now - last > 1000) stalled = true
        const rate = speed()
        const step = frameStep((now - last) / 1000, played)
        played += step * rate
        last = now
        // Do not turn a few seconds of missed display frames into a long
        // series of repeated shakes. The solver has already settled the dice.
        const overdue = now - start > 1000 * (shot.duration + 2.5)
        const elapsed = rate > 4 || overdue ? shot.duration : reduced ? played : throwTime(played)
        studio.throwAt(elapsed >= reveal ? shot.duration : elapsed)
        if (shot.retries && !recovered && elapsed >= shot.corrections[0].time && speed() <= 4) {
          toast('不安定なダイスを再投球（回数はそのまま）', 1150)
          recovered = true
        }
        if (overdue) sound.endThrow()
        else mixer.update(played, step, rate)
        if (elapsed >= reveal) {
          cancelReplay = advanceThrow = undefined
          if (!__YACHT_PUBLIC__ && measured && frames > 2 && now > start) {
            // Keep slow samples visible in DEV, with their actual elapsed
            // time and a label so they are not mistaken for steady playback.
            const fps = ((frames - 1) * 1000) / (now - start)
            const note = overdue ? '（演出短縮）' : stalled ? '（描画の中断を含む）' : ''
            lastPerformance = '直前の等速投球　' + fps.toFixed(1) + ' FPS' + note
          }
          resolve()
        }
      }
    })
  }
  if (session !== s) return
  if (input && s.proof) {
    const turn = (s.proof.turns[t] ??= [])
    turn.push([input.hold, input.level, seed, pack(rolled.dice)])
  }
  game = authority ?? rolled
  delete s.pending
  saveState()
  if (speed() <= 4) sound.settle()
  const yacht = game.dice.every((n) => n === game.dice[0])
  if (yacht) {
    if (game.players[game.turn].card[11] === null) {
      // Reveal the settled hand and its offer together, keeping input locked.
      refresh()
      el('hint').textContent = 'ヨット成立！'
      el('confirm').textContent = 'ヨットを選ぶと 50点'
      await effects.play(studio, game.dice, 11, 50, false, speed(), true)
    } else toast('5個同じ目！ ヨットは記入済みです')
  }
  if (session !== s) return
  busy = false
  refresh()
  void think()
}
function tryRoll(power: number) {
  if (!canRoll()) return
  if (net) return send('throw', { strength: power })
  void throwDice(power)
}
function retryTurn(action: () => void) {
  panel(
    '試合を一時停止しました',
    '<p>必要なデータを読み込めませんでした。通信を確認してから、同じ手番を再開できます。</p>' +
      option('retryTurn', 'もう一度試す', 'gold') +
      option('saveTurn', '保存してタイトルへ'),
    {
      retryTurn: () => {
        close()
        action()
      },
      saveTurn: home,
    },
    home,
  )
}
async function bank(i: number, authority?: Game) {
  const s = session
  if (!s) return
  busy = true
  chosen = i
  const old = game,
    turn = old.turn,
    rate = speed()
  const next = authority ?? commit(game, i)
  const earned = next.players[turn].card[i]!
  const before = totals(old.players[turn].card),
    after = totals(next.players[turn].card)
  const bonus = after.bonus > before.bonus
  if (s.mode === 'solo') s.hands.push([i, game.dice.slice()])
  s.game = next
  persist(s)
  if (!net && first) finishGuide()
  refresh()
  drawBonus(after)
  const label = el('confirm')
  label.textContent = roles[i] + '　' + earned + '点を記入' + (bonus ? '　＋35' : '')
  label.className = ''
  const ink = el('cat' + i).querySelector<HTMLElement>('.values .now')
  if (ink) {
    ink.className = 'used now'
    if (!prefs.reduced && rate <= 2)
      ink.animate(
        [
          { transform: 'scale(1.18)', opacity: 0.65 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 170 / rate },
      )
  }
  const counter = (progress: number) => {
    const x = Math.min(1, progress / (bonus ? 0.82 : 0.68))
    const value = String(Math.round(before.total + (after.total - before.total) * (1 - (1 - x) ** 2)))
    const sum = el('sum' + turn)
    if (sum.textContent !== value) {
      el('points').textContent = value + '点'
      sum.textContent = value
    }
  }
  if (bonus && rate <= 4 && !prefs.reduced) {
    el('bonus').animate([{ background: '#ffd567' }, { background: '#fff3be' }], {
      duration: 360 / rate,
      iterations: 2,
    })
  }
  if (next.over) lastBest = record(s, seat)
  await effects.play(studio, old.dice, i, earned, bonus, rate, false, counter, next.over)
  if (session !== s) return
  game = next
  busy = false
  chosen = -1
  if (game.over) {
    refresh()
    finish()
    return
  }
  studio.reset()
  refresh()
  if (s.mode === 'local') toast(game.players[game.turn].name + ' の番です', 1150)
  void think()
}
function confirm() {
  if (!allowed() || chosen === -1 || !game.rolls) return
  cancelPress?.()
  // Zero scores use the same explicit confirm button as all other entries.
  if (net) send('commit', { index: chosen })
  else void bank(chosen)
}
// React to a CPU skip immediately, including during its thinking pause.
function thought(ms: number) {
  if (speed() > 4) return Promise.resolve()
  return new Promise<void>((done) => {
    const timer = clock.setTimeout(finish, ms / speed())
    function finish() {
      clock.clearTimeout(timer)
      stopThinking = undefined
      done()
    }
    stopThinking = finish
  })
}
async function think() {
  const s = session
  if (!s || busy || !isCPU() || game.over) return
  busy = true
  refresh()
  await thought(game.rolls ? 270 : 300)
  if (session !== s) return
  if (game.rolls) {
    const decision = await cpu.run({ game, level: s.level }).catch(() => undefined)
    if (session !== s) return
    if (!decision)
      return retryTurn(() => {
        busy = false
        void think()
      })
    const { category, held } = decision
    if (clock.paused)
      await new Promise<void>((resolve) =>
        document.addEventListener('asobi:resume', () => resolve(), { once: true }),
      )
    if (session !== s) return
    if (category !== null) return bank(category)
    const moved = held.some((v, i) => v !== game.held[i])
    held.forEach((v, i) => {
      if (game.held[i] !== v) applyHold(toggle(game, i), i)
    })
    if (moved) await thought(355)
    if (session !== s) return
  }
  return throwDice(0.5)
}
function finish(playSound = true) {
  if (!session) return
  const { mode, names, level } = session
  if (playSound) sound.success(12)
  results(
    game,
    lastBest,
    () => {
      if (net) {
        net.send('rematch')
        button('again').textContent = '全員の再戦希望を待っています'
        return
      }
      start({ names: mode === 'solo' ? [profile()] : names, mode, level })
    },
    home,
    seat,
  )
}
function endSession() {
  if (session && !session.game.over && seat >= 0) track('end')
}
function home() {
  endSession()
  net?.stop()
  net = undefined
  lastSeq = -1
  session = null
  interrupt()
  close()
  studio.title()
  el('app').className = 'title'
  button('resume').hidden = !restore()
  button('solo').classList.toggle('primary', button('resume').hidden)
  if (location.search) history.replaceState(null, '', location.pathname)
}
function seatPlayers(s: Session) {
  interrupt()
  close()
  session = s
  game = s.game
  chosen = -1
  busy = locked = false
  el('app').className = ''
  studio.reset(game.rolls ? game.dice : undefined, game.held)
  refresh()
}
function start(config: Setup, resume?: Session) {
  if (!resume && restore()) {
    panel(
      '新しい試合を始めますか？',
      '<p>保存中の試合は上書きされます。</p>' +
        option('overwrite', '最初から始める', 'gold') +
        option('back', '戻る'),
      {
        overwrite: () => {
          save(key + 'saved', null)
          start(config)
        },
        back: close,
      },
    )
    return
  }
  seat = 0
  const s = resume ?? {
    ...config,
    game: create(config.names),
    hands: [],
    id: crypto.randomUUID(),
    owner: player()?.get().id,
  }
  if (s.mode === 'solo' && !s.pending && !s.hands.length && !s.game.rolls && !('proof' in s && s.proof))
    starts.set(
      s,
      startRolls(s).catch(() => undefined),
    )
  seatPlayers(s)
  saveState()
  if (!resume) track('start')
  if (s.pending) void throwDice(s.pending.strength, s.pending.seed)
  else void think()
}
async function receive(next: Snapshot) {
  const conn = net
  if (!conn) return
  if (locked && next.seq <= lastSeq && !next.error) studio.shake(null)
  locked = false
  seat = next.seat
  if (next.error) {
    studio.shake(null)
    toast(next.error)
  }
  const g = next.game
  if (!g) {
    endSession()
    session = null
    lastSeq = next.seq
    interrupt()
    studio.title()
    el('app').className = 'title'
    conn.waiting(home)
    return
  }
  // A reconnect carries the current card but no incremental event. Even a
  // single missed action (e.g. the previous player's commit) needs a resync.
  const missingAction = !next.event && next.seq > lastSeq && !session?.game.over
  if (!session || session.id !== next.match || next.seq > lastSeq + 1 || missingAction) {
    lastSeq = next.seq
    seatPlayers({ id: next.match, game: g, mode: 'online', level: 0, names: next.names, hands: [] })
    if (g.over) {
      lastBest = record(session!, seat)
      finish()
    } else if (seat >= 0 && read(key + 'online', '') !== next.match) {
      track('start')
      save(key + 'online', next.match)
    }
    return
  }
  if (next.seq <= lastSeq) {
    if (!next.connected.every(Boolean)) toast('再接続を待っています')
    refresh()
    return
  }
  lastSeq = next.seq
  const evt = next.event
  if (evt?.kind === 'throw') await throwDice(evt.strength, evt.seed, g, evt.version)
  else if (evt?.kind === 'toggle') applyHold(g, evt.index)
  else if (evt?.kind === 'commit') await bank(evt.index, g)
  else if (g.over && el('again'))
    el('again').textContent =
      '再戦希望 ' + next.ready.filter(Boolean).length + ' / ' + g.players.length + '人'
}
function online(problem = '') {
  lobby((code, op) => {
    let queue = Promise.resolve()
    const c: Connection = new Connection(
      code,
      op,
      (next) => {
        queue = queue
          .then(async () => {
            if (net !== c) return
            await receive(next)
          })
          .catch(() => {
            if (net === c) {
              lastSeq = -1
              c.send('sync')
            }
          })
      },
      (msg) => {
        home()
        online(msg)
      },
    )
    net = c
    c.waiting(home)
    history.replaceState(null, '', '?room=' + code)
  }, problem)
}
function menu() {
  cancelPress?.()
  if (!session) return
  if (game.over) return finish(false)
  panel(
    'ゲームメニュー',
    (!__YACHT_PUBLIC__ && lastPerformance ? '<p id="fps">' + lastPerformance + '</p>' : '') +
      (net
        ? '<p>ルーム ' +
          esc(net.state?.names.join(' / ') ?? '') +
          '<br>コード ' +
          esc(new URL(location.href).searchParams.get('room') ?? '') +
          '　対戦は進行します。</p>'
        : '') +
      option('continue', 'ゲームに戻る', 'gold') +
      option('options', '設定') +
      option('details', '全員の得点表') +
      option('quit', net ? '退室してタイトルへ' : game.over ? 'タイトルへ戻る' : '保存してタイトルへ'),
    {
      continue: close,
      options: () => settings(quality),
      details: () => panel('得点表', summary(game), {}, menu),
      quit: () =>
        net && seat >= 0 && !game.over
          ? panel(
              '対戦を終了しますか？',
              '<p>退室すると全員が待機画面に戻ります。</p>' + option('exit', '退室する', 'solid danger'),
              { exit: home },
              menu,
            )
          : home(),
    },
  )
}
function quality() {
  studio.setQuality(prefs.quality)
}
function failure() {
  el('loading').hidden = false
  el('loading').innerHTML =
    '読み込みに失敗しました。WebGL 2 と通信を確認してください。' + option('retry', '再読み込み', 'gold')
  el('retry').onclick = () => location.reload()
}
async function boot() {
  room.connect({ active: () => !!session && !game.over, online: () => !!net })
  studio = new Studio(el<HTMLCanvasElement>('board'))
  physics.init()
  quality()
  await studio.ready
  // Leave no recurring game frames on an idle sheet. Movement, resize and
  // restored WebGL state wake the same loop, including after a long pause.
  let queued = 0,
    check = 0,
    requested = 0,
    previous = -Infinity
  function frame(stamp: number) {
    const t = stamp > previous ? stamp : clock.performance.now()
    previous = t
    try {
      advanceThrow?.(t)
      effects.advance?.()
      studio.render(t)
    } catch (error) {
      console.error(error)
      failure()
      return
    } finally {
      queued = 0
    }
    if (studio.moving || advanceThrow || effects.advance) wake()
  }
  // Some mobile browsers drop an outstanding rAF during an app or screen
  // transition. A single paused-clock check covers the whole active loop.
  function checkFrame() {
    check = 0
    if (!queued || !session || document.hidden) return
    const now = clock.performance.now()
    if (now - requested >= 500) {
      clock.cancelAnimationFrame(queued)
      frame(now)
    } else check = clock.setTimeout(checkFrame, 600)
  }
  function wake() {
    if (document.hidden) return
    if (!queued) {
      requested = clock.performance.now()
      queued = clock.requestAnimationFrame(frame)
    }
    if (session && !check) check = clock.setTimeout(checkFrame, 600)
  }
  studio.invalidate = wake
  studio.now = () => clock.performance.now()
  const bounds = new ResizeObserver(wake)
  bounds.observe(el('board'))
  document.addEventListener('visibilitychange', wake)
  wake()
  initSheet(choose, guide)
  cancelPress = controls(studio, canRoll, () => !!session && game.rolls === 0, tryRoll, changeHold)
  const icons = [
    '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 7 0 0 1 16 0v2"/>',
    '<rect x="4" y="6" width="16" height="14" rx="4"/><path d="M12 2v4M8 12v1m8-1v1M9 17h6M1 11v4m22-4v4"/>',
    '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0m0-17a4 4 0 0 1 0 8m1 3q5 1 5 6"/>',
    '<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20"/>',
  ]
  ;['solo', 'cpu', 'local', 'online'].forEach((id, i) =>
    el(id).insertAdjacentHTML(
      'afterbegin',
      '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24">' + icons[i] + '</svg>',
    ),
  )
  el('solo').onclick = () => start({ mode: 'solo', names: [profile()], level: 0 })
  el('cpu').onclick = () => setup(true, start)
  el('local').onclick = () => setup(false, start)
  el('online').onclick = () => online()
  el('records').onclick = records
  el('ranks').onclick = () => ranks()
  initRankings()
  el('help').onclick = () => guide()
  el('settings').onclick = () => settings(quality)
  el('menuBtn').onclick = menu
  el('compare').onclick = () => panel('得点表', summary(game))
  el('confirm').onclick = confirm
  el('dismiss').onclick = finishGuide
  el('speed').onclick = () => {
    prefs.speed = speeds[(speeds.indexOf(prefs.speed) + 1) % 4]
    update()
    if (speed() > 4) {
      stopThinking?.()
      sound.endThrow()
      effects.clear()
    }
    el('speed').textContent = speedLabels[speeds.indexOf(prefs.speed)] + ' »'
  }
  el('resume').onclick = () => {
    const s = restore()
    if (s) start(s, s)
  }
  button('resume').hidden = !restore()
  button('solo').classList.toggle('primary', button('resume').hidden)
  el('loading').hidden = true
  document.addEventListener('pointerdown', sound.unlock, true)
  document.addEventListener('keydown', sound.unlock, true)
  document.addEventListener(
    'click',
    (e) => {
      const control = (e.target as Element)?.closest('button')
      if (control && !control.matches('#roll,#confirm,#skip,#again,#toTitle')) sound.click()
    },
    true,
  )
  let parked = false
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (!clock.paused) parked = room.pause()
    } else if (parked) {
      room.resume()
      parked = false
    }
  })
  addEventListener('pagehide', (e) => {
    if (!e.persisted) {
      clock.cancelAnimationFrame(queued)
      clock.clearTimeout(check)
      net?.stop(false)
      bounds.disconnect()
      document.removeEventListener('visibilitychange', wake)
      studio.invalidate = undefined
      studio.dispose()
      sound.dispose()
      physics.dispose()
      cpu.dispose()
    }
  })
  if (invite) online()
}
boot().catch((e) => {
  console.error(e)
  failure()
})
