import { distance, NAV } from './tuning.js';

// The last shard and the lowered counterweight can be heard throughout
// the abbey. One support may try the long return route beneath the apse.
// All three still use the ordinary route search, body and visibility rules.
export function cutoff(s, nav, canWait) {
  const grille = s.gates.find(g => g.id === 'postern');
  const stair = s.gates.find(g => g.id === 'return');
  if (!grille || !stair || s.level === 'easy') return () => null;
  // Wait in a bay, not in the threshold. Resolve points against the same
  // static footprint as pathfinding; a later map change may narrow a bay.
  function bays(origin, pairs) {
    const places = [];
    for (const [dx,dz] of pairs) {
      const point = { x: origin.x + dx, y: origin.y, z: origin.z + dz };
      const q = nav.points[nav.cell(point, true)];
      if (q && distance(point,q) < .6 && canWait(q)) places.push(q);
    }
    return places;
  }
  const approach = bays(stair, [[-.94,3.8], [1.36,5.07], [-.38,5.76]]);
  const bend = bays(grille, [[-3.2,-1.07], [-5.22,.57], [-3.64,.37]]);
  const fork = { x: grille.x + 5.18, y: grille.y, z: grille.z - 2.75 };
  if (approach.length < 2 || bend.length < 2) return () => null;
  let field, scout, stop, side, passed = false, next = 0, until = 0;
  function appoint(rows, lead) {
    if (!field || field.revision !== nav.revision) field = nav.beginFlood(approach[0].id,field);
    if (!nav.expandFlood(field,7600)) return;
    let best = Infinity;
    for (const row of rows) {
      if (row === lead || row.m.lureUntil > s.time) continue;
      const steps = field.dist[nav.cell(row.h,true)];
      if (!(steps >= 0)) continue;
      const score = steps * NAV.step + (row.h.frozen ? 6 : 0);
      if (score < best) {
        best = score;
        scout = row.h;
      }
    }
    if (scout) field = null;
  }
  return (rows, lead) => {
    if (!s.lever || s.found !== 5 || passed) return null;
    if (!scout) appoint(rows,lead);
    if (!scout) return null;
    const row = rows.find(q => q.h === scout);
    if (s.escape && ((scout.room === 'escape' && scout.x > grille.x + 3) ||
        s.time - s.escapeAt > 15.5 || (s.player.room === 'escape' && row.path < 8))) {
      passed = true;
      return null;
    }
    if (row.m.lureUntil > s.time || (row.gap < 5.25 && row.path < 6)) return null;
    const bays = stair.progress < .8 ? approach : grille.progress < .8 ? bend : null;
    if (side !== bays) {
      next = 0;
      side = bays;
      stop = null;
      until = 0;
    }
    if (!side) return {row,goal:fork};
    if (!stop) stop = side[0];
    if (distance(scout,stop) < .56) {
      if (!until) until = s.time + 1.42;
      if (s.time < until) return {row,goal:stop,wait:true};
      next = (next + 1) % side.length;
      stop = side[next];
    }
    until = 0;
    return {row,goal:stop};
  };
}
