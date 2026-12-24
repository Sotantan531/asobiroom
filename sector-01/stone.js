// Single source of geometry for inspection, gameplay, CPU rendering and
// the exact silhouette test. Each combination is generated only on demand.
import { carver } from './carver.js?v=20261223garden';
import { visage } from './visage.js?v=20261223garden';
import { vestment } from './vestment.js?v=20261223garden';

const cache = new Map();
export const statueScale = 0.55;
export const headRoll = Object.freeze([-0.165, 0.264, -0.328, 0.116]);
export function stone(key) {
  if (cache.has(key)) return cache.get(key);
  const scare = key === 'scarehead',
    small = key.startsWith('small'),
    head = key.includes('head');
  if (!scare && !/^(small)?(pose|head)[0-3]$/.test(key)) throw Error('Unknown sculpture ' + key);
  const i = scare ? 2 : Number(key.at(-1));
  const kit = carver(small);
  if (head) visage(kit, i);
  else vestment(kit, i);
  const roll = head && !scare ? headRoll[i] : 0;
  const mesh = kit.finish(small ? statueScale : 1, roll);
  cache.set(key, mesh);
  return mesh;
}
