import {tag} from './view.js';
const prefix='asobiroom.dev.lounge.matches.v1.';
export const invitation=prefix+'invite';
const id=v=>typeof v==='string'&&/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/.test(v);
const modes=['series','single','table','match','coop'];
const outcomes={win:'勝ち',loss:'負け',draw:'引き分け',together:'協力'};
const type=v=>typeof v==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(v);
const valid=entry=>entry&&id(entry.id)&&type(entry.game)&&Object.hasOwn(outcomes,entry.outcome)&&
  Number.isSafeInteger(entry.time)&&entry.time>0&&entry.time<=Date.now()+60000&&
  [entry.mine,entry.other].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e10);
const keys=(owner,ref)=>id(owner)&&id(ref)?prefix+owner+'.'+ref:null;
export function history(owner,ref){
  const key=keys(owner,ref);
  if(!key)return null;
  try{
    const text=localStorage.getItem(key);
    if(text===null)return [];
    if(text.length>15000)return null;
    const data=JSON.parse(text);
    if(data.v!==1||!Array.isArray(data.results)||data.results.length>30||
       !data.results.every(valid))return null;
    return data.results;
  }catch{return null;}
}
export function matchup(detail,opponent){
  if(!detail||detail.v!==1||detail.complete!==true||!id(detail.id)||!id(detail.party)||
      !modes.includes(detail.kind)||!Array.isArray(detail.games)||!detail.games.length||
      detail.games.length>5||!detail.games.every(type)||!Array.isArray(detail.players)||
      detail.players.length<2||detail.players.length>4||
      !detail.players.every(p=>p&&Number.isSafeInteger(p.slot)&&p.slot>0&&Number.isInteger(p.rank)&&
        p.rank>=1&&p.rank<=detail.players.length&&Number.isSafeInteger(p.score)&&p.score>=0&&
        p.score<=1e10&&[0,1,2].includes(p.team))||
      new Set(detail.players.map(p=>p.slot)).size!==detail.players.length)return null;
  const self=detail.players.find(p=>p.slot===detail.self),other=detail.players.find(p=>p.slot===opponent);
  if(!self||!other||self===other)return null;
  const outcome=detail.kind==='coop'||self.team&&self.team===other.team?'together':
    self.rank===other.rank?'draw':self.rank<other.rank?'win':'loss';
  const item={id:detail.id,game:detail.kind==='series'?'grand-prix':detail.games[0],time:Date.now(),
    mine:self.score,other:other.score,outcome};
  return valid(item)?item:null;
}
export async function saveMatch(owner,ref,item){
  const key=keys(owner,ref);
  if(!key||!valid(item))return false;
  const store=()=>{
    const rows=history(owner,ref);
    if(!rows||rows.some(row=>row.id===item.id))return false;
    const safe=({id,game,time,mine,other,outcome})=>({id,game,time,mine,other,outcome});
    localStorage.setItem(key,JSON.stringify({v:1,results:[item,...rows].slice(0,30).map(safe)}));
    return true;
  };
  try{return await (navigator.locks?.request?navigator.locks.request('asobiroom:dev:match',store):store());}
  catch{return false;}
}
export function showHistory(player,card,who){
  const panel=tag('details','lr-share lr-history'),box=tag('div');
  panel.append(tag('summary','','対戦の記録'),box);
  card.append(panel);
  const owner=player.get().id;
  panel.addEventListener('toggle',()=>{
    box.replaceChildren();
    if(!panel.open||player.get().id!==owner)return;
    const rows=history(owner,who.ref);
    if(!rows){box.append(tag('p','','履歴を読めないため、保存済みの内容を維持しています。'));return;}
    if(!rows.length){
      box.append(tag('p','','招待した部屋での対戦後、この端末の直近30試合まで表示します。'));
      return;
    }
    const counts=Object.keys(outcomes).map(k=>rows.filter(x=>x.outcome===k).length);
    box.append(tag('p','',counts[0]+'勝　'+counts[1]+'敗　'+counts[2]+'分　協力 '+counts[3]+'回'));
    const list=tag('ul','lr-scores');
    for(const row of rows){
      const day=new Date(row.time).toLocaleDateString('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric'});
      const name=player.GAMES[row.game]?.name||'グランプリ';
      const li=tag('li','',day+'　'+name);
      li.append(tag('b','',outcomes[row.outcome]+'　'+row.mine+' / '+row.other));
      list.append(li);
    }
    box.append(list,tag('p','','自分 / 相手の順。中断・観戦は除きます。結果を確認した日本時間で表示します。'));
  });
}
// An expiry marker lets a second tab consent to seat matching only for a
// specific recent invitation. Never persist a code, name, PIN or room token.
export async function inviteKey(owner,code){
  if(!id(owner)||typeof code!=='string'||!/^\d{6}$/.test(code))return null;
  const value=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(owner+'|'+code));
  return Array.from(new Uint8Array(value),n=>n.toString(16).padStart(2,'0')).join('');
}
export async function rememberInvite(player,code){
  try{
    const key=await inviteKey(player.get().id,code);
    if(key)localStorage.setItem(invitation,JSON.stringify({v:1,key,until:Date.now()+600000}));
  }catch{}
}
