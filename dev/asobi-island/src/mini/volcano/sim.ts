import type { MiniSim } from '../../contracts';
import { Spinner } from './sim/spinner';
import { Climb } from './sim/climb';
import { Shower } from './sim/meteor';
import { Cauldron } from './sim/cauldron';

import { Miner } from './sim/miner';
import { Fuse } from './sim/bomb';
import { Rolling } from './sim/rolling';
import { Guardian } from './sim/guardian';

import { Sinking } from './sim/sinking';
import { Furnace } from './sim/furnace';
import { Lift } from './sim/lift';
import { Honeycomb } from './sim/honeycomb';
import { Dials } from './sim/dials';
import { Auction } from './sim/auction';
import { Escape } from './sim/escape';
import { Smith } from './sim/smith';
import { Train } from './sim/train';
import { Hoses } from './sim/hoses';
import { Crystal } from './sim/crystal';
import { Sorting } from './sim/sorting';
import { Puck } from './sim/puck';
export function createVolcano(id: number, seed: number, active?: readonly number[]): MiniSim {
  switch (id) {
    case 35:
      return new Spinner(seed, active);
    case 37:
      return new Climb(seed, active);
    case 38:
      return new Shower(seed, active);
    case 39:
      return new Cauldron(seed, active);
    case 40:
      return new Miner(seed, active);
    case 41:
      return new Fuse(seed, active);
    case 42:
      return new Rolling(seed, active);
    case 43:
      return new Guardian(seed, active);
    case 44:
      return new Sinking(seed, active);
    case 45:
      return new Furnace(seed, active);
    case 46:
      return new Lift(seed, active);
    case 47:
      return new Honeycomb(seed, active);
    case 48:
      return new Dials(seed, active);
    case 49:
      return new Auction(seed, active);
    case 50:
      return new Escape(seed, active);
    case 65:
      return new Smith(seed, active);
    case 66:
      return new Train(seed, active);
    case 67:
      return new Hoses(seed, active);
    case 68:
      return new Crystal(seed, active);
    case 69:
      return new Sorting(seed, active);
    case 70:
      return new Puck(seed, active);
    default:
      throw new RangeError('Unknown volcanic minigame ' + id);
  }
}
