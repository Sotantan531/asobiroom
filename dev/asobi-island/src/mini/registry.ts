import type { MiniContext, MiniView, SimFactory } from '../contracts';
import { loadRules, loadStage } from './entries';

export type ViewFactory = (id: number, ctx: MiniContext) => MiniView;
function verify(id: number, actual: number) {
  if (id !== actual) throw RangeError('種目の組み合わせが正しくありません。');
}
// Resolve only the chosen rule and scenery modules. A small set of related
// games shares props and classes. No eager factory is in the browser entry.
export async function loadSim(id: number): Promise<SimFactory> {
  if (!Number.isInteger(id) || !loadRules[id]) throw RangeError('未登録の種目 ' + id);
  const Game = await loadRules[id]();
  return (game, seed, active) => {
    verify(id, game);
    return new Game(seed, active);
  };
}
export async function loadView(id: number): Promise<ViewFactory> {
  if (!Number.isInteger(id) || !loadStage[id]) throw RangeError('未登録のステージ ' + id);
  const View = await loadStage[id]();
  return (game, ctx) => {
    verify(id, game);
    return new View(ctx);
  };
}
