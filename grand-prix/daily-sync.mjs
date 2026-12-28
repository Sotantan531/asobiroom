import {previousId} from './daily.mjs';
import {validScore} from './rules.mjs';
import {sport,integer,legalMove,disciplines} from './sport-shared.mjs';

const installKey='asobiroom.gp.daily.install.v1';
const pendingKey='asobiroom.gp.daily.pending.v1';
const activeKey='asobiroom.gp.daily.attempt.v1';
const rankKey='asobiroom.gp.daily.ranked.v1';
const fallback=new Map();
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);

// The installation secret stays on this device. No profile, nickname,
// cookie, GP room key or reusable identifier is sent in a daily request.
async function dailyToken(day,create=true){
  let secret=localStorage.getItem(installKey);
  if(!secret&&create){
    secret=crypto.randomUUID();
    localStorage.setItem(installKey,secret);
  }
  if(!uuid(secret))throw Error('install');
  const input=new TextEncoder().encode(day+':'+secret);
  const digest=await crypto.subtle.digest('SHA-256',input);
  return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
}

async function post(body,id){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),9000);
  try{
    const response=await fetch('./daily',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body),cache:'no-store',redirect:'error',
      mode:'same-origin',signal:controller.signal
    });
    if(!response.ok)throw Error(String(response.status));
    const result=await response.json();
    if(result.day!==body.day||(result.id??previousId(Date.parse(body.day)))!==id)throw Error('409');
    return result;
  }finally{clearTimeout(timer);}
}
function save(key,data){
  const raw=data?JSON.stringify(data):null;
  try{
    if(raw===null)sessionStorage.removeItem(key);
    else sessionStorage.setItem(key,raw);
    fallback.delete(key);
    return true;
  }catch{fallback.set(key,raw);return false;}
}
function read(key){
  if(fallback.has(key))return JSON.parse(fallback.get(key));
  let raw;
  try{raw=sessionStorage.getItem(key);}catch{return null;}
  if(raw===null)return null;
  const value=JSON.parse(raw);
  if(value==null||!['object','string'].includes(typeof value))throw Error('storage');
  return value;
}
export function client(day,id){
  const legacy=previousId(Date.parse(day));
  let ranked=false,durable=true,protectedSave=false;
  try{ranked=read(rankKey)===day;}catch{}
  const isMove=({index,move})=>sport(id)&&integer(index,0,disciplines[id].attempts-1)&&legalMove(id,move);
  function load(key){
    try{
      const data=read(key);
      if(!data)return;
      if(typeof data.day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(data.day)||!uuid(data.ticket))throw Error();
      if(data.day<day){save(key,null);return;}
      if(data.day!==day||(data.id??legacy)!==id)throw Error();
      if(key===pendingKey){
        if(data.score==null||!validScore(id,data.score)||!Array.isArray(data.moves))throw Error();
      }else if(!sport(id)||data.waiting&&!isMove(data.waiting))throw Error();
      return data;
    }catch{protectedSave=true;}
  }
  const pending=load(pendingKey),active=load(activeKey);
  if(pending&&active&&pending.ticket!==active.ticket)protectedSave=true;
  let token;
  const request=async message=>{
    if(!token)token=await dailyToken(day,message.action==='begin');
    return post({...message,day,token},id);
  };
  async function send(ticket,{index,move}){
    const result=await request({action:'stroke',ticket,index,move});
    if(result.index!==index||!integer(result.points,0,1300))throw Error();
    return {move,points:result.points};
  }
  function keep(ticket,waiting){
    if(!protectedSave&&!save(activeKey,ticket?{day,id,ticket,waiting}:null))durable=false;
  }
  return {
    get durable(){return durable;},
    protectedSave,pending,active:pending?null:active,
    async board(){
      if(ranked&&!token)try{token=await dailyToken(day,false);}catch{}
      return post({day,action:'board',token},id);
    },
    async begin(envelope){
      const result=await request({action:'begin',envelope,...(id!==legacy?{id}:{})});
      if(!uuid(result.ticket))throw Error();
      return result;
    },
    async recover({ticket,waiting}){
      const {prior}=await request({action:'resume',ticket});
      if(!Array.isArray(prior)||prior.length>disciplines[id].attempts||
        !prior.every((r,index)=>isMove({index,move:r.move})&&integer(r.points,0,1300)))throw Error();
      if(waiting){
        // If only the reply was lost, no fresh simulation is necessary.
        if(waiting.index===prior.length)prior.push(await send(ticket,waiting));
        else if(JSON.stringify(prior[waiting.index]?.move)!==JSON.stringify(waiting.move))throw Error('409');
      }
      return prior;
    },
    keep,send,
    result(ticket,score,moves){
      if(protectedSave)return;
      const data={day,id,ticket,score,moves:sport(id)?[]:moves};
      if(!save(pendingKey,data))durable=false;
      keep(null);
      return data;
    },
    async submit({ticket,score,moves}){
      const result=await request({action:'submit',ticket,score,moves});
      save(rankKey,day);
      ranked=true;
      return result;
    },
    discard(){
      if(protectedSave)return;
      keep(null);
      save(pendingKey,null);
    }
  };
}
