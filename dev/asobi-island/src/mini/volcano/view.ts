import type { MiniContext, MiniView } from '../../contracts';
import { SpinnerView } from './stage/spinner';
import { ClimbView } from './stage/climb';
import { ShowerView } from './stage/meteor';
import { CauldronView } from './stage/cauldron';

import { MinerView } from './stage/miner';
import { FuseView } from './stage/bomb';
import { RollingView } from './stage/rolling';
import { GuardianView } from './stage/guardian';
import { SinkingView } from './stage/sinking';
import { FurnaceView } from './stage/furnace';
import { LiftView } from './stage/lift';
import { HoneycombView } from './stage/honeycomb';
import { DialsView } from './stage/dials';
import { AuctionView } from './stage/auction';
import { EscapeView } from './stage/escape';

import { SmithView } from './stage/smith';
import { TrainView } from './stage/train';
import { HosesView } from './stage/hoses';
import { CrystalView } from './stage/crystal';
import { SortingView } from './stage/sorting';
import { PuckView } from './stage/puck';
export function createVolcanoView(id: number, ctx: MiniContext): MiniView {
  switch (id) {
    case 35:
      return new SpinnerView(ctx);
    case 37:
      return new ClimbView(ctx);
    case 38:
      return new ShowerView(ctx);
    case 39:
      return new CauldronView(ctx);
    case 40:
      return new MinerView(ctx);
    case 41:
      return new FuseView(ctx);
    case 42:
      return new RollingView(ctx);
    case 43:
      return new GuardianView(ctx);
    case 44:
      return new SinkingView(ctx);
    case 45:
      return new FurnaceView(ctx);
    case 46:
      return new LiftView(ctx);
    case 47:
      return new HoneycombView(ctx);
    case 48:
      return new DialsView(ctx);
    case 49:
      return new AuctionView(ctx);
    case 50:
      return new EscapeView(ctx);
    case 65:
      return new SmithView(ctx);
    case 66:
      return new TrainView(ctx);
    case 67:
      return new HosesView(ctx);
    case 68:
      return new CrystalView(ctx);
    case 69:
      return new SortingView(ctx);
    case 70:
      return new PuckView(ctx);
    default:
      throw new RangeError('Unknown volcanic minigame ' + id);
  }
}
