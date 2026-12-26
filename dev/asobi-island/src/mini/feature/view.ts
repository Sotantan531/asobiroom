import type { MiniContext, MiniView } from '../../contracts';
import { CartView } from './stage/cart';
import { BoulderView } from './stage/boulder';
import { RaftView } from './stage/raft';

export function createFeatureView(id: number, ctx: MiniContext): MiniView {
  switch (id) {
    case 9:
      return new RaftView(ctx);
    case 36:
      return new CartView(ctx);
    case 18:
      return new BoulderView(ctx);
    default:
      throw new Error('Unknown feature view ' + id);
  }
}
