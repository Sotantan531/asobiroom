// DEV library. The response already contains all four periods. Only keep
// anonymous aggregate counters from known published games in this browser tab.
export function createPopularityReader(games, fetchPeriods, storage, now = Date.now) {
  const key = 'asobiroom.dev.library.popularity.v1';
  const periods = ['today', 'week', 'month', 'all'];
  const ids = games.filter((game) => !game.dev).map((game) => game.id);
  const day = (stamp) => Math.floor((stamp + 32_400_000) / 86_400_000);
  const lifetime = 5 * 60 * 1000;
  let cached, flight;
  function normalize(source) {
    const result = {};
    for (const period of periods) {
      const data = source?.[period]?.games;
      if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
      const counts = {};
      for (const id of ids) {
        const n = id === 'sector-01' ? (data[id] ?? data['sector-09']) : data[id];
        if (!Number.isSafeInteger(n) || n < 0) return null;
        counts[id] = n;
      }
      result[period] = { games: counts };
    }
    return result;
  }
  function usable(record, time) {
    return (
      record &&
      Number.isSafeInteger(record.at) &&
      time >= record.at &&
      time - record.at < lifetime &&
      day(time) === day(record.at)
    );
  }
  function read() {
    const time = now();
    if (!usable(cached, time)) {
      try {
        const entry = JSON.parse(storage()?.getItem(key) || 'null');
        if (usable(entry, time)) {
          const periods = normalize(entry.periods);
          if (periods) cached = { at: entry.at, periods };
        }
      } catch {}
    }
    if (usable(cached, time)) return Promise.resolve(cached);
    if (flight) return flight;
    flight = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const data = await fetchPeriods(controller.signal);
        const periods = normalize(data?.periods);
        if (!periods) throw Error('Invalid popularity counts');
        if (day(time) !== day(now())) throw Error('Date changed during request');
        cached = { at: time, periods };
        try {
          storage()?.setItem(key, JSON.stringify(cached));
        } catch {}
        return cached;
      } finally {
        clearTimeout(timer);
      }
    })().finally(() => {
      flight = null;
    });
    return flight;
  }
  return read;
}
