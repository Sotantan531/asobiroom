import {events,validScore} from './rules.mjs';
import {seedAt} from './sport-shared.mjs';

export const dailyKey = 'asobiroom.grand-prix.daily.v1';
const dayMS = 86400000;
const dayAt = time => Math.floor((time + 9 * 3600000) / dayMS);
const oldDeck = ['gunman','new-year-jump','crystal-pop','otoshidama-gacha'];
const deck = [
  'bowling','new-year-jump','otoshidama-gacha','kyudo',
  'crystal-pop','billiards','gunman','darts'
];
// Retain the current and following JST day for rollout, then align the
// first New Year's Eve and New Year's Day with Jump and Gacha.
export const expandedAt = Date.parse('2026-12-30T00:00:00+09:00');
const first = dayAt(expandedAt);
export const practicePouch = seed => seedAt(seed,194)%3;
export const previousId = time => oldDeck[dayAt(time) % oldDeck.length];
export function challenge(time = Date.now()) {
  const number = dayAt(time);
  return {
    day: new Date(number*dayMS).toISOString().slice(0,10),
    id: number<first ? previousId(time) : deck[(number-first)%deck.length],
    seed: Math.imul(number,2654435761) >>> 0
  };
}

export function restoreDaily(raw) {
  if (raw == null) return [];
  const value = JSON.parse(raw);
  if (value.version !== 1 || !Array.isArray(value.records) || value.records.length > 90)
    throw Error('大会履歴を読み込めません。');
  const seen = new Set();
  for (const row of value.records) {
    const {day,id} = challenge(row.at);
    // An old tab could have finished a local attempt after the cutover.
    // Never reinterpret it as today's new event or discard its badges.
    const key = day+'/'+row.id;
    if (!Number.isSafeInteger(row.at) || row.at<0 || row.day!==day || seen.has(key) ||
      (row.id!==id && row.id!==previousId(row.at)) ||
      !Array.isArray(row.scores) || row.scores.length>5 ||
      !row.scores.every(n=>n!==null&&validScore(row.id,n)))
      throw Error('大会履歴に不正な値があります。');
    seen.add(key);
  }
  return value.records;
}

export function addDaily(records, at, score) {
  const {day,id} = challenge(at);
  if (!validScore(id,score)) throw Error('記録が不正です。');
  const before = records.find(r => r.day===day && r.id===id);
  const scores = [...(before?.scores ?? [])];
  if (score !== null) scores.push(score);
  scores.sort((a,b) => (b-a) * events[id].direction);
  return [{...before,day,id,at:before?.at ?? at,scores:scores.slice(0,5)},
    ...records.filter(r => r!==before)].slice(0,90);
}
