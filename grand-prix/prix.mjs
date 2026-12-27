import { create, events, drawCourse, key, nameOK, standings, advance, record, restore } from './rules.mjs';
import { pastGames, archiveKey, archive } from './archive.mjs';
import { dartHighlights } from './replay.mjs';
import { prepare } from './race.mjs';
import { challenge, dailyKey, addDaily, restoreDaily } from './daily.mjs';

const $ = id => document.getElementById(id);
const node = (tag,text,cls) => {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
const button = (title, action, cls = '') => {
  const el = node('button',title,cls);
  el.onclick = action;
  return el;
};
const cover = id => {
  const img = node('img');
  img.alt = events[id].title;
  img.src = '../thumbs/' + id + '-tile.webp';
  return img;
};
const display = (id,score) => score === null ? '記録なし' : events[id].format(score);
const brief = (s) => s.round < s.course.length ? '第' + (s.round + 1) + '種目' : '決着戦';
const member = (s,p) => s.team ? 'AB'[p.group] + ' ・ ' + p.name : p.name;
const highlights = dartHighlights();
let clearPictures;
let state, race, blocked = false, backup = null, fatal = false;
let daily = false, activeId;
let dailyPreferences = {};
const warning = text => {
  $('warning').textContent = text;
  $('warning').hidden = !text;
};

function read() {
  try { return localStorage.getItem(key); }
  catch { blocked = true; return null; }
}
function save(next) {
  if (!next.turns.length) highlights.reset();
  const previous = state;
  state = next;
  if (blocked || fatal) return;
  if (read() !== backup || blocked) {
    blocked = true;
    warning('別のタブで大会が進んだため、このタブでは自動保存を停止しました。');
    return;
  }
  if (previous && next.turns.length===0 && standings(previous).decided) {
    try { localStorage.setItem(archiveKey,archive(localStorage.getItem(archiveKey),previous)); }
    catch {
      blocked = true;
      warning('過去の大会を保護するため、新しい大会はこの画面内だけで進行します。');
      return;
    }
  }
  const text = JSON.stringify(state);
  try {
    localStorage.setItem(key, text);
    backup = text;
  } catch {
    blocked = true;
    warning('この端末に保存できません。ページを閉じると続きから遊べません。');
  }
}
backup = read();
if (backup !== null) {
  try { state = restore(backup); }
  catch {
    fatal = true;
    warning('以前の大会を復元できません。元データを保護するため、新しい大会はこの画面内だけで進行します。');
  }
}
if (blocked) warning('この端末では自動保存できません。大会終了までこの画面を閉じずに遊んでください。');

function closeRace() {
  race?.dispose();
  race = null;
  $('stage').hidden = true;
  $('stage').style.visibility = '';
  $('stage').inert = false;
  $('interrupt').disabled = false;
  $('interrupt').textContent = '中断';
  $('interrupt').onclick = interrupt;
  document.querySelector('main').inert = false;
  document.querySelector('.top').inert = false;
}
function showArchive() {
  $('archives')?.remove();
  let games;
  try { games = pastGames(localStorage.getItem(archiveKey)); }
  catch { if (!blocked && !fatal) warning('大会履歴を読み込めません。元の履歴は保持しています。'); return; }
  if (!games.length) return;
  const list = node('details');
  list.id = 'archives';
  list.append(node('summary','前の大会の結果 ・ '+games.length+'件'),node('p','この端末に名前を伏せて保存した直近10件です。新しい順に表示します。'));
  for (const game of games) {
    const panel = node('details');
    const info = standings(game);
    panel.append(node('summary',game.names.length+'人 ・ '+game.course.map(id=>events[id].title).join(' → ')),
      standingsTable(info,game));
    for (const race of info.races) {
      panel.append(node('h3',(race.sprint?'決着戦 ・ ':'')+events[race.id].title),raceTable(race,true,game));
    }
    list.append(panel);
  }
  $('resume').append(list);
}
function setup() {
  clearPictures?.();
  clearPictures = null;
  closeRace();
  daily = false;
  document.querySelector('.top span').textContent = 'LOCAL　/　2–4 PLAYERS';
  document.querySelector('.banner p').textContent = '1台を交代で遊んで、総合優勝を目指そう。';
  $('daily').hidden = true;
  $('dailyLink').hidden = false;
  $('meet').hidden = true;
  $('setup').hidden = false;
  $('resume').hidden = !state;
  if (state) showArchive();
  if (state) {
    const done = standings(state).decided;
    $('restore').textContent = done ? '最終結果を見る' : '続きを遊ぶ';
    $('summary').textContent = state.names.length + '人 ・ ' + (done ? '終了' : brief(state)) + ' ・ ' + state.turns.length + '人分の記録';
  }
  window.scrollTo(0,0);
}
function seats() {
  const team = $('mode').value === 'team';
  const count = team ? 4 : Number($('mode').value);
  for (let i = 0; i < 4; i++) {
    const label = $('names').children[i];
    label.firstChild.textContent = (team ? 'AB'[i % 2] : 'P') + (i + 1);
    label.hidden = label.lastChild.disabled = i >= count;
  }
}
for (let i = 0; i < 4; i++) {
  const label = node('label','','seat'), input = node('input');
  input.placeholder = 'プレイヤー' + (i + 1);
  input.maxLength = 16;
  input.autocomplete = 'off';
  input.oninput = () => {
    for (const field of $('names').querySelectorAll('input')) field.setCustomValidity('');
  };
  label.append(node('span'),input);
  $('names').append(label);
}
function choices() {
  const auto = $('selection').value === 'random';
  const pool = Object.keys(events).filter(id => $('luck').checked || !events[id].luck);
  const last = [...$('picks').querySelectorAll('select')].map(el => el.value);
  $('pool').replaceChildren(...pool.map(cover));
  $('picks').replaceChildren();
  $('pool').hidden = !auto;
  $('picks').hidden = auto;
  $('create').textContent = auto ? '種目を抽選して開幕' : 'この種目で開幕';
  if (auto) return;
  for (let i = 0; i < Number($('length').value); i++) {
    const label = node('label','','pick'), select = node('select');
    pool.forEach(id => select.add(new Option(events[id].title,id)));
    select.value = pool.includes(last[i]) ? last[i] : pool[i % pool.length];
    label.append(node('span','0' + (i + 1)),select);
    $('picks').append(label);
  }
}
$('mode').onchange = seats;
for (const id of ['length','selection','luck']) $(id).onchange = choices;
$('setup').onsubmit = e => {
  e.preventDefault();
  const names = [];
  for (const input of $('names').querySelectorAll('input:enabled')) {
    const value = input.value.trim().normalize('NFKC') || input.placeholder;
    if (!nameOK(value) || names.includes(value)) {
      input.setCustomValidity('ほかの人と違う名前を16文字以内で入力してください。記号の一部は使えません。');
      input.reportValidity();
      return;
    }
    names.push(value);
  }
  const course = $('selection').value === 'random'
    ? drawCourse(Number($('length').value),$('luck').checked)
    : [...$('picks').querySelectorAll('select')].map(el => el.value);
  if (!course.some(id => id !== course[0])) {
    const selector = $('picks').querySelector('select');
    selector.setCustomValidity('異なるゲームを2つ以上選んでください。');
    selector.reportValidity();
    $('picks').onchange = () => selector.setCustomValidity('');
    return;
  }
  if (state && !confirm('この端末の前回の大会を新しい大会に置き換えますか？')) return;
  if (!blocked && !fatal) warning('');
  save(create(names,$('mode').value === 'team',course,crypto.getRandomValues(new Uint32Array(1))[0]));
  render();
};
$('back').onclick = setup;
$('restore').onclick = () => render();

function interrupt() {
  if (!race) return;
  if (daily) return showDaily('中断しました。もう一度挑戦できます。');
  render('手番を中断しました。もう一度スタートできます。');
}
function leave(retired) {
  const {next} = standings(state);
  if (!next) return;
  const question = retired ? '以降の種目も棄権します。' : 'この種目のみ0点になります。';
  if (!confirm(next.name + ' さんは' + question + 'よろしいですか？')) return;
  save(record(state,next.i,null,retired));
  render();
}

function handoff(target, info) {
  const { id, next, sprint } = info;
  const panel = node('section','','brief'), copy = node('div');
  copy.append(
    node('span', brief(state) + '　/　' + events[id].mode, 'tag'),
    node('h2', member(state,next) + ' さんの番'),
    node('h3', events[id].title),
    node('p', events[id].rules)
  );
  if (sprint) copy.append(node('p','同点の首位で優勝決定戦。再び同点なら同時優勝です。'));
  panel.append(cover(id),copy);
  const row = node('div','','row'), start = button('準備中…',null,'primary');
  start.id = 'start';
  start.disabled = true;
  row.append(start,button('パス',() => leave(false)),button('大会を棄権',() => leave(true),'subtle'));
  target.append(panel,row);

  launch(id,next.name,(state.seed + Math.imul(state.round, 2654435761)) >>> 0, start,
    (score,_moves,clips) => {
      save(record(state,next.i,score));
      if (id==='darts') highlights.remember(clips,state.round+1,next.i+1);
    }, () => render());
}

function launch(id, name, seed, start, finish, show, options = {}) {
  activeId = id;
  // Preload behind the handoff screen so the user's Start gesture unlocks
  // Web Audio. The iframe is removed at the end of every single turn.
  $('stage').hidden = false;
  $('stage').style.visibility = 'hidden';
  $('stage').inert = true;
  $('running').textContent = name + ' ・ ' + (id==='darts' ? 'ダーツ3投' : events[id].title);
  const initial = state;
  const attempt = prepare($('track'), id, seed, (score,moves,clips) => {
    if (initial !== state || race !== attempt) return;
    finish(score,moves,clips);
    // Let the last shot or the actual prize remain visible briefly. The
    // confirmed score is already safe if the player reloads or skips.
    $('running').textContent = name + ' ・ ' + display(id,score);
    $('interrupt').textContent = '結果へ';
    $('interrupt').onclick = show;
    const duration = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : events[id].luck ? 1800 : 550;
    setTimeout(() => { if (race === attempt) show(); },duration);
  },() => {
    if (race !== attempt) return;
    closeRace();
    start.disabled = false;
    start.textContent = '読み込みを再試行';
    start.onclick = show;
    warning('種目を読み込めませんでした。通信状態を確認してもう一度お試しください。');
  },daily);
  race = attempt;
  attempt.ready.then(begin => {
    if (race !== attempt || !begin) return;
    start.disabled = false;
    start.textContent = options.label || (events[id].luck ? 'ポチ袋を開く' : 'スタート');
    start.onclick = () => {
      if (initial !== state || race !== attempt) return;
      if (options.before && !options.before(attempt)) return;
      start.disabled = true;
      document.querySelector('main').inert = true;
      document.querySelector('.top').inert = true;
      $('stage').style.visibility = '';
      $('stage').inert = false;
      begin();
    };
  });
}

function raceTable({id, results}, completed = true, game = state) {
  const list = node('div');
  for (const {player,rank,score,points,retired} of results) {
    const row = node('div','','score');
    row.append(node('b',rank ? rank + '位' : '—'), node('strong',member(game,player)),
      node('span',retired ? '棄権' : display(id,score)));
    if (completed) row.append(node('b','+' + points + 'pt'));
    list.append(row);
  }
  return list;
}
function standingsTable(info, game = state) {
  const list = node('section');
  list.append(node('h3',info.decided ? '最終順位' : '総合順位'));
  for (const group of info.table) {
    const row = node('div','','score');
    const names = info.players.filter(p => p.group === group.i).map(p => p.name).join(' / ');
    const name = node('strong',group.name);
    if (game.team) name.append(node('small', names));
    row.append(node('b',group.out ? '棄権' : group.rank + '位'),name,node('b',group.total + ' pt'));
    list.append(row);
  }
  return list;
}

function ceremony(target, info) {
  const winners = info.table.filter(g => g.rank === 1);
  const podium = node('section','','podium');
  podium.append(node('span','ASOBI GRAND PRIX　/　FINAL','tag'),
    node('h2', winners.length ? winners.map(g => g.name).join(' ・ ') + (winners.length > 1 ? ' 同時優勝！' : ' 優勝！') : '全員棄権で終了'));
  const actions = node('div','','row');
  const text = ['ASOBI GRAND PRIX',...info.table.map(g =>
    (g.out ? '棄権' : g.rank + '位') + '　' + (state.team ? g.name : 'P' + (g.i + 1)) + '　' + g.total + 'pt'
  ),...info.races.map((r,i) => (r.sprint ? '決着戦' : i + 1 + '.') + ' ' + events[r.id].title)].join('\n');
  const share = node('details');
  const preview = node('pre',text);
  preview.id = 'shareText';
  share.append(node('summary','名前を伏せて結果を共有'),preview);
  actions.append(button('結果をコピー',async e => {
    const control = e.currentTarget;
    try { await navigator.clipboard.writeText(text); control.textContent = 'コピーしました'; }
    catch { control.textContent = '上の結果を選択してコピーしてください'; }
  }));
  if (navigator.share) actions.append(button('共有する',async () => {
    try { await navigator.share({text}); }
    catch (error) { if (error.name !== 'AbortError') warning('共有できません。結果をコピーしてお使いください。'); }
  },'primary'));
  share.append(actions);
  target.append(podium,standingsTable(info));
  const again = button('同じメンバー・種目で再戦',() => {
    const next = create(state.names,state.team,state.course,crypto.getRandomValues(new Uint32Array(1))[0]);
    clearPictures?.();
    clearPictures = null;
    save(next);
    render();
  },'primary');
  again.id = 'rematch';
  const row = node('div','','row');
  row.append(again);
  target.append(row,node('small','再戦すると、前の結果は名前を伏せてこの端末の大会履歴に残ります。'));
  const slot = node('div');
  target.append(slot,share);
  import('./share.mjs').then(({mountPictures}) => {
    if (slot.isConnected && !$('meet').hidden) clearPictures = mountPictures(slot,info);
  }).catch(() => {
    slot.textContent = '画像共有を読み込めません。結果の文章をコピーできます。';
  });
}
function render(message = '') {
  closeRace();
  const info = standings(state), target = $('content');
  $('dailyLink').hidden = $('resume').hidden = $('setup').hidden = true;
  $('meet').hidden = false;
  target.replaceChildren();
  if (message) target.append(node('p',message));
  if (!blocked && !fatal) warning('');
  if (!info.decided) {
    const route = node('ol');
    route.id = 'route';
    const lineup = info.sprint ? [...state.course,'gunman'] : state.course;
    lineup.forEach((id,i) => {
      const li = node('li',(i === state.course.length ? '決着戦' : '0' + (i + 1)) + ' ' + events[id].title);
      if (i === state.round) li.setAttribute('aria-current','step');
      route.append(li);
    });
    target.append(route);
    route.scrollLeft = route.querySelector('[aria-current]').offsetLeft - route.offsetLeft;
  }
  if (info.next) {
    handoff(target,info);
    if (info.results.length) target.append(node('h3','この種目の記録'),raceTable(info,false));
    if (info.races.length) target.append(standingsTable(info));
  } else if (info.decided) {
    ceremony(target,info);
  } else {
    const next = state.round + 1;
    const buttonText = next >= state.course.length ? '決着戦へ' : '次の種目へ ・ ' + events[state.course[next]].title;
    const row = node('div','','row');
    row.append(button(buttonText,() => {
      save(advance(state));
      render();
    },'primary'));
    target.append(node('h2',brief(state) + ' ・ ' + events[info.id].title),raceTable(info),
      standingsTable(info),row);
  }
  highlights.append(target);
  for (const [i,r] of info.races.entries()) {
    if (!info.decided && !info.next && i === state.round) continue;
    const details = node('details');
    details.append(node('summary',(r.sprint ? '決着戦' : '第' + (i + 1) + '種目') + ' ・ ' + events[r.id].title),raceTable(r));
    if (r.sprint) details.append(node('small','決着戦の得点は総合点には加えません。'));
    if (info.decided && i === state.round) details.open = true;
    target.append(details);
  }
  target.focus({preventScroll:true});
  window.scrollTo(0,0);
}
document.addEventListener('visibilitychange',() => {
  if (document.hidden && race && !$('stage').inert) {
    if (activeId === 'gunman' || activeId === 'new-year-jump') interrupt();
  }
});



function showDaily(message = '',automatic) {
  closeRace();
  daily = true;
  document.querySelector('.top span').textContent = 'DAILY　/　SOLO';
  document.querySelector('.banner p').textContent = 'みんなと同じ条件で、今日の1種目に挑戦。';
  $('setup').hidden = $('dailyLink').hidden = $('resume').hidden = true;
  $('daily').hidden = false;
  const target = $('dailyContent');
  const {day,id,seed} = challenge();
  const event = events[id];
  if (dailyPreferences.day !== day) dailyPreferences = {day,training:false,envelope:'0'};
  const details = node('div','','brief');
  const copy = node('div');
  copy.append(node('span',day + ' ・ 日本時間 0時更新','tag'),node('h2','デイリー大会'),
    node('h3',event.title + ' ・ ' + event.mode),node('p',event.rules));
  details.append(cover(id),copy);
  target.replaceChildren(details);
  let records;
  try { records = restoreDaily(localStorage.getItem(dailyKey)); }
  catch { warning('大会履歴の読み込みに失敗しました。保存内容の保護のため練習のみ利用できます。'); }
  const today = records?.find(row => row.day === day);
  if (message) {
    const result = node('p',message,'tag');
    result.role = 'status';
    target.append(result);
  }
  if (today) target.append(node('p',day + '　参加バッジ獲得','medal'));
  const practice = node('label','','tick'), toggle = node('input');
  toggle.type = 'checkbox';
  toggle.disabled = !records;
  toggle.checked = !records || dailyPreferences.training;
  toggle.id = 'practice';
  practice.append(toggle,'練習する（記録・バッジなし）');
  const pocket = node('select');
  if (event.luck) {
    const label = node('label','今日のポチ袋を選ぶ。中身は全員共通です。');
    ['梅','竹','松'].forEach((s,i) => pocket.add(new Option(s,i)));
    pocket.value = dailyPreferences.envelope;
    pocket.onchange = () => { dailyPreferences.envelope = pocket.value; };
    label.append(pocket);
    target.append(label);
  }
  const row = node('div','','row'), start = button('準備中…',null,'primary');
  start.id = 'startDaily';
  start.disabled = true;
  row.append(start);
  target.append(practice,row,node('small','何度でも再挑戦できます。この端末の記録のみ、直近90大会を保存します。'));
  if (today?.scores.length) {
    target.append(node('h3','本日の記録 TOP 5 ・ この端末'));
    today.scores.forEach(n => target.append(node('p',(today.scores.indexOf(n)+1) + '位　' + display(id,n))));
  }
  const history = node('details');
  history.append(node('summary','大会履歴と参加バッジ'));
  if (!records?.length) history.append(node('p','参加記録はまだありません。'));
  for (const item of records ?? []) {
    const badge = node('p',item.day + ' ・ ' + events[item.id].title,'medal');
    badge.append(node('small',item.scores.length ? display(item.id,item.scores[0]) : '参加済み'));
    history.append(badge);
  }
  target.append(history);
  let started, result = '', training, board, submission;
  const label = () => toggle.checked ? '練習スタート' : board?.label || '記録に挑戦';
  if (records && document.querySelector('meta[name="asobi-daily"][content="v1"]')) {
    const slot = node('section');
    history.before(slot);
    import('./daily-board.mjs').then(({mountBoard}) => {
      if (!slot.isConnected) return;
      const update = busy => {
        if (busy) start.setAttribute('aria-disabled','true');
        else start.removeAttribute('aria-disabled');
        if (!start.disabled) start.textContent = busy ? '通信中…' : label();
      };
      board = mountBoard({slot,day,id,seed,practice:toggle,pocket,update,automatic,start});
    }).catch(() => { slot.textContent = 'オンライン順位は利用できません。端末内で遊べます。'; });
  }
  toggle.onchange = () => {
    dailyPreferences.training = toggle.checked;
    if (!start.disabled) start.textContent = label();
  };
  launch(id,'デイリー大会',seed,start,(score,moves) => {
    result = (training ? '練習' : '大会結果') + ' ・ ' + display(id,score);
    if (!training) {
      submission = board?.finish(score,moves);
      try {
        const updated = addDaily(restoreDaily(localStorage.getItem(dailyKey)), started, score);
        localStorage.setItem(dailyKey, JSON.stringify({version:1,records:updated}));
      } catch { result += '（保存できませんでした）'; }
    }
  },() => showDaily(result,submission),{
    get label() { return label(); },
    before(attempt) {
      if (board && !board.ready()) return false;
      started = Date.now();
      if (day !== challenge(started).day) {
        showDaily('日付が変わり、新しい大会になりました。');
        return false;
      }
      training = toggle.checked;
      if (event.luck) {
        attempt.choose(Number(pocket.value));
      }
      return true;
    }
  });
  window.scrollTo(0,0);
}

$('dailyLink').onclick = () => showDaily();
$('exitDaily').onclick = setup;
seats();
choices();
if (location.hash === '#daily') showDaily();
else setup();

// The authenticated DEV portal opts in only when the same-origin WebSocket
// service is bound. Never probe another environment or touch local GP saves.
if (document.querySelector('meta[name="asobi-room"][content="v1"]') && window.WebSocket) {
  import('./room.mjs').then(({install}) => install()).catch(() => {
    warning('オンライン機能を読み込めません。端末内の大会はそのまま遊べます。');
  });
}
