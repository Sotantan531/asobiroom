import type { MiniSim } from '../../contracts'
import {Jet} from './rules/jet'
import {Flags} from './rules/flags'
import {Shark} from './rules/shark'
import {Melon} from './rules/melon'
import {Fruit} from './rules/fruit'
import {Pirates} from './rules/pirates'
import {Sand} from './rules/sand'
import {Tide} from './rules/tide'
import {Dive} from './rules/dive'
import {Shells} from './rules/shells'
import {Banana} from './rules/banana'
import {Chests} from './rules/chests'
import {Surf} from './rules/surf'
import {Skip} from './rules/skip'
import {Angling} from './rules/angling'
import {Hunt} from './rules/hunt'

export function createBeach(id:number,seed:number,active?:readonly number[]):MiniSim{
  switch(id){
    case 1:return new Jet(seed,active)
    case 2:return new Flags(seed,active)
    case 3:return new Shark(seed,active)
    case 4:return new Melon(seed,active)
    case 5:return new Fruit(seed,active)
    case 6:return new Pirates(seed,active)
    case 7:return new Sand(seed,active)
    case 8:return new Tide(seed,active)
    case 10:return new Dive(seed,active)
    case 11:return new Shells(seed,active)
    case 12:return new Banana(seed,active)
    case 13:return new Skip(seed,active)
    case 14:return new Angling(seed,active)
    case 15:return new Chests(seed,active)
    case 16:return new Hunt(seed,active)
    case 17:return new Surf(seed,active)
    default:throw new RangeError('Unknown beach game '+id)
  }
}
