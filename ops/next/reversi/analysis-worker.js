import { analyse } from './engine.js';
self.onmessage = ({ data }) => {
  const { id, board, turn } = data;
  const empty = board.filter(x => !x).length;
  const result = analyse(board, turn, { depth: empty <= 12 ? empty : 5, ms: 150 });
  self.postMessage({ id, result });
};
