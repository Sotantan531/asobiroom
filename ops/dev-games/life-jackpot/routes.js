import { weights, feverWeights } from './catalog.js';
import { boostedTable } from './rules.js';

// One set of eligibility rules for the real journey and the what-if screen.
export function educationFork(age, edu) {
  if (age === 12)
    return {
      title: '小学校卒業後の進路',
      fixed: true,
      options: [
        ['中学校へ進む', [1, 3], 'm'],
        ['架空の学校を離れるルート', [2, 5], 'p'],
      ],
    };
  if (age === 15 && edu !== 'p')
    return {
      title: '中学卒業後の進路',
      fixed: true,
      options: [
        ['高校へ進学（5教科入試）', [1, 3], 'h'],
        ['中卒で経験を積む', [2, 4], 'm'],
      ],
    };
  if (age === 18 && edu === 'h')
    return {
      title: '高校卒業後の進路',
      fixed: true,
      options: [
        ['高卒で就職・活動', [3, 4], 'h'],
        ['大学へ進学（5教科入試）', [1, 5], 'u'],
        ['専門学校へ進学（実技・面接）', [1, 2], 'v'],
        ['長期の資格課程へ（難関入試）', [1, 2], 'l'],
      ],
    };
  if (age === 20 && ['u', 'v', 'l'].includes(edu))
    return {
      title: 'このまま学び続ける？',
      fixed: true,
      options: [
        ['卒業・修了を目指す', [1, 4], edu],
        ['中退して別の道へ', [3, 5], edu === 'v' ? 's' : 'd'],
      ],
    };
  return null;
}

export function applicationAt(age, edu) {
  return (age === 15 && edu === 'h') || (age === 18 && ['u', 'v', 'l'].includes(edu));
}
export function growthTable(active, route, bonus) {
  return boostedTable(boostedTable(active ? feverWeights : weights, route), bonus);
}
export function contestBase(config, stats) {
  return Math.round(config.ids.reduce((s, i, j) => s + stats[i] * config.mix[j], 0));
}
export function targetAt(index, n) {
  return Math.round((index + 1) * 6.4) + Math.floor((n * 16) / 1000);
}
export function scoreBonus(n) {
  return 1 + Math.floor((n * 20) / 1000);
}
