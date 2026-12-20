// One substep divides the released 420/1050/650 ms cooldowns, flash,
// wind-up and retreat exactly. A frame can span many substeps. Rendering,
// sound envelopes and manual input never compete for a simulation budget.
export const HZ = 300;
export function timeline(game, interrupted) {
  let last = 0,
    remaining = 0;
  function start(timestamp) {
    last = timestamp;
    remaining = 0;
  }
  function advance(timestamp) {
    const elapsed = timestamp - last;
    if (!(elapsed > 0) || !Number.isFinite(elapsed)) return;
    last = timestamp;
    if (elapsed > 3000 && game.state.phase === 'play') {
      remaining = 0;
      interrupted();
      return;
    }
    remaining += Math.min(elapsed, 6000) * HZ;
    while (remaining >= 1000 - 1e-6) {
      const phase = game.state.phase;
      if (phase !== 'play' && phase !== 'escape' && phase !== 'scare') {
        remaining = 0;
        break;
      }
      remaining -= 1000;
      game.update(1 / HZ);
    }
  }
  return { start, advance };
}
