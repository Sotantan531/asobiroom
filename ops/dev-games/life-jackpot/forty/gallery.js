import { abilities, totals, rating } from './engine/growth.js';
function talentBoard(s) {
  if (!s.talents) return '';
  return (
    '<h3>リールで育った能力 ・ ' +
    s.growthTurns +
    '回の合計</h3><div class="statgrid sixTotals">' +
    abilities
      .map(
        (k, i) =>
          '<div>' +
          k +
          ' <i class="tier" data-rank="' +
          rating(totals(s)[i]).index +
          '">' +
          rating(totals(s)[i]).rank +
          '</i><b>' +
          totals(s)[i] +
          '</b></div>',
      )
      .join('') +
    '</div>'
  );
}
function growthLine(h) {
  if (!h.gains) return '';
  return (
    '<small class="growth-line">' +
    (h.fever ? 'FEVER ×' + h.fever + '　' : '') +
    h.gains.map((n, i) => abilities[i] + ' +' + n).join('　') +
    (h.savings ? '　貯蓄 +' + h.savings + '万円' : '') +
    '</small>'
  );
}
import { companion } from './moments.js';
import { PEOPLE, SKILLS, TITLES, ACHIEVEMENTS, JOBS, ENDINGS, MODES, finish, RANKS } from './engine/index.js';
import { seals, freezes, sprite, personIndex, homeTile, costume } from './direction.js';
import { safe, deltas } from './cinema.js';
const $ = (id) => document.getElementById(id);
const number = (n) => n.toLocaleString('ja-JP');
export const yen = (n) =>
  n >= 10000 ? Math.floor(n / 10000) + '億' + (n % 10000 ? number(n % 10000) + '万' : '') + '円' : number(n) + '万円';
function examLog(x) {
  return (
    '<small class="exam-record">' +
    safe(
      x.kind +
        '　' +
        x.total +
        ' / ' +
        x.max +
        '点　ボーダー ' +
        x.border +
        (x.waitlist ? '　補欠合格' : x.extra ? '　追試＋' + x.extra : ''),
    ) +
    '<br>' +
    x.papers
      .map((p) => safe(p.name + ' ' + p.subjects.map((a) => a.label + ' ' + a.points + '/' + a.max).join(' ・ ')))
      .join('<br>') +
    '</small>'
  );
}
export function timeline(s) {
  const friends = Object.entries(PEOPLE)
    .map(([key, p]) => {
      const ages = s.history.filter((h) => h.person === key).map((h) => h.age + '歳');
      return ages.length
        ? '<div class="record"><b>' + p.name + '</b>　' + p.role + '<small>' + ages.join('・') + '</small></div>'
        : '';
    })
    .join('');
  return (
    talentBoard(s) +
    '<h3>出来事で変化したステータス</h3><div class="statgrid">' +
    Object.entries(s.stats)
      .map(([k, v]) => '<div>' + k + '<b>' + (['年収', '資産'].includes(k) ? yen(v) : v) + '</b></div>')
      .join('') +
    '</div><p>' +
    safe(s.skills.join(' ・ ')) +
    '</p><h3>出会った人</h3>' +
    friends +
    '<h3>人生年表</h3>' +
    s.history
      .map(
        (h) =>
          '<div class="record"><strong>' +
          h.age +
          '歳　' +
          (h.revival ? '【復活】' : h.age === 0 ? '' : h.success ? '【成功】' : '【失敗】') +
          safe(h.title) +
          '</strong><small>' +
          safe([h.choice, h.revival, h.promotion, h.job, h.skill].filter(Boolean).join(' ・ ')) +
          '</small>' +
          safe(h.text) +
          (h.exam ? examLog(h.exam) : '') +
          growthLine(h) +
          '<small>' +
          '出来事　' +
          safe(deltas(h).join('　')) +
          '</small></div>',
      )
      .join('')
  );
}
export function gallery(container, book, replay, inspect) {
  const tabs = {
    職業: JOBS,
    エンディング: ENDINGS,
    称号: TITLES,
    特殊能力: SKILLS,
    実績: ACHIEVEMENTS,
    モード: MODES,
    フリーズ: freezes,
    確定演出: seals,
    履歴: book.runs,
  };
  const stats = book.best;
  container.innerHTML =
    '<h3>完走 ' +
    book.count +
    ' 回　最高 ' +
    (stats.score || 0) +
    ' pt</h3><p>最高年収 ' +
    yen(stats.年収 || 0) +
    '　資産 ' +
    yen(stats.資産 || 0) +
    '　幸福度 ' +
    (stats.幸福度 || 0) +
    '</p><nav></nav><div id="shelf"></div>';
  const shelf = $('shelf'),
    nav = container.querySelector('nav');
  function select(key) {
    for (let b of nav.children) b.setAttribute('aria-pressed', b.textContent === key);
    shelf.replaceChildren();
    const list = tabs[key],
      owned = (book.badges[key] || []).map((v) => (key === '実績' && v === '走り抜けた40年' ? '走り抜けた35年' : v));
    if (key === '履歴') {
      shelf.textContent = '最近の20回を保存します。';
      list.forEach((s) => {
        const r = finish(s),
          b = document.createElement('button');
        b.textContent = r.rank + ' ・ ' + r.job + '　' + yen(s.stats.年収);
        b.onclick = () => inspect(s);
        shelf.append(b);
      });
    } else if (key === 'フリーズ' || key === '確定演出') {
      list.forEach((v, i) => {
        const row = book.shows[key === 'フリーズ' ? 'f' + (i + 1) : 's' + i],
          b = document.createElement('button');
        b.disabled = !row;
        b.textContent = row
          ? '▶ ' + v
          : '未発見　' + (key === '確定演出' ? '赤以上の光' : i >= 6 ? '青年期以降' : '紫以上の光');
        b.onclick = () => replay(row);
        shelf.append(b);
      });
    } else {
      const cards = list.map((a, i) => ({ a, i, on: owned.includes(a.name) })).sort((a, b) => b.on - a.on);
      shelf.innerHTML =
        '<h3>' +
        cards.filter((x) => x.on).length +
        ' / ' +
        list.length +
        '</h3>' +
        cards
          .map(
            ({ a, i, on }) =>
              '<div class="record"><strong>' +
              String(i + 1).padStart(3, '0') +
              '　' +
              (on ? safe(a.name) : '？？？') +
              '</strong><small>' +
              safe(a.hint || a.stat || '人生を完走しよう') +
              '</small>' +
              (key === '職業' && on ? safe(a.trial + '　→　' + a.work) : '') +
              '</div>',
          )
          .join('');
    }
  }
  for (const k in tabs) {
    const b = document.createElement('button');
    b.textContent = k;
    b.onclick = () => select(k);
    nav.append(b);
  }
  select(book.count ? '履歴' : '職業');
}
export function preferences(el, settings, change) {
  for (const [k, title, kind] of [
    ['quality', '画質', ['自動', '軽量', '標準', '高画質', '最高画質']],
    ['bgm', 'BGM', 'volume'],
    ['se', '効果音', 'volume'],
    ['mute', 'ミュート'],
    ['fast', '高速モード'],
    ['skip', '演出を省略'],
    ['assist', '目押しアシスト'],
    ['still', '振動軽減'],
    ['dim', '点滅軽減'],
    ['calm', '低刺激モード'],
  ]) {
    const label = document.createElement('label'),
      ctrl = document.createElement(Array.isArray(kind) ? 'select' : 'input');
    label.textContent = title;
    if (Array.isArray(kind)) {
      ctrl.innerHTML = kind.map((v, i) => '<option value="' + i + '">' + v + '</option>').join('');
      ctrl.value = settings[k];
    } else if (kind) {
      ctrl.type = 'range';
      ctrl.min = 0;
      ctrl.max = 1;
      ctrl.step = 0.01;
      ctrl.value = settings[k];
    } else {
      ctrl.type = 'checkbox';
      ctrl.checked = settings[k];
    }
    ctrl.oninput = () => {
      settings[k] = kind ? Number(ctrl.value) : ctrl.checked;
      change();
    };
    label.append(ctrl);
    el.append(label);
  }
  el.insertAdjacentHTML(
    'beforeend',
    '<small>音量は共通設定の影響も受けます。低刺激モードでは演出を抑えます。</small><button id="home">保存してタイトルへ</button>',
  );
}
export function result(el, s, r) {
  const t = s.stats;
  const profile = {
    役職: r.role,
    住居: r.home,
    居住地: r.city,
    愛車: r.car,
    ...(s.highSchool ? { 高校: s.highSchool + ' ・ ' + (s.track ? '理系' : '文系') } : {}),
    ...(s.college ? { 大学: s.college } : {}),
    家族: r.family,
    友人: r.friends,
    知名度: t.知名度,
    幸福度: t.幸福度,
    健康: t.健康,
    夢: r.dream,
    最大の成功: r.best,
    最大の失敗: r.worst,
    転機: r.turning,
  };
  el.innerHTML =
    '<div class="poster"><div class="finishart"><div class="plate"></div><div class="actor cast"></div><div class="actor lead"></div><div class="rank"><small>人生ランク</small><b>' +
    safe(r.rank) +
    '</b><small>' +
    r.score +
    ' pt</small></div><h2>35歳　' +
    safe(r.job) +
    '</h2></div><div class="summary"><small>' +
    safe(r.title) +
    '</small><h2>' +
    safe(r.ending) +
    '</h2><p>' +
    safe(r.catchphrase) +
    '</p><div class="income"><div>年収<b>' +
    yen(t.年収) +
    '</b></div><div>総資産<b>' +
    yen(t.資産) +
    '</b></div></div><nav><button data-panel="share">画像で共有</button><button data-panel="status">人生年表</button><button data-panel="book">図鑑</button></nav><button id="retry" class="ruby">もう一度遊ぶ</button><p>' +
    safe(r.epilogue) +
    '</p>' +
    talentBoard(s) +
    '<dl>' +
    Object.entries(profile)
      .map(([k, v]) => '<dt>' + k + '</dt><dd>' + safe(v) + '</dd>')
      .join('') +
    '</dl><h3>称号</h3>' +
    safe(r.titles.join(' ・ ')) +
    '<h3>実績</h3>' +
    safe(r.achievements.join(' ・ ')) +
    '<p><button id="again">名場面を再生</button> <button id="toTop">タイトルへ</button></p></div></div>';
  sprite(el.querySelector('.plate'), 'bg', homeTile(r));
  sprite(el.querySelector('.lead'), 'suits', costume(r.job));
  const guest = s.married ? 'partner' : s.history.some((h) => h.person === 'friend') ? 'friend' : 'guide';
  const cast = companion({ age: 35, job: r.job }, guest) || (s.married ? ['story', 4] : ['people', personIndex(guest)]);
  sprite(el.querySelector('.cast'), ...cast);
  el.style.setProperty(
    '--tint',
    [
      '#b7c8e1',
      '#92ddec',
      '#7ff5d4',
      '#c6bdfd',
      '#ffc075',
      '#ffd99e',
      '#ffde68',
      '#e7b7ff',
      '#fff2aa',
      '#ffffdf',
      '#bffbff',
    ][RANKS.indexOf(r.rank)],
  );
  el.scrollTop = 0;
}
