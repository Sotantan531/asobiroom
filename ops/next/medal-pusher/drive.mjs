// Entering a parade resets the Worker to a separate seeded table with
// six silver medals on the illuminated feeder instead of the back row.
// Inputs and snapshots use the same fixed ticks in the main-thread fallback.
export function drive(change){
  const table=change('physics.js');
  table("import { raffle } from './raffle.js';",`import { raffle } from './raffle.js';
import {checkerCenters,checkerZ} from './layout.js';
import {optimise} from '../../next/medal-pusher/projection.js';`);
  table("function axes(shape) {","function uniqueEdges(shape) {");
  table('export function table(CANNON, emit = () => {}, random = Math.random) {',`export function table(CANNON, emit = () => {}, random = Math.random, parade = false) {
  const attach=optimise(CANNON);
  const axes=shape=>attach(uniqueEdges(shape));`);
  table('        coin((col - 4.5) * 0.456,',`        if (parade && row===0 && col>=2 && col<8) continue;
        coin((col - 4.5) * 0.456,`);
  table("  function ready(i) {",`  let reserve = parade ? 6 : 0;
  function gift(i) {
    if (!reserve || coins.length + inFlight() >= MAX) return false;
    const base = pushPosition(phase);
    const b = coin(checkerCenters[i], 1.39, base + checkerZ);
    if (!b) return false;
    // The carriage moves while a medal falls. Give it the feeder's
    // motion at release. Only an actual sweep through a hole counts.
    b.velocity.set(0, -0.83, (pushPosition(phase + 0.36) - base) / 0.36);
    b.angularVelocity.y = 4.3;
    reserve--;
    return true;
  }
  function ready(i) {`);
  table("    ready,\n    angle,",`    ready,
    gift,
    get reserve(){return reserve},
    angle,`);
  const core=change('engine.js');
  core("import { table }", "import {Conductor} from '../../next/medal-pusher/conductor.js';\nimport { table }");
  core('  let world = null;', '  let world = null, parade = null;');
  core('    events.push({ type, n, at });',`    events.push({ type, n, at });
    parade?.event(type,n,world);`);
  core("    if (command === 'angle')",`    if (parade) return parade.input({command,i,value},world);
    if (command === 'angle')`);
  core('      info: world.summary(),',`      info: world.summary(),
      ...(parade?{parade:parade.frame(world)}:{}),`);
  core('      world = table(CANNON, emit);',`      parade = request.parade ? new Conductor(request.parade,emit) : null;
      world = table(CANNON, emit, parade?.random, !!parade);`);
  core('      world.tick();','      if (parade) parade.step(world); else world.tick();');
  const port=change('transport.js');
  port('  const pending = [],',`  let setup=null, restoring=0;
  const pending = [],`);
  port('    if (worker) worker.postMessage(msg, msg.buffers);',`    if (reset && setup) msg.parade = setup;
    if (worker) worker.postMessage(msg, msg.buffers);`);
  port('      local = engine(mod);\n      reset();',`      local = engine(mod);
      reset(setup);`);
  port('  function reset() {',`  function reset(options=null) {
    setup=options;
    restoring=setup?.rebuild?.proof?.t||0;`);
  port('      elapsed = Math.min(elapsed +',`      if (read < restoring) elapsed = Math.min(restoring+2, step+maxSteps)*dt;
      else elapsed = Math.min(elapsed +`);
  port('        for (const e of current.events) onEvent(e, current);',`        if (read > restoring) for (const e of current.events) onEvent(e, current);`);
}
