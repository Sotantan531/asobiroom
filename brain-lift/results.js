import { $, button, open, close, escape, seconds, stage, write } from './ui.js';
import { order } from './run.js';
import { end, local, list, scoreText } from './records.js';

export function question(q) {
  return `<div class="review">${q.image ? '<img alt="問題の図" src="' + q.image + '">' : escape(q.text)}<strong>${escape(q.answer)}${q.reading !== q.answer ? '（' + escape(q.reading) + '）' : ''}</strong><p>${escape(q.explanation)}</p></div>`;
}
export function summary(run, teams, start, home) {
  end(run);
  const o = run.opts;
  const high = run.practice || run.endless;
  const data = local(o);
  const n = run.history.length;
  const stats = {
    上昇速度: o.fast ? '高速' : '標準',
    クリアタイム: seconds(run.clearMs),
    正解数: run.correct,
    不正解数: run.wrong,
    最大連続正解数: run.longest,
    平均回答時間: seconds(n ? run.totalMs / n : null),
    落下回数: run.drops,
    最大落下階数: run.biggest + '階分',
    正答率: (n ? Math.round((run.correct / n) * 100) : 0) + '%',
    自己ベスト: scoreText(data.best, high),
  };
  const rows = Object.entries(stats)
    .map(([s, t]) => `<div><dt>${s}</dt><dd>${t}</dd></div>`)
    .join('');
  let next = null,
    label = 'もう一度挑戦',
    heading = run.clearMs ? '完全クリア' : '今回の記録',
    tally = '';
  if (o.mode === 'battle') {
    teams.scores.push({ name: o.team, final: run.final, clearMs: run.clearMs });
    const scores = teams.scores.slice().sort(order);
    tally = list(scores, false);
    if (teams.waiting.length) {
      heading = o.team + ' の記録';
      next = teams;
    } else {
      const first = scores.filter((row) => order(row, scores[0]) === 0);
      heading = first.length === 1 ? first[0].name + ' の勝利！' : '同点';
      if (first.length > 1 && o.tie) {
        next = { scores: [], waiting: first.map((row) => row.name) };
        heading = '同点・決勝戦';
      }
    }
    if (next) label = '次は ' + next.waiting[0] + '　スタート';
  }
  open(
    heading,
    `
    <div class="results"><div>最終到達階<b>${stage(run.final, high)}</b></div><div>最高到達階<b>${stage(run.best, high)}</b></div></div>
    ${tally}
    ${button('retry', escape(label), true)}
    ${button('homeBtn', 'タイトルへ')}
    <dl class="summary">${rows}</dl>
    ${run.errors.length ? '<details><summary>間違えた問題と正解（' + run.errors.length + '）</summary>' + run.errors.map(question).join('') + '</details>' : ''}
    <div id="online"></div>`,
    null,
  );
  $('retry').onclick = () => {
    close();
    start(next);
  };
  $('homeBtn').onclick = home;
  if (!run.practice) {
    const box = $('online');
    box.textContent = 'ランキングを取得中…';
    run.post?.then((data) => {
      box.innerHTML = data
        ? '<h3>DEVランキング</h3>' + list(data.rows.slice(0, 5), high)
        : '<p>端末内の記録です。DEVランキングへの送信はありません。</p>';
    });
  }
}
