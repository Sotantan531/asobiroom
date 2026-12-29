// Real map, original sculpture and simulation. Advance the fixed-step clock
// explicitly so browser load cannot influence the input trace.
import { createExperience } from '../../../sector-11/interface/experience.js';
import { createSimulation, prewarm } from '../../../sector-11/sim/index.js';
import { buildMap } from '../../../sector-11/world/map.js';
import { stone } from '../../../sector-01/stone.js';

export function run() {
  window.test.ux.dispose();
  const map = buildMap(), events = [];
  // Match game.js. Navigation compilation and statue BVHs are loading
  // work, never part of the synchronous start or retry gesture.
  for (const _ of prewarm(map,stone)) {}
  let sim;
  const ux = createExperience({
    map, organ:{x:0,y:9.2,z:22.2},
    start() {
      sim = createSimulation(map,{...ux.prefs,seed:53,geometry:stone,emit:(event,data,s) => {
        events.push(event);
        ux.event(event,data,s);
      }});
      const s = sim.state;
      ux.show('intro',s);
      ux.update(s);
      ux.event('hinge',{x:0,y:0,z:30.5},s);
      ux.event('impact',{x:0,y:0,z:30.5},s);
      ux.event('chain',{x:0,y:0,z:30.5},s);
      ux.event('quiet',null,s);
      ux.event('stone',s.hunters[0],s);
      ux.show('play',s);
    },
    home:() => ux.show('menu'),
    pause:() => ux.show('paused',sim.state),
    resume:() => ux.show('play',sim.state),
    look:(x,y) => sim.look(x,y),
    act:kind => sim.act(kind),
    blocked:(a,b) => sim?.blocked(a,b),
  });
  const advance = frames => {
    const s = sim.state;
    for (let i=0; i<frames && !s.outcome; i++) {
      sim.step(ux.input,16/9);
      ux.update(s);
    }
    if (s.outcome) {
      ux.show(s.outcome,s);
      ux.show('end',s);
    }
    return {time:s.time, dash:s.dashCount, area:s.area, fast:s.fast,
      outcome:s.outcome, events:[...new Set(events)]};
  };
  ux.show('menu');
  window.simulated = {ux,advance};
}
