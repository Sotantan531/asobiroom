import { JOBS, AGES, draw, create } from './index.js';
export function previewEnding(name, seed = 1) {
  const j = JOBS.find((j) => j.work === name) || JOBS[0];
  let s = create(seed);
  for (const age of AGES) s = draw(s, 0, false, age === 34 ? { job: j.name } : age === 36 ? { level: 5 } : {});
  return s;
}
