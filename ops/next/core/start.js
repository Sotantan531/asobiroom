// Loaded only by the authenticated preview. No requests on first paint,
// no reads of identity, no automatic league entry or activity submission.
(() => {
  'use strict';
  const script = document.currentScript;
  const game = script?.dataset.game;
  const ident = /^[a-z][a-z\d-]{0,45}$/;
  if (!ident.test(game || '') || window.AsobiNext) return;
  const root = new URL('.', script.src).href;
  const jst = t => new Date(t + 32400000).toISOString().slice(0, 10);
  const count = value => Number.isSafeInteger(value) && Math.abs(value) <= 1e10;
  const small = s => typeof s === 'string' && s.length <= 48 && !/[\p{Cc}\p{Cf}]/u.test(s);
  const valid = d => d && ident.test(d.mode) && typeof d.mode === 'string' &&
    count(d.score) && (!d.unit || small(d.unit)) && (!d.label || small(d.label));
  const key = 'asobiroom:next:v1:' + game;
  const brief = ({mode, score, label, unit, better}) =>
    ({mode, score, label:label || mode, unit:unit || 'pt', better:better === 'low' ? 'low' : 'high'});
  function linkData(d) {
    if (!valid(d) || !Number.isSafeInteger(d.seed) || d.seed < 1 || d.seed > 2147483647) return;
    const params = d.params || {};
    if (Array.isArray(params) || typeof params !== 'object' ||
        JSON.stringify(params).length > 450 || Object.entries(params).some(([k,v]) =>
          !/^[a-z][a-zA-Z0-9_]{0,22}$/.test(k) || k === 'constructor' ||
          !(small(v) || typeof v === 'boolean' || (Number.isFinite(v) && Math.abs(v) < 1e10)))) return;
    return {...brief(d), seed:d.seed, params:{...params}, game, v:1};
  }
  function challenge(mode) {
    try {
      const str = location.hash.match(/^#ch=([a-zA-Z0-9_-]{6,3600})$/)?.[1];
      if (!str) return null;
      const decoded = atob(str.replaceAll('_','/').replaceAll('-','+'));
      const item = JSON.parse(new TextDecoder().decode(Uint8Array.from(decoded, c => c.charCodeAt(0))));
      if (item.game === game && item.v === 1 && (!mode || mode === item.mode)) return linkData(item) || null;
    } catch {}
    return null;
  }
  function challengeURL(d) {
    const data = linkData(d);
    if (!data) return null;
    const encoded = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data))))
      .replaceAll('+','-').replaceAll('/','_').replace(/=+$/, '');
    const url = new URL(game === 'kyudo' ? '/dev/kyudo/' : location.pathname, location.origin);
    url.hash = 'ch=' + encoded;
    return url.href;
  }
  function book() {
    let raw;
    try {
      raw = localStorage.getItem(key);
      if (raw === null) return {v:1, n:0, wins:0, history:[], best:{}, badges:{}, months:{}};
      const o = JSON.parse(raw);
      if (o?.v === 1 && count(o.n) && count(o.wins) && Array.isArray(o.history) &&
          [o.badges, o.best, o.months].every(x => x && typeof x === 'object' && !Array.isArray(x))) return o;
    } catch {}
    // A newer format or damaged book must never be replaced with an empty one.
    return null;
  }
  const earned = new Set();
  const months = ['初日の出','雪灯り','花便り','桜の宴','青葉の風','雨音','星まつり','夏の宵','月見','仮装祭','紅葉狩り','星明かり'];
  function record(d) {
    const data = book();
    if (!data || !valid(d)) return null;
    if (d.id && (!small(d.id) || data.history.some(r => r.id === d.id))) return null;
    const at = Date.now(), month = jst(at).slice(0,7);
    const item = {...brief(d), at, won:d.won === true, highlight:d.highlight === true};
    if (d.id) item.id = d.id;
    if (d.seconds) item.seconds = d.seconds;
    if (item.mode === 'cpu' && Number.isInteger(d.difficulty) && d.difficulty >= 1 && d.difficulty <= 3)
      item.difficulty = d.difficulty;
    // A seeded trial may have a different number of gates every day.
    // Compare it only inside its bounded, layout-specific replay log.
    const prev = d.historyOnly ? undefined : data.best[item.mode];
    const better = !d.historyOnly && (!prev || (item.better === 'low' ? item.score < prev.score : item.score > prev.score));
    if (better) data.best[item.mode] = item;
    data.history = [item, ...data.history].slice(0,48);
    data.n++;
    if (item.won) data.wins++;
    const stamps = data.months[month] = (data.months[month] || 0) + 1;
    const unlock = (id, name, test) => {
      if (test && !Object.hasOwn(data.badges,id)) {
        data.badges[id] = {at, name};
        earned.add(name);
      }
    };
    unlock('start','最初の記録',true);
    unlock('best','自己ベスト更新',better && prev);
    unlock('win','初達成',item.won);
    unlock('ten','十番勝負',data.n >= 10);
    unlock('medal','名場面',item.highlight);
    unlock(month, months[Number(month.slice(5))-1] + 'の記章',stamps === 3);
    const badges = [...earned];
    earned.clear();
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { return null; }
    const result = {item, prev, better, badges, game};
    document.dispatchEvent(new CustomEvent('asobi-next-result', {detail:result}));
    return result;
  }
  const load = () => import(root + 'sheet.js');
  function show(action, options) {
    return load().then(module => module[action](options, window.AsobiNext)).catch(() => {
      const error = document.createElement('div');
      error.setAttribute('role','alert');
      error.style.cssText='position:fixed;z-index:2147483646;inset:auto 10px 15px;padding:10px;color:white;background:#8c1f35;border-radius:8px;text-align:center;font:14px sans-serif';
      error.textContent = '接続できません。通信状態とDEVのログインを確認してください。';
      document.body.append(error);
      setTimeout(() => error.remove(), 5200);
    });
  }
  // Read the foreground clock only on transitions, never per frame. A game
  // owns the start point. Menus, watches, relaunches and history import add
  // nothing. Stop before waiting for a Web Lock for the result book.
  let round = null, roomHeld = false, tracking = false;
  function watch() {
    if (!round) return;
    const t = performance.now();
    if (round.since != null) round.ms += Math.max(0, t - round.since);
    round.since = document.hidden || roomHeld || round.held ? null : t;
  }
  function activity(action) {
    if (action === 'start') {
      if (!tracking) {
        tracking = true;
        document.addEventListener('visibilitychange', watch);
        document.addEventListener('asobi:pause', () => { roomHeld = true; watch(); });
        document.addEventListener('asobi:resume', () => { roomHeld = false; watch(); });
        window.addEventListener('pagehide', () => { round = null; roomHeld = false; });
      }
      round = {ms:0, since:null, held:false};
    } else if (!round) return;
    else if (action === 'cancel') { round = null; return; }
    else if (action === 'hold') round.held = true;
    else if (action === 'resume') round.held = false;
    watch();
  }
  function elapsed() {
    watch();
    const seconds = Math.floor((round?.ms || 0) / 1000);
    round = null;
    // Drop impossible observations rather than turning them into a score.
    return seconds > 0 && seconds <= 21600 ? seconds : 0;
  }
  let client = null;
  window.AsobiNext = Object.freeze({
    game, root, jst, book, challenge, challengeURL, activity,
    finish(d) {
      if (!valid(d)) return Promise.resolve(null);
      const snapshot = {...d, seconds:elapsed()};
      return navigator.locks?.request
        ? navigator.locks.request(key, () => record(snapshot)).catch(() => null)
        : Promise.resolve(record(snapshot));
    },
    share: data => show('share', data),
    league: data => show('league', data),
    roomInvite(mode) {
      const v=/^#nr=(\d{6})\.([a-z][a-z0-9-]{0,44})$/.exec(location.hash);
      return v && v[2]===mode?v[1]:null;
    },
    room: options => show('room', {...options, setClient:c => {client=c;}}),
    post: (score,proof) => client?.post(score,proof) || false,
    move: move => client?.move(move) || false,
    roomActive: () => !!client?.active(),
    closeRoom: () => client?.leave(),
    highlight: options => show('highlight', options),
  });
})();
