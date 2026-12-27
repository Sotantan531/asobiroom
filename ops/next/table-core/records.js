// Anonymous, bounded, device-only game records. Never change the site's
// profile, legacy saves, network identity, personal best or result counters.
export const $ = id => document.getElementById(id);
// Rolls and chained jumps are separate replay steps within the same turn.
export const actionUnit = game => ['backgammon','checkers','diamond-game'].includes(game) ? '操作' : '手';
export const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export const clock = () => globalThis.AsobiRoom?.clock ?? globalThis;
export const reduceMotion = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export const stamp = at => new Intl.DateTimeFormat('ja-JP', {
  month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',
}).format(new Date(at));
export const jstDay = (at = Date.now()) => Math.floor((at + 9 * 3600000) / 86400000);
export const jstLabel = day => new Date(day * 86400000).toISOString().slice(0, 10).replaceAll('-', '/');
export function archive(game, valid, keep = 30) {
  const key = 'asobiroom.dev.' + game + '.study.v1';
  const memory = [];
  function read() {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return [];
      const data = JSON.parse(raw);
      if (data.v === 1 && Array.isArray(data.items) &&
          data.items.every(x => x && typeof x.id === 'string' &&
          Number.isSafeInteger(x.at) && x.at > 0 && x.at < 8.64e15 && valid(x)))
        return data.items;
    } catch {}
    // Never overwrite unknown versions, corrupt data or inaccessible storage.
    return null;
  }
  function list() {
    const disk = read() ?? [];
    return [...memory.filter(x => !disk.some(y => x.id === y.id)), ...disk].slice(0, keep);
  }
  function save(payload) {
    if (!valid(payload)) return { saved:false, reason:'棋譜の形式を確認できません' };
    const at = Date.now();
    const item = { ...payload, at, id: at.toString(36) + '-' + Math.random().toString(36).slice(2) };
    const disk = read();
    if (disk) {
      try {
        const items = [item, ...disk].slice(0, keep);
        localStorage.setItem(key, JSON.stringify({ v:1, items }));
        return { item, saved:true, reason:'この端末に保存しました' };
      } catch {}
    }
    memory.unshift(item);
    memory.length = Math.min(memory.length, keep);
    return { item, saved:false, reason:'保存できないため、この画面を閉じるまで保持します' };
  }
  return { list, save };
}

export function download(filename, contents, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([contents], { type:type + ';charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// The SVG is visual feedback only. The range input is the actual control,
// so arrow keys, screen readers and touch scrubbing all follow one cursor.
export function chart(host, seek, unit='手') {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 300 88');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  function path(cls) {
    const el = document.createElementNS(ns, 'path');
    el.setAttribute('class', cls);
    svg.append(el);
    return el;
  }
  path('study-grid').setAttribute('d','M0 22H300 M0 66H300 M75 0V88 M150 0V88 M225 0V88');
  path('study-zero').setAttribute('d','M0 44H300');
  const area = path('study-area'), trace = path('study-trace'), mark = path('study-mark');
  const dot = document.createElementNS(ns, 'circle');
  dot.setAttribute('r','4');
  svg.append(dot);
  const input = document.createElement('input');
  input.type = 'range';
  input.min = 0;
  input.step = 1;
  input.setAttribute('aria-label','棋譜の'+unit+'数を選ぶ');
  input.oninput = () => seek(+input.value);
  host.append(svg,input);
  let ys = [], x;
  function redraw(values) {
    x = i => 5 + 290 * i / Math.max(1, values.length - 1);
    ys = values.map(v => 44 - 39 * clamp(v, -1, 1));
    const line = 'M' + ys.map((y,i)=>x(i).toFixed(2)+' '+y.toFixed(2)).join('L');
    trace.setAttribute('d',line);
    area.setAttribute('d',line+'V44H5Z');
    input.max = values.length - 1;
    input.disabled = values.length < 2;
  }
  function point(i, label) {
    mark.setAttribute('d','M'+x(i)+' 0V88');
    dot.setAttribute('cx',x(i));
    dot.setAttribute('cy',ys[i]);
    input.value = i;
    input.setAttribute('aria-valuetext',label);
  }
  return { redraw, point };
}
