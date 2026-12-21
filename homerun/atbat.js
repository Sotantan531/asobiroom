// Existing league specifications. Input, timing aids and scoring agree on
// the same home-plate plane, pitch clock and seven hundredths of swing time.
import { contactBall } from '../homerun-fielding.js?v=stands20261211';
export const DELAY = 0.07,
  STEP = 1 / 120;
export const ranks = ['S', 'A', 'B', 'C', 'D', 'E'];
export const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
const radii = [0.34, 0.29, 0.25, 0.215, 0.18, 0.15],
  sweet = [0.12, 0.105, 0.09, 0.075, 0.06, 0.045],
  heads = [38, 35, 32, 29, 26, 23];
export function settingsFor(meet, power, strong) {
  const mi = ranks.indexOf(meet),
    pi = ranks.indexOf(power),
    factor = strong ? 0.75 : 1;
  return {
    radius: radii[mi] * factor,
    sweet: sweet[mi] * factor,
    head: heads[pi] * (strong ? 1.18 : 1),
    power: 1 - pi / 6,
  };
}
export const types = [
  { name: 'ストレート', lo: 145, hi: 158, bx: 0, by: 0, pow: 2 },
  { name: 'スライダー', lo: 128, hi: 141, bx: 0.75, by: -0.15, pow: 3 },
  { name: 'フォーク', lo: 130, hi: 141, bx: 0.05, by: -0.75, pow: 3 },
  { name: 'カーブ', lo: 106, hi: 119, bx: -0.5, by: -0.5, pow: 2 },
];
export function drawPitch(clock, index, rarity, random = Math.random) {
  const type = types[Math.floor(random() * types.length)],
    speed = type.lo + random() * (type.hi - type.lo);
  return {
    ...type,
    speed,
    duration: 18.44 / (speed / 3.6),
    start: clock + 0.9,
    x: (random() - 0.5) * 0.62,
    y: 0.65 + random() * 0.7,
    index,
    rarity,
  };
}
export function pitchPosition(pitch, p) {
  const q = clamp(p, 0, 1.3),
    bend = Math.pow(q, pitch.pow);
  return {
    x: pitch.x * q + pitch.bx * (bend - q),
    y:
      1.75 +
      (pitch.y - 1.75) * q +
      pitch.by * (bend - q) +
      (pitch.name === 'カーブ' ? 0.6 * Math.sin(Math.PI * Math.min(q, 1)) : 0),
    z: -18.44 * (1 - q),
  };
}
export function releaseTime(clock, stamp, last) {
  // Some WebKit versions use epoch timestamps. Ignore synthetic/incompatible
  // clocks while preserving an input between animation ticks, including a queued one.
  const offset = (stamp - last) / 1000;
  return clock + (Number.isFinite(offset) && offset >= -0.12 && offset <= 0.6 ? offset : 0) + DELAY;
}
export function contact(pitch, at, aim, cfg, hand) {
  const timing = at - (pitch.start + pitch.duration);
  const p = (at - pitch.start) / pitch.duration,
    hit = pitchPosition(pitch, p);
  const dx = hit.x - aim.x,
    dy = hit.y - aim.y,
    offset = Math.hypot(dx, dy);
  const rating = Math.abs(timing) < 0.045 ? 'JUST!' : timing < 0 ? '早い' : '遅い';
  const miss = Math.abs(timing) > 0.16 || offset > cfg.radius + 0.05;
  const info = { hit, offset, dx, dy, timing, rating, miss };
  if (miss) return info;
  const a = pitchPosition(pitch, p - 0.001),
    b = pitchPosition(pitch, p + 0.001);
  const pitchVy = (b.y - a.y) / (0.002 * pitch.duration);
  const model = contactBall({
    pitchSpeed: pitch.speed,
    head: cfg.head,
    dx,
    dy,
    radius: cfg.radius,
    sweet: cfg.sweet,
    timing,
    hand,
    height: hit.y,
    pitchVy,
  });
  return { ...info, ...model };
}
// Time spent showing one fixed physical step. A close call at the fence
// gets a brief slowdown, with no adjustment to distance or reaction times.
export function playbackRate(f, gentle) {
  if (gentle) return 1;
  const until = f.defense.wallPoint?.t - f.age;
  if (!f.landed && Math.abs(until) < 0.28) return 0.43 + 0.57 * (until / 0.28) ** 2;
  if (f.clean && f.age < 0.18) return 0.46 + 0.54 * Math.sin((f.age / 0.18) * Math.PI * 0.5);
  return 1;
}
export function advice(shot) {
  if (shot.miss && shot.timing === null) return '次は輪が重なるときに指を離そう';
  if (shot.timing < -0.045) return 'もう少し待ってから離そう';
  if (shot.timing > 0.045) return '次は少し早めに離そう';
  if (shot.miss)
    return Math.abs(shot.dx) > Math.abs(shot.dy)
      ? shot.dx > 0
        ? 'もう少し右を狙おう'
        : 'もう少し左を狙おう'
      : shot.dy > 0
        ? '狙いを少し上へ'
        : '狙いを少し下へ';
  if (shot.hr) return 'そのタイミングで、もう一発！';
  if (shot.angle > 42) return '狙いを少し上げて、低い弾道に';
  if (shot.angle < 16) return 'ボールの少し下を狙って長打へ';
  return '白い輪の中心で捉えよう';
}
