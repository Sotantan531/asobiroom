import type { MiniSim } from '../../contracts';
import { Raft } from './sim/raft';
import { Boulder } from './sim/boulder';
import { Cart } from './sim/cart';

export function createFeature(id: number, seed: number, active?: readonly number[]): MiniSim {
  switch (id) {
    case 9:
      return new Raft(seed, active);
    case 18:
      return new Boulder(seed, active);
    case 36:
      return new Cart(seed, active);
    default:
      throw new Error('Unknown feature game ' + id);
  }
}
