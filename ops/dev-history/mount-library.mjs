// Pure build step for the existing authenticated library module. It contains
// HTML as two JSON strings separated by a reference to the DEV game tracker.
import { deviceEvents, deviceHistoryPanel, setupDeviceLog } from './library-history.mjs';
import { createPopularityReader } from './popularity.mjs';

export function mountLibrary(source) {
  const divider = '+devTracker+';
  const start = source.indexOf(divider) + divider.length;
  const end = source.lastIndexOf(';');
  if (
    start < divider.length ||
    end < start ||
    source.indexOf(divider, start) !== -1 ||
    source.slice(end + 1).trim()
  )
    throw Error('Unexpected protected library format');
  const prefix = source.slice(0, start);
  let body = JSON.parse(source.slice(start, end));
  if (
    typeof body !== 'string' ||
    source.slice(start, end) !== JSON.stringify(body) ||
    body.includes('function deviceEvents(')
  )
    throw Error('Review current library build');
  function replace(a, b, replacement) {
    const first = body.indexOf(a),
      last = body.indexOf(b, first + a.length);
    if (first < 0 || last < 0 || body.indexOf(a, first + 1) !== -1)
      throw Error('DEV library changed. Reconcile before updating.');
    body = body.slice(0, first) + replacement + body.slice(last);
  }
  const fns = [deviceEvents, deviceHistoryPanel, setupDeviceLog, createPopularityReader]
    .map((fn) => fn.toString())
    .join('\n');
  replace(
    "    if (pv === 'history')\n",
    "    if (pv === 'stats')",
    "    if (pv === 'history') return deviceHistoryPanel(games,s.history,deviceLog,esc,back,s.limitedHistory);\n",
  );
  replace(
    '  async function load() {\n    const n = ++seq;',
    '  const arc = window.devArcade;',
    fns +
      '\n' +
      "  const deviceLog = setupDeviceLog(render,()=>tab==='profile'&&pv==='history');\n" +
      '  const periodsForLibrary = createPopularityReader(games,async signal=>{\n' +
      "    const res=await fetch('/dev/home-library/popularity?period='+period,{cache:'no-store',signal});\n" +
      "    if(!res.ok)throw Error('Unavailable');return res.json();\n" +
      '  },()=>window.sessionStorage);\n' +
      '  async function load(){\n' +
      "    if (tab==='profile') return;\n" +
      '    const n=++seq;\n' +
      '    try {\n' +
      '      const {periods,at}=await periodsForLibrary();\n' +
      '      if(n!==seq)return;\n' +
      "      counts=periods[period==='day'?'today':period].games;\n" +
      '      totalCounts=periods.all.games;\n' +
      "      status='本番の公開集計 · '+new Date(at).toLocaleTimeString('ja-JP',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit'})+'（日本時間）時点';\n" +
      '    } catch {\n' +
      '      if(n!==seq)return;\n' +
      '      counts=totalCounts=null;\n' +
      "      status='人気データ未取得 · おすすめ順で表示しています。';\n" +
      '    }\n' +
      "    if(tab!=='profile')render();\n" +
      '  }\n\n',
  );
  replace(
    '    tab = k;\n    render();\n    window.scrollTo(0, 0);',
    '\n    try {',
    "    tab = k;\n    render();\n    if (k !== 'profile' && !seq) void load();\n    window.scrollTo(0, 0);",
  );
  replace(
    "      pv = t.dataset.pv;\n      ag = '';",
    "\n      setTab('profile');",
    "      pv = t.dataset.pv;\n      if (pv === 'history') {deviceLog.page=1; deviceLog.game='';}\n      ag = '';",
  );
  return prefix + JSON.stringify(body) + source.slice(end);
}
