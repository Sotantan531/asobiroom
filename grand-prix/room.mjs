import { drawCourse, events, standings } from './rules.mjs';
import { phrases, courseOK } from './room-protocol.mjs';
import { prepare } from './race.mjs';
import { paintQR } from './qr.mjs';

const $ = id => document.getElementById(id);
function el(tag,text,cls='') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  return node;
}
function button(title,handler,cls) {
  const b = el('button',title,cls);
  b.type = 'button';
  b.onclick = handler;
  return b;
}
const secretKey = 'asobiroom.gp.room.session.v1';
const home = new URL('./',location.href).href;
const room = el('section','');
room.id = 'room';
const status = el('p','');
status.role = 'status';
const body = el('div','');
room.append(status,body);

let socket, session, data, race, playing, pending, retryTimer, retries = 0;
let notices = '';
let disposeShare;

function remember(value) {
  session = value;
  try {
    if (value) sessionStorage.setItem(secretKey,JSON.stringify(value));
    else sessionStorage.removeItem(secretKey);
  } catch { status.textContent = 'このタブを閉じると復帰できません。'; }
}

function disconnect() {
  clearTimeout(retryTimer);
  const previous = socket;
  socket = null;
  previous?.close();
  closeRace();
  disposeShare?.();
  data = null;
}

function send(action) {
  if (socket?.readyState!==WebSocket.OPEN) {
    status.textContent = '再接続をお待ちください。';
    return;
  }
  socket.send(JSON.stringify(action));
}

function connect(code,action) {
  clearTimeout(retryTimer);
  const url = new URL('./rooms/'+code,location.href);
  url.protocol = url.protocol==='https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(url);
  socket = ws;
  let refused = false;
  status.textContent = action.type==='resume' ? '復帰しています…' : '接続しています…';
  ws.onopen = () => {
    if (socket!==ws) return;
    ws.send(JSON.stringify(action));
    action = null;
  };
  ws.onmessage = event => {
    if (socket!==ws) return;
    const m = JSON.parse(event.data);
    switch (m.type) {
      case 'session':
        remember({code:m.code,token:m.token});
        history.replaceState(null,'','#'+m.code);
        break;
      case 'error':
        if (!data) {
          // Reset before showing the error. A late close from this socket
          // must never erase a freshly retyped PIN or a new connection.
          disconnect();
          lobby(code);
          status.textContent = m.message;
          return;
        }
        status.textContent = m.message;
        if (pending) {
          pending = null;
          closeRace();
          if (data) render();
        }
        break;
      case 'signal':
        notices = m.from + '　' + phrases[m.index];
        status.textContent = notices;
        break;
      case 'state':
        data = m;
        retries = 0;
        status.textContent = notices;
        if (pending) {
          if (pending.key === m.turn?.key) send(pending);
          else pending = null;
        }
        if (playing && playing===m.turn?.key) return;
        closeRace();
        render();
        break;
      case 'closed':
        remember(null);
        disconnect();
        pending = null;
        lobby('');
        status.textContent = 'ルームは終了しました。';
        break;
    }
  };
  ws.onclose = event => {
    if (ws!==socket) return;
    socket = null;
    if (event.code===4001 || event.code===1008) refused = true;
    if (refused) {
      if (session?.code===code && event.code===4001) remember(null);
      disconnect();
      lobby(code);
      return;
    }
    if (event.code===1000 && event.reason==='left') {
      remember(null);
      disconnect();
      lobby('');
      status.textContent = '退出しました。';
      return;
    }
    if (session?.code===code && retries<4) {
      status.textContent = '接続が切れました。再接続します…';
      retryTimer = setTimeout(() => connect(code,{type:'resume',token:session.token}),1000*2**retries++);
      return;
    }
    disconnect();
    lobby(code);
    status.textContent = '接続できませんでした。通信状態を確認してください。';
  };
}

function lobby(code) {
  document.querySelector('.top span').textContent = 'ONLINE　/　2–4 PLAYERS';
  document.querySelector('.banner p').textContent = '同じメンバーで複数の種目を遊ぼう。';
  for (const id of ['daily','dailyLink','setup','resume','meet']) $(id).hidden = true;
  document.querySelector('main').append(room);
  body.innerHTML = `
    <h2>オンラインロビー</h2>
    <p>非公開・2〜4人の交代制。DEVにログインした仲間と遊べます。</p>
    <small>端末上で計ったタイムを使うカジュアル対戦です。公式記録には反映されません。15分間操作がないと終了します。</small>
    <label>共通の暗証番号（数字4〜8桁）<input id="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8"></label>
    <details id="createRoom">
      <summary>新しいルームを作る</summary>
      <label>対戦形式<select id="capacity">
        <option value="2">2人・個人戦</option><option value="3">3人・個人戦</option>
        <option value="4">4人・個人戦</option><option value="team">4人・チーム戦（P1とP3、P2とP4）</option>
      </select></label>
      <div id="course"></div>
      <div class="row"><button id="openRoom" class="primary">作成する</button></div>
    </details>
    <h3>ルームに参加</h3>
    <label>ルーム番号<input id="roomNumber" pattern="[0-9]{6}" maxlength="6" inputmode="numeric"></label>
    <label class="tick"><input id="watchRoom" type="checkbox">進行・得点を観戦する</label>
    <div class="row"><button id="joinRoom" class="primary">参加する</button></div>`;
  const numeric = /^\d{6}$/.test(code);
  $('roomNumber').value = numeric ? code : '';
  $('createRoom').open = !numeric;
  const choice = customize($('course'));
  function enter(kind) {
    const pin = $('pin').value, number = $('roomNumber').value;
    if (!/^\d{4,8}$/.test(pin)) { status.textContent='暗証番号は数字4〜8桁です。'; return; }
    if (kind==='join' && !/^\d{6}$/.test(number)) { status.textContent='ルーム番号は数字6桁です。'; return; }
    const selected = choice();
    if (kind==='create' && !courseOK(selected)) { status.textContent='2種目以上を選んでください。'; return; }
    if (socket) return;
    retries = 0;
    pending = null;
    notices = '';
    const team = $('capacity').value==='team';
    connect(kind==='join'?number:'new',kind==='join' ?
      {type:'join',pin,watch:$('watchRoom').checked} :
      {type:'create',pin,team,limit:team ? 4 : +$('capacity').value,course:selected});
    $('pin').value = '';
  }
  $('joinRoom').onclick = () => enter('join');
  $('openRoom').onclick = () => enter('create');
  if (session) {
    const restore = button('ルーム '+session.code+' に復帰',() => {
      if (!socket) { retries = 0; connect(session.code,{type:'resume',token:session.token}); }
    });
    restore.id = 'resumeRoom';
    body.prepend(restore);
  }
  body.append(button('端末内の大会に戻る',goHome,'subtle'));
}

function customize(target,course) {
  target.innerHTML = `
    <label>コース<select class="count"><option value="2">短時間・2種目</option>
      <option value="3">通常・3種目</option><option value="5">長時間・5種目</option></select></label>
    <label class="tick"><input type="checkbox" class="random">種目を抽選する</label>
    <div class="options"></div>`;
  const count = target.querySelector('.count'), random = target.querySelector('.random'), panel=target.querySelector('.options');
  count.value = String(course?.length ?? 2);
  function build() {
    panel.replaceChildren();
    if (random.checked) {
      panel.innerHTML='<label class="tick"><input type="checkbox">お年玉ガチャを含める</label>';
      return;
    }
    for (let i=0;i<+count.value;i++) {
      const select = el('select',''), label = el('label','第'+(i+1)+'種目','pick');
      Object.entries(events).forEach(([id,event]) => select.add(new Option(event.title,id)));
      const pool = Object.keys(events).filter(id => !events[id].luck);
      select.value = course?.[i] ?? pool[i%pool.length];
      label.append(select);
      panel.append(label);
    }
  }
  count.onchange = random.onchange = build;
  build();
  return () => random.checked ? drawCourse(+count.value,panel.querySelector('input').checked) :
    [...panel.querySelectorAll('select')].map(x=>x.value);
}

function goHome() {
  disconnect();
  location.replace(home);
}

function closeRace() {
  race?.dispose();
  race = playing = null;
  $('stage').hidden = true;
  $('stage').inert = false;
  $('stage').style.visibility = '';
  document.querySelector('main').inert = false;
  document.querySelector('.top').inert = false;
}

function play(id,key,seed) {
  if (playing || socket?.readyState!==1 || pending) return;
  playing = key;
  const stage = $('stage');
  stage.hidden = false;
  stage.inert = true;
  stage.style.visibility = 'hidden';
  const start = $('netStart');
  start.disabled = true;
  start.textContent = '準備中…';
  const failed = () => {
    if (playing!==key) return;
    closeRace();
    render();
    status.textContent = '種目を読み込めません。手番内なら再挑戦できます。';
  };
  race = prepare($('track'),id,seed,(score,moves) => {
    if (playing!==key) return;
    pending = {type:'finish',key,score,moves};
    closeRace();
    status.textContent = '結果を送っています…';
    send(pending);
  },failed,true);
  race.ready.then(begin => {
    if (!begin || playing!==key) return;
    $('running').textContent = events[id].title;
    $('interrupt').textContent = 'パス';
    $('interrupt').onclick = () => {
      if (confirm('この種目を0点で終えますか？')) {
        pending = {type:'finish',key,score:null};
        closeRace();
        send(pending);
      }
    };
    document.querySelector('main').inert = true;
    document.querySelector('.top').inert = true;
    stage.style.visibility = '';
    stage.inert = false;
    begin();
  });
}

function invite(code) {
  const pane = el('details','');
  pane.append(el('summary','招待URL・QRコード'));
  const url = home+'#'+code;
  const canvas = el('canvas','');
  canvas.width = canvas.height = 205;
  try { paintQR(canvas.getContext('2d'),url,0,0,5); pane.append(canvas); } catch {}
  const line = el('p','暗証番号は相手に別途伝えてください。DEVへのログインが必要です。');
  pane.append(line,button('招待URLをコピー',async () => {
    try { await navigator.clipboard.writeText(url); line.textContent='招待URLをコピーしました。'; }
    catch { line.textContent=url; }
  }));
  return pane;
}

function signalPanel() {
  const details = el('details','');
  details.append(el('summary','定型スタンプ'));
  const row = el('div','','signals');
  phrases.forEach((phrase,index) => {
    const b = button(phrase,() => send({type:'signal',index}));
    const faces = ['M9 16Q15 22 21 16','M10 17H20','M9 15Q15 26 21 15','M10 15Q15 20 20 15','M11 17Q15 19 19 17','M11 19Q15 16 19 19'];
    b.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 30 30"><path fill="'+['#ffd762','#92caff','#8ae0d2','#ffa589','#e3c6ff','#ffeae0'][index]+'" d="M3 5Q3 1 9 1H21Q27 1 27 7V18Q27 24 21 24H16L9 29V24Q3 24 3 18Z"/><path stroke="#14233a" stroke-width="2.4" fill="none" stroke-linecap="round" d="M10 9v2M20 9v2'+faces[index]+'"/></svg>');
    row.append(b);
  });
  details.append(row);
  return details;
}

function roundPanel(host) {
  const game = data.game;
  const info = standings(game);
  const panel = el('div','','turn');
  const current = info.sprint ? '決着戦' : '第'+(game.round+1)+'種目';
  const event = events[info.id];
  const image = el('img','');
  image.src = '../thumbs/'+info.id+'-tile.webp';
  image.alt = event.title;
  panel.append(image,el('h3',current+' ・ '+event.title));
  const row = el('div','','row');
  if (info.next) {
    const turn = data.turn;
    const time = new Date(turn.until).toLocaleTimeString('ja-JP');
    panel.append(el('p',info.next.name+' の番 ・ '+time+' まで','tag'));
    if (turn.seed!==undefined) {
      panel.append(el('p',event.rules));
      const start = button('プレイ開始',()=>play(info.id,turn.key,turn.seed),'primary');
      start.id='netStart';
      row.append(start,button('パス',()=>send({type:'finish',key:turn.key,score:null})));
    } else panel.append(el('small','記録の確定を待っています。4分以内に提出がない場合は棄権になります。'));
  } else if (info.decided) {
    const winners = info.table.filter(g=>g.rank===1);
    panel.append(el('h2',winners.length ? winners.map(g=>g.name).join('・')+' 優勝！' : '大会終了','podium'));
    const slot = el('div','');
    row.append(slot);
    import('./share.mjs').then(({mountPictures})=>{
      if (slot.isConnected) disposeShare = mountPictures(slot,info);
    }).catch(()=>{ slot.textContent='画像共有を読み込めませんでした。'; });
  } else if (host) {
    const next = button('次の種目へ',() => send({type:'advance',round:game.round}),'primary');
    next.id = 'netNext';
    row.append(next);
  } else row.append(el('small','ホストが次の種目を開始するまでお待ちください。'));
  panel.append(row);
  for (const result of info.results) {
    const score = result.score===null ? '記録なし' : event.format(result.score);
    panel.append(el('p',result.player.name+'　'+score+(result.points===undefined?'':'　+'+result.points+'pt')));
  }
  if (info.races.length) {
    panel.append(el('h3','総合順位'));
    for (const g of info.table) panel.append(el('p',(g.rank ? g.rank+'位' : '棄権')+'　'+g.name+'　'+g.total+' pt'));
  }
  if (host && info.decided) {
    const again = el('details','');
    again.append(el('summary','同じメンバーで再戦'));
    const form = el('div','');
    const choice = customize(form,game.course);
    again.append(form,button('再戦の準備へ',() => {
      const course = choice();
      if (courseOK(course)) send({type:'rematch',course});
      else status.textContent = '異なる種目を2つ以上選んでください。';
    }));
    panel.append(again);
  }
  return panel;
}

function render() {
  disposeShare?.();
  disposeShare = null;
  const {code,you,host,members,game,course,limit,team} = data;
  const leader = you===host;
  const me = members.find(p=>p.id===you);
  const players = members.filter(p=>!p.watch);
  body.replaceChildren(el('h2','ルーム '+code),el('small',team?'チーム戦 ・ P1とP3 対 P2とP4':'個人戦 ・ '+limit+'人'));
  if (!game) body.append(invite(code));
  body.append(el('p',course.map(id=>events[id].title).join(' → ')));
  if (game) body.append(roundPanel(leader));
  for (const p of members) {
    const row = el('div','','score');
    row.append(el('strong',p.name+(p.id===you?'（あなた）':'')+(p.id===host?' ホスト':'')));
    row.append(el('span',!p.online ? '離席中' : !game && !p.watch ? p.ready ? '準備完了' : '準備中' : '接続中'));
    if (leader && !p.watch && p.id!==you && p.online)
      row.append(button('ホスト移譲',()=>send({type:'transfer',id:p.id})));
    if (leader && !p.online && !game)
      row.append(button('席を空ける',()=>send({type:'remove',id:p.id})));
    body.append(row);
  }
  if (!game && !me.watch) {
    const row = el('div','','row');
    const ready = button(me.ready?'準備を取り消す':'準備完了',()=>send({type:'ready',ready:!me.ready}),'primary');
    ready.id='netReady';
    row.append(ready);
    if (leader) {
      const start = button('開幕',()=>send({type:'start'}),'primary');
      start.id='netOpen';
      start.disabled=players.length!==limit || !players.every(p=>p.online && p.ready);
      row.append(start);
    }
    body.append(row);
  }
  body.append(signalPanel(),button('一時退出',goHome,'subtle'));
  if (!game || me.watch || standings(game).decided)
    body.append(button('退出',()=>send({type:'leave'}),'subtle'));
  if (leader) body.append(button('解散',()=>{ if (confirm('全員のルームを解散しますか？')) send({type:'disband'}); },'subtle'));
}

export function install() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(secretKey));
    if (/^\d{6}$/.test(raw?.code) && typeof raw?.token==='string') session = raw;
  } catch {}
  const entry = button('オンライン対戦 ・ ルームを開く',() => lobby(session?.code ?? ''));
  entry.id='room-entry';
  $('setup').querySelector('.full').append(entry);
  const code = location.hash.slice(1);
  if (/^\d{6}$/.test(code)) {
    lobby(code);
    if (session?.code===code) connect(code,{type:'resume',token:session.token});
  }
  document.addEventListener('visibilitychange',() => {
    if (document.hidden && playing) { closeRace(); render(); }
  });
  window.addEventListener('pagehide',disconnect);
}
