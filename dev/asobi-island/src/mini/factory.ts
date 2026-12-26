/** Eager server/test factory. Never import from the browser entry. */
import type { SimFactory } from '../contracts';
import { featureIds, available } from './catalog';
import { createFeature } from './feature/sim';
import { createJungle } from './jungle/sim';
import { createBeach } from './beach/sim';
export const simulate: SimFactory = (id, seed, active) => {
  if (!available.includes(id)) throw RangeError('未登録の種目 ' + id);
  if (featureIds.includes(id)) return createFeature(id, seed, active);
  if (id <= 17) return createBeach(id, seed, active);
  if (id <= 34) return createJungle(id, seed, active);
  throw RangeError('未登録の種目 ' + id);
};
