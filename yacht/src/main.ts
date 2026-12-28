import { Studio } from './studio.ts'
import {
  clock,
  button,
  el,
  esc,
  profile,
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
import { Effects, focus, sleep } from './effects.ts'
import { draw, initSheet, roles, summary } from './sheet.ts'
import { close, guide, panel, option, settings, setup, results, records } from './panels.ts'

const effects = new Effects()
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
const speedLabels = ['通常', '2倍速', '4倍速', 'スキップ']
const speeds = [1, 2, 4, 1000]
const isCPU = () => session?.mode === 'cpu' && game.turn !== 0
const speed = () => (isCPU() ? prefs.speed : 1)
const human = () => session && !game.over && !isCPU() && (!net || seat === game.turn)
const allowed = () => !!human() && !busy && !locked && !clock.paused && !el('dialog').hasAttribute('open')
const canRoll = () => allowed() && game.rolls < 3 && game.held.includes(false)

function refresh() {
  if (!session) return
  const cpuTurn = isCPU(),
    free = game.held.filter((h) => !h).length
  const blocked = !human() || busy || locked
  draw(game, chosen, blocked)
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
      : busy
        ? ''
        : game.rolls === 0
          ? '長押しでカップを振る'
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
  studio.keep(i, game.held[i])
  if (speed() < 5) sound.keep(game.held[i])
  saveState()
  refresh()
}
function saveState() {
  if (session) {
    session.game = game
    persist(session)
  }
}
async function throwDice(power: number, seed = randomSeed(), authority?: Game) {
  const s = session
  if (!s) return
  busy = true
  chosen = -1
  studio.highlight([])
  s.pending = { seed, strength: power }
  saveState()
  refresh()
  if (speed() <= 4) sound.leather()
  const shot = await physics.run({ seed, strength: power, count: game.held.filter((h) => !h).length })
  if (session !== s) return

  const rolled = roll(game, shot.faces)
  if (authority && rolled.dice.some((d, i) => d !== authority.dice[i])) {
    studio.reset(authority.dice, authority.held)
    toast('ルームの確定結果に同期しました')
  } else {
    studio.throwStart(shot)
    let recovered = false,
      elapsed = 0,
      last = clock.performance.now(),
      impact = 0
    await new Promise<void>((resolve) => {
      const play = (now: number) => {
        if (session !== s) return resolve()
        elapsed += (Math.max(0, now - last) * speed()) / 1000
        last = now
        if (speed() > 4) elapsed = shot.duration
        studio.throwAt(elapsed)
        if (shot.retries && !recovered && elapsed >= shot.corrections[0].time && speed() <= 4) {
          toast('不安定なダイスを再投球（回数はそのまま）', 1150)
          recovered = true
        }
        const contacts = []
        while (impact < shot.impacts.length && shot.impacts[impact].time <= elapsed) {
          const e = shot.impacts[impact++]
          if (speed() <= 4 && elapsed - e.time < 0.25) contacts.push(e)
        }
        contacts.sort((a, b) => b.speed - a.speed).forEach(sound.impact)
        if (elapsed >= shot.duration) resolve()
        else clock.requestAnimationFrame(play)
      }
      clock.requestAnimationFrame(play)
    })
  }
  if (session !== s) return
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
  const current = el('points'),
    start = clock.performance.now()
  const counter = (t: number) => {
    if (session !== s || old !== game) return
    const x = Math.min(1, ((t - start) * rate) / (bonus ? 870 : 330))
    current.textContent = Math.round(before.total + (after.total - before.total) * x) + '点'
    if (x < 1) clock.requestAnimationFrame(counter)
  }
  clock.requestAnimationFrame(counter)
  if (bonus) {
    el('bonus').innerHTML =
      '<b>上段 ' + after.upper + ' / 63</b><meter min="0" max="63" value="63"></meter><strong>+35</strong>'
    el('bonus').animate([{ background: '#ffd567' }, { background: '#fff3be' }], {
      duration: 600,
      iterations: 2,
    })
  }
  if (next.over) lastBest = record(s, seat)
  await effects.play(studio, old.dice, i, earned, bonus, rate)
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
  const i = chosen,
    old = game
  const yes = () => {
    close()
    if (game !== old || !allowed()) return
    if (net) send('commit', { index: i })
    else void bank(i)
  }
  if (!scores(game.dice)[i])
    panel(
      '0点で記入しますか？',
      '<p>' +
        roles[i] +
        'はこの試合でもう使えなくなります。</p>' +
        option('zero', '0点で確定', 'solid danger') +
        option('back', '戻る'),
      { zero: yes, back: close },
    )
  else yes()
}
async function think() {
  const s = session
  if (!s || busy || !isCPU() || game.over) return
  busy = true
  refresh()
  await sleep(460 / speed())
  if (session !== s) return
  if (game.rolls) {
    const { category, held } = await cpu.run({ game, level: s.level })
    if (session !== s) return
    if (category !== null) return bank(category)
    held.forEach((v, i) => {
      if (game.held[i] !== v) applyHold(toggle(game, i), i)
    })
    await sleep(440 / speed())
    if (session !== s) return
  }
  return throwDice(0.5)
}
function finish() {
  if (!session) return
  const { mode, names, level } = session
  sound.success(12)
  results(
    game,
    lastBest,
    () => {
      if (net) {
        net.send('rematch')
        button('again').textContent = '全員の再戦希望を待っています'
        return
      }
      start({ names, mode, level })
    },
    home,
    seat,
  )
}
function home() {
  net?.stop()
  net = undefined
  lastSeq = -1
  session = null
  effects.clear()
  close()
  studio.title()
  el('app').className = 'title'
  button('resume').hidden = !restore()
  button('solo').classList.toggle('primary', button('resume').hidden)
  if (location.search) history.replaceState(null, '', location.pathname)
}
function seatPlayers(s: Session) {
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
  const s = resume ?? { ...config, game: create(config.names), hands: [], id: crypto.randomUUID() }
  seatPlayers(s)
  saveState()
  if (!resume) track('start')
  if (s.pending) void throwDice(s.pending.strength, s.pending.seed)
  else void think()
}
async function receive(next: Snapshot) {
  const conn = net
  if (!conn) return
  locked = false
  seat = next.seat
  if (next.error) {
    studio.shake(null)
    toast(next.error)
  }
  const g = next.game
  if (!g) {
    session = null
    lastSeq = next.seq
    effects.clear()
    studio.title()
    el('app').className = 'title'
    conn.waiting(home)
    return
  }
  if (!session || session.id !== next.match || next.seq > lastSeq + 1) {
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
  if (evt?.kind === 'throw') await throwDice(evt.strength, evt.seed, g)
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
            if (net === c) await receive(next)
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
  if (!session) return
  if (game.over) return finish()
  panel(
    'ゲームメニュー',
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
  document.addEventListener('yacht:failed', failure)
  room.connect({ active: () => !!session && !game.over, online: () => !!net })
  studio = new Studio(el<HTMLCanvasElement>('board'))
  physics.init()
  quality()
  await studio.ready
  const drawFrame = (t: number) => {
    studio.render(t)
    clock.requestAnimationFrame(drawFrame)
  }
  drawFrame(clock.performance.now())
  initSheet(choose, guide)
  controls(studio, canRoll, tryRoll, changeHold)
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
  el('help').onclick = () => guide()
  el('settings').onclick = () => settings(quality)
  el('menuBtn').onclick = menu
  el('compare').onclick = () => panel('得点表', summary(game))
  el('confirm').onclick = confirm
  el('dismiss').onclick = finishGuide
  el('speed').onclick = () => {
    prefs.speed = speeds[(speeds.indexOf(prefs.speed) + 1) % 4]
    update()
    refresh()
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
      if ((e.target as Element)?.closest('button')) sound.click()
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
      net?.stop(false)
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
