// Kept in the entry chunk: a podium must be recordable even if a network
// failure prevents loading any part of the post office later.
export const jst = (ms = Date.now()) => Math.floor((ms + 9 * 3600_000) / 86400_000);
const ids = (id) => Number.isInteger(id) && id >= 1 && id <= 70;
export const region = (a) => Number.isInteger(a) && a >= 0 && a < 3;
export const bound = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
const bit = (v) => typeof v === 'boolean';
const empty = () => ({ played: false, won: false, joint: false, pair: false, remote: false, day: 0 });
const validImprint = (item) =>
  !!item &&
  item.played === true &&
  bit(item.won) &&
  bit(item.joint) &&
  bit(item.pair) &&
  bit(item.remote) &&
  bound(item.day, 1_000_000) &&
  (!item.pair || item.joint);

export function orderOfDay(games, area, day = jst()) {
  const group = games.filter((g) => g.area === area);
  if (!region(area) || !group.length || !bound(day, 1_000_000)) throw RangeError('No post for this area');
  // Step by a number coprime with both 22- and 24-entry districts.
  return group[(day * 5 + area * 7) % group.length];
}

export function dispatchEvent(meta) {
  const { before, state, online, self, live, official, playback, demo, practice, reload } = meta;
  if (
    !state ||
    before !== 'play' ||
    state.stage.type !== 'podium' ||
    demo ||
    practice ||
    playback ||
    reload ||
    (!online && !official) ||
    !ids(state.challenge.id)
  )
    return null;
  const challengers = state.challenge.players;
  const positions = state.stage.order;
  const present = new Set(
    challengers.filter(
      (i) => state.players[i]?.human && positions.includes(i) && (!online || live?.includes(i)),
    ),
  );
  const me = online ? self : [...present][0];
  if (!present.has(me)) return null;
  const joint = present.size > 1;
  const pair = joint && present.has(positions[0]) && present.has(positions[1]) && !state.challenge.teams;
  return {
    id: state.challenge.id,
    won: !state.challenge.teams && positions[0] === me,
    joint,
    pair,
    remote: !!online,
  };
}

// Files for this feature have independent, bounded keys. Legacy records remain
// read-only and cannot imply a completion date, team result or a shared stamp.
export function stampBook(io, prefix, legacy) {
  const root = prefix + 'airmail.v1.';
  const temporary = new Map();
  const blocked = new Set();
  function read(key, valid) {
    if (temporary.has(key)) return temporary.get(key);
    if (blocked.has(key)) return null;
    try {
      const raw = io.getItem(root + key);
      if (raw === null) return null;
      const entry = JSON.parse(raw);
      if (entry?.v === 1 && valid(entry.data)) return entry.data;
    } catch {}
    blocked.add(key);
    return null;
  }
  function write(key, data, valid) {
    if (!valid(data)) return false;
    const old = read(key, valid);
    if (JSON.stringify(old) === JSON.stringify(data)) return false;
    if (!blocked.has(key)) {
      try {
        io.setItem(root + key, JSON.stringify({ v: 1, data }));
        return true;
      } catch {
        blocked.add(key);
      }
    }
    temporary.set(key, data);
    return true;
  }
  function game(id) {
    if (!ids(id)) throw RangeError('No such competition');
    const current = read('game.' + id, validImprint) || empty();
    const old = legacy(id);
    if (!old || !Number.isFinite(old.score)) return current;
    return { ...current, played: true, won: current.won || (Number.isInteger(old.wins) && old.wins > 0) };
  }
  function stamp(event, day = jst()) {
    if (!event || !ids(event.id)) return false;
    const key = 'game.' + event.id;
    const old = read(key, validImprint) || empty();
    return write(
      key,
      {
        played: true,
        won: old.won || event.won,
        joint: old.joint || event.joint,
        pair: old.pair || event.pair,
        remote: old.remote || event.remote,
        day: Math.max(old.day, day),
      },
      validImprint,
    );
  }

  return {
    game,
    stamp,
    read,
    write,
    get temporary() {
      return blocked.size > 0;
    },
  };
}
