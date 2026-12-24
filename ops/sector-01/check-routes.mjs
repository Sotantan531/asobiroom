// Sweep each undirected navigation edge against the walls expanded
// by the hunter's radius. Check the entire segment, including its endpoints.
import { walkLinks, navWidth, navStep } from '../../sector-01/hunt.js';
import { collisionWalls } from '../../sector-01/layout.js';
const pos = (id) => [((id % navWidth) + 0.5) * navStep, (Math.floor(id / navWidth) + 0.5) * navStep];
const centers = walkLinks.map((_, i) => pos(i));
const expanded = collisionWalls.map(([a, b, c, d]) => [a - 0.19, b - 0.19, c + 0.19, d + 0.19]);
let checked = 0;
for (let id = 0; id < walkLinks.length; id++) {
  const [x, z] = centers[id];
  for (const { id: j } of walkLinks[id]) {
    if (j <= id) continue;
    checked++;
    const [X, Z] = centers[j],
      dx = X - x,
      dz = Z - z;
    for (let k = 0; k < expanded.length; k++) {
      const [a, b, c, d] = expanded[k];
      if (Math.max(x, X) < a || Math.max(z, Z) < b || Math.min(x, X) > c || Math.min(z, Z) > d) continue;
      const t0 = Math.max(0, !dx ? -1 : ((dx > 0 ? a : c) - x) / dx, !dz ? -1 : ((dz > 0 ? b : d) - z) / dz);
      const t1 = Math.min(1, !dx ? 2 : ((dx > 0 ? c : a) - x) / dx, !dz ? 2 : ((dz > 0 ? d : b) - z) / dz);
      if (t0 <= t1) throw Error('Wall ' + k + ' intersects route from node ' + id + ' to ' + j);
    }
  }
}
if (!checked) throw Error('No routes were checked');
console.log('PASS navigation edges clear of expanded walls', { checked });
