import { trapSites } from './layout.js?v=20261223garden';
// A plate's animation and damage share the same simulation clock.
const trapPeriod = 8;
const warningStart = 4.8;
const riseStart = 6.2;

function trapPhase(plate, time) {
  const t = (time + plate.offset) % trapPeriod;
  const height = Math.max(0, Math.min(1, (t - riseStart) / 0.22, (7.75 - t) / 0.38));
  return { height, warning: t >= warningStart && t < riseStart, dangerous: height > 0.23 };
}
const plates = trapSites.map((s, index) => ({ ...s, index, offset: (index * 1.87) % trapPeriod }));
function tickTraps(player, time) {
  let warning = false;
  for (const s of plates) {
    if (Math.abs(s.x - player.x) > s.halfX || Math.abs(s.z - player.z) > s.halfZ) continue;
    const phase = trapPhase(s, time);
    if (phase.dangerous) return 'hit';
    if (phase.warning || phase.height > 0) warning = true;
  }
  return warning ? 'warning' : 'safe';
}

export { trapPeriod, warningStart, riseStart, plates, trapPhase, tickTraps };
