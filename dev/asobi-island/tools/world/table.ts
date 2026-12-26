import { tiles } from '../../src/game/board';
import { placeTiles } from '../../src/world/terrain';

const spots = placeTiles();
for (const { n, x, y, title, kind } of tiles) {
  const p = spots[n];
  console.log(
    ['', n, title, kind, x, y, p.x.toFixed(3), p.y.toFixed(3), p.z.toFixed(3), ''].join(' | ').trim(),
  );
}
