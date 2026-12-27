import { verifyVisit } from './gp-darts.mjs';
import { RARITIES, draw } from '../otoshidama-gacha/items.js';
import CrystalGame from '../crystal-pop/engine.js';
import { randomSequence } from '../grand-prix/room-protocol.mjs';
import { validScore } from '../grand-prix/rules.mjs';

// Reaction and jump timing are self-reported casual records. Never export
// them to a competitive leaderboard. Recompute deterministic events here.
export async function validAttempt(id, seed, elapsed, score, moves) {
  if (!validScore(id,score) || elapsed < 0) return false;
  if (score === null) return true;
  if (id==='darts') return verifyVisit(elapsed,score,moves);
  const random = randomSequence(seed);
  if (id === 'gunman') return elapsed + 150 >= 2200 + random()*2800 + score/10;
  if (id === 'new-year-jump') return elapsed + 150 >= Math.max(1000,7700+Math.floor(random()*4001)-score);
  if (id === 'otoshidama-gacha') return RARITIES.indexOf(draw(random).rarity) === score;
  if (id !== 'crystal-pop' || !Array.isArray(moves) || moves.length !== 5) return false;
  class Sprint extends CrystalGame {
    gravity() {
      const before = this.moves;
      super.gravity();
      this.moves = before;
    }
  }
  const game = new Sprint('easy',random);
  game.moves = 5;
  game.target = Infinity;
  for (const pair of moves) {
    if (!Array.isArray(pair) || pair.length !== 2 ||
        pair.some(n => !Number.isInteger(n) || n<0 || n>=49) ||
        !(await game.play(...pair))) return false;
  }
  return game.score === score;
}
