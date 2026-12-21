const STAGES = [
  '実家のリビング',
  '初詣の神社',
  '除夜の鐘',
  'ビルの屋上',
  '友達の家',
  '雪の降る住宅街',
  '遊園地',
  '一人暮らしの部屋',
  'バイト先のコンビニ',
  '月面',
];
const AIR_MS = 600,
  APEX_MS = AIR_MS / 2,
  G = 9.81,
  V0 = (G * APEX_MS) / 1000;
function jumpHeight(s) {
  return s <= 0 || s >= AIR_MS / 1000 ? 0 : Math.max(0, V0 * s - (G * s * s) / 2);
}
const successTitles = [
  [0, 'チート使いました？'],
  [3, '人間卒業'],
  [9, '時間を支配する者'],
  [19, '体内に原子時計搭載'],
  [29, '年越しの神'],
  [49, '年越しガチ勢'],
  [69, 'プロ年越しジャンパー'],
  [99, '年越しマスター'],
  [119, '地球離脱成功'],
  [149, '一瞬だけ宇宙人'],
  [199, '地球との別れは一瞬'],
  [249, '地球に未練あり'],
  [279, '地球離脱ギリギリ'],
  [300, '足先だけ宇宙へ'],
];
const missTitles = [
  [349, '足、ついてますよ。', 'フライングならぬ遅刻'],
  [399, '惜しい地球人', '惜しい地球人'],
  [599, 'せっかちな人', 'のんびり屋さん'],
  [999, 'まだ大晦日です。', 'あけましておめでとうございます。'],
  [1999, '年越し先取り勢', '新年早々遅刻'],
  [2999, '気が早すぎる', '寝てました？'],
  [4999, 'ただのジャンプ', '今さら感'],
  [9999, '年越す気あります？', '正月ボケ'],
  [Infinity, '何のために跳んだ？', '正月ボケ'],
];
const TIMEOUT_MS = 5000 - APEX_MS; // 最低ランク「正月ボケ」に到達した時点で終了
function evaluate(at) {
  if (at === null) return { ok: false, title: '安定の地球人', error: null, height: 0, side: 'NO JUMP' };
  const error = at + APEX_MS,
    ms = Math.round(Math.abs(error)),
    ok = at > -AIR_MS && at < 0,
    sec = -at / 1000,
    height = ok ? jumpHeight(sec) : 0;
  const title = ok
    ? successTitles.find((a) => ms <= a[0])[1]
    : missTitles.find((a) => ms <= a[0])[error < 0 ? 1 : 2];
  return { ok, title, error, ms, height, side: ok ? 'SUCCESS' : error < 0 ? 'TOO EARLY' : 'TOO LATE' };
}
function timeText(t) {
  let n = (((Math.floor(t) + 86400000) % 86400000) + 86400000) % 86400000;
  return (
    [Math.floor(n / 3600000), Math.floor(n / 60000) % 60, Math.floor(n / 1000) % 60]
      .map((x) => String(x).padStart(2, '0'))
      .join(':') +
    '.' +
    String(n % 1000).padStart(3, '0')
  );
}
const specialTitles = [
  ['安定の地球人', 'ジャンプせず時間切れ'],
  ['地球から嫌われし者', '10回連続成功'],
  ['地球に愛されし者', '10回連続失敗'],
  ['運営による事情聴取', '誤差1ms以内を3回'],
  ['何回年越すんですか？', '100回プレイ'],
  ['もう3026年です。', '1000回プレイ'],
  ['ラッキーセブン', '誤差0.777秒'],
  ['HAPPY 2027', '誤差2.027秒'],
  ['最初から地球にいない件', '月面ステージに遭遇'],
  ['何もしなくても成功', '月面でジャンプせず終了'],
];
const sec = (n) => (n / 1000).toFixed(3),
  range = (a, b) => (a === b ? sec(a) + '秒' : b === Infinity ? sec(a) + '秒以上' : sec(a) + '〜' + sec(b) + '秒');
function groupedTitles() {
  const success = successTitles.map(([max, name], i) => [
    name,
    '誤差 ' + range(i ? successTitles[i - 1][0] + 1 : 0, max),
  ]);
  const early = missTitles.map(([max, name], i) => [
    name,
    '早すぎ・誤差 ' + range(i ? missTitles[i - 1][0] + 1 : APEX_MS, max),
  ]);
  const late = missTitles
    .slice(0, -1)
    .map(([max, _, name], i) => [
      name,
      i === missTitles.length - 2
        ? '遅すぎ・誤差5.000秒／時間切れ'
        : '遅すぎ・誤差 ' + range(i ? missTitles[i - 1][0] + 1 : APEX_MS, max),
    ]);
  return [
    ['成功称号', success],
    ['早すぎたとき', early],
    ['遅すぎたとき', late],
    ['特殊称号・実績', specialTitles],
  ];
}
const allTitles = new Set(groupedTitles().flatMap(([, rows]) => rows.map(([name]) => name)));

function newProgress() {
  return { best: null, plays: 0, stages: [], titles: [], win: 0, lose: 0, perfect: 0, rulesVersion: 2 };
}
function loadProgress() {
  const data = newProgress();
  try {
    const saved = JSON.parse(localStorage.getItem('new-year-jump-v1') || '{}');
    Object.assign(data, saved);
    // Retain the original version migration, including discoveries and play count.
    if (saved.rulesVersion !== 2)
      Object.assign(data, { best: null, win: 0, lose: 0, perfect: 0, rulesVersion: 2 });
  } catch {}
  for (const k of ['stages', 'titles']) if (!Array.isArray(data[k])) data[k] = [];
  return data;
}
function register(data, result, stageId, jumped) {
  data.plays++;
  if (!data.stages.includes(stageId)) data.stages.push(stageId);
  if (!data.titles.includes(result.title)) data.titles.push(result.title);
  if (result.ok) {
    data.win++;
    data.lose = 0;
    if (data.best === null || result.ms < data.best) data.best = result.ms;
    if (result.ms <= 1) data.perfect++;
  } else {
    data.lose++;
    data.win = 0;
  }
  for (const [cond, t] of [
    [result.timeout, '安定の地球人'],
    [data.win >= 10, '地球から嫌われし者'],
    [data.lose >= 10, '地球に愛されし者'],
    [data.perfect >= 3, '運営による事情聴取'],
    [data.plays >= 100, '何回年越すんですか？'],
    [data.plays >= 1000, 'もう3026年です。'],
    [result.ms === 777, 'ラッキーセブン'],
    [result.ms === 2027, 'HAPPY 2027'],
    [stageId === 9, '最初から地球にいない件'],
    [stageId === 9 && jumped === null, '何もしなくても成功'],
  ])
    if (cond && !data.titles.includes(t)) data.titles.push(t);
}
function chooseStage(lastStage) {
  let i = Math.random() < 0.01 ? 9 : Math.floor(Math.random() * 9);
  if (i === lastStage && i !== 9) i = (i + 1 + Math.floor(Math.random() * 8)) % 9;

  return i;
}
export {
  STAGES,
  AIR_MS,
  APEX_MS,
  TIMEOUT_MS,
  jumpHeight,
  evaluate,
  timeText,
  loadProgress,
  register,
  chooseStage,
  groupedTitles,
  allTitles,
};
