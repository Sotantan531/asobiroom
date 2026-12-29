import {occlusion} from './occlusion.js';
import {plan} from './plan.js';
import {cathedral} from './nave.js';
import {cloister} from './cloister.js';
import {abbey} from './abbey.js';
import {catacombs} from './under.js';

export function buildMap() {
  const b=plan();
  cathedral(b);
  cloister(b);
  abbey(b);
  catacombs(b);
  occlusion(b.m);
  return b.m;
}
