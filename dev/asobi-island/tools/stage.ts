import { Host } from '../src/view/host';
import { Board } from '../src/view/board';
import { DiceView } from '../src/view/diceView';
import { apply, createMatch } from '../src/game/engine';
import { TrialRun } from '../src/game/trials';
const host = new Host(
  document.querySelector('canvas')!,
  Number(new URLSearchParams(location.search).get('quality') ?? 3),
);
const dice = await DiceView.load(host.env.texture);
let board = new Board(host, dice, () => {});
await host.loadHeroes(() => {});
const examples = [
  [7, 9, 5, 3],
  [43, 46, 44, 42],
  [63, 60, 59, 61],
];
const look = (
  n = 7,
  kind = 'turn',
  time = 1.3,
  round = 1,
  who = n === 44 ? 2 : n === 61 ? 3 : 0,
  forced: number[] = [],
) => {
  const s = createMatch({ humans: 1, mode: 'adventure', game: 9, level: 1, heroes: [0, 1, 2, 3] }, 199);
  s.stage = { type: 'turn' };
  s.active = who;
  s.order = [who, ...[0, 1, 2, 3].filter((i) => i !== who)];
  s.round = round;
  const positions =
    n === 0
      ? [0, 0, 0, 0]
      : (examples[[7, 44, 61].indexOf(n)] ?? [n, Math.max(0, n - 1), Math.max(0, n - 3), Math.min(80, n + 2)]);
  s.players.forEach((p, i) => {
    p.pos = positions[i];
  });
  s.players[who].pos = n;
  let run;
  if (kind === 'dice') {
    s.mods.forced = forced.length ? forced : [5, 3];
    apply(s, { kind: 'roll' });
  }
  if (kind === 'treasure') s.stage = { type: 'treasure' };
  if (kind === 'trial') {
    const trial = { n, seed: 666, attempt: 1, targets: [who] };
    s.stage = { type: 'trial', trial };
    run = new TrialRun(trial);
    for (let i = 0; i < time * 60; i++) run.tick([null, null, null, null], 1);
  }
  if (kind === 'turn')
    for (let j = 0; j < 6; j++)
      board.update({ time: time - (6 - j) * 0.05, dt: 0.05, elapsed: time, board: s });
  host.begin();
  if (kind === 'title') board.backdrop('title', time, 0);
  else board.update({ time, dt: 0, elapsed: time, map: kind === 'map', board: s, run });
  board.paint();
  return { ...host.stats(), marker: board.frame.pointer };
};
Object.assign(window, { look, board, host, dice });
console.log('ready', look());
