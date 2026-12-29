import { distance, randomStream } from './tuning.js';

// Quiet intervals are intentional. Prop events originate at the authored
// anchor; no stone-drag decoys are emitted by this system.
export function atmosphere(map, state, machine, emit) {
  const random = randomStream(state.seed ^ 0x6e315103);
  const used = new Set();
  let next = 14 + random() * 14, last = '', clue = 55;
  function tick() {
    const t = state.time, p = state.player;
    if (state.level === 'easy' && t >= clue && !state.escape) {
      clue = t + 85;
      if (!state.focus) emit('hint', { text: state.hint });
    }
    if (t < next || t < state.altarAt + 6 || t < state.bellAt + 8 || state.escape) return;
    next = t + 21 + random() * 24;
    const options = [];
    for (const q of map.events || []) {
      if (q.kind === last || used.has(q)) continue;
      const gap = distance(p, q);
      if (gap > 16 || (q.room !== p.room && gap > 7)) continue;
      options.push(q);
    }
    let source;
    if (options.length && random() < 0.7) {
      const q = options[Math.floor(random() * options.length)];
      source = { ...q };
      if (q.kind === 'book' || q.kind === 'pebble') used.add(q);
    } else {
      const list = p.y < -1 ?
        ['drip', 'creak', 'chain', 'tremor', 'wind'] :
        ['thunder', 'rain', 'creak', 'chain', 'wind', 'bell'];
      const valid = list.filter(kind => kind !== last);
      const kind = valid[Math.floor(random() * valid.length)];
      const heading = Math.PI * 2 * random(), gap = 3 + random() * 5;
      source = {
        kind, room: p.room,
        x: p.x + Math.cos(heading) * gap, z: p.z + Math.sin(heading) * gap,
        y: kind === 'thunder' ? 20 : p.y + (kind === 'drip' ? 0.04 : 1.6),
      };
    }
    if (source.kind === 'wind') machine.wind();
    last = source.kind;
    emit('ambient', source);
  }
  return { tick };
}
