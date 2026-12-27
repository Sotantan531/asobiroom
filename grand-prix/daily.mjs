import {events,validScore} from './rules.mjs';

export const dailyKey = 'asobiroom.grand-prix.daily.v1';
const dates = ['gunman','new-year-jump','crystal-pop','otoshidama-gacha'];
export function challenge(time = Date.now()) {
  const number = Math.floor((time + 9 * 3600000) / 86400000);
  return {
    day: new Date(number * 86400000).toISOString().slice(0,10),
    id: dates[number % dates.length],
    seed: Math.imul(number,2654435761) >>> 0
  };
}

export function restoreDaily(raw) {
  if (raw == null) return [];
  const value = JSON.parse(raw);
  if (value.version !== 1 || !Array.isArray(value.records) || value.records.length > 90)
    throw Error('大会履歴を読み込めません。');
  const days = new Set();
  for (const row of value.records) {
    const {day,id} = challenge(row.at);
    if (!Number.isSafeInteger(row.at) || row.at < 0 || row.day !== day || row.id !== id || days.has(day) ||
      !Array.isArray(row.scores) || row.scores.length > 5 ||
      !row.scores.every(n => n !== null && validScore(id,n)))
      throw Error('大会履歴に不正な値があります。');
    days.add(day);
  }
  return value.records;
}

export function addDaily(records, at, score) {
  const {day,id} = challenge(at);
  if (!validScore(id,score)) throw Error('記録が不正です。');
  const before = records.find(r => r.day === day);
  const scores = [...(before?.scores ?? [])];
  if (score !== null) scores.push(score);
  scores.sort((a,b) => (b-a) * events[id].direction);
  return [{day,id,at:before?.at ?? at,scores:scores.slice(0,5)},...records.filter(r => r.day !== day)].slice(0,90);
}
