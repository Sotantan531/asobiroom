import { portraits } from './portraits.js';
import { powerPanel } from './boost-panel.js';
import { downloadPNG } from './print.js';
import { direction, stations, guidance } from './compass.js';
import { eventOdds } from './event-odds.js';
import { keepLimit, honors, earned } from './milestones.js';
import { canCompare } from './alternate.js';
import { jobChances } from './rules.js';
import { percent as pct, totals } from './prospects.js';
import { JOBS, RARITIES, RC, colors, rankFor, weights, feverWeights, labels, EDU } from './catalog.js';
import { symbols, iconElement } from './paint.js';
import { goals, number, total, stageIcons } from './story.js';
const $ = (id) => document.getElementById(id);
export function make(tag, cls = '', text = '') {
  const t = document.createElement(tag);
  if (cls) t.className = cls;
  if (text !== null && text !== '') t.textContent = text;
  return t;
}
function btn(cls, text, icon, action) {
  const b = make('button', cls, text);
  if (icon) b.prepend(iconElement(icon));
  b.onclick = action;
  return b;
}
export function statsList(el, stats, flags = [], up = []) {
  if (el.childElementCount !== 6) {
    el.replaceChildren(
      ...labels.map((name, i) => {
        const cell = make('div', 'stat'),
          label = make('small', '', name),
          meter = make('i');
        cell.style.setProperty('--tint', colors[i]);
        meter.append(make('u'));
        label.prepend(iconElement(symbols[i]));
        cell.append(label, make('b'), make('em'), meter);
        return cell;
      }),
    );
  }
  labels.forEach((label, i) => {
    const cell = el.children[i],
      n = stats[i],
      b = cell.children[1],
      s = cell.children[0];
    const text = label + (flags[i] ? '↑' : '');
    if (s.textContent !== text) s.lastChild.textContent = text;
    if (String(n) !== b.textContent) {
      b.textContent = n;
      cell.children[2].textContent = rankFor(n);
      cell.children[3].firstChild.style.width = Math.min(100, (n * 100) / 150) + '%';
    }
    cell.dataset.up = String(!!up[i]);
    cell.setAttribute('aria-label', text + ' 累計 ' + n + ' ランク ' + rankFor(n));
  });
}

import { card, plainText, tagline, imageBlob, bestMoment } from './card.js';
import { workMark } from './stars.js';
export function paintEnd(row, journal) {
  const job = JOBS[row.jobId - 1],
    tier = RARITIES.indexOf(job.rarity);
  $('congrats').textContent =
    'No.' + number(job.id) + '　' + job.rarity + (row.fresh ? '　✦ NEW' : '　×' + journal.book[job.id]);
  $('title').textContent = job.name;
  $('title').style.color = RC[tier];
  $('summary').textContent = job.comment;
  $('lifecard').replaceChildren();
  for (const [k, v] of [
    ['進路', row.school || EDU[row.edu]],
    ['総合', total(row.stats)],
    ['職業図鑑', journal.count + ' / 100'],
  ]) {
    const item = make('div');
    item.append(make('small', '', k), make('b', '', v));
    $('lifecard').append(item);
  }
  statsList($('finalstats'), row.stats);
  card($('keepsake'), row);
  $('replayHint').textContent = journal.pin?.id === job.id ? '目標の職業を引いた！ おめでとう！' : bestMoment(row);
  const saved = journal.album.find((x) => x.key === row.key);
  const extra = Array.isArray(saved?.medals) ? saved.medals.length : 0;
  const tab = extra || saved?.record ? 'honors' : 'recent';
  $('endAlbum').dataset.tab = tab;
  $('endAlbum').replaceChildren(
    iconElement(extra ? 'cup' : saved?.record ? 'crown' : 'album'),
    extra ? 'メダル +' + extra : saved?.record ? '自己ベスト' : 'アルバム',
  );
  $('endAlbum').setAttribute(
    'aria-label',
    extra
      ? '新しいメダル' + extra + '枚をアルバムで見る'
      : saved?.record
        ? '自己ベストをアルバムで見る'
        : 'アルバムを見る',
  );
  $('sharestatus').textContent = journal.problem ? 'この端末に保存できませんでした。画像を保存できます。' : '';
}
function selectFilter(options, name, old) {
  const select = make('select');
  select.setAttribute('aria-label', name);
  for (const [v, t] of options) {
    const option = make('option', '', t);
    option.value = v;
    select.append(option);
  }
  select.value = old;
  return select;
}
function numbers(parent, rows) {
  const grid = make('div', 'numbers');
  for (const [name, val] of rows) {
    const box = make('div');
    box.append(make('small', '', name), make('strong', '', String(val)));
    grid.append(box);
  }
  parent.append(grid);
}
function routeMap(job, ctx, d) {
  const panel = make('section', 'requirements');
  panel.dataset.state = d.status;
  const top = make('header');
  top.append(
    iconElement(d.status === 'ready' ? 'check' : 'compass'),
    make('b', '', '進路ガイド'),
    make('strong', '', d.title),
  );
  panel.append(top);
  const stops = job.edu === '*' ? [] : stations(ctx, d);
  if (stops.length) {
    const line = make('ol', 'studyLine');
    for (const { age, state, title, note } of stops) {
      const dot = make('li');
      dot.dataset.station = state;
      const coin = make('i');
      const icon = { passed: 'check', taken: 'check', failed: 'arrow', now: 'target', pending: 'book' }[state];
      const school = { 12: 'school', 15: 'book', 18: 'star', 20: 'scholar' }[age];
      coin.append(iconElement(icon || school));
      dot.append(make('small', '', age + '歳'), coin, make('b', '', title), make('span', '', note));
      line.append(dot);
    }
    panel.append(line);
  }
  panel.append(make('p', 'fine', guidance(ctx, d)));
  return panel;
}
export function collection({
  journey,
  journal,
  dialog,
  viewer,
  stats,
  phase,
  onChange,
  table,
  power,
  watch,
  pool,
  other,
  town,
  event,
}) {
  let search = '',
    rank = '',
    view = '';
  function entry(job, goBack, byOffer = false) {
    const found = journal.book[job.id],
      tier = RARITIES.indexOf(job.rarity);
    const s = dialog('No.' + number(job.id) + '　' + job.rarity, 'bio');
    s.style.setProperty('--rare', RC[tier]);
    const avatar = make('div', 'avatar');
    if (found) {
      const canvas = make('canvas');
      workMark(canvas, job);
      avatar.append(canvas);
    } else avatar.append(iconElement('lock'));
    const top = make('div', 'fact'),
      title = make('h3', '', found ? job.name : '未発見の職業');
    top.append(avatar, title, make('p', '', found ? job.comment : '条件をそろえて、最後のスロットで見つけよう。'));
    const ctx = journey(),
      d = direction(job, ctx),
      { g } = d,
      n = journal.pin?.id === job.id;
    const playing = phase() !== 'intro' || !!journal.save;
    s.append(top);
    const spec = make('div', 'spec');
    for (const [tag, value] of [
      ['対象の進路', g.route],
      ['得意な能力', g.names],
      ['最終抽選の条件', g.threshold ? g.names + ' の合計が ' + g.threshold + ' 以上' : '能力の下限なし'],
      ['発見回数', (found || 0) + ' 回'],
    ]) {
      const r = make('div');
      r.append(make('small', '', tag), make('b', '', value));
      spec.append(r);
    }
    s.append(spec);
    if (!viewer) s.append(routeMap(job, ctx, d));
    if (playing && g.threshold) {
      const meter = make('div', 'goalMeter'),
        fill = make('i');
      fill.style.width = Math.min(100, (100 * g.current) / g.threshold) + '%';
      meter.append(fill);
      meter.setAttribute('role', 'meter');
      meter.setAttribute('aria-label', g.names + ' の合計');
      meter.setAttribute('aria-valuemax', g.threshold);
      meter.setAttribute('aria-valuenow', Math.min(g.threshold, g.current));
      s.append(
        meter,
        make('p', '', g.current + ' / ' + g.threshold + '　' + (g.needed ? 'あと ' + g.needed : '能力達成！')),
      );
    }
    s.append(make('p', 'fine', '的の印は進路、下線は得意な能力です。目標の設定で確率は変わりません。'));
    if (!viewer) {
      const pin = btn('primary', n ? '目標から外す' : 'この職業を目標にする', 'target', () => {
        journal.pin = n ? null : job.id;
        onChange();
        if (goBack) goBack();
        else $('close').click();
      });
      s.append(pin);
    }
    const back = btn(
      'secondary',
      byOffer === 'town' ? '港に戻る' : byOffer ? '候補一覧へ' : '図鑑一覧へ',
      'book',
      goBack || (() => book()),
    );
    s.append(back);
    back.focus({ preventScroll: true });
  }
  function book() {
    journal.sync();
    onChange();
    const cards = new Map();
    const body = dialog('職業図鑑　' + journal.count + ' / 100', 'jobbook', () => {
      faces.close();
      cards.clear();
    });
    const desc = make(
      'p',
      'fine',
      journal.problem
        ? '端末への保存に失敗しました。'
        : '未発見の名前はお楽しみ。タップして条件を確認したり、目標を決めたりできます。',
    );
    const filters = make('div', 'filters'),
      input = make('input');
    input.type = 'search';
    input.placeholder = '職業名・番号・能力で検索';
    input.setAttribute('aria-label', '職業名・番号・能力で検索');
    input.value = search;
    const rarity = selectFilter([['', '全レア度'], ...RARITIES.map((r) => [r, r])], 'レア度', rank);
    const ctx = journey();
    const guide = !viewer && (phase() !== 'intro' || journal.save);
    if (!guide && view === 'route') view = '';
    const known = selectFilter(
      [
        ['', 'すべて'],
        ['open', '発見済み'],
        ['closed', '未発見'],
        ['goal', '目標'],
        ...(guide ? [['route', ctx.complete ? '最終抽選の候補' : '進路が合う']] : []),
      ],
      '発見状況',
      view,
    );
    filters.append(input, rarity, known);
    const list = make('div', 'cards');
    const faces = portraits(body, list);
    const counter = make('div', 'counter');
    counter.setAttribute('role', 'status');
    if (!viewer && !['spin', 'jobSpin', 'examSpin', 'battleSpin'].includes(phase())) {
      const door = btn('harborDoor', '星あかりの港', 'planet', town);
      door.id = 'visit';
      door.append(
        make('small', '', journal.count ? '集めた職業で街が光る' : '街から職業を探す'),
        iconElement('next'),
      );
      body.append(door);
    }
    body.append(desc, filters, counter, list);
    function render() {
      list.replaceChildren();
      const q = search.trim().normalize('NFKC').toLocaleLowerCase('ja');
      let count = 0;
      for (const r of RARITIES) {
        if (rank && r !== rank) continue;
        const jobs = JOBS.filter((j) => j.rarity === r),
          found = jobs.filter((j) => journal.book[j.id]);
        const filtered = jobs.filter((j) => {
          if (
            (view === 'open' && !journal.book[j.id]) ||
            (view === 'closed' && journal.book[j.id]) ||
            (view === 'goal' && journal.pin?.id !== j.id)
          )
            return false;
          if (view === 'route') {
            const d = direction(j, ctx);
            if (ctx.complete ? !d.eligible : !d.favorable.length) return false;
          }
          const source = [number(j.id), j.rarity, goals(j).names, journal.book[j.id] ? j.name : ''].join(' ');
          return !q || source.toLocaleLowerCase('ja').includes(q);
        });
        if (!filtered.length) continue;
        const tier = RARITIES.indexOf(r),
          head = make('h3');
        head.style.color = RC[tier];
        head.append(r, make('span', '', found.length + ' / ' + jobs.length));
        list.append(head);
        count += filtered.length;
        for (const j of filtered) {
          if (cards.has(j.id)) {
            list.append(cards.get(j.id));
            continue;
          }
          const n = journal.book[j.id],
            pinned = journal.pin?.id === j.id;
          const b = make('button', 'jobTile' + (n ? ' open' : '') + (pinned ? ' pinned' : ''));
          b.style.setProperty('--rare', RC[tier]);
          b.dataset.num = j.id;
          b.append(make('small', '', 'No.' + number(j.id)));
          if (n) b.append(faces.add(j));
          else b.append(iconElement('lock'));
          b.append(make('b', '', n ? j.name : '？？？'));
          if (n) b.append(make('span', '', '×' + n));
          if (pinned) b.append(make('em', '', '目標'));
          b.setAttribute(
            'aria-label',
            'No.' +
              number(j.id) +
              ' ' +
              (n ? j.name + ' ' + n + ' 回' : '未発見　条件を見る') +
              (pinned ? ' 目標' : ''),
          );
          b.onclick = () => {
            const y = body.scrollTop;
            entry(j, () => {
              book();
              const old = body.querySelector('[data-num="' + j.id + '"]');
              if (old) {
                body.scrollTop = y;
                old.focus({ preventScroll: true });
              } else $('close').focus();
            });
          };
          cards.set(j.id, b);
          list.append(b);
        }
      }
      counter.textContent =
        count +
        '件' +
        (view === 'route' && !ctx.complete ? '　今後の入試に合格する経路を含む。能力条件は別。' : '');
      if (!count)
        list.append(
          make('p', 'empty', view === 'goal' ? '職業を選んで目標に設定できます。' : '当てはまる職業がありません。'),
        );
      faces.update();
    }
    input.oninput = () => {
      search = input.value;
      render();
    };
    rarity.onchange = () => {
      rank = rarity.value;
      render();
    };
    known.onchange = () => {
      view = known.value;
      render();
    };
    render();
  }
  function history(rows, back = null) {
    const body = dialog('人生の記録', 'history');
    if (back) body.append(btn('secondary', 'アルバムに戻る', 'album', back));
    if (!rows.length) {
      body.append(make('p', 'empty', '初めてのスピンが終わると、ここに記録されます。'));
      return;
    }
    const tally = Array(6).fill(0);
    rows.forEach((r) =>
      r.v.forEach((n, i) => {
        tally[i] += n;
      }),
    );
    numbers(body, [
      ['総合', total(tally)],
      ['FEVER', rows.filter((e) => e.fever).length + '回'],
      ['大会', rows.filter((e) => e.battle?.win).length + '勝'],
    ]);
    const bar = make('div', 'historyStats');
    statsList(bar, tally);
    body.append(bar);
    for (const [i, row] of rows.entries()) {
      const item = make('section', 'timelineItem');
      const h = make('h3', '', row.age + '歳　' + row.stage);
      h.prepend(iconElement(stageIcons[i]));
      h.append(make('span', '', '+' + total(row.v)));
      item.append(h);
      if (row.route) item.append(make('p', 'choiceLog', '選択　' + row.route));
      item.append(
        make('strong', '', row.value + (row.fever ? '　FEVER！' : '') + (row.freeze ? '　フリーズ！' : '')),
      );
      if (row.story) item.append(make('p', 'fine', row.story));
      const gains = make('div', 'gains');
      for (const [j, n] of row.v.entries()) {
        const node = make('span', '', labels[j] + ' +' + n);
        node.style.color = colors[j];
        gains.append(node);
      }
      item.append(gains);
      if (row.exam) {
        const e = row.exam;
        item.append(
          make(
            'p',
            'awardText',
            e.title +
              '　' +
              (e.pass ? '合格' : '不合格') +
              ' ' +
              e.total +
              '/' +
              e.max +
              ' 点（合格 ' +
              e.line +
              ' 点）',
          ),
        );
        item.append(
          make(
            'p',
            'fine',
            e.scores.map((n, j) => e.subjects[j] + ' ' + n).join('・') +
              (e.boostAdd ? ' ／ 自信ブースト +' + e.boostAdd + '点/科目' : ''),
          ),
        );
      }
      if (row.battle) {
        const b = row.battle;
        item.append(
          make(
            'p',
            'awardText',
            b.title + '　' + (b.win ? '突破' : '未突破') + ' ' + b.base + ' + ' + b.bonus + ' / ' + b.target,
          ),
        );
      }
      body.append(item);
    }
  }
  let saving = false;
  async function download(row, status) {
    if (saving) return;
    saving = true;
    status.textContent = '人生カードを作成中…';
    try {
      downloadPNG(await imageBlob(row), 'life-jackpot-' + number(row.jobId) + '.png');
      status.textContent = '人生カードのダウンロードを開始しました。';
    } catch {
      status.textContent = '保存できませんでした。画面のスクリーンショットでも記録できます。';
    } finally {
      saving = false;
    }
  }
  async function share(row, status) {
    const text = plainText(row);
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = '結果をコピーしました。';
    } catch {
      const d = dialog('結果をコピー', 'copyText'),
        area = make('textarea');
      area.readOnly = true;
      area.value = text;
      d.append(make('p', '', '本文を選択してコピーしてください。'), area);
      area.focus();
      area.select();
    }
  }
  function shelfButton(row, back, summary = false) {
    const tile = make('button', 'albumRow'),
      job = JOBS[row.jobId - 1],
      date = new Date(row.time);
    const mark = make('canvas'),
      title = make('div');
    const favorite = journal.kept.some((x) => x.key === row.key),
      best = journal.honors.best?.key === row.key;
    const lead = summary ? '自己ベスト' : date.toLocaleDateString('ja-JP');
    workMark(mark, job);
    title.append(
      make('small', '', lead + '　' + job.rarity + (row.fresh && !summary ? ' ・NEW' : '')),
      make('b', '', job.name),
      make('small', '', tagline(row)),
    );
    tile.dataset.best = String(best);
    const score = make('strong', '', total(row.stats));
    if (favorite) score.prepend(iconElement('heart'));
    if (best && !summary) title.firstChild.prepend(iconElement('crown'));
    tile.append(mark, title, score, iconElement('next'));
    tile.onclick = () => {
      const box = $('dialogbody'),
        y = box.scrollTop;
      showCard(row, () => {
        back();
        box.scrollTop = y;
      });
    };
    return tile;
  }
  function prizes(body, focusKey) {
    const state = journal.honors;
    const current = journal.album.find((row) => row.key === focusKey);
    const gains = Array.isArray(current?.medals) ? current.medals : [];
    const totalEarned = earned(state).length;
    const summary = make('section', 'trophyCase');
    const title = make('h3', '', totalEarned + ' / ' + honors.length + '　メダル');
    title.prepend(iconElement('cup'));
    summary.append(
      title,
      make(
        'small',
        'fine',
        current?.record
          ? '総合の自己ベストを更新！'
          : gains.length
            ? '今回の人生で ' + gains.length + ' 枚獲得！'
            : '条件を達成して就職するとメダルを獲得できます。',
      ),
    );
    body.append(summary);
    if (state.best) body.append(shelfButton(state.best, () => album('honors', focusKey), true));
    const lines = make('ol', 'ribbonList');
    const rows = honors.slice().sort(([a], [b]) => Number(gains.includes(b)) - Number(gains.includes(a)));
    for (const [id, goal, icon, label, text] of rows) {
      const n = state.marks[id] || 0,
        done = n >= goal;
      const item = make('li', 'ribbon');
      item.dataset.unlocked = String(done);
      if (done) item.style.setProperty('--prize', colors[honors.findIndex(([k]) => k === id) % 6]);
      const seal = make('div', 'seal');
      seal.setAttribute('aria-hidden', 'true');
      seal.append(iconElement(icon));
      const info = make('div'),
        bar = make('div', 'ribbonProgress');
      const score = make('span', '', done ? (gains.includes(id) ? 'NEW' : '達成') : n + ' / ' + goal);
      const head = make('div');
      head.append(make('b', '', label), score);
      info.append(head, make('small', '', text));
      const fill = make('i');
      fill.style.width = Math.min(100, (n * 100) / goal) + '%';
      bar.append(fill);
      info.append(bar);
      item.append(seal, info);
      lines.append(item);
    }
    body.append(lines);
  }
  function album(which = 'recent', focusKey = '') {
    journal.sync();
    const page = ['kept', 'honors'].includes(which) ? which : 'recent';
    const body = dialog('人生アルバム', 'album');
    const tabs = make('div', 'albumTabs');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', '表示するコレクション');
    for (const [k, label, symbol] of [
      ['recent', '最近', 'history'],
      ['kept', 'お気に入り', 'heart'],
      ['honors', 'メダル', 'cup'],
    ]) {
      const tab = btn('', label, symbol, () => {
        album(k, focusKey);
        document.querySelector('.albumTabs button[aria-pressed=true]')?.focus({ preventScroll: true });
      });
      tab.dataset.shelf = k;
      tab.setAttribute('aria-pressed', String(k === page));
      tabs.append(tab);
    }
    body.append(tabs);
    if (page === 'honors') return prizes(body, focusKey);
    const kept = page === 'kept',
      rows = kept ? journal.kept : journal.album;
    body.append(
      make(
        'p',
        'fine',
        kept
          ? '最近の24回を過ぎても、ここに登録した ' + keepLimit + ' 枚までをこのブラウザに残せます。'
          : 'このブラウザの直近24回です。残したいカードを開いて「お気に入りに残す」を押そう。',
      ),
    );
    if (!rows.length) {
      const empty = make('div', 'empty');
      empty.append(
        iconElement(kept ? 'heart' : 'album'),
        make('h3', '', kept ? '大切なカードを選ぼう' : '最初の1枚を作ろう'),
        make(
          'p',
          '',
          kept ? '「最近」からカードを開いて登録できます。' : '就職スロットを引くと、人生カードがここに届きます。',
        ),
      );
      body.append(empty);
      return;
    }
    numbers(body, [
      [kept ? 'お気に入り' : '収録', kept ? rows.length + ' / ' + keepLimit : rows.length + '回'],
      ['自己ベスト', stateScore(journal.honors.best)],
      ['職業図鑑', journal.count + '/100'],
    ]);
    for (const row of rows) {
      body.append(
        shelfButton(row, () => {
          album(page, focusKey);
          const updated = kept ? journal.kept : journal.album;
          const i = updated.findIndex((x) => x.key === row.key);
          if (i >= 0) body.querySelectorAll('.albumRow')[i]?.focus({ preventScroll: true });
        }),
      );
    }
  }
  function stateScore(row) {
    return total(row?.stats || []);
  }
  function showCard(row, back = () => album()) {
    const body = dialog('人生カード', 'cardView');
    const canvas = make('canvas'),
      status = make('small'),
      actions = make('div', 'pair');
    status.setAttribute('role', 'status');
    card(canvas, row);
    const marked = () => journal.kept.some((x) => x.key === row.key);
    const save = make('button', 'rememberCard');
    let confirm = false;
    function refresh() {
      save.setAttribute('aria-pressed', String(marked()));
      save.replaceChildren(
        iconElement('heart'),
        !marked() ? 'お気に入りに残す' : confirm ? 'もう一度押して外す' : 'お気に入りに登録済み',
      );
    }
    refresh();
    save.onclick = () => {
      const removing = marked();
      if (removing && !confirm) {
        confirm = true;
        refresh();
        const safe = journal.album.some((x) => x.key === row.key) || journal.honors.best?.key === row.key;
        status.textContent = safe
          ? 'お気に入りから外しますか？'
          : '最近の24回にはありません。外すとこのカードは残りません。';
        return;
      }
      const result = journal.keep(row, !removing);
      status.textContent = {
        saved: '登録しました。最近の24回を過ぎてもこのブラウザで見られます。',
        removed: 'お気に入りから外しました。',
        failed: '端末への保存に失敗しました。画像を保存してください。',
        limit: 'お気に入りは' + keepLimit + '枚までです。別のカードを外すと登録できます。',
        invalid: 'このカードは登録できません。',
        unchanged: '登録状況を更新しました。',
      }[result];
      confirm = false;
      refresh();
    };
    actions.append(
      btn('secondary', '人生の記録', 'history', () => history(row.log, () => showCard(row, back))),
      btn('secondary', '画像を保存', 'save', () => download(row, status)),
    );
    body.append(
      canvas,
      btn('secondary', '人生リプレイ', 'watch', () => watch(row, () => showCard(row, back))),
      ...(!viewer && other && canCompare(row)
        ? [btn('secondary otherLife', 'もしもの人生', 'sign', () => other.open(row, () => showCard(row, back)))]
        : []),
      ...(viewer ? [] : [save]),
      status,
      actions,
      btn('quiet', '一覧に戻る', null, back),
    );
  }
  function prospects() {
    const items = jobChances(pool());
    const countOf = (rows) => rows.reduce((sum, item) => sum + item.count, 0);
    const { unseen, slots } = totals(items, journal.book);
    const body = dialog('就職スロットの確率', 'prospects');
    numbers(body, [
      ['今回の候補', items.length + ' 種類'],
      ['未発見', unseen + ' 種類'],
      ['未発見を引く確率', pct(slots)],
    ]);
    body.append(
      make('p', 'fine', '進路、能力、大会の勝利数を反映した今回の抽選確率です。番号を押すと条件を確認できます。'),
    );
    if (viewer) body.append(make('p', 'fine', '演出ビューアでは、選択した演出の結果を優先します。'));
    const showEntry = (job) => {
      const y = body.scrollTop;
      entry(
        job,
        () => {
          prospects();
          body.scrollTop = y;
          body.querySelector('[data-job="' + job.id + '"]')?.focus({ preventScroll: true });
        },
        true,
      );
    };
    const pin = journal.pin;
    if (pin) {
      const chance = items.find(({ job }) => job.id === pin.id);
      const aim = btn(
        'goalOffer',
        '目標　No.' + number(pin.id) + '　' + (chance ? pct(chance.count) : '今回は候補外'),
        'target',
        () => showEntry(pin),
      );
      aim.dataset.job = pin.id;
      body.append(aim);
    }
    for (const tier of RARITIES) {
      const order = items.filter((x) => x.job.rarity === tier);
      if (!order.length) continue;
      const head = make('h3');
      head.style.color = RC[RARITIES.indexOf(tier)];
      head.append(tier, make('small', '', order.length + ' 種類'), make('b', '', pct(countOf(order))));
      body.append(head);
      for (const { job, count } of order) {
        const item = make('button', 'jobOffer');
        item.dataset.job = job.id;
        item.append(
          make('small', '', 'No.' + number(job.id)),
          make('span', '', journal.book[job.id] ? job.name : '未発見'),
          make('b', '', pct(count)),
          iconElement('next'),
        );
        item.onclick = () => showEntry(job);
        body.append(item);
      }
    }
    body.append(btn('secondary', '能力別の抽選確率', 'info', odds));
  }
  function odds(focus) {
    const info = power();
    const body = dialog(info?.choices ? '進路を比べる' : '抽選のしくみ', 'odds');
    if (!viewer) eventOdds(body, make, event(), stats());
    const head = make('div', 'probRow heading');
    head.append(make('b', '', '上昇値'), make('b', '', '通常'), make('b', '', 'FEVER'));
    const tableEl = make('div', 'probabilities'),
      sum = info ? null : make('div', 'totalChance');
    function rows(base, hot) {
      const pct = (n) => (n / 10).toFixed(1) + '%';
      if (sum)
        sum.textContent = '金・虹の合計　通常 ' + pct(total(base.slice(9))) + '　FEVER ' + pct(total(hot.slice(9)));
      tableEl.replaceChildren(
        ...base.map((v, i) => {
          const r = make('div', 'probRow'),
            b = make('b', '', '+' + (i + 1));
          b.style.color = i >= 14 ? '#f8bafb' : i >= 9 ? '#ffdf78' : '#fff';
          r.append(b, make('span', '', pct(v)), make('span', '', pct(hot[i])));
          return r;
        }),
      );
    }
    if (info) {
      powerPanel(body, make, info, table, rows, focus, selectFilter);
      body.append(
        make(
          'p',
          'fine',
          '金は +10〜14、虹は +15〜20。白線は強化前の割合。フリーズ時は必ず +10 以上。進路は次の分岐まで有効で、報酬の残り回数は今回を含みます。報酬同士が重なっても効果は1段階です。',
        ),
      );
    } else {
      const pick = selectFilter(
        [['', '強化なし（基本）'], ...labels.map((s, i) => [String(i), s + '（現在）'])],
        '能力別の確率',
        '',
      );
      body.append(
        make(
          'p',
          'fine',
          '各リールの数値を、通常時と FEVER 時で比較できます。フリーズ時はそれぞれの +10 以上から抽選します。',
        ),
        pick,
        sum,
      );
      pick.onchange = () => {
        const choice = pick.value;
        rows(choice === '' ? weights : table(false, +choice), choice === '' ? feverWeights : table(true, +choice));
      };
      pick.onchange();
    }
    body.append(head, tableEl, btn('secondary', '進路とボーナスについて', 'info', rules));
  }
  function rules() {
    const body = dialog('遊び方と抽選ルール', 'rules');
    for (const [heading, text] of [
      [
        '12回の成長',
        '「回す」を押すか、赤いレバーを下に引こう。スペースキーでも操作できます。リールの絵柄は能力、中央の数字は今回の上昇値。下の数字は累計で、細いゲージは次のランクまでの進み具合です。',
      ],
      [
        'あなたのテンポで',
        'リールは自動で止まります。回転中になぞると、指が通った順に星がつながります。PCでは上段が 1・2・3、下段が 4・5・6。「止める」で1つずつ、S キーか「一括停止」で残りを止められます。抽選は回し始めに行い、止め方で結果は変わりません。「標準」を押すと高速、じっくりの順に切り替わります。',
      ],
      [
        'FEVER とフリーズ',
        '上段は1文字ずつ45%で点灯。5文字そろうとその回から FEVER へ。継続は毎回75%。全体の0.5%でフリーズが発生し、6つすべてが +10 以上に。金は +10〜14、虹は +15〜20 です。',
      ],
      [
        '進路とイベント',
        '次の分岐まで、選んだ能力は大きな数が出やすくなります。大会では表示された割合の能力に +1〜20 を抽選。金色のランプが突破できる出目です。突破すると次の最大3回、対象の能力の抽選が強化されます。進路の強化は大会・合格の報酬と重なります。進路の「比べる」では、抽選の強化を選択前に見比べられます。リールの矢印が2段なら両方が有効。小さな光の数は今回を含む報酬の残り回数です。「確率」か回す前のリールを押すと詳しく確認できます。',
      ],
      [
        '試験',
        '科目ごとに関連する能力と運、当日の出来で100点まで得点。合計が志望校の合格点以上なら進学して、次の3回は知力と運が強化されます。不合格でも別の進路で人生が続きます。',
      ],
      [
        '自信ブースト',
        '発動率は8%＋ここまでの運の平均値×0.35%（上限15%）。発動時の内訳は青75%、金22%、虹3%。全科目がそれぞれ +4、+8、+12点、ばらつきは0.85、0.65、0.45倍。上限は各100点です。',
      ],
      [
        '最後の就職スロット',
        '進路と能力から候補が決まります。得意な能力や大会の勝利数が職業ごとの抽選に影響します。100種類すべての条件を図鑑で確認できます。',
      ],
      [
        '人生カードと曲',
        '画面の上に並ぶ12個の光と、カードの光は、その年にいちばん伸びた能力の色。成長の順番でエンディング曲が変わります。カードをタップすると、同じ曲でもう一度人生をたどれます。',
      ],
      [
        'もしもの人生',
        '就職後に進路や志望校を選び直して、2つの人生を比べられます。本編と同じ抽選値で、成長、合否、勝敗、就職を再計算。未経験の試験や大会の抽選値は、本編の就職先が決まった時に一度だけ用意します。選べる道が同じなら、その後の選択は引き継ぎます。新しい分岐が出たときは選んでください。',
      ],
      [
        '違いを見つける',
        '金色の印は能力の伸び、進路、試験や大会の結果が変わった年齢です。印を押すと、そこまでの能力を比べられます。比較は何度でもでき、図鑑、自己ベスト、メダルには影響しません。抽選値が残っているカードはアルバムからも体験できます。',
      ],
      [
        '記録と保存',
        '途中の人生、職業図鑑、最近の24回はこのブラウザだけに保存されます。サイトデータを削除すると記録は消えます。',
      ],
      [
        'このゲームについて',
        '学校名や一部の進路、指標、レア度や確率は架空です。現実の人や職業の価値を評価するものではありません。換金や景品はありません。',
      ],
    ])
      body.append(make('h3', '', heading), make('p', '', text));
    if (phase() !== 'intro') body.append(btn('secondary', '能力別の抽選確率', 'info', odds));
  }
  return { entry, book, album, history, rules, odds, prospects, share, download };
}
