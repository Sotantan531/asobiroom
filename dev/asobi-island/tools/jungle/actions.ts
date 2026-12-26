import type { Jungle } from '../../src/mini/jungle/rules/base';
import { VineJump, LogRoll, Archery, Sentinel } from '../../src/mini/jungle/rules/skills';
import { Crossing, Bridge, Fishing, Canoe } from '../../src/mini/jungle/rules/river';
import { Cipher, Counting, Changes, HideSeek } from '../../src/mini/jungle/rules/memory';
import { Bananas, Honey, Maze, Vault } from '../../src/mini/jungle/rules/hunt';
import { Stones, Trail, Pursuit, Pinball } from '../../src/mini/jungle/rules/ruins';
import { Fireflies, Capture, Canopy } from '../../src/mini/jungle/rules/expedition';

// A successful use is a real interaction, not simply seeing the opportunity.
export function used(s: Jungle, i: number) {
  if (s instanceof VineJump) return !!s.people[i].boosted;
  if (s instanceof Crossing) return !!(s.people[i].launched || s.people[i].rides);
  if (s instanceof Bridge) return !!s.people[i].woven;
  if (s instanceof Cipher) return s.reverse && !!s.people[i].complete;
  if (s instanceof Bananas) return !!s.people[i].inAir;
  if (s instanceof Counting) return !!s.people[i].marks;
  if (s instanceof Changes) return s.people[i].count > 1;
  if (s instanceof LogRoll) return !!s.people[i].parries;
  if (s instanceof Archery) return s.people[i].gold;
  if (s instanceof Honey) return !!(s.people[i].solo && s.people[i].home);
  if (s instanceof Fishing) return !!s.people[i].school;
  if (s instanceof Canoe) return !!s.people[i].entries;
  if (s instanceof Sentinel) return !!s.people[i].launch;
  if (s instanceof Maze) return !!s.people[i].key;
  if (s instanceof HideSeek) return !!(s.reveal && s.people[i].treasure);
  if (s instanceof Vault) return !!s.people[i].pairs;
  if (s instanceof Stones) return !!(s.people[i].jewel && s.people[i].cleared);
  if (s instanceof Trail) return s.people[i].combo >= 2;
  if (s instanceof Fireflies) return !!s.people[i].gems;
  if (s instanceof Capture) return !!(s.people[i].thrown || s.people[i].catches);
  if (s instanceof Pursuit) return !!s.people[i].perfect;
  if (s instanceof Canopy) return !!s.people[i].bloom;
  if (s instanceof Pinball) return !!s.people[i].sets;
  throw Error('Unknown scene');
}
