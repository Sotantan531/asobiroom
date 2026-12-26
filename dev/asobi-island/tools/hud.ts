import '../src/ui/base.css';
import '../src/ui/board.css';
import { artDefs } from '../src/ui/art';
import { boardLayer, boardLive } from '../src/ui/board';
import { createMatch } from '../src/game/engine';
document.body.insertAdjacentHTML('afterbegin', artDefs());
const el = document.getElementById('ui')!;
const query = new URLSearchParams(location.search);
function hud(n = 7, kind = 'turn', time = 1.3, round = 1) {
  const s = createMatch({ humans: 4, mode: 'adventure', game: 9, level: 1, heroes: [0, 1, 2, 3] }, 199);
  s.stage = { type: 'turn' };
  s.active = n === 44 ? 2 : n === 61 ? 3 : 0;
  s.round = round;
  const i = n === 44 ? 1 : n === 61 ? 2 : 0;
  s.players.forEach((p, j) => {
    p.coins = [
      [12, 15, 8, 6],
      [24, 31, 18, 29],
      [32, 40, 27, 36],
    ][i][j];
    p.pos =
      n === 0
        ? 0
        : [
            [7, 9, 5, 3],
            [43, 46, 44, 42],
            [63, 60, 59, 61],
          ][i][j];
  });
  el.innerHTML = boardLayer(s, true);
  if ((window as any).board) boardLive(el, (window as any).board, s, time);
  return (window as any).board?.frame.pointer ?? 'ok';
}
async function start() {
  if (query.has('fast')) {
    document.body.style.background = '#68b6de';
    Object.assign(window, { look: hud });
  } else {
    await import('./stage');
    const old = (window as any).look;
    Object.assign(window, {
      look: (...args: any[]) => {
        const data = old(...args);
        hud(...args);
        return data;
      },
    });
  }
  hud();
}
start();
