// Opening sequences shared with the two interactive guide diagrams. Never
// accept a board or player rating from the URL.
import { initial, legal, move } from './rules.js?v=20261220';
import { coord } from './motion.js?v=20261220';
export const firstLine = 'D3 C3 C4 E3 D2 C2';
export const secondLine = firstLine + ' F5 C1';

export function cornerPosition(which) {
  const line = which === 'corner-1' ? firstLine : which === 'corner-2' ? secondLine : null;
  if (!line) return null;
  let board = initial(), side = 1, last;
  for (const square of line.split(' ')) {
    const m = legal(board, side).find(({i}) => coord(i) === square);
    if (!m) throw new Error('Invalid guide move');
    board = move(board, m, side);
    last = {i:m.i,side,count:m.f.length};
    side *= -1;
  }
  return { board, last, plies:line.split(' ').length };
}
