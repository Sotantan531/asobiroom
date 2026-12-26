import type { MiniSim } from '../../contracts';
import { Archery, LogRoll, Sentinel, VineJump } from './rules/skills';
import { Bridge, Canoe, Crossing, Fishing } from './rules/river';
import { Stones, Trail, Pursuit, Pinball } from './rules/ruins';
import { Fireflies, Capture, Canopy } from './rules/expedition';
import { Changes, Cipher, Counting, HideSeek } from './rules/memory';
import { Bananas, Honey, Maze, Vault } from './rules/hunt';

const constructors = [
  VineJump,
  Crossing,
  Bridge,
  Cipher,
  Bananas,
  Counting,
  Changes,
  LogRoll,
  Archery,
  Honey,
  Fishing,
  Canoe,
  Sentinel,
  Maze,
  HideSeek,
  Vault,
];

const bonus = [Stones, Trail, Fireflies, Capture, Pursuit, Canopy, Pinball];
export function createJungle(id: number, seed: number, active?: readonly number[]): MiniSim {
  const Trial = id >= 58 ? bonus[id - 58] : constructors[id - 19];
  if (!Trial) throw new Error('Unknown jungle game ' + id);
  return new Trial(seed, active);
}
