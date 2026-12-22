// The existing tracker also stores totals and achievements in this object.
// Never let a missing or malformed list blank the entire library or overwrite
// the original bytes during the tracker's automatic sync on page load.
export function deviceProgress(key, playerKey, ids, normalize, read, save) {
  const object = (x) => x && typeof x === 'object' && !Array.isArray(x);
  let writable = false;
  let lastRaw, lastFallback;
  function load(fallback) {
    let raw, value;
    try {
      raw = localStorage.getItem(key);
      if (raw === null) {
        writable = true;
        return fallback;
      }
      value = JSON.parse(raw);
      if (
        object(value) &&
        object(value.games) &&
        object(value.unlocked) &&
        Array.isArray(value.history) &&
        Object.values(value.games).every(object)
      ) {
        writable = true;
        return value;
      }
    } catch {}
    writable = false;
    if (lastFallback && raw === lastRaw) return lastFallback;
    lastRaw = raw;
    // Salvage valid parts in memory. Only existing tracker IDs belong to
    // this history; the app already maintains recent events for other games.
    const games = Object.fromEntries(
      Object.entries(object(value?.games) ? value.games : {}).filter(
        ([id, stats]) => ids.includes(id) && object(stats),
      ),
    );
    const history = Array.isArray(value?.history)
      ? value.history
      : object(value?.history)
        ? Object.values(value.history)
        : [];
    const recent = read(playerKey, null)?.recent;
    const retained = history.length ? history : Array.isArray(recent) ? recent : [];
    lastFallback = {
      games,
      unlocked: object(value?.unlocked) ? value.unlocked : {},
      history: retained
        .filter(
          (e) =>
            ids.includes(normalize(e?.game)) &&
            ['start', 'clear'].includes(e.action) &&
            Number.isSafeInteger(e.time),
        )
        .map((e) => ({ game: normalize(e.game), action: e.action, time: e.time })),
    };
    return lastFallback;
  }
  return {
    load,
    limited: () => !writable,
    store(value) {
      // A read-only recovery is not a migration, even if a different tab
      // cleared the damaged key between two renders.
      if (writable && value !== lastFallback) save(key, value);
    },
  };
}

export function mountProgress(source) {
  const prefix = 'export const devTracker=';
  if (!source.startsWith(prefix) || !source.trimEnd().endsWith(';')) throw Error('Unexpected DEV tracker');
  let body = JSON.parse(source.slice(prefix.length, source.lastIndexOf(';')));
  if (typeof body !== 'string' || body.includes('function deviceProgress(')) throw Error('Review DEV tracker');
  function replace(token, patch, n = 1) {
    if (body.split(token).length !== n + 1) throw Error('Review DEV history storage before updating.');
    body = body.split(token).join(patch);
  }
  replace(
    'const old=read(O,{});',
    deviceProgress.toString() + '\nconst logStore=deviceProgress(K,O,ids,norm,read,save);const old=read(O,{});',
  );
  replace('d=read(K,null)', 'd=logStore.load(null)');
  replace('d=read(K,d)', 'd=logStore.load(d)', 2);
  replace('save(K,d)', 'logStore.store(d)');
  replace('let g=norm(e.game);', 'if(!e)continue;let g=norm(e.game);');
  replace(
    'history:d.history.slice().reverse(),',
    'history:d.history.slice().reverse(),limitedHistory:logStore.limited(),',
  );
  return prefix + JSON.stringify(body) + ';\n';
}
