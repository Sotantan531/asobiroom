import { choose } from './rules.js?v=20261220';

// Search can take up to 420 ms on the highest level. Running here lets
// the player open settings or switch cameras even during a deep search.
onmessage = ({ data }) => {
  const { id, board, turn, level } = data;
  postMessage({ id, i: choose(board, turn, level)?.i });
};
