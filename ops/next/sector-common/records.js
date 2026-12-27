// DEV-only records are independent of the public games and their XP ledger.
// One small entry per milestone. Tabs completing different goals cannot erase
// one another. Never repair a malformed stored value by overwriting it.
const root = 'asobiroom.sector.dev.v1.';
const fallback = new Map();
let volatile = false;
const key = id => {
  if (!/^[a-z0-9.-]{1,80}$/.test(id)) throw TypeError('Invalid archive id');
  return root + id;
};
function lookup(k) {
  if (fallback.has(k)) return fallback.get(k);
  try { return localStorage.getItem(k); } catch { volatile = true; return null; }
}
function read(id) {
  const raw = lookup(key(id));
  if (raw == null) return null;
  try {
    const entry = JSON.parse(raw);
    if (entry?.v === 1 && (entry.at === null || Number.isSafeInteger(entry.at) && entry.at > 0 && entry.at <= 8.64e15))
      return entry;
  } catch {}
  return null;
}
function write(id, data) {
  const k = key(id);
  const body = JSON.stringify({ v: 1, ...data });
  try {
    if (localStorage.getItem(k) != null && !read(id)) throw TypeError('Unknown format');
    if (!fallback.has(k)) {
      localStorage.setItem(k, body);
      return;
    }
  } catch {}
  volatile = true;
  fallback.set(k, body);
}
export const transient = () => volatile;
export function stamp(id) { const entry = read(id); return entry?.unlocked === true ? entry.at : undefined; }
export const has = id => stamp(id) !== undefined;
export function grant(id, historical = false) {
  if (has(id)) return false;
  write(id, { unlocked: true, at: historical ? null : Date.now() });
  return true;
}
export const clearCase = (number, historical = false) => grant('clear.' + number, historical);
export function fastest(category) {
  const value = read('best.' + category)?.seconds;
  return Number.isFinite(value) && value > 0 ? value : null;
}
export function setTime(category, seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0 || (fastest(category) ?? Infinity) <= seconds) return false;
  write('best.' + category, { at: Date.now(), seconds });
  return true;
}
export function timeText(seconds) {
  if (seconds == null) return '未記録';
  const tenths = Math.floor(seconds * 10 + 1e-6);
  const two = n => String(n).padStart(2, '0');
  return two(Math.floor(tenths / 600)) + ':' + two(Math.floor(tenths / 10) % 60) + '.' + (tenths % 10);
}
