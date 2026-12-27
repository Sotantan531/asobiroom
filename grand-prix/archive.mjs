import { restore, standings } from './rules.mjs';

export const archiveKey = 'asobiroom.grand-prix.archive.v1';
const capacity = 10;
function anonymous(state) {
  return {...state,names:state.names.map((_,i)=>'P'+(i+1))};
}

// Previous results have no completion timestamp. Preserve their order without
// filling in an artificial date. The active tournament retains its v1 format.
export function pastGames(raw) {
  if (raw==null) return [];
  const data = JSON.parse(raw);
  if (data.version!==1 || !Array.isArray(data.games) || data.games.length>capacity) throw Error('大会履歴が不正です。');
  return data.games.map(value => {
    const game = restore(JSON.stringify(value));
    if (!standings(game).decided) throw Error('未完了の大会です。');
    return anonymous(game);
  });
}

export function archive(raw,previous) {
  if (!standings(previous).decided) throw Error('未完了の大会です。');
  const games = pastGames(raw);
  const entry = anonymous(previous);
  if (JSON.stringify(games[0])!==JSON.stringify(entry)) games.unshift(entry);
  return JSON.stringify({version:1,games:games.slice(0,capacity)});
}
