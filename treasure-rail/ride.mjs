export const zones = ['翡翠の峡谷', '夕映えの神殿', '群青の晶洞', '紅蓮の火口', '天空の聖域']
export const gems = ['#41fbac', '#ffb83d', '#74dcff', '#ff6458', '#dc92ff']
export const fork = 54
export const clamp = (n, k = 1) => Math.min(k, Math.max(0, n))
export function smooth(x) {
  const u = clamp(x)
  return u * u * (3 - 2 * u)
}
// Same centre line and tangent are used by the swept rails, axles and chase camera.
export function line(d, side, zone) {
  const p = clamp((d - fork) / 23)
  const wave = clamp((fork - d) / 16)
  const bend = Math.sin(d * 0.115) * Math.sin(d * 0.051) * wave ** 2
  const rise = Math.sin(d * 0.149) * Math.sin(d * 0.058) * wave ** 2
  return {
    x: side * 7 * smooth(p) + bend * (zone % 2 ? -1.04 : 1.04),
    y: rise * 0.48 + 0.52 * Math.sin(Math.PI * p) ** 2,
  }
}
export function sample(d, side, z) {
  const p = line(d, side, z),
    before = line(d - 0.16, side, z),
    after = line(d + 0.16, side, z)
  const dx = (after.x - before.x) / 0.32,
    dy = (after.y - before.y) / 0.32
  return { ...p, d, yaw: -Math.atan(dx), pitch: Math.atan(dy / Math.hypot(1, dx)) }
}
export function choose(pool, recent, random = Math.random) {
  let pick = pool.filter((q) => !recent.includes(q.id))
  if (!pick.length) pick = pool
  const q = pick[Math.floor(random() * pick.length)]
  const right = random() < 0.5 ? -1 : 1
  return { ...q, right, options: right === 1 ? [q.wrong, q.correct] : [q.correct, q.wrong] }
}
export class Round {
  constructor(question, zone, start, practice = false) {
    this.question = question
    this.zone = zone
    this.start = start
    this.duration = practice ? 15000 : 10000
    this.end = start + this.duration
    this.side = 0
    this.locked = false
  }
  select(side, time) {
    if (
      !Number.isFinite(time) ||
      this.locked ||
      time < this.start ||
      time >= this.end ||
      ![-1, 1].includes(side)
    )
      return false
    this.side = side
    return true
  }
  lock(time) {
    if (!Number.isFinite(time) || this.locked || time < this.start || (!this.side && time < this.end))
      return false
    this.at = Math.min(time, this.end)
    this.locked = true
    this.ok = this.side === this.question.right
    this.points = this.ok ? 1000 + Math.floor((this.end - this.at) / 10) : 0
    return true
  }
  distance(time) {
    const p = clamp((time - this.start) / this.duration)
    return 6 + (fork - 6) * (0.78 * p + 0.22 * p * p)
  }
}
