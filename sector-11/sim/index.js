import { HZ, LEVELS } from './tuning.js';
import { createSpace } from './space.js';
import { createNavigation, bakeNavigation } from './navigation.js';
import { controller } from './player.js';
import { placeSites, verifySites } from './placement.js';
import { prepareStatues } from './vision.js';
import { mechanisms } from './mechanisms.js';
import { ritual } from './ritual.js';
import { atmosphere } from './atmosphere.js';
import { placeHunters, pursuit } from './pursuit.js';

export { HZ, ticker } from './tuning.js';

// Optional loading work, yielded in deterministic batches for the caller's
// frame budget. Only immutable data is shared with subsequent attempts.
export function* prewarm(map, geometry) {
  yield 0;
  for (const progress of bakeNavigation(map)) yield progress * 0.7;
  verifySites(map);
  yield 0.75;
  let count = 0;
  for (const _ of prepareStatues(geometry)) yield 0.75 + (++count / 64);
}

// All mutable world state belongs to one run. The static floor graph,
// placement proofs and sculpture BVHs are reused on a retry.
export function createSimulation(map, options = {}) {
  const level = Object.hasOwn(LEVELS, options.level) ? options.level : 'normal';
  const seed = (options.seed ?? (Math.random() * 4294967296)) >>> 0;
  const space = createSpace(map), nav = createNavigation(map, space);
  const s = {
    level, seed, time: 0, tick: 0, outcome: null, killer: null, touched: false,
    stamina: 1, fast: false, dashCount: 0, dashWait: 0,
    player: null, hunters: placeHunters(map, space), sites: placeSites(map, seed, level),
    focus: null, objective: '', hint: '', area: '', visited: new Set(), exploration: 0,
    key: false, gear: false, lever: false, altar: false, escape: false,
    found: 0, fragments: new Set(), records: new Set(), turns: 0, bellWait: 0,
    altarAt: -Infinity, leverAt: -Infinity, escapeAt: -Infinity, turnAt: -Infinity, bellAt: -Infinity,
  };
  let hunt, ratio = 16 / 9;
  function emit(kind, data) {
    hunt?.noise(kind, data);
    options.emit?.(kind, data, s);
  }
  function finish(outcome, killer = null) {
    if (s.outcome) return;
    s.outcome = outcome;
    s.killer = killer;
    emit('finish', { outcome, killer });
  }
  const player = controller(map, s, space, options, emit);
  const machine = mechanisms(map, s, space, nav, emit);
  const game = ritual(map, s, space, machine, emit, finish);
  const air = atmosphere(map, s, machine, emit);
  hunt = pursuit(map, s, space, nav, machine, options.geometry, emit, finish);
  function look(dx, dy) {
    if (s.outcome) return;
    player.look(dx, dy);
    game.focus(player.camera(ratio));
  }
  function act(kind) {
    if (s.outcome) return;
    if (kind === 'run') player.dash();
    else if (kind === 'use' || kind === 'pull' || kind === 'peek') game.act(kind, player.camera(ratio));
  }
  function step(input = {}, aspect = ratio) {
    if (s.outcome) return;
    if (aspect > 0 && Number.isFinite(aspect)) ratio = aspect;
    s.tick++;
    s.time = s.tick / HZ;
    player.move(input);
    air.tick();
    machine.tick();
    const camera = player.camera(ratio);
    game.tick(input, camera);
    if (!s.outcome) hunt.tick(camera, ratio);
  }
  return {
    state: s, step, look, act, configure: player.configure,
    camera: (aspect = ratio) => player.camera(aspect),
    blocked: (a, b) => Boolean(space.hit(a, b)),
  };
}
