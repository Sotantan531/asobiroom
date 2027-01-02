import { lanes } from './choices.mjs'
export { CENTER, direction } from './choices.mjs'
export { choose } from './quiz.mjs'
export const zones = ['洞窟 1', '洞窟 2', '密林 1', '密林 2', '神殿']
// The title is timed from the first visible view down the track. The plate,
// camera recoil and the strike in the sound buffer meet on the same frame.
export const titleCue = { appear: 0.16, hit: 0.9, settle: 1.7 }
export const startCue = { lift: 0.68, clear: 1.1, snap: 1.2, roll: 1.4, gate: 2.64 }
// The lip is reached after the dark approach. Run out under full power
// for a moment so the change in pitch never feels like a brake.
export const chute = { angle: 79, start: 3.6, peak: 7.075, bottom: 7.32, level: 9.1 }
export const cues = { chain: 0, board: 0.42, slam: 0.64, text: 0.82, choices: 2.32 }
// The bell sounds when the type reaches its full size. The reply lands
// as the single lens flare spins over the upper edge.
export const verdictCue = { hit: 0.14, glint: 0.265, shine: 0.255, bell: 0.04 }
// Q5 carries the answers in from the vanishing point. The lids (or snow)
// must clear the lettering before any of the five beats is spent.
export const finalCue = { land: 4.16, open: 4.47, reveal: 4.79, ready: 5.6 }
const beat = 1.5
// The five beats earn the speed bonus. Input stays open through the last buzz.
export const buzzer = { starts: [0, 1, 2], length: 0.5 }
export const countAt = (remaining) => Math.min(5, Math.max(0, Math.ceil(remaining / beat)))
const seconds = (s) => Math.round(s * 1000) / 1000
const rollIn = 1,
  arcTime = 3.5,
  holdStraight = 1.5,
  rolling = 22.5,
  // Let the last tie enter the light from its far edge, without switching
  // to a cliff or shortening the visible rails before the verdict.
  runout = 0.44,
  riverLaunch = seconds(runout + 0.36),
  caveFlights = [1.92, 2.2],
  // Use the mean cave flight for both jungle ledges. The submerged
  // quarter turn starts on a separate clock after the splash.
  riverContact = seconds(riverLaunch + (caveFlights[0] + caveFlights[1]) / 2),
  eye = 1.43,
  gravity = 9.81

// Only a failed route opens onto the cliff. Brake on the last
// sleepers, then carry the launch velocity all the way to the magma.
// Use the same flight for the ledge, physical floor, camera and audio.
export const lavaPits = caveFlights.map((flight) => {
  const approach = seconds(runout + 0.2),
    launch = seconds(approach + 0.28),
    contact = seconds(launch + flight),
    speed = 14.5,
    stop = 0.26
  const lip = rolling * approach + (rolling + speed) * (launch - approach) * 0.5
  const landing = lip + speed * flight
  const floor = eye - 0.48 - (gravity * flight ** 2) / 2
  return {
    approach,
    launch,
    lip,
    speed,
    landing,
    floor,
    contact,
    rest: landing + speed * stop * 0.5,
    far: landing + 16,
    motion: [
      [0, rolling],
      [approach, rolling],
      [launch, speed],
      [contact, speed],
      [contact + stop, 0],
    ],
  }
})
export const tuning = {
  intro: 9.25,
  run: 0.8,
  board: seconds(cues.choices + 0.8 + 0.06),
  beat,
  grace: seconds(buzzer.starts.at(-1) + buzzer.length),
  answer: 5 * beat,
  practice: 5 * beat,
  lock: 4,
  timeout: 1.05,
  rollIn,
  arcTime,
  holdStraight,
  suspense: rollIn + arcTime + holdStraight,
  plunge: seconds(riverContact + 0.26),
  rescue: 2.36,
  rockHit: 1.46,
  crossing: 4.6,
  arrival: 3,
  bridgePace: 4.5,
  easeIn: 0.8,
  coins: 2.96,
  lastRun: 4.25,
  rolling,
  sight: 19,
  // Even the closest broken edge must be in full tree shade before a fall.
  jungleShade: 14,
  turn: rolling * arcTime,
  forkMouth: 26,
  riverLaunch,
  riverContact,
  gravity,
  floors: [...lavaPits.map((pit) => pit.floor), -33, -33, -25],
  correct: 1.66,
  transition: 3.54,
  gameOver: 1.95,
  letterStep: 0.095,
  letterImpact: 0.23,
  dungeonContact: 1.56,
  wrong: 4.55,
  finish: 2.5,
  eye,
  ridePitch: 0.042,
  cruise: 62,
  rush: 74,
  bounce: 0.046,
  gauge: 1.5,
  tie: 0.745,
}
// The third route loses 14% of its speed at the lip. The fourth
// crosses the edge at full speed. Place the last tie on the same curve.
const riverMiss = [
  [0, rolling],
  [runout, rolling],
  [riverLaunch, rolling * 0.86],
  [riverContact + 0.22, 0],
]
export const cliffLip = (stage) =>
  lavaPits[stage]?.lip ?? (stage === 2 ? travel(riverMiss, riverLaunch).distance : rolling * riverLaunch)
export const launchTime = (stage) => lavaPits[stage]?.launch ?? (stage < 4 ? tuning.riverLaunch : 0.25)
export const contactTime = (stage) =>
  lavaPits[stage]?.contact ?? (stage === 4 ? tuning.dungeonContact : tuning.riverContact)
export const gameOverAt = (stage) =>
  stage < 3 ? seconds(contactTime(stage) + (stage === 2 ? 0.61 : 0.68)) : tuning.gameOver
export const lossDuration = (stage) => seconds(gameOverAt(stage) + tuning.wrong - tuning.gameOver)
export const panelTime = (side) => (side ? tuning.lock : tuning.timeout)
export const boardTime = (stage) => (stage === 4 ? finalCue.ready : tuning.board)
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
    this.countEnd = start + this.duration
    this.end = this.countEnd + 1000 * tuning.grace
    this.side = 0
    this.locked = false
  }
  // Only the deadline can commit a timeout. An actual input is valid on
  // [start, end), and fixes the choice, verdict and bonus in a single step.
  lock(time, side = 0) {
    if (this.locked || !Number.isFinite(time) || time < this.start) return false
    if (
      side === 0
        ? time < this.end
        : !lanes(this.question.options?.length === 3).includes(side) || time >= this.end
    )
      return false
    this.locked = true
    this.side = side
    this.at = side ? time : this.end
    this.ok = side !== 0 && side === this.question.right
    const left = Math.max(0, this.countEnd - this.at)
    this.points = this.ok ? 1000 + Math.floor((1000 * left) / this.duration) : 0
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
const t = tuning
const answerWindow = t.answer + t.grace
// Let gravity take over after the first trestle. Ramp the acceleration
// at the crest and on the pull-out, with one continuous gain in between.
// Integrate it exactly so the wheel joints, wind and camera cannot drift.
const launch = [
  [0, 0],
  [startCue.roll, 0],
  [2.12, 5.5],
  [2.6, 5.75],
  [chute.start, 8.45],
]
const lip = travel(launch, chute.start)
// Model the steep shaft by its downhill gravity component with eased
// transitions at both ends. The run to the bottom takes 3.72 seconds.
const ramp = 0.23
const pull = gravity * Math.sin((chute.angle * Math.PI) / 180)
const duration = chute.peak - chute.start
const peakSpeed = lip.speed + pull * (duration - ramp)
const dropLength = (duration * (lip.speed + peakSpeed)) / 2
const runoff = [
  [chute.peak, peakSpeed],
  [chute.bottom + 0.22, peakSpeed],
  [chute.level, rolling],
  [t.intro, rolling],
]
export function departure(age) {
  if (age <= chute.start) return travel(launch, age)
  if (age >= chute.peak) {
    const flat = travel(runoff, age)
    return { speed: flat.speed, distance: lip.distance + dropLength + flat.distance }
  }
  const dt = age - chute.start
  const gain = (x) => (x <= 0 ? 0 : x < ramp ? (x * x) / (2 * ramp) : x - ramp / 2)
  const area = (x) => (x <= 0 ? 0 : x < ramp ? x ** 3 / (6 * ramp) : (x * (x - ramp)) / 2 + ramp ** 2 / 6)
  const end = age - chute.peak + ramp
  return {
    speed: lip.speed + pull * (gain(dt) - gain(end)),
    distance: lip.distance + lip.speed * dt + pull * (area(dt) - area(end)),
  }
}
const runAt = 5.4
export const startLine = runAt - departure(t.intro).distance
export const mouth = startLine + 3.4
export const crest = startLine + lip.distance
export const valley = startLine + departure(chute.bottom).distance
// These mine frames double as acoustic markers. Use the same integer
// cross sections as the streamed cave so the air rush meets each beam.
export const timberFrames = [0, 11, 23, 36, 49, 86].map((offset) => Math.ceil(crest) + offset)
export const shaftLight = (d) => smooth((d - crest + 5) / 10) * smooth((valley + 18 - d) / 18)
// An identical roll onto the unsupported span for every answer.
// Only the final crossing has a change of pace before reaching safety.
const crossing = [
  [0, rolling],
  [t.easeIn, t.bridgePace],
  [t.crossing, t.bridgePace],
]
export const legs = []
for (let i = 0; i < 5; i++) {
  const prev = legs[i - 1],
    final = i === 4,
    approach = t.run + boardTime(i),
    pace = t.rolling
  const entry = [
    [0, pace],
    [approach, pace],
  ]
  const opening = prev ? prev.end : runAt,
    ask = opening + travel(entry, approach).distance
  // Both routes stay indistinguishable until the fourth splash has covered the lens.
  const hold = t.suspense
  const turnStart = t.lock + t.rollIn
  // One speed for the countdown, the switch and the straight beyond it.
  const lock = ask + answerWindow * pace,
    fork = lock + pace * turnStart,
    straight = fork + t.turn,
    verdict = lock + pace * (t.lock + hold)
  const takeoff = verdict + (i === 3 ? pace * t.plunge : final ? travel(crossing, t.crossing).distance : 0)
  const success = takeoff + (final ? t.arrival * t.bridgePace : i === 3 ? t.rescue * pace : 0)
  const runTime = final ? t.lastRun : t.correct + t.transition
  const sprint = final
    ? [
        [0, t.bridgePace],
        [t.lastRun - 1.3, t.bridgePace],
        [t.lastRun, 0],
      ]
    : [
        [0, pace],
        [runTime, pace],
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
    success,
    sprint,
    end: success + travel(sprint, runTime).distance,
  })
}
export const gate = legs[4].success + 3.4
export const bridgeStart = legs[4].verdict + travel(crossing, t.easeIn).distance
// Distance along the rail is the clock for the submerged arc, stone
// collision, waterline and portal. The leading axle hits before the eye.
const wetStart = legs[3].takeoff
const arcStart = wetStart + 10.8
const radius = 8.25
const hit = wetStart + t.rockHit * rolling
export const riverRail = {
  start: wetStart,
  arcStart,
  radius,
  arcEnd: arcStart + (radius * Math.PI) / 2,
  hit,
  wall: hit + 2.85,
  threshold: hit + 13.3,
}
export const waterDepth = (d) => 1 - smooth((d - riverRail.hit) / 9)
// On the ice there is no run-on through the water. Brake horizontally
// in the first 70 ms of contact while the ice takes the load.
export const lakeCenter = legs[3].verdict + (t.riverContact + 0.035) * t.rolling
export function pose(stage, phase, age, duration = answerWindow) {
  const l = legs[stage],
    m = (from, keys, dt) => {
      const v = travel(keys, dt)
      return { d: from + v.distance, speed: v.speed }
    }
  switch (phase) {
    case 'HOME':
      return { d: startLine, speed: 0 }
    case 'INTRO': {
      const { speed, distance } = departure(age)
      return { d: startLine + distance, speed }
    }
    case 'RUNNING':
    case 'QUESTION_INTRO':
      return m(l.opening, l.entry, age + (phase === 'RUNNING' ? 0 : t.run))
    case 'ANSWERING':
      return { d: mix(l.ask, l.lock, clamp(age / duration)), speed: l.pace * (answerWindow / duration) }
    case 'ANSWER_LOCKED':
    case 'SUSPENSE':
      return { d: l.lock + l.pace * (age + (phase === 'SUSPENSE' ? t.lock : 0)), speed: l.pace }
    case 'PLUNGE':
      return { d: l.verdict + age * l.pace, speed: l.pace }
    case 'RESCUE':
      return { d: l.takeoff + age * l.pace, speed: l.pace }
    case 'CROSSING':
      return m(l.verdict, crossing, age)
    case 'ARRIVAL':
      return { d: l.takeoff + t.bridgePace * age, speed: t.bridgePace }
    case 'WRONG': {
      const v = l.pace
      if (stage < 2) return m(l.takeoff, lavaPits[stage].motion, age)
      // Carry the fourth dive through the spray, then drift to a stop.
      if (stage === 3)
        return m(
          l.takeoff,
          [
            [0, v],
            [0.34, 0],
          ],
          age,
        )
      // Carry a little forward momentum while the ironwork buckles.
      if (stage === 4)
        return m(
          l.takeoff,
          [
            [0, t.bridgePace],
            [1.42, 0],
          ],
          age,
        )
      return m(l.takeoff, riverMiss, age)
    }
    case 'CORRECT':
    case 'VAULT':
      return m(l.success, l.sprint, age)
    case 'TRANSITION':
      return m(l.success, l.sprint, age + t.correct)
    default:
      return { d: l.end, speed: 0 }
  }
}
export class Journey {
  constructor(onChange = () => {}, chooseQuestion = () => {}) {
    this.onChange = onChange
    this.chooseQuestion = chooseQuestion
    this.phase = 'HOME'
    this.ice = false
    this.triple = false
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
  start(time, i = 0, practice = false, ice = !practice && Math.random() < 0.5, triple = false) {
    // Decide once per adventure, before either fork can reveal the next bank.
    this.ice = ice
    this.triple = triple
    this.cut = 0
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
    if (this.phase !== 'ANSWERING' || !lanes(this.triple).includes(side)) return false
    return this.#lock(side, time)
  }
  #lock(side, time) {
    if (!this.round.lock(time, side)) return false
    // A timeout stays on the straight with no invented turn. Never mutate a
    // previous frame's route array while the renderer is still using it.
    this.routes = this.routes.slice()
    this.routes[this.stage] = side
    // Early choices shorten the untravelled approach. Leave the suspension
    // oscillator where the wheels actually are when the scenery is spliced.
    this.cut += ((this.round.end - this.round.at) * 0.001 + t.lock - panelTime(side)) * legs[this.stage].pace
    this.enter('ANSWER_LOCKED', time)
    return true
  }
  next(time) {
    const p = this.phase,
      r = this.round
    if (p === 'INTRO' || p === 'TRANSITION') {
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
    if (p === 'PLUNGE' && r.ok) return this.enter('RESCUE', time)
    if (p === 'SUSPENSE' && this.stage === 4) return this.enter('CROSSING', time)
    if (p === 'CROSSING' && r.ok) return this.enter('ARRIVAL', time)
    if (['SUSPENSE', 'PLUNGE', 'RESCUE', 'CROSSING', 'ARRIVAL'].includes(p)) {
      this.history.push({ ...r.question, side: r.side, ok: r.ok })
      this.score += r.points
      if (!r.ok) return this.enter('WRONG', time)
      // At the last gate the doors and treasure are the reveal. Keep the
      // whole approach on one clock, without a quiz stamp or fact panel.
      return this.enter(p === 'ARRIVAL' ? 'VAULT' : 'CORRECT', time)
    }
    if (p === 'CORRECT') return this.enter('TRANSITION', time)
    if (p === 'VAULT') return this.enter('FINISH', time)
    this.enter('RESULT', time)
  }
  limit() {
    switch (this.phase) {
      case 'INTRO':
        return t.intro
      case 'RUNNING':
        return t.run
      case 'QUESTION_INTRO':
        return boardTime(this.stage)
      case 'ANSWERING':
        return this.round.duration / 1000 + t.grace
      case 'ANSWER_LOCKED':
        return panelTime(this.round.side)
      case 'SUSPENSE':
        return legs[this.stage].hold
      case 'PLUNGE':
        return t.plunge
      case 'RESCUE':
        return t.rescue
      case 'CROSSING':
        return t.crossing
      case 'ARRIVAL':
        return t.arrival
      case 'CORRECT':
        return t.correct
      case 'TRANSITION':
        return t.transition
      case 'VAULT':
        return t.lastRun
      case 'WRONG':
        return lossDuration(this.stage)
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
    const duration = (round?.duration / 1000 || t.answer) + t.grace
    // No selected panel on timeout. Skip the unused part of the approach
    // with the same scenery alignment as an early selection.
    const advance = round?.locked && !round.side ? t.lock - t.timeout : 0
    const rideAge = phase === 'ANSWER_LOCKED' ? age + advance : age
    const remaining = phase === 'ANSWERING' ? Math.max(0, (round.countEnd - time) * 0.001) : 0
    return {
      cliff: phase === 'WRONG' || phase === 'PLUNGE',
      breakIce: !!(this.ice && phase === 'PLUNGE' && age >= t.riverContact && round?.ok),
      phase,
      stage,
      ice: this.ice,
      triple: this.triple,
      age,
      routes: this.routes,
      // pose() enters the fixed approach at leg.lock even for an early choice.
      skippedDistance: round?.locked
        ? (Math.max(0, round.end - round.at) * 0.001 + advance) * legs[stage].pace
        : 0,
      cut: this.cut || 0,
      time: time * 0.001,
      remaining,
      remain: remaining,
      buzzerAge: phase === 'ANSWERING' && time >= round.countEnd ? (time - round.countEnd) * 0.001 : -1,
      lockedRemain:
        phase === 'ANSWER_LOCKED' && round.side ? Math.max(0, (round.countEnd - round.at) * 0.001) : 0,
      side: round?.side || 0,
      practice: this.practice,
      score: this.score,
      q: this.q,
      win: !!this.history?.[stage - (this.practice ? stage : 0)]?.ok,
      ...pose(stage, phase, rideAge, duration),
    }
  }
}
