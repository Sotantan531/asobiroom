export { choose } from './quiz.mjs'
export const zones = ['洞窟 1', '洞窟 2', '密林 1', '密林 2', '神殿']
export const cues = { chain: 0, board: 0.42, slam: 0.64, text: 0.82, choices: 2.32 }
const rollIn = 1,
  arcTime = 3.5,
  holdStraight = 1.5,
  rolling = 22
export const tuning = {
  intro: 7.4,
  run: 0.8,
  board: 2.85,
  answer: 5,
  practice: 5,
  lock: 4,
  timeout: 1.05,
  rollIn,
  arcTime,
  holdStraight,
  suspense: rollIn + arcTime + holdStraight,
  plunge: 1.6,
  rolling,
  turn: rolling * arcTime,
  forkMouth: 26,
  riverContact: 1.34,
  correct: 1.4,
  transition: 3.8,
  wrong: 2.65,
  finish: 2.5,
  eye: 1.43,
  fov: 57,
  cruise: 62,
  rush: 74,
  dive: 82,
  bounce: 0.013,
  gauge: 1.5,
  tie: 0.745,
}
export const panelTime = (side) => (side ? tuning.lock : tuning.timeout)
export const clamp = (n, k = 1) => Math.min(k, Math.max(0, n))
export function smooth(x) {
  const u = clamp(x)
  return u * u * (3 - 2 * u)
}
export const mix = (a, b, k) => a + (b - a) * k
export class Round {
  constructor(question, zone, start, practice = false) {
    this.question = question
    this.zone = zone
    this.start = start
    this.duration = 1000 * (practice ? tuning.practice : question.seconds || tuning.answer)
    this.end = start + this.duration
    this.side = 0
    this.locked = false
  }
  // Only the deadline can commit a timeout. An actual input is valid on
  // [start, end), and fixes the choice, verdict and bonus in a single step.
  lock(time, side = 0) {
    if (this.locked || !Number.isFinite(time) || time < this.start) return false
    if (side === 0 ? time < this.end : (side !== -1 && side !== 1) || time >= this.end) return false
    this.locked = true
    this.side = side
    this.at = side ? time : this.end
    this.ok = side !== 0 && side === this.question.right
    this.points = this.ok ? 1000 + Math.floor((1000 * (this.end - this.at)) / this.duration) : 0
    return true
  }
}
// Continuous integral of a cubic speed ramp. Distances in metres and time in seconds.
function travel(keys, time) {
  let distance = 0,
    speed = keys[0][1]
  for (let i = 1; i < keys.length; i++) {
    const [at, v] = keys[i - 1],
      [until, w] = keys[i],
      dt = until - at,
      k = clamp((time - at) / dt)
    distance += dt * (v * k + (w - v) * k ** 3 * (1 - 0.5 * k))
    speed = mix(v, w, smooth(k))
    if (time <= until) break
  }
  return { distance, speed }
}
const t = tuning,
  approach = t.run + t.board,
  exit = t.correct + t.transition
// Count the approach backwards from the original first question, so
// adding the mountainside does not move the seeded world or any forks.
const launch = [
  [0, 0],
  [1.2, 4.25],
  [2.6, 4.75],
  [3.25, 6.5],
  [4.4, 15.5],
  [5.55, 25.5],
  [6.1, 28.5],
  [t.intro, 28.5],
]
const cruiseIn = launch.at(-1)[1]
const runAt = 25.6 - (t.run * (cruiseIn + rolling)) / 2
export const startLine = runAt - travel(launch, t.intro).distance
export const mouth = startLine + 7.25
export const crest = mouth + 3.5
export const valley = startLine + travel(launch, 6.1).distance
export const legs = []
for (let i = 0; i < 5; i++) {
  const prev = legs[i - 1],
    final = i === 4,
    pace = t.rolling
  const entry = [
    [0, i ? 16 : cruiseIn],
    [t.run, pace],
    [approach, pace],
  ]
  const opening = prev ? prev.end : runAt,
    ask = opening + travel(entry, approach).distance
  // Both routes stay indistinguishable until the fourth splash has covered the lens.
  const hold = t.suspense
  const turnStart = t.lock + t.rollIn
  // One speed for the countdown, the switch and the straight beyond it.
  const lock = ask + t.answer * pace,
    fork = lock + pace * turnStart,
    straight = fork + t.turn,
    verdict = lock + pace * (t.lock + hold)
  const takeoff = verdict + (i === 3 ? pace * t.plunge : 0)
  // The gate is 12 m ahead. Keep rolling through the opening, then
  // accelerate in the vault and stop at the same treasure alcove.
  const sprint = final
    ? [
        [0, pace],
        [0.4, pace],
        [1, 37.5],
        [2.5, 37.3],
        [3.5, 9],
        [4.25, 0],
      ]
    : [
        [0, pace],
        [0.48, 30],
        [1.6, i === 1 ? 38 : 32],
        [3.65, i === 2 ? 33 : 29],
        [exit, 16],
      ]
  legs.push({
    opening,
    entry,
    ask,
    pace,
    hold,
    lock,
    fork,
    straight,
    verdict,
    takeoff,
    sprint,
    end: takeoff + travel(sprint, exit).distance,
  })
}
export const gate = legs[4].verdict + 12
export function pose(stage, phase, age, duration = t.answer) {
  const l = legs[stage],
    m = (from, keys, dt) => {
      const v = travel(keys, dt)
      return { d: from + v.distance, speed: v.speed }
    }
  switch (phase) {
    case 'HOME':
      return { d: startLine, speed: 0 }
    case 'INTRO':
      return m(startLine, launch, age)
    case 'RUNNING':
    case 'QUESTION_INTRO':
      return m(l.opening, l.entry, age + (phase === 'RUNNING' ? 0 : t.run))
    case 'ANSWERING':
      return { d: mix(l.ask, l.lock, clamp(age / duration)), speed: (l.lock - l.ask) / duration }
    case 'ANSWER_LOCKED':
    case 'SUSPENSE':
      return { d: l.lock + l.pace * (age + (phase === 'SUSPENSE' ? t.lock : 0)), speed: l.pace }
    case 'PLUNGE':
      return { d: l.verdict + age * l.pace, speed: l.pace }
    case 'WRONG': {
      const v = l.pace
      // Stop short of the closed gate as the floor gives way.
      if (stage === 4)
        return m(
          l.takeoff,
          [
            [0, v],
            [0.91, 0],
          ],
          age,
        )
      return m(
        l.takeoff,
        [
          [0, v],
          [0.25, 0.86 * v],
          [1.56, 0],
        ],
        age,
      )
    }
    case 'CORRECT':
    case 'TRANSITION':
      return m(l.takeoff, l.sprint, age + (phase === 'CORRECT' ? 0 : t.correct))
    default:
      return { d: l.end, speed: 0 }
  }
}
export class Journey {
  constructor(onChange = () => {}, chooseQuestion = () => {}) {
    this.onChange = onChange
    this.chooseQuestion = chooseQuestion
    this.phase = 'HOME'
    this.stage = 0
    this.since = 0
    this.routes = []
    this.score = 0
  }
  enter(phase, time) {
    this.since = time
    this.phase = phase
    this.onChange(phase)
  }
  start(time, i = 0, practice = false) {
    this.practice = practice
    this.routes = []
    this.stage = i
    this.history = []
    this.score = 0
    this.round = null
    this.q = null
    this.enter(i ? 'RUNNING' : 'INTRO', time)
  }
  select(side, time) {
    if (this.phase !== 'ANSWERING' || (side !== -1 && side !== 1)) return false
    return this.#lock(side, time)
  }
  #lock(side, time) {
    if (!this.round.lock(time, side)) return false
    // A timeout stays on the straight with no invented turn. Never mutate a
    // previous frame's route array while the renderer is still using it.
    this.routes = this.routes.slice()
    this.routes[this.stage] = side
    this.enter('ANSWER_LOCKED', time)
    return true
  }
  next(time) {
    const p = this.phase,
      r = this.round
    if (p === 'INTRO' || (p === 'TRANSITION' && this.stage < 4)) {
      if (p === 'TRANSITION') {
        if (this.practice) return this.enter('RESULT', time)
        this.stage++
        this.round = this.q = null
      }
      return this.enter('RUNNING', time)
    }
    if (p === 'RUNNING') {
      this.q = this.chooseQuestion(this.stage)
      return this.enter('QUESTION_INTRO', time)
    }
    if (p === 'QUESTION_INTRO') {
      this.round = new Round(this.q, this.stage, time, this.practice)
      return this.enter('ANSWERING', time)
    }
    if (p === 'ANSWERING') return this.#lock(0, time)
    if (p === 'ANSWER_LOCKED') return this.enter('SUSPENSE', time)
    if (p === 'SUSPENSE' && this.stage === 3) return this.enter('PLUNGE', time)
    if (p === 'SUSPENSE' || p === 'PLUNGE') {
      this.history.push({ ...r.question, side: r.side, ok: r.ok })
      this.score += r.points
      return this.enter(r.ok ? 'CORRECT' : 'WRONG', time)
    }
    if (p === 'CORRECT') return this.enter('TRANSITION', time)
    if (p === 'TRANSITION' && !this.practice) return this.enter('FINISH', time)
    this.enter('RESULT', time)
  }
  limit() {
    switch (this.phase) {
      case 'INTRO':
        return t.intro
      case 'RUNNING':
        return t.run
      case 'QUESTION_INTRO':
        return t.board
      case 'ANSWERING':
        return this.round.duration / 1000
      case 'ANSWER_LOCKED':
        return panelTime(this.round.side)
      case 'SUSPENSE':
        return legs[this.stage].hold
      case 'PLUNGE':
        return t.plunge
      case 'CORRECT':
        return t.correct
      case 'TRANSITION':
        return this.stage === 4 ? 2.85 : t.transition
      case 'WRONG':
        return t.wrong
      case 'FINISH':
        return t.finish
      default:
        return Infinity
    }
  }
  tick(time, realtime = false) {
    for (let i = 0; i < 80; i++) {
      const next = this.since + this.limit() * 1000
      if (time < next) break
      // Paint the board and give the full answering interval even after a slow frame.
      const protect = realtime && ['RUNNING', 'QUESTION_INTRO', 'ANSWERING'].includes(this.phase)
      this.next(protect ? time : next)
    }
  }
  frame(time) {
    const { phase, stage, round } = this,
      age = Math.max(0, time - this.since) * 0.001
    const duration = round?.duration / 1000 || t.answer
    // No selected panel on timeout. Skip the unused part of the approach
    // with the same scenery alignment as an early selection.
    const advance = round?.locked && !round.side ? t.lock - t.timeout : 0
    const rideAge = phase === 'ANSWER_LOCKED' ? age + advance : age
    const remaining = phase === 'ANSWERING' ? Math.max(0, (round.end - time) * 0.001) : 0
    return {
      cliff: phase === 'WRONG' || phase === 'PLUNGE',
      phase,
      stage,
      age,
      routes: this.routes,
      // pose() enters the fixed approach at leg.lock even for an early choice.
      skippedDistance: round?.locked
        ? (Math.max(0, round.end - round.at) * 0.001 + advance) * legs[stage].pace
        : 0,
      time: time * 0.001,
      remaining,
      remain: remaining,
      side: round?.side || 0,
      practice: this.practice,
      score: this.score,
      q: this.q,
      win: !!this.history?.[stage - (this.practice ? stage : 0)]?.ok,
      ...pose(stage, phase, rideAge, duration),
    }
  }
}
