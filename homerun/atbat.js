// Existing league specifications. Input, timing aids and scoring agree on
// the same home-plate plane, pitch clock and seven hundredths of swing time.
import { contactBall } from '../homerun-fielding.js?v=stadium1228a';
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
    ...type,flutter:0,kind:[0,2,3,1][types.indexOf(type)],rpm:[2260,2420,1060,2520][types.indexOf(type)],
    speed,
    duration: pitchDuration(speed),
    start: clock + 0.9,
    x: (random() - 0.5) * 0.62,
    y: 0.65 + random() * 0.7,
    index,
    rarity,
  };
}
import {path,pitchDuration} from './diamond/mound.js?v=stadium1228a';
export function pitchPosition(pitch, p) {
  return path(pitch,p);
}
export function releaseTime(clock, stamp, last) {
  // Some WebKit versions use epoch timestamps. Ignore synthetic/incompatible
  // clocks while preserving an input between animation ticks, including a queued one.
  const offset = (stamp - last) / 1000;
  return clock + (Number.isFinite(offset) && offset >= -0.12 && offset <= 0.6 ? offset : 0) + DELAY;
}
export function contact(pitch, at, aim, cfg, hand) {
  const timing = Math.round((at - (pitch.start + pitch.duration))*1e7)/1e7;
  const p = 1 + clamp(timing,-.14,.14)*.16/pitch.duration,
    hit = pitchPosition(pitch, p);
  const dx = hit.x - aim.x,
    dy = hit.y - aim.y,
    offset = Math.hypot(dx, dy);
  const rating = Math.abs(timing) < 0.045 ? 'JUST!' : timing < 0 ? '早い' : '遅い';
  const miss = timing > .07 || Math.abs(timing) > .138 * 140 / Math.max(128,pitch.speed) || offset > cfg.radius + 0.05;
  const info = { hit, offset, dx, dy, timing, rating, miss };
  if (miss) return info;
  const a = pitchPosition(pitch, p - 0.001),
    b = pitchPosition(pitch, p + 0.001);
  const pitchVy = (b.y - a.y) / (0.002 * pitch.duration);
  const model = contactBall({
    pitchSpeed: (b.z-a.z)*3.6/(.002*pitch.duration),
    pitchVx:(b.x-a.x)/(.002*pitch.duration),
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
