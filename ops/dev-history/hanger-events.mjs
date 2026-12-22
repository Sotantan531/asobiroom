// Build step for the offline DEV copy only. Both game modes use the same
// ranking adapter. Practice and replay never call its start/finish methods.
function recordDeviceGame(action) {
  const game = window.AsobiRoom?.game;
  try {
    if (game === 'hanger-toss') window.asobiPlayer?.record?.(game, action, true);
    if (game === 'trick-shot') window.devArcade?.record?.(game, action);
  } catch {
    // An unavailable browser profile must not interrupt the game.
  }
}

export function mountHangerEvents(source) {
  const api = "const api = '/dev/refresh/_offline/api/rankings';";
  if (!source.includes(api) || source.includes('recordDeviceGame'))
    throw Error('Expected the original offline DEV copy of HANGER TOSS.');
  const insert = (needle, addition) => {
    if (source.split(needle).length !== 2) throw Error('Review the HANGER TOSS adapter before updating.');
    source = source.replace(needle, () => needle + '\n' + addition);
  };
  insert(api, recordDeviceGame.toString());
  insert(
    "    if (productionRankingHost) window.asobiActivity?.play('hanger-toss');",
    "    else recordDeviceGame('start');",
  );
  insert(
    "    if (productionRankingHost) window.asobiPlayer?.record('hanger-toss', 'clear');",
    "    else recordDeviceGame('clear');",
  );
  return source;
}
