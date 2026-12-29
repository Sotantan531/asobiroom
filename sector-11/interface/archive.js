// Only this game's namespace, no profile identifiers or network requests.
// Playable in private mode and embedded browsers with storage disabled.
const root = 'asobiroom.sector11.';
const archiveKey = root + 'archive.v1', settingsKey = root + 'settings.v1';
const bestKey = level => root + 'bestSeconds.' + level;
export const levels = ['easy', 'normal', 'hard', 'nightmare'];
const qualities = ['auto', 'ultra', 'high', 'medium', 'low'];
const asText = value => typeof value === 'string' ? value : '';
const seconds = value => Number.isFinite(value) && value > 0;
const count = value => Number.isSafeInteger(value) && value > 0 ? value : 0;
const flag = (obj, key, fallback) => typeof obj[key] === 'boolean' ? obj[key] : fallback;
const number = (obj, key, min, max, fallback) => Number.isFinite(obj[key]) && obj[key] >= min && obj[key] <= max ? obj[key] : fallback;

function options(saved, canChooseNightmare) {
  const reduce = flag(saved, 'reduce', matchMedia('(prefers-reduced-motion: reduce)').matches);
  return {
    level: levels.includes(saved.level) && (saved.level !== 'nightmare' || canChooseNightmare) ? saved.level : 'normal',
    sensitivity: number(saved, 'sensitivity', 50, 180, 100),
    invert: flag(saved, 'invert', false),
    bob: [0, .5, 1].includes(saved.bob) ? saved.bob : reduce ? 0 : .5,
    reduce,
    chart: ['off', 'always'].includes(saved.chart) ? saved.chart : 'auto',
    quality: qualities.includes(saved.quality) ? saved.quality : 'auto',
    brightness: number(saved, 'brightness', .8, 1.35, 1),
    sound: flag(saved, 'sound', true),
    captionMode: ['on','off','auto'].includes(saved.captionMode) ? saved.captionMode :
      typeof saved.captions === 'boolean' ? (saved.captions ? 'on' : 'off') : 'auto',
    volume: number(saved, 'volume', 0, 100, 80),
  };
}

export function duration(t, precise = true) {
  if (!(t >= 0 && Number.isFinite(t))) return '―';
  const tenths = Math.floor(t * 10 + 1e-7);
  const mm = String(Math.floor(tenths / 600)).padStart(2, '0');
  const ss = String(Math.floor(tenths / 10) % 60).padStart(2, '0');
  return mm + ':' + ss + (precise ? '.' + (tenths % 10) : '');
}

// The run counter within a challenge resets only on returning to the title.
// Cancellation does not count as a cleared run or award a title.
export const honours = [
  ['pilgrim', '庭園の向こう', '聖堂から脱出する', () => true],
  ['oath', '一度きりの誓い', 'リトライせずに脱出する', (s, first) => first],
  ['silence', '沈黙の守り人', 'ダッシュを使わずに脱出する', s => s.dashCount === 0],
  ['witness', '回廊の証人', '全ての場所を訪れて脱出する', s => s.exploration === 100],
  ['scribe', '石の記憶', '全ての手記を読み、一度の探索で脱出する', s => {
    const notes = s.sites.filter(site => site.type === 'record');
    return notes.length > 0 && notes.every(site => s.records.has(site.id));
  }],
  ['hour', '時の巡礼者', '10分以内に脱出する', s => s.time <= 600],
  ['warden', '夜半の番人', 'HARD で脱出する', s => s.level === 'hard'],
  ['abyss', '深淵の司祭', 'NIGHTMARE で脱出する', s => s.level === 'nightmare'],
];

export function createArchive() {
  const unavailable = new Set();
  function read(key) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return {};
      const value = JSON.parse(raw);
      if (value && typeof value === 'object' && !Array.isArray(value)) return value;
    } catch {}
    // Never replace a corrupted or inaccessible record.
    unavailable.add(key);
    return {};
  }
  function save(key, value) {
    if (unavailable.has(key)) return;
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { unavailable.add(key); }
  }

  const saved = read(archiveKey);
  const stats = {};
  for (const level of levels) {
    const row = saved.stats?.[level];
    const times = Array.isArray(row?.times) ? row.times.filter(seconds).sort((a,b) => a-b).slice(0,10) : [];
    const wins = Math.max(count(row?.wins), times.length);
    stats[level] = { attempts: Math.max(wins, count(row?.attempts)), wins, times };
  }
  const notes = Array.isArray(saved.notes) ? saved.notes.filter(n => asText(n?.id) && asText(n?.text)).slice(0,128) : [];
  const awards = Array.isArray(saved.awards) ? saved.awards.filter(key => honours.some(([id]) => id === key)) : [];
  const archive = { seen: saved.seen === true, stats, notes, awards };
  const prefs = options(read(settingsKey), stats.normal.wins > 0);
  let active = null, last = null, newChallenge = true;

  function begin(s) {
    if (s === active) return;
    active = s;
    last = null;
    archive.seen = true;
    stats[s.level].attempts++;
    save(archiveKey, archive);
  }

  function keep(site) {
    const id = String(site.id), text = asText(site.text);
    if (!id || !text) return;
    const index = notes.findIndex(n => n.id === id);
    const entry = {id, label: asText(site.label) || '古い手記', text};
    if (index < 0) notes.push(entry);
    else {
      if (notes[index].text === text && notes[index].label === entry.label) return;
      notes[index] = entry;
    }
    save(archiveKey, archive);
  }

  function finish(s) {
    if (s !== active) begin(s);
    if (last) return last;
    const row = stats[s.level];
    const previous = row.times[0];
    const gained = [];
    if (s.outcome === 'escape' && seconds(s.time)) {
      if (row.wins === 0 && s.level === 'normal') gained.push('NIGHTMARE 解放');
      row.wins++;
      row.times.push(s.time);
      row.times.sort((a,b) => a-b);
      row.times.length = Math.min(10, row.times.length);
      if (!previous || previous > s.time) save(bestKey(s.level), s.time);
      for (const [id, name, , meets] of honours) {
        if (!awards.includes(id) && meets(s, newChallenge)) {
          awards.push(id);
          gained.push('「' + name + '」');
        }
      }
      save(archiveKey, archive);
    }
    newChallenge = false;
    last = { gained, best: row.times[0], improved: !previous || previous > s.time };
    return last;
  }

  return {
    prefs, stats, notes, awards, begin, keep, finish,
    title() { newChallenge = true; active = last = null; },
    persist() { save(settingsKey, prefs); },
    get seen() { return archive.seen; },
    get temporary() { return unavailable.size > 0; },
  };
}
