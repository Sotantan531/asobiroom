// One timeline for input, shot preparation, draw, strain and the flight.
// In particular a pointerup between animation frames must not use the
// previous frame's kai, posture or charge. Reset only wall-time on pause.
export const STEP = 1 / 120;
export function timeline(step) {
  let carry = 0,
    last;
  function restart(now) {
    last = now;
  }
  function advance(now, scale = 1, skipping = false) {
    if (last === undefined) last = now;
    const seconds = Math.max(0, (now - last) / 1000);
    last = Math.max(last, now);
    // Breakpoints and sleep should not turn one stale frame into a whole
    // meeting. A hidden tab is handled separately by visibilitychange.
    let elapsed = Math.min(1.2, seconds);
    if (skipping) {
      // Spectator fast forward is only available after relinquishing control.
      // Keep the same CPU turns, queue and adjudication. Yield after 30s.
      for (let n = 0; n < 3600; n++) if (step(STEP) === false) break;
      carry = 0;
      return;
    }
    // An important lift may start AND finish between two slow renders
    // at 16x. Spend wall time only up to the next tick before reading the
    // new rate. Carry stays in simulation time across pause/rate changes.
    while (elapsed > 0) {
      const rate = typeof scale === 'function' ? scale() : scale;
      if (!(rate > 0) || !Number.isFinite(rate)) break;
      const needed = (STEP - carry) / rate;
      if (elapsed + 1e-12 < needed) {
        carry += elapsed * rate;
        break;
      }
      elapsed -= needed;
      carry = 0;
      if (step(STEP) === false) {
        carry = 0;
        break;
      }
    }
  }
  return { advance, restart };
}
