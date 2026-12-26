import type {MiniSim} from '../../contracts';
import {Archery,LogRoll,Sentinel,VineJump} from './rules/skills';
import {Bridge,Canoe,Crossing,Fishing} from './rules/river';
import {Changes,Cipher,Counting,HideSeek} from './rules/memory';
import {Bananas,Honey,Maze,Vault} from './rules/hunt';

const constructors=[VineJump,Crossing,Bridge,Cipher,Bananas,Counting,Changes,LogRoll,Archery,Honey,
 Fishing,Canoe,Sentinel,Maze,HideSeek,Vault];

export function createJungle(id:number,seed:number,active?:readonly number[]):MiniSim{
 const Trial=constructors[id-19];
 if(!Trial)throw new Error('Unknown jungle game '+id);
 return new Trial(seed,active);
}
