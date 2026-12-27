// Level ten deliberately uses 010, the original storage key.
const key = (level) => 'trick-shot-room-hanger-0' + level + '-v1';
const local = new Map();
export function readValue(k) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
export function store(k, value) {
  try {
    localStorage.setItem(k, value);
    return true;
  } catch {
    return false;
  }
}
function parsed(k) {
  try {
    return JSON.parse(readValue(k));
  } catch {
    return null;
  }
}
export const digits = (n) => String(n).padStart(2, '0');
export const fmt = (ms) =>
  Number.isFinite(ms)
    ? digits(Math.floor(ms / 60000)) +
      ':' +
      digits(Math.floor(ms / 1000) % 60) +
      '.' +
      String(Math.floor(ms % 1000)).padStart(3, '0')
    : '--:--.---';
export function read(level) {
  const a = local.get(level) ?? parsed(key(level));
  const history = Array.isArray(a?.history) ? a.history.filter((row) => row && Number.isFinite(row.time)) : [];
  const tries = [a?.bestThrows, ...history.map((row) => row.throws)].filter((x) => Number.isInteger(x) && x > 0);
  const times = [a?.best, ...history.map((row) => row.time)].filter((x) => Number.isFinite(x) && x > 0);
  return {
    ...a,
    best: times.length ? Math.min(...times) : null,
    bestThrows: tries.length ? Math.min(...tries) : null,
    history,
    sound: (readValue('trick-shot-sound') ?? String(a?.sound ?? true)) === 'true',
  };
}
export function saveClear(level, time, throws) {
  const previous = read(level);
  const fastest = previous.best == null || time < previous.best;
  const fewest = previous.bestThrows == null || throws < previous.bestThrows;
  const record = {
    ...previous,
    best: fastest ? time : previous.best,
    bestThrows: fewest ? throws : previous.bestThrows,
    history: [{ time, throws, date: Date.now() }, ...previous.history].slice(0, 50),
  };
  const persisted = store(key(level), JSON.stringify(record));
  if (persisted) local.delete(level);
  else local.set(level, record);
  return { record, persisted, fastest, fewest };
}

export const productionRankingHost =
  location.hostname === 'asobiroom.net' || location.hostname === 'www.asobiroom.net';
const api = 'https://asobiroom-hanger-toss.aza106302.workers.dev/api/rankings';
const profile = () => window.asobiPlayer?.get?.();
const player = () => profile()?.id || 'guest';
const rankAllowed = () =>
  productionRankingHost && !profile()?.loggedOut && window.asobiPlayer?.publishCommunity?.() !== false;
const nameKey = (id) => 'hanger-toss-rank-id-v1:' + id;
const pendingKey = (id) => 'hanger-toss-rank-pending-v1:' + id;
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(
    bytes,
    (n, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + n.toString(16).padStart(2, '0'),
  ).join('');
}
export function ranking(report, display) {
  let account, attempt, current;
  function refresh() {
    const id = player();
    if (account?.id !== id) {
      const saved = parsed(nameKey(id));
      const identity =
        saved && typeof saved.name === 'string' && typeof saved.token === 'string'
          ? saved
          : { token: uuid() + uuid(), name: 'ゲスト' + Math.random().toString(36).slice(2, 6) };
      const cached = parsed(pendingKey(id));
      const pending = Array.isArray(cached)
        ? cached
            .filter((item) => item?.record && item.token === identity.token && typeof item.id === 'string')
            .slice(-200)
        : [];
      account = { id, identity, pending, busy: false };
    }
    const name = window.asobiPlayer?.publicName?.(profile()?.name);
    if (name && name !== '非公開ユーザー') account.identity.name = String(name).slice(0, 20);
    store(nameKey(id), JSON.stringify(account.identity));
    display(account.identity.name, rankAllowed());
    if (productionRankingHost && !rankAllowed() && account.pending.length) {
      account.pending.length = 0;
      save(account);
    }
  }
  function save(a) {
    store(pendingKey(a.id), JSON.stringify(a.pending));
  }
  function start() {
    current = null;
    refresh();
    attempt = account;
    if (productionRankingHost) window.asobiActivity?.play('hanger-toss');
  }
  function finish(level, time_ms, throws) {
    refresh();
    if (attempt !== account) return report('プロフィールが切り替わったため端末のみに記録しました。');
    window.asobiPlayer?.result?.('hanger-toss', { stage: level, single: +(throws === 1) });
    if (productionRankingHost) window.asobiPlayer?.record('hanger-toss', 'clear');
    if (!rankAllowed())
      return report(
        productionRankingHost
          ? '公開設定により端末のみに記録しました。'
          : '開発環境ではランキング送信を行いません。',
      );
    current = uuid();
    account.pending.push({
      id: current,
      record: { stage: 'hanger', level, time_ms, throws },
      ...account.identity,
    });
    save(account);
    report('ランキングに登録中…');
    void flush();
  }
  async function flush() {
    const a = account;
    if (a.busy || !rankAllowed()) return;
    a.busy = true;
    try {
      while (a === account && a.pending.length && rankAllowed()) {
        const item = a.pending[0];
        const { record, token, name } = item;
        const response = await fetch(api, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...record, token, name }),
          keepalive: true,
          signal: AbortSignal.timeout(12000),
        });
        const invalid = response.status === 400;
        if (!response.ok && !invalid) throw Error('registration');
        const result = invalid ? {} : await response.json();
        if (!invalid && !result.ok) throw Error('registration');
        if (a.pending[0] !== item) continue;
        a.pending.shift();
        save(a);
        if (current === item.id && a === account)
          report(
            invalid
              ? 'ランキングの登録条件外です。'
              : result.timeUpdated && result.throwsUpdated
                ? '登録完了！ 最速・最少の両方を更新'
                : result.timeUpdated
                  ? '登録完了！ 最速タイムを更新'
                  : result.throwsUpdated
                    ? '登録完了！ 最少投球数を更新'
                    : '登録完了 · 自己ベストを維持',
          );
      }
    } catch {
      if (a === account && a.pending.some((q) => q.id === current))
        report('通信待ち · 再接続時に自動で再送します。', true);
    } finally {
      a.busy = false;
    }
  }
  refresh();
  window.addEventListener('asobi:player-updated', refresh);
  window.addEventListener('asobi:session-revoked', refresh);
  window.addEventListener('online', flush);
  window.addEventListener('focus', flush);
  void flush();
  return { start, finish, flush, refresh };
}
export async function getScores(level, kind, signal) {
  const res = await fetch(api + '?kind=' + kind + '&stage=hanger&level=' + level, { cache: 'no-store', signal });
  if (!res.ok) throw Error('ranking');
  const data = await res.json();
  if (!Array.isArray(data.records)) throw Error('records');
  return data.records;
}
