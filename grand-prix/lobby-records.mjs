import {catalogue,uid,version,choice} from './lobby-games.mjs';

export const historyKey='asobiroom.gp.lobby.history.v1';
const titles=new Set(catalogue.map(q=>q.game).filter(Boolean));
const rank=v=>Number.isSafeInteger(v)&&v>=1&&v<=4;
const num=v=>Number.isSafeInteger(v)&&v>=1;
const known=entry=>entry&&uid(entry.id)&&['series','single','table','match','coop'].includes(entry.kind)&&
  Array.isArray(entry.games)&&entry.games.length>=1&&entry.games.length<=5&&entry.games.every(s=>titles.has(s))&&
  typeof entry.complete==='boolean';
const result=entry=>known(entry)&&Array.isArray(entry.players)&&entry.players.length>=2&&entry.players.length<=4&&
  entry.players.every(p=>p&&num(p.slot)&&rank(p.rank)&&Number.isSafeInteger(p.score)&&p.score>=0&&
    [0,1,2].includes(p.team))&&new Set(entry.players.map(p=>p.slot)).size===entry.players.length;
export function historyRows(save){
  if(save===null)return [];
  const value=JSON.parse(save);
  if(value?.version!==1||!Array.isArray(value.records)||value.records.length>60||
     value.records.some(row=>!known(row)||!rank(row.rank)||!num(row.at)||row.at>8640000000000000||
       ![2,3,4].includes(row.count)||![0,1,2].includes(row.team)||!Number.isSafeInteger(row.score)||row.score<0)||
     new Set(value.records.map(row=>row.id)).size!==value.records.length)throw Error('履歴を保護しています。');
  return value.records;
}

export function journal(){
  const seen=new Set();
  let identity='',ok=true;
  function past(){
    try{return historyRows(localStorage.getItem(historyKey));}
    catch{ok=false;return [];}
  }
  function save(detail){
    const raw=localStorage.getItem(historyKey),before=historyRows(raw);
    if(before.some(row=>row.id===detail.id))return;
    const {id,kind,games,players,complete}=detail;
    const {rank,score,team}=players.find(p=>p.slot===detail.self);
    const record={id,kind,games,rank,score,team,at:Date.now(),count:players.length,complete};
    const value=raw===null?{version:1}:JSON.parse(raw);
    if(localStorage.getItem(historyKey)!==raw)throw Error('履歴を更新中です。');
    localStorage.setItem(historyKey,JSON.stringify({...value,records:[record,...before].slice(0,60)}));
  }
  function memberEvent(detail){
    document.dispatchEvent(new CustomEvent('asobi-lobby-members',{detail}));
  }
  function update(data,fresh=false){
    const {hall,code,members,you,host}=data;
    if(hall?.protocol!==version||!uid(hall.party)||!choice(hall.selection?.key)||!/^\d{6}$/.test(code))return;
    const me=members.find(p=>p.id===you),owner=members.find(p=>p.id===host);
    if(!me||!owner||!members.every(p=>num(p.slot)))return;
    const {party}=hall,self=me.slot;
    const slots=members.map(({slot,watch,online})=>({slot,watch:!!watch,online:!!online}));
    const detail={v:1,party,code,self,host:owner.slot,slots};
    const snapshot=JSON.stringify(detail);
    if(fresh||identity!==snapshot){
      identity=snapshot;
      memberEvent(detail);
    }
    for(const row of [...hall.recent].reverse()){
      if(!result(row)||seen.has(row.id)||!row.players.some(p=>p.slot===self))continue;
      seen.add(row.id);
      const {id,kind,complete}=row,games=row.games.slice();
      const players=row.players.map(({slot,rank,score,team})=>({slot,rank,score,team}));
      const finished={v:1,id,party,kind,games,self,players,complete};
      // A restored tab can repeat a result event. Clients use the public
      // event UUID for idempotence. Never publish an ID used to log back in.
      try{save(finished);}catch{ok=false;}
      document.dispatchEvent(new CustomEvent('asobi-lobby-result',{detail:finished}));
    }
  }
  function exit(){
    if(identity)memberEvent(null);
    identity='';
  }
  return {update,exit,past,get available(){return ok;}};
}
