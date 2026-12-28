import { events, standings } from './rules.mjs';
import { phrases } from './room-protocol.mjs';
import { sport } from './sport-shared.mjs';
import { prepare } from './race.mjs';
import { paintQR } from './qr.mjs';
import {installLobby} from './lobby.mjs';
import { channel } from './room-channel.mjs';
import { entry } from './room-menu.mjs';
import { roster, exits } from './room-seats.mjs';
import { rounds } from './round-view.mjs';
import { photoRoll } from './photo-roll.mjs';
import { grandstand } from './grandstand.mjs';
import { el, button, arena, closeFull, cover } from './venue.mjs';

const $=id=>document.getElementById(id);
const home=new URL('./',location.href).href;
const room=el('section');
room.id='room';
const log=el('p');
log.setAttribute('role','status');
const network=el('div','','net-slow');
network.hidden=true;
network.append(el('span','結果の受信に時間がかかっています。'),
  button('再接続',()=>link.resume(true)));
const body=el('div');
room.append(log,network,body);

let data,race,playing,invitation,interval,offset=0,messageTimer;
const led=grandstand();
const album=photoRoll();
function status(text){
  clearTimeout(messageTimer);
  log.textContent=text;
  if(text)hall.note(text);
  if(text)messageTimer=setTimeout(()=>{log.textContent='';},8000);
}
function slow(){
  network.hidden=false;
  if(playing){
    const button=$('rejoinGP');
    if(button)button.hidden=false;
  }
}
function signal(m){
  const message=m.from+'　'+phrases[m.index];
  status(message);
  led.signal(message);
}
const link=channel({status,slow,signal,lobby,state,abort:closeRace,action:m=>led.action(m),
  lost:()=>hall.lost(),declined:m=>hall.declined(m)});
const send=m=>link.send({rev:data?.hall?.revision,...m});
const hall=installLobby(link,{home:goHome,list:goList,send,stamps:signalPanel,invite});
const roundsView=rounds({get pending(){return link.pending;},start:play,send,pass,status,withdraw,photos:album.photos});

function teardown(){
  clearInterval(interval);
  hall.exit();
  invitation=null;
  roundsView.clear();
  album.reset();
  led.clear();
  closeRace();
  data=null;
  network.hidden=true;
}
function goList(){
  link.reset();
  teardown();
  location.assign('/dev/#builds');
}
function goHome(){
  link.reset();
  teardown();
  location.replace(home);
}
function lobby(code,message=''){
  teardown();
  arena('room');
  document.querySelector('.top span').textContent='ONLINE　/　2–4 PLAYERS';
  document.querySelector('.banner p').textContent='集まった仲間と、対戦も協力も同じルームで。';
  for(const id of ['daily','setup','resume','meet'])$(id).hidden=true;
  document.querySelector('main').append(room);
  const menu=entry(link,code,status,goHome);
  hall.entry(menu);
  body.replaceChildren(menu);
  status(message);
  window.scrollTo(0,0);
}
function state(m,fresh=false){
  const changed=data?.turn?.key!==m.turn?.key||data?.game?.round!==m.game?.round;
  if(!m.game)album.reset();
  if(data?.turn&&data.turn.key!==m.turn?.key){
    album.finish(data.turn.key,m.last?.key===data.turn.key?m.last.accepted:null);
  }
  if(data!==m)offset=(m.server||Date.now())-performance.now();
  data=m;
  network.hidden=true;
  if($('rejoinGP'))$('rejoinGP').hidden=true;
  if(!log.textContent.includes('！'))status('');
  if(!hall.active&&(m.hall?.table||m.hall?.arena)){
    clearInterval(interval);
    roundsView.clear();
    led.clear();
    closeRace();
  }
  if(hall.receive(m,fresh))return;
  if(playing&&playing===m.turn?.key){clock();return;}
  closeRace();
  render();
  if(changed)window.scrollTo(0,0);
}
function virtualNow(){return performance.now()+offset;}
function clock(){
  const t=data?.turn;
  if(t){
    const secs=Math.max(0,Math.ceil((t.until-virtualNow())/1000));
    const counter=Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');
    for(const id of ['turnTime','clockLine']){
      const node=$(id);
      if(!node)continue;
      node.dataset.urgent=secs<=20;
      node.textContent=!link.online?'再接続中':secs?'残り '+counter:'時間切れ';
    }
    if(!secs){
      if($('netStart'))$('netStart').disabled=true;
      if($('netPass'))$('netPass').disabled=true;
    }
  }
  if(data?.offer){
    const secs=Math.max(0,Math.ceil((data.offer.until-virtualNow())/1000));
    if($('offerTime'))$('offerTime').textContent=secs+'秒';
    if(!secs){
      data.offer=null;
      if(!playing)render();
    }
  }
}
function render(){
  if(!data)return;
  const {code,you,host,members,game,course,limit,team}=data;
  const info=game&&standings(game);
  const open=[...body.querySelectorAll('details[open][data-net]')].map(d=>d.dataset.net);
  const identity=members.find(p=>p.id===you);
  const heading=el('header','','net-title');
  heading.append(el('h2','ルーム '+code),el('b',identity.name+'（あなた）'+(you===host?' ・ ホスト':'')),
    el('small',data.hall?.selection.key&&data.hall.selection.key!=='series'?
      '選手 '+members.filter(p=>!p.watch).length+'/'+limit+' ・ 観戦 '+members.filter(p=>p.watch).length+'/4':team?'チーム戦 ・ P1とP3 対 P2とP4':'個人戦 ・ '+limit+'人'));
  const aside=el('div','','net-side');
  const main=el('div','','net-main');
  const grid=el('div','','net-grid');
  const inviteDialog=invitation??=invite(code);
  inviteDialog.dataset.net='invite';
  const stamps=signalPanel();
  stamps.dataset.net='stickers';
  if(game){
    main.append(roundsView.paint(data,info));
    aside.append(led.paint(data,info),stamps);
    const seats=roster(data,info,send,goHome);
    if(info.next){
      grid.classList.add('active-arena');
      main.append(seats);
    }else aside.append(seats);
    aside.append(inviteDialog);
  }else{
    roundsView.clear();
    led.clear();
    main.append(roster(data,info,send,goHome),stamps);
    aside.append(inviteDialog);
  }
  const itinerary=el('ol','','net-route');
  for(const [i,id] of course.entries()){
    const item=el('li');
    if(!game){
      itinerary.classList.add('route-preview');
      const title=el('div',events[id].title);
      const image=cover(id);
      image.alt='';
      title.append(el('small',events[id].mode));
      item.append(image,title);
    }else item.textContent=events[id].title;
    if(game?.round===i)item.setAttribute('aria-current','step');
    itinerary.append(item);
  }
  if(game||!data.hall||data.hall.selection.key==='series'){
    aside.append(el('h3',game?.single?'今回の種目':'今日のコース'),itinerary);
  }
  hall.card(main,info);
  grid.append(main,aside);
  body.replaceChildren(heading,grid);
  for(const d of body.querySelectorAll('details[data-net]'))d.open=open.includes(d.dataset.net);
  const tip=link.volatile?'端末の保存機能が使えないため、再読み込み後の復帰はできません。':
    '一時退出した後は、同じタブのオンラインロビーから復帰できます。';
  body.append(el('small',tip+' 制限時間は進みます。','net-privacy'),exits(data,info,send,goHome));
  clearInterval(interval);
  if(data.turn||data.offer)interval=setInterval(clock,500);
  clock();
}

function closeRace(){
  race?.dispose();
  race=playing=null;
  closeFull();
  $('stage').hidden=true;
  $('stage').inert=false;
  $('stage').style.visibility='';
  $('suspendGP')?.remove();
  $('rejoinGP')?.remove();
  document.querySelector('main').inert=false;
  document.querySelector('.top').inert=false;
}
function complete(key,score,moves,side,withdraw){
  if(link.finish(key,score,moves,side,withdraw)){
    closeRace();
    render();
    status('結果を送っています…');
    return true;
  }
  return false;
}
function withdraw(key){
  if(confirm('今回の大会の残りをすべて棄権しますか？ 次の大会には再び参加できます。')){
    complete(key,null,undefined,undefined,true);
  }
}
function pass(key){
  if(!confirm('この種目を0点で終えますか？'))return;
  if(!complete(key,null)){
    closeRace();
    render();
    status('記録の受信後にもう一度操作してください。');
  }
}
function play(id,key,seed){
  if(playing||!link.online||link.pending||data?.turn?.key!==key)return;
  playing=key;
  led.pause();
  const stage=$('stage');
  stage.hidden=false;
  stage.inert=true;
  stage.style.visibility='hidden';
  $('netStart').disabled=true;
  $('netStart').textContent='準備中…';
  const failed=()=>{
    if(playing!==key)return;
    closeRace();
    render();
    status('種目を読み込めません。手番内なら再挑戦できます。');
  };
  const relay={
    online:true,prior:data.turn.accepted||[],still:album.capture(id,key),
    commit:(index,move)=>link.commit(key,index,move),
    feed:value=>link.send({type:'feed',key,...value},true)
  };
  race=prepare($('track'),id,seed,(score,moves,shots,meta)=>{
    if(playing===key&&!complete(key,score,moves,meta?.side))failed();
  },failed,true,null,relay);
  race.ready.then(begin=>{
    if(!begin||playing!==key)return;
    $('running').textContent=events[id].title;
    $('interrupt').textContent='パス';
    $('interrupt').onclick=()=>pass(key);
    if(sport(id)){
      const suspend=button('中断',()=>{
        closeRace();
        render();
        status('手番の制限時間は進みます。');
      });
      suspend.id='suspendGP';
      const retry=button('再接続',()=>link.resume(true));
      retry.id='rejoinGP';retry.hidden=true;
      $('interrupt').before(suspend,retry);
    }
    $('clockLine').hidden=false;
    clock();
    document.querySelector('main').inert=true;
    document.querySelector('.top').inert=true;
    stage.style.visibility='';
    stage.inert=false;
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

export function install(){
  const code=location.hash.slice(1);
  if(/^\d{6}$/.test(code)){
    lobby(code);
    if(link.code===code)link.resume();
  }else lobby(link.code??'');
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&playing&&!sport(standings(data.game).id)){
      closeRace();
      render();
    }
  });
  window.addEventListener('pagehide',()=>{
    if(document.body.dataset.arena==='room'){link.reset();teardown();}
  });
  window.addEventListener('pageshow',event=>{
    if(event.persisted&&document.body.dataset.arena==='room'){
      const latest=location.hash.slice(1);
      lobby(latest);
      if(link.code===latest)link.resume();
    }
  });
}
