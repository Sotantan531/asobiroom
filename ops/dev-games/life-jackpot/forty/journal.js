import { AGES, STATS, finish, next } from './engine/index.js';
import { plan } from './direction.js';
const root = 'asobiroom.life-jackpot.forty.v1.';
function read(id) {
  try {
    return localStorage.getItem(root + id);
  } catch {
    return undefined;
  }
}
function decode(value, fallback) {
  try {
    return JSON.parse(value) || fallback;
  } catch {
    return fallback;
  }
}
const oldAges = [...AGES.slice(0, 16), 32, 34, 36, 39];
function valid(s) {
  return (
    !!s &&
    Number.isInteger(s.seed) &&
    s.history?.length <= AGES.length &&
    s.history.every((h, i) => h.age === (s.goalAge ? AGES : oldAges)[i] && h.changes && typeof h.text === 'string') &&
    Array.isArray(s.skills) &&
    STATS.every((k) => Number.isFinite(s.stats?.[k]))
  );
}
export function journal(test, warn) {
  const empty = () => ({ best: {}, runs: [], badges: {}, shows: {}, count: 0 });
  let raw = read('run'),
    book = decode(read('book'), empty()),
    lost = false;
  const settings = Object.assign(
    {
      fast: false,
      assist: true,
      skip: false,
      quality: 0,
      bgm: 0.73,
      se: 0.8,
      mute: false,
      calm: matchMedia('(prefers-reduced-motion:reduce)').matches,
      still: false,
      dim: false,
    },
    decode(read('settings'), {}),
  );
  delete settings.voice; // Ignore obsolete preferences from earlier saves.
  function write(k, s) {
    if (test) return;
    try {
      localStorage.setItem(root + k, JSON.stringify(s));
    } catch {
      if (!lost) warn('端末の保存容量が足りません。今回の記録を保存できません。');
      lost = true;
    }
  }
  function checkpoint(s) {
    if (test) return true;
    if (read('run') !== raw && !lost) return false;
    write('run', s);
    raw = read('run');
    return true;
  }
  function record(s) {
    if (test || book.last === s.runId) return;
    book = decode(read('book'), book);
    if (book.last === s.runId) return;
    const r = finish(s);
    book.last = s.runId;
    book.count++;
    book.runs.unshift(s);
    book.runs.length = Math.min(20, book.runs.length);
    for (const [key, items] of Object.entries({
      職業: s.history.map((h) => h.job).filter(Boolean),
      エンディング: [r.ending],
      特殊能力: s.skills,
      称号: r.titles,
      実績: r.achievements,
      モード: s.history.map((h) => h.mode).filter(Boolean),
    }))
      book.badges[key] = [...new Set([...(book.badges[key] || []), ...items])];
    for (const k of ['score', '年収', '資産', '幸福度'])
      book.best[k] = Math.max(book.best[k] || 0, k === 'score' ? r.score : s.stats[k]);
    for (let n = 1; n <= s.history.length; n++) {
      const row = { seed: s.seed, history: s.history.slice(0, n) },
        p = plan(row);
      for (const key of [p.h.freeze ? 'f' + p.h.freeze : '', p.seal >= 0 ? 's' + p.seal : ''])
        if (key && !book.shows[key]) book.shows[key] = row;
    }
    write('book', book);
  }
  return {
    settings,
    checkpoint,
    record,
    get book() {
      return book;
    },
    saveSettings() {
      write('settings', settings);
    },
    restore() {
      raw = read('run');
      book = decode(read('book'), book);
      const s = decode(raw, null);
      try {
        if (valid(s) && !s.complete) {
          // Older runs have the same chapter count but a different adult calendar.
          if (!s.goalAge) {
            s.goalAge = 35;
            for (const [i, h] of s.history.entries()) {
              const old = h.age;
              h.age = AGES[i];
              if (old !== h.age) h.id = h.id.replace(/^\d+-/, h.age + '-');
              if (h.memory >= 32) h.memory = { 32: 31, 34: 32, 36: 33, 39: 34 }[h.memory] ?? h.memory;
            }
          }
          next(s);
          return s;
        }
      } catch {}
      return null;
    },
  };
}
