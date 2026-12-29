import { duration, honours, levels } from './archive.js';

const $ = selector => document.querySelector(selector);
function node(tag, text) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  return el;
}
function row(...values) {
  const tr = node('tr');
  for (const value of values) tr.append(node('td', value));
  return tr;
}
function detail(label, text, best = false) {
  const dd = node('dd', text);
  if (best) dd.className = 'record';
  $('#report').append(node('dt', label), dd);
}

function history(book, shared) {
  const times = $('#bestList'), notes = $('#notes'), awards = $('#honours');
  times.replaceChildren();
  for (const level of levels) {
    const info = book.stats[level];
    times.append(row(level.toUpperCase(), info.attempts, info.wins, duration(info.times[0])));
  }
  notes.replaceChildren();
  if (book.notes.length === 0) notes.append(node('p', 'まだ手記を見つけていない。'));
  for (const note of book.notes) {
    const details = node('details');
    details.append(node('summary', note.label), node('p', note.text));
    notes.append(details);
  }
  awards.replaceChildren();
  function credit(label, requirement, achieved) {
    const line = node('div'), medal = node('b');
    const icon = document.createElementNS('http://www.w3.org/2000/svg','svg');
    const rose = document.createElementNS(icon.namespaceURI, 'use');
    rose.setAttribute('href', '#i-rose');
    icon.setAttribute('aria-hidden', 'true');
    icon.append(rose);
    line.classList.toggle('earned', achieved);
    medal.setAttribute('aria-label', label + (achieved ? '　獲得済み' : '　未獲得'));
    medal.append(icon, label);
    line.append(medal, node('span', requirement));
    awards.append(line);
  }
  for (const [key, label, requirement] of honours) credit(label, requirement, book.awards.includes(key));
  if (shared?.length) {
    const count = shared.filter(a => a.earned).length;
    const heading = node('h3', 'Asobiroom　' + count + ' / ' + shared.length);
    heading.className = 'portalAwards';
    awards.append(heading);
    for (const a of shared) credit(a.title, a.desc + '　' + a.xp + ' XP', a.earned);
  }
}

function outcome(book, s, xp) {
  const win = s.outcome === 'escape';
  const badge = book.finish(s);
  const level = s.level.toUpperCase(), time = duration(s.time);
  const records = s.sites.filter(site => site.type === 'record').length;
  const found = s.records.size + ' / ' + records;
  $('#end').classList.toggle('loss', !win);
  $('#endTag').textContent = win ? 'ESCAPED' : 'GAME OVER';
  $('#result').textContent = win ? '聖堂を脱出' : '石像に捕まった';
  $('#epilogue').textContent = win ? '闇の先に、もうひとつの門がある。'
    : s.touched ? '止まった石像にも、触れてはならない。' : '静寂が戻った。';
  $('#report').replaceChildren();
  detail(win ? 'クリアタイム' : '生存時間', time);
  if (win) detail(badge.improved ? '自己ベスト更新' : '自己ベスト', duration(badge.best), badge.improved);
  detail('封印の欠片', s.found + ' / 5');
  detail('手記', found);
  detail('探索率', s.exploration + ' %');
  detail('難易度', level);
  $('#awarded').replaceChildren(...badge.gained.map(name => node('span',name)));
  if (xp) $('#awarded').append(node('span','Asobiroom　+' + xp + ' XP'));
  $('#retry').textContent = win ? '再挑戦' : 'リトライ';
  $('#shared').textContent = '';
  $('#end .rankingLink').hidden = !win;
  $('#share').hidden = !win;
  $('#trail').hidden = $('#nextLevel').hidden = win;
  $('#end').scrollTop = 0;
  return win ? ['隔離区画11｜沈黙の聖堂', level + '　' + time + ' で脱出', '手記 ' + found + '　探索率 ' + s.exploration + '%'].join('\n') : '';
}

export function ledger({ book, ranks, achievements, signal, open }) {
  const board = $('#ranking'), status = $('#boardStatus'), rows = $('#boardRows');
  const select = $('#boardLevel'), refresh = $('#refreshBoard');
  const period = $('#boardPeriod'), summary = $('#devSummary');
  let generation = 0, shareText = '';
  async function load() {
    const level = select.value, request = ++generation;
    status.textContent = '読み込み中';
    refresh.hidden = true;
    summary.hidden = true;
    rows.replaceChildren();
    if (ranks) {
      try {
        const boardData = await ranks(level, period.value);
        const results = Array.isArray(boardData) ? boardData : boardData?.results;
        if (request !== generation || signal.aborted || !board.open) return;
        if (!Array.isArray(results)) throw new Error('Missing times');
        const valid = results.filter(item => Number.isFinite(item?.seconds) && item.seconds > 0);
        if (results.length && !valid.length) throw new Error('Invalid times');
        valid.sort((a, b) => a.seconds - b.seconds);
        const m = boardData?.metrics;
        if (Number.isInteger(m?.starts) && Number.isInteger(m?.clears)) {
          summary.textContent = '挑戦 ' + m.starts + ' 回　脱出 ' + m.clears + ' 回' +
            (m.starts ? '　成功率 ' + Math.round(100 * m.clears / m.starts) + '%' : '');
          summary.hidden = false;
        }
        status.textContent = boardData?.failed ? '直近の記録を送信できませんでした。' :
          valid.length ? 'DEV版　脱出タイム' : 'この期間の脱出記録はありません。';
        for (const [index, result] of valid.slice(0, 20).entries()) {
          const name = typeof result.name === 'string' ? result.name.slice(0, 60) : '―';
          rows.append(row(result.rank || index + 1, name, duration(result.seconds)));
        }
        return;
      } catch {
        if (request !== generation || signal.aborted || !board.open) return;
        refresh.hidden = false;
      }
    }
    const times = book.stats[level].times;
    const prefix = ranks ? '受信できません。' : '';
    status.textContent = prefix + (times.length ? 'この端末の記録' : 'この端末にはまだ記録がありません。');
    for (const [index, t] of times.entries()) rows.append(row(index + 1, duration(t)));
  }
  for (const button of document.querySelectorAll('.rankingLink')) {
    button.addEventListener('click', () => {
      select.value = book.prefs.level;
      open(board);
      load();
    }, {signal});
  }
  refresh.addEventListener('click', load, {signal});
  select.addEventListener('change', load, {signal});
  period.addEventListener('change', load, {signal});
  board.addEventListener('close', () => { if (!board.open) generation++; }, {signal});

  $('#records').addEventListener('click', () => {
    history(book, achievements?.list());
    open($('#archive'));
  }, {signal});
  $('#share').addEventListener('click', async () => {
    // Do not pass URLs, profile data or the random seed to a share target.
    const text = shareText, message = $('#shared');
    if (!text) return;
    if (navigator.share) {
      try {
        await navigator.share({text});
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    if (text !== shareText || signal.aborted) return;
    try {
      await navigator.clipboard.writeText(text);
      if (text === shareText) message.textContent = '結果をコピーしました。';
    } catch {
      if (text === shareText) message.textContent = '選択してコピーしてください。\n' + text;
    }
    if (text === shareText) message.scrollIntoView({block:'nearest',behavior:book.prefs.reduce ? 'instant' : 'smooth'});
  }, {signal});

  return {
    finish(s) { shareText = outcome(book, s, achievements?.gained()); },
    clear() { shareText = ''; },
  };
}
