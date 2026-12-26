import { available, gameInfo } from './catalog';
import { similar } from './variety';
import { pick } from '../game/random';

export const shelfPageSize = 6;
/** -1: all, 0–2: an island region, 3: the 35 additions, excluding the original minecart race. */
export const shelfGames = (filter: number) =>
  available.filter(
    (id) => filter === -1 || (filter === 3 ? id === 35 || id >= 37 : gameInfo(id).area === filter),
  );

/** A suggestion for a *local* round, never part of the simulation or a room.
 * Use only this revision's records. Reloading the same results should not affect the draw.
 */
export function recommend(current: number, filter: number, seed: number, count: (id: number) => number) {
  const recent = gameInfo(current);
  const options = shelfGames(filter).filter((id) => id !== current && !similar(id, current));
  if (!options.length) return;
  const visits = options.map((id) => {
    const n = count(id);
    return Number.isSafeInteger(n) && n >= 0 ? n : 0;
  });
  const fewest = Math.min(...visits);
  let pool = options.filter((_, i) => visits[i] === fewest);
  // Revisit a different kind of challenge, and switch scenery if the shelf allows it.
  const contrast = pool.filter((id) => gameInfo(id).genre !== recent.genre);
  if (contrast.length) pool = contrast;
  const another = pool.filter((id) => gameInfo(id).area !== recent.area);
  return pick({ seed }, another.length ? another : pool);
}
