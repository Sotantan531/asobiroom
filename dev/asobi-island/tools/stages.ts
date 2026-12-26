import '../src/ui/base.css';
import '../src/ui/board.css';
import '../src/ui/mini.css';
import * as T from 'three';
import { Host } from '../src/view/host';
import { Stage } from '../src/view/challenge';
import { createMatch } from '../src/game/engine';
import { controls } from '../src/input';
import { miniLive, miniScreen } from '../src/ui/mini';
import { gameInfo } from '../src/mini/catalog';
import { loadSim, loadView } from '../src/mini/registry';
import { artDefs } from '../src/ui/art';

const params = new URLSearchParams(location.search);
const host = new Host(document.querySelector('canvas')!, Number(params.get('quality') || 3));
await host.loadHeroes(() => {});
document.body.insertAdjacentHTML('afterbegin', artDefs());
const ui = document.getElementById('ui')!,
  controlsEl = document.getElementById('controls')!;
let stage: Stage | undefined;
async function show(id: number, time: number, focus = 0, seed = 4, screen = true, ids = [0, 1, 2, 3]) {
  const [factory, view] = await Promise.all([loadSim(id), loadView(id)]);
  stage?.dispose();
  const s = createMatch({ mode: 'free', humans: 1, game: id, heroes: [0, 1, 2, 3], level: 1 }, seed);
  s.challenge.id = id;
  s.challenge.players = ids;
  s.stage = { type: 'play' };
  const sim = factory(id, seed, ids);
  const ctx = document.getElementById('overlay')!;
  let pending = 0;
  const m = T.DefaultLoadingManager;
  m.onStart = () => pending++;
  m.onLoad = () => pending--;
  const localStage = (stage = new Stage(host, ctx, view, s, focus, () => {}));
  ui.innerHTML = screen ? miniScreen(s, focus, false) : '';
  controlsEl.innerHTML = screen ? controls(gameInfo(id), [focus]) : '';
  host.resize();
  await document.fonts.ready;
  for (let loop = 0; pending > 0 && loop < 120; loop++) await new Promise(requestAnimationFrame);
  let ticks = 0;
  while (!sim.done && sim.time < time - 1 / 120 && ticks++ < 6000) sim.tick([null, null, null, null], 2);
  if (screen) miniLive(ui, controlsEl, sim, s, focus);
  host.begin();
  localStage.paint(sim, Math.min(0.1, time));
  host.end(0, 0);
  if (!screen) return host.canvas.toDataURL('image/webp', 0.9);
  return { time: sim.time, done: sim.done, order: sim.order, ...host.stats() };
}
Object.assign(window, { show, host });
