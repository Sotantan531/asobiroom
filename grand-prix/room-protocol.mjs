import { events, lengths } from './rules.mjs';

export const phrases = [
  'よろしく！','もう一回！','ナイス！','ありがとう！','おつかれ！','ちょっと待って！'
];

export function courseOK(course) {
  return Array.isArray(course) && lengths.includes(course.length) && new Set(course).size > 1 &&
    course.every(id => typeof id === 'string' && Object.hasOwn(events,id));
}

// A choice only replaces the next unplayed event. Keep past results,
// the planned number of stages and the automatic tie-break untouched.
export function withChoice(game,id,luck=false){
  if(typeof id!=='string'||!Object.hasOwn(events,id)||events[id].luck&&!luck)return null;
  const next=game.round+1;
  if(next>=game.course.length)return null;
  const course=game.course.slice();
  course[next]=id;
  return courseOK(course)?course:null;
}

export function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
