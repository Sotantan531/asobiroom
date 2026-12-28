import { create, events, championship, key, nameOK, standings, advance, record, restore } from './rules.mjs';
import { arena, installFull, closeFull, recipe, nextPicker, cover, el as node, button } from './venue.mjs';
import { sport } from './sport-shared.mjs';
import { checkpoint } from './course-book.mjs';
import { withChoice } from './room-protocol.mjs';
import { celebrate, appendChart } from './awards.mjs';
import { photoRoll } from './photo-roll.mjs';
import { pastGames, archiveKey, archive } from './archive.mjs';
import { dartHighlights, stadiumHighlights } from './replay.mjs';
import { prepare } from './race.mjs';
import { challenge, dailyKey, addDaily, restoreDaily } from './daily.mjs';

const $ = id => document.getElementById(id);
const program=recipe();
installFull();
const display = (id,score) => score === null ? '記録なし' : events[id].format(score);
const brief = (s) => s.round < s.course.length ? '第' + (s.round + 1) + '種目' : '決着戦';
const member = (s,p) => s.team ? 'AB'[p.group] + ' ・ ' + p.name : p.name;
const highlights = dartHighlights();
const memories=stadiumHighlights();
const album=photoRoll();
let clearPictures,endCelebration;
let transient=null;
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
  if (!next.turns.length) {
    highlights.reset();
    memories.reset();
    album.reset();
    transient=null;
  }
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
  closeFull();
  endCelebration?.();endCelebration=null;
  race?.dispose();
  race = null;
  // A preloaded Start handler closes over the old frame's document.
  // Release it even if the player left before using that button.
  for(const id of ['start','startDaily']){
    const old=$(id);
    if(old)old.onclick=null;
  }
  $('running').textContent='';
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
  arena('local');
  clearPictures?.();
  clearPictures = null;
  closeRace();
  $('content').replaceChildren();
  $('dailyContent').replaceChildren();
  daily = false;
  document.querySelector('.top span').textContent = 'LOCAL　/　2–4 PLAYERS';
  document.querySelector('.banner p').textContent = '8種目から選んで総合優勝を目指そう。';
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
  $('seatNote').hidden=!team;
  for (let i = 0; i < 4; i++) {
    const label = $('names').children[i];
    label.firstChild.textContent = (team ? 'AB'[i % 2] : 'P') + (i + 1);
    label.dataset.team=team?'AB'[i%2]:'';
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
$('mode').onchange = seats;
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
  const course=program.selected();
  if (!course.some(id => id !== course[0])) {
    const selector = $('picks').querySelector('select');
    selector.setCustomValidity('異なるゲームを2つ以上選んでください。');
    selector.reportValidity();
    return;
  }
  if (state && !confirm('この端末の前回の大会を新しい大会に置き換えますか？')) return;
  if (!blocked && !fatal) warning('');
  const game=create(names,$('mode').value==='team',course,crypto.getRandomValues(new Uint32Array(1))[0]);
  if(crypto.randomUUID)game.tournament=crypto.randomUUID();
  if($('luck').checked)game.luck=true;
  save(game);
  render();
};
$('back').onclick = setup;
$('restore').onclick = () => render();

function interrupt() {
  if (!race) return;
  if (daily) return showDaily('中断しました。もう一度挑戦できます。');
  render(sport(activeId)?'手番を中断しました。確定した操作から再開します。':'手番を中断しました。もう一度スタートできます。');
}
function leave(retired) {
  const {next} = standings(state);
  if (!next) return;
  const question = retired ? '以降の種目も棄権します。' : 'この種目のみ0点になります。';
  if (!confirm(next.name + ' さんは' + question + 'よろしいですか？')) return;
  save(record(state,next.i,null,retired));
  transient?.clear();
  render();
}

function ledger(id,seat){
  if(!sport(id))return null;
  const here=state;
  if(transient?.game===here)return transient;
  const log=checkpoint(here,id,seat);
  const prior=log.prior.map(move=>({move}));
  const safe=()=>!blocked&&!fatal&&read()===backup&&!blocked;
  const tracker={game:here,prior,issue:log.issue,still:album.capture(id,here),
    commit(index,move){
      if(state!==here||index!==prior.length)return;
      prior.push({move});
      if(safe()&&log.keep(prior.map(row=>row.move)))return;
      tracker.issue=log.issue||'端末への保存ができません。このタブ内でのみ続けられます。';
      return {issue:tracker.issue};
    },
    clear(){
      if(safe())log.clear();
      transient=null;
    }
  };
  transient=tracker;
  return tracker;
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
  const log=ledger(id,next.i);
  if(log?.prior.length)copy.append(node('p',log.prior.length+events[id].unit+'の操作を復元します。','tag'));
  if(log?.issue)copy.append(node('small',log.issue));
  panel.append(cover(id),copy);
  const row = node('div','','row'), start = button('準備中…',null,'primary');
  start.id = 'start';
  start.disabled = true;
  row.append(start,button('パス',() => leave(false)),button('大会を棄権',() => leave(true),'subtle'));
  target.append(panel,row);

  const seed=(state.seed + Math.imul(state.round,2654435761))>>>0;
  launch(id,next.name,seed,start,(score,_moves,clips)=>{
    save(record(state,next.i,score));
    log?.clear();
    if(id==='darts')highlights.remember(clips,state.round+1,next.i+1);
    if(log){
      memories.remember(id,clips,state.round+1,next.i+1,seed);
      album.finish(log.game,clips);
    }
  },()=>render('',true),{ledger:log,label:log?.prior.length?'続きからスタート':null});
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
  const relay=options.ledger?{commit:options.ledger.commit,prior:options.ledger.prior,still:options.ledger.still}:{};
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
  },daily,null,relay);
  race = attempt;
  attempt.ready.then(begin => {
    if (race !== attempt || !begin) return;
    start.disabled = false;
    start.textContent = options.label || (events[id].luck ? 'ポチ袋を開く' : 'スタート');
    start.onclick = () => {
      if (initial !== state || race !== attempt) return;
      if (options.before && !options.before(attempt,relay)) return;
      start.disabled = true;
      start.onclick = null;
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

function ceremony(target,info,animate){
  endCelebration=celebrate(target,state,info,animate);
  const actions = node('div','','row');
  const text = ['ASOBI GRAND PRIX',...info.table.map(g =>
    (g.out ? '棄権' : g.rank + '位') + '　' + (state.team ? g.name : 'P' + (g.i + 1)) + '　' + g.total + 'pt' +
      (g.sprint===undefined?'':'　決着戦 '+g.sprint+'pt')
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
  target.append(standingsTable(info));
  appendChart(target,info);
  function againWith(course){
    const next=create(state.names,state.team,course,crypto.getRandomValues(new Uint32Array(1))[0]);
    if(crypto.randomUUID)next.tournament=crypto.randomUUID();
    if(state.luck)next.luck=true;
    clearPictures?.();clearPictures=null;
    save(next);
    render();
  }
  const again=button('同じメンバー・種目で再戦',()=>againWith(state.course),'primary');
  again.id='rematch';
  const row=node('div','','row');
  const shuffled=button('メンバーを残して再抽選',()=>againWith(championship(
    state.course.length,state.luck||state.course.some(k=>events[k].luck))));
  shuffled.id='shuffle';
  const edit=button('種目を組み直す',()=>{
    $('mode').value=state.team?'team':String(state.names.length);
    seats();
    [...$('names').querySelectorAll('input')].forEach((name,i)=>{
      name.value=state.names[i]||'';
      name.setCustomValidity('');
    });
    program.fill(state.course);
    setup();
    $('selection').focus();
  });
  row.append(again,shuffled,edit);
  target.append(row,node('small','再戦すると、前の結果は名前を伏せてこの端末の大会履歴に残ります。'));
  const slot = node('div');
  target.append(slot,share);
  import('./share.mjs').then(({mountPictures}) => {
    if (slot.isConnected && !$('meet').hidden) clearPictures = mountPictures(slot,info,album.photos);
  }).catch(() => {
    slot.textContent = '画像共有を読み込めません。結果の文章をコピーできます。';
  });
}
function render(message = '',animate=false) {
  arena('meet');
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
    ceremony(target,info,animate);
  } else {
    const next = state.round + 1;
    const row=node('div','','row');
    const sprint=next>=state.course.length;
    let selected=state.course[next];
    const luck=!!state.luck||state.course.some(id=>events[id].luck);
    const nextLabel=()=>sprint?'決着戦へ':'次の種目へ ・ '+events[selected].title;
    const go=button(nextLabel(),()=>{
      const course=sprint?state.course:withChoice(state,selected,luck);
      if(!course)return;
      save(advance({...state,course}));
      render();
    },'primary');
    row.append(go);
    target.append(node('h2',brief(state)+' ・ '+events[info.id].title),raceTable(info),standingsTable(info));
    if(!sprint)target.append(nextPicker(state,luck,selected,id=>{
      selected=id;
      go.textContent=nextLabel();
    },{title:'第'+(next+1)+'種目を選ぶ'}));
    target.append(row);
    appendChart(target,info);
  }
  highlights.append(target);
  memories.append(target);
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
  arena('daily');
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
    before(attempt,relay) {
      if (board && !board.ready()) return false;
      started = Date.now();
      if (day !== challenge(started).day) {
        showDaily('日付が変わり、新しい大会になりました。');
        return false;
      }
      training = toggle.checked;
      if(!training&&sport(id))Object.assign(relay,board?.sport?.()||{});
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
if (location.hash === '#daily') showDaily();
else setup();

// The authenticated DEV portal opts in only when the same-origin WebSocket
// service is bound. Never probe another environment or touch local GP saves.
if (document.querySelector('meta[name="asobi-room"][content="v1"]') && window.WebSocket) {
  const menu=button('オンライン',open);
  menu.id='room-entry';
  menu.setAttribute('aria-label','オンライン対戦 ・ ルームを開く');
  menu.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20"/></svg>');
  $('dailyLink').before(menu);
  // Only a deliberate entry or a link from another participant should
  // load the online referee's UI and spectator renderers. Slow network
  // responses must not take the user away from a local race or daily.
  let style;
  function styles(){
    if(!style)style=new Promise((resolve,reject)=>{
      const css=document.createElement('link');
      css.rel='stylesheet';css.href='./telecast.css?v=gp2';
      css.onload=resolve;
      css.onerror=()=>{css.remove();style=null;reject();};
      document.head.append(css);
    });
    return style;
  }
  async function open(){
    if(menu.disabled||document.body.dataset.arena!=='local')return;
    menu.disabled=true;
    menu.setAttribute('aria-busy','true');
    menu.lastChild.textContent='準備中…';
    try{
      const [{install}]=await Promise.all([import('./room.mjs'),styles()]);
      if(document.body.dataset.arena==='local')install();
    }catch{
      if(document.body.dataset.arena==='local'&&!blocked&&!fatal){
        warning('オンライン機能を読み込めません。端末内の大会はそのまま遊べます。');
      }
    }finally{
      menu.lastChild.textContent='オンライン';
      menu.disabled=false;
      menu.removeAttribute('aria-busy');
    }
  }
  if(/^#\d{6}$/.test(location.hash))open();
}
