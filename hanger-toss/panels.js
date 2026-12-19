import { HLEVEL } from './stages.js?v=20261220';
import { productionRankingHost, read, store, readValue, digits, fmt, getScores } from './records.js?v=20261220';

export const $ = (id) => document.getElementById(id);
export function text(id, value) {
  const el = $(id),
    t = String(value);
  if (el.textContent !== t) el.textContent = t;
}
export function press(id, active) {
  $(id).setAttribute('aria-pressed', String(active));
}
function node(tag, value, style) {
  const e = document.createElement(tag);
  if (value != null) e.textContent = value;
  if (style) e.className = style;
  return e;
}
function metrics(id, data) {
  const root = $(id);
  root.replaceChildren();
  for (const [title, value] of [
    ['最速タイム', fmt(data.best)],
    ['最少投球数', data.bestThrows == null ? '—' : data.bestThrows + ' 投'],
  ]) {
    const box = node('div');
    box.append(node('small', title), node('strong', value));
    root.append(box);
  }
}
function newRow(...cells) {
  const row = node('div', null, 'row');
  row.append(...cells);
  return row;
}
const names = [
  '',
  'リビング',
  'ダブルスピン',
  '吹き抜け',
  '長い廊下',
  '階段の上へ',
  'ドアの先',
  '低い梁',
  '動くラック',
  '3台連続',
  '高所からの一投',
];
const favoriteKey = 'asobiroom.catalog.favorites.v1';
export function panels(select, show) {
  let level = 1,
    rankLevel = 0,
    returnTo = 'detail',
    request,
    sequence = 0,
    rankKind = 'time';
  let shared = '';
  function favorites() {
    try {
      const list = JSON.parse(readValue(favoriteKey));
      if (Array.isArray(list)) return new Set(list);
    } catch {}
    return new Set();
  }
  function heart(f = favorites()) {
    const on = f.has('hanger-toss');
    press('favorite', on);
    text('favorite', on ? '★' : '☆');
  }
  heart();
  $('favorite').onclick = () => {
    const f = favorites();
    if (!f.delete('hanger-toss')) f.add('hanger-toss');
    if (store(favoriteKey, JSON.stringify([...f]))) heart(f);
  };
  addEventListener('storage', (event) => {
    if (event.key === favoriteKey) heart();
    if (event.key === 'asobiroom-theme') document.documentElement.dataset.theme = event.newValue || '';
  });
  function levels() {
    const list = $('levelCards');
    list.replaceChildren();
    const data = Array.from({ length: 10 }, (_, i) => read(i + 1));
    const cleared = data.filter((row) => row.best != null).length;
    const first = data.findIndex((row) => !row.best);
    for (const [i, record] of data.entries()) {
      const n = i + 1;
      const card = node(
        'button',
        null,
        'levelcard' + (record.best ? ' cleared' : '') + (first === i ? ' current' : ''),
      );
      card.dataset.level = n;
      card.title = HLEVEL[n].desc;
      const label = node('span', null, 'desc');
      label.append(node('b', names[n]), node('small', record.best ? '✓ ' + fmt(record.best) : HLEVEL[n].title));
      card.append(node('span', digits(n), 'id'), label);
      card.onclick = () => select(n);
      list.append(card);
    }
    text('hangerProgress', cleared + ' / 10 CLEAR');
    const all = data.every((row) => row.best && row.bestThrows);
    text(
      'totalSummary',
      all
        ? fmt(data.reduce((s, r) => s + r.best, 0)) + ' · ' + data.reduce((s, r) => s + r.bestThrows, 0) + '投'
        : cleared === 10
          ? '合計 ' + fmt(data.reduce((s, r) => s + r.best, 0))
          : 'あと' + (10 - cleared) + '面で総合記録',
    );
  }
  function detail(n) {
    level = n;
    const data = read(n);
    text('detailStage', 'LEVEL ' + digits(n));
    text('levelTitle', HLEVEL[n].title);
    text('levelDescription', HLEVEL[n].desc);
    text('ruleText', n === 9 ? '番号順に3台を攻略。' : '');
    metrics('detailMetrics', data);
    text('best', fmt(data.best));
    text('challenge', digits(n) + '　' + HLEVEL[n].challenge);
  }
  function records() {
    const data = read(level);
    metrics('recordsMetrics', data);
    text('historyTitle', 'LEVEL ' + digits(level) + ' · この端末');
    const list = $('list');
    list.replaceChildren();
    if (!data.history.length) list.textContent = 'まだクリア記録はありません。';
    for (const h of data.history.slice(0, 50)) {
      const date = new Date(h.date).toLocaleDateString('ja-JP');
      list.append(newRow(node('small', date), node('span', h.throws + ' 投'), node('b', fmt(h.time))));
    }
    show('records');
    list.scrollTop = 0;
  }
  function result(ms, count, winning, saved) {
    text('clearTag', 'LEVEL ' + digits(level) + ' CLEAR');
    text('clearTitle', HLEVEL[level].title + '!');
    text('result', fmt(ms));
    text(
      'pb',
      saved.fastest
        ? 'NEW BEST · 最速タイム更新'
        : saved.fewest
          ? 'NEW BEST · 最少投球数更新'
          : 'BEST ' + fmt(saved.record.best),
    );
    text('winningBall', level === 9 ? '3台すべて成功！' : winning + ' 投目のハンガーが掛かった！');
    text('attempts', '合計 ' + count + ' 投　·　最少 ' + saved.record.bestThrows + ' 投');
    text('share', '記録をシェア');
    $('storageWarning').hidden = saved.persisted;
    $('next').hidden = level === 10;
    shared =
      'HANGER TOSS / ' +
      HLEVEL[level].title +
      ' LV.' +
      digits(level) +
      ' ' +
      fmt(ms) +
      ' でクリア！ ' +
      count +
      '投';
  }
  $('share').onclick = async () => {
    const url = new URL(location.href);
    url.searchParams.set('level', level);
    const before = shared;
    try {
      if (navigator.share) await navigator.share({ title: 'HANGER TOSS', text: shared, url: url.href });
      else {
        await navigator.clipboard.writeText(shared + ' ' + url.href);
        if (before === shared) text('share', 'コピーしました');
      }
    } catch (e) {
      if (before === shared && e.name !== 'AbortError') text('share', '共有できませんでした');
    }
  };
  function cancelRank() {
    request?.abort();
    request = null;
    sequence++;
  }
  async function ranks(kind) {
    cancelRank();
    const ticket = sequence;
    rankKind = kind;
    const time = kind === 'time';
    press('timeRank', time);
    press('throwRank', !time);
    text(
      'rankRule',
      time ? 'タイムが短い順 · 同タイムは少ない投球数が優先' : '少ない投球数順 · 同数は短いタイムが優先',
    );
    $('fetchRanks').hidden = true;
    const list = $('rankList');
    list.replaceChildren();
    if (!productionRankingHost) {
      list.textContent = '開発環境では本番ランキングに接続しません。';
      return;
    }
    list.textContent = '読み込み中…';
    request = new AbortController();
    const timeout = setTimeout(() => {
      if (ticket === sequence) request.abort();
    }, 10000);
    try {
      const entries = await getScores(rankLevel, kind, request.signal);
      if (ticket !== sequence) return;
      list.replaceChildren();
      if (!entries.length)
        list.textContent = rankLevel ? 'まだ記録がありません。' : '全10面をクリアすると総合ランキングに載ります。';
      for (const [i, item] of entries.entries()) {
        const name = node('b', item.name, 'name');
        const metric = node('span', time ? fmt(item.time_ms) : item.throws + ' 投');
        metric.append(node('small', time ? item.throws + ' 投' : fmt(item.time_ms)));
        list.append(newRow(node('span', i + 1), name, metric));
      }
      list.scrollTop = 0;
    } catch {
      if (ticket === sequence) {
        list.textContent = 'ランキングを取得できませんでした。';
        $('fetchRanks').hidden = false;
      }
    } finally {
      clearTimeout(timeout);
    }
  }
  function open(from, total = false) {
    returnTo = from;
    rankLevel = total ? 0 : level;
    text('rankLevel', total ? 'ALL 10 LEVELS · 総合' : 'LEVEL ' + digits(level));
    show('ranks');
    void ranks('time');
  }
  $('history').onclick = records;
  $('close').onclick = () => show('detail');
  $('totalRank').onclick = () => open('menu', true);
  $('leaderboard').onclick = () => open('detail');
  $('resultRank').onclick = () => open('end');
  $('throwRank').onclick = () => void ranks('throws');
  $('timeRank').onclick = () => void ranks('time');
  $('fetchRanks').onclick = () => void ranks(rankKind);
  $('closeRanks').onclick = () => show(returnTo);
  return { levels, detail, result, cancelRank };
}
