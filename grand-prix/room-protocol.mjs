import { events, lengths } from './rules.mjs';

export const phrases = [
  'よろしく！','もう一回！','ナイス！','ありがとう！','おつかれ！','ちょっと待って！'
];

export function courseOK(course) {
  return Array.isArray(course) && lengths.includes(course.length) && new Set(course).size > 1 &&
    course.every(id => typeof id === 'string' && Object.hasOwn(events,id));
}

export function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
