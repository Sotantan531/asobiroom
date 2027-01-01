import { STEP, JUMP_NOW, LENGTH, clamp, isPet } from './rules.js'

// The next guest can start reaching before the current guest has missed.
// Simultaneous hands share one warning. A second grab by the same guest
// stays in slot one until both attempts are over.
export function handCues(run) {
  let current
  for (let i = run.cursor; i < run.events.length; i++) {
    const e = run.events[i]
    if (e.plate || e.done) continue
    if (!e.warned) break
    if (!current) current = e
    else if (e.d !== current.d) return { current, next: e }
  }
  return { current }
}

export function dodgeDirection(hand) {
  return hand.pair ? 'ジャンプ' : hand.side > 0 ? '◀ 左へ' : '右へ ▶'
}

// A second-lap guest can start moving before the lap counter changes.
// Decide per seat, including the queued one, so their answer never flashes.
function guided(run, hand) {
  return hand && !run.laps && hand.d < LENGTH
}

export function prompt(run, hand) {
  if (!guided(run, hand)) return ''
  if (hand.pair) return run.eta(hand) < JUMP_NOW ? '今だ！ ジャンプ' : '準備！ 二重でジャンプ'
  const side = hand.side > 0 ? '右' : '左'
  if (hand.move === 'alien') return side + 'に宇宙人！ ' + dodgeDirection(hand)
  const action = hand.missed
    ? 'もう一度！'
    : hand.move === 'cat'
      ? side + 'から猫！'
      : hand.move === 'dog'
        ? side + 'の犬が2回！'
        : side + 'から' + (hand.retry ? '2回！' : '手！')
  return action + ' ' + dodgeDirection(hand)
}

function source(hand) {
  return !hand ? '' : hand.pair ? '両側' : hand.side > 0 ? '右' : '左'
}

// The rim shows danger, never the safe side. Staggered attacks use a
// separate wind-up by the rail. Only a pair lights both sides of the rim.
export function signals(run) {
  const { current, next } = run.caught ? {} : handCues(run)
  // Keep holding for consecutive grabs from the same rail. Sparks
  // matter when the side changes or another jump must be timed.
  const preview = next && (next.pair || current.pair || next.side !== current.side)
  return {
    current,
    next,
    red: source(current),
    closing: !!current && run.eta(current) < JUMP_NOW,
    glint: preview ? source(next) : '',
    banner: prompt(run, current),
    following: guided(run, next) ? dodgeDirection(next) : '',
  }
}

export function soundCue(name, e) {
  if (isPet(e) || e?.move === 'alien') {
    if (name === 'warning') return e.move
    if (name === 'caught') return e.move + 'Catch'
  }
  return name
}

export function captureLine(e, end) {
  const finish = end > 2.92
  if (e.move === 'alien') return finish ? '地球、ウマイ。' : 'サンプル確保！'
  if (e.move === 'cat') return finish ? 'これは渡さニャい。' : '肉球で確保！'
  if (e.move === 'dog') return finish ? 'おかわりだワン！' : 'お手で確保！'
  return finish ? 'ごちそうさまでした。' : '一皿、いただきます！'
}

// The game, local highlights and input tests all read the same cues. Guests
// comment on the action off to one side. Only the banner instructs input.
const chatter = [
  '',
  'えっ、今の寿司、逃げた？',
  'あの寿司、また来たぞ！',
  '今度こそ取ってやる！',
  '店員さん！ あの皿です！',
  'ちょっと、速すぎるよ！',
  '寿司に追い越された…',
  'まさか、また一周？',
  'みんな、次こそ頼むぞ！',
  '全員であの皿を取れー！',
]
const uproar = [
  '全員であの皿を取れー！',
  '厨房からも応援、頼む！',
  'あの寿司、止まらないぞ！',
  '今日こそ食べるぞ！',
]
export function crowdCue(run, current) {
  if (run.caught) return
  const since = (run.ticks - run.lapStart) * STEP
  const age = (run.ticks - run.perfectAt) * STEP
  const say = (text, side, t, life, strong = false) => ({
    text,
    side,
    strong,
    alpha: clamp(Math.min((t + 0.04) * 13, (life - t) * 6)),
  })
  if (age < 0.73) return say('あっ！', run.perfectSide, age, 0.73, true)
  if (current?.move === 'alien') {
    const t = current.warning - run.eta(current)
    if (t < 1.32) return say('地球ノ寿司、発見。', current.side, t, 1.32)
  }
  if (isPet(current) && !current.missed) {
    const t = current.warning - run.eta(current)
    if (t < 1.02) return say(current.move === 'cat' ? 'ニャッ！' : 'ワン、ワン！', current.side, t, 1.02)
  }
  const lap = run.laps
  if (lap > 0 && since < 1.55)
    return say(lap < 9 ? chatter[lap] : uproar[(lap - 9) % uproar.length], lap % 2 ? 1 : -1, since, 1.55)
  const helper = run.events.find((e) => e.signal && !e.done && e.d > run.distance && e.d - run.distance < 3.4)
  if (helper) {
    const before = run.eta(helper)
    if (before < 2.14 && before > 0.95) return say('ねえ、あれ取って！', helper.side, 2.14 - before, 1.19)
  }
  if (!current) return
  const seconds = run.eta(current)
  const line = {
    student: 'もう一回狙うぞ！',
    feint: '取るぞ…と見せて！',
    chase: '逃がさないぞ！',
    choice: 'やっぱりこっち！',
    steal: '横からいただき！',
    staff: 'お下げします！',
    eater: '二皿いっぺんに！',
  }[current.move]
  if (line && seconds > 0.07) {
    const lead = current.move === 'choice' ? 0.94 : current.warning
    if (
      seconds < lead &&
      (lap < 5 || current.move === 'steal' || Math.floor((current.d / LENGTH) * 30) % 3 === 0)
    )
      return say(line, current.side, lead - seconds, lead - 0.07)
  }
}

// A simultaneous pincer awards one dodge per guest. The HUD and the saved
// movie have one caption each, so display the sum for that physics step.
export function bonusCue() {
  let previous, tick, points
  return (run, name, value) => {
    const pair = previous === run && tick === run.ticks
    previous = run
    tick = run.ticks
    points = pair ? points + value : value
    const tag =
      pair || name === 'pair'
        ? 'ダブル！ '
        : name === 'perfect'
          ? '超ギリギリ！ '
          : name === 'close'
            ? 'ギリギリ！ '
            : ''
    const chain = run.combo > 1 ? run.combo + ' コンボ ' : ''
    return tag + chain + '+' + points
  }
}

// A bounded local action log, independent of score uploads. Two alternating
// checkpoints cover the last eight seconds even when a run spans hours.
// Keep seat objects shared with the world so that the animated guest and
// the scorer still refer to the same seat when a checkpoint is restored.
const span = Math.round(8 / STEP)
const copyRun = (run) =>
  Object.assign(Object.create(Object.getPrototypeOf(run)), run, {
    events: run.events.map((e) => ({ ...e })),
    emit() {},
  })

export class Highlights {
  frames = new Uint8Array(2 * span)
  checkpoints = []
  add(run, input) {
    const index = run.ticks % this.frames.length
    if (index % span === 0) this.checkpoints[index / span] = copyRun(run)
    this.frames[index] = input
  }
  replay(last, emit) {
    const start = Math.max(0, last.ticks - span)
    const run = copyRun(this.checkpoints[Math.floor(start / span) % 2])
    const until = (tick) => {
      while (!run.caught && run.ticks < tick && run.ticks < last.ticks)
        run.step(this.frames[run.ticks % this.frames.length])
    }
    until(start)
    run.emit = emit
    const duration = (last.ticks - start) * STEP
    return {
      run,
      duration,
      advance(seconds) {
        until(start + Math.floor(seconds / STEP + 1e-6))
      },
    }
  }
}
