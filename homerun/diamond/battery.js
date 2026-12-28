// One selection, one input and two independent verdicts per at-bat.
// 24 relay messages in a completed match. No player coordinates per frame.
import {arsenal,int} from './mound.js?v=stadium1228a';
import {clamp} from '../../homerun/atbat.js?v=stadium1228a';

export const battle='plate-battle';
export function pitchOK(m){
  return int(m?.kind,0,6)&&int(m.col,0,2)&&int(m.row,0,2)&&
    int(m.speed,arsenal[m.kind][1],arsenal[m.kind][2]);
}
export function swingPacket(n,pitch,at,aim){
  if(at==null)return {k:2,n,play:0};
  return {k:2,n,play:1,x:Math.round(aim.x*1e4),y:Math.round(aim.y*1e4),
    t:clamp(Math.round((at-(pitch.start+pitch.duration))*1e4),-1750,1750),
    heavy:Number(!!aim.strong),h:aim.hand};
}
export const swingOK=m=>m.play===0||m.play===1&&int(m.x,-8500,8500)&&int(m.y,2500,19500)&&
  int(m.t,-1750,1750)&&(m.h===1||m.h===-1)&&int(m.heavy,0,1);
export function action(m,series,pitch){
  if(!m?.play)return null;
  return {at:pitch.start+pitch.duration+m.t/1e4,
    aim:{x:m.x/1e4,y:m.y/1e4,hand:m.h,strong:!!m.heavy,cfg:series.ability(m.heavy)}};
}
function summary(n,row){
  const code=row.foul?1:row.miss?(row.timing==null?2:3):row.bases+4;
  return {k:3,n,code,d:row.distance};
}
const finishOK=m=>int(m.code,1,8)&&int(m.d,0,300);
const syncKey='asobiroom:next:plate:input:v1';
function replayKey(seat){return [seat.seed,seat.turn,seat.index].join('-')}
function stored(){
  const raw=sessionStorage.getItem(syncKey);
  if(raw===null)return null;
  const prev=JSON.parse(raw);
  if(!prev||prev.v!==1||typeof prev.key!=='string'||!int(prev.move?.n,0,5)||prev.move.k!==2||!swingOK(prev.move))
    throw Error('old input');
  return prev;
}
export class Battery{
  constructor(api,seat,update){
    this.api=api;this.index=seat.index;this.key=replayKey(seat);this.update=update;
    this.count=0;this.log=[];
    this.inFlight=new Set();
  }
  row(n=this.count){
    return this.log[n]??(this.log[n]={ack:[null,null]});
  }
  get attack(){return this.count%2===this.index}
  receive({index,move:m}){
    if(this.conflict||!int(index,0,1)||!m||m.n!==this.count||m.n>=6)return;
    const line=this.row();
    if(m.k===1&&!line.pitch&&m.n%2!==index&&pitchOK(m))line.pitch=m;
    else if(m.k===2&&line.pitch&&!line.swing&&m.n%2===index&&swingOK(m))line.swing=m;
    else if(m.k===3&&line.pitch&&line.swing&&!line.ack[index]&&finishOK(m)){
      line.ack[index]=m;
      if(line.ack.every(Boolean)){
        const [u,v]=line.ack;
        if(u.code!==v.code||Math.abs(u.d-v.d)>1)this.conflict=true;
        else{
          // Both sides computed the same number of bases. A reload may
          // restore this short record. No invented recording is attached.
          line.result={bases:Math.max(0,u.code-4),distance:u.d,
            label:['','ファウル','見送り','空振り','アウト','単打','二塁打','三塁打','本塁打'][u.code],
            kind:line.pitch.kind,miss:[2,3].includes(u.code),foul:u.code===1,restored:true};
          this.count++;
        }
      }
    }else return;
    this.update?.();
  }
  push(m){
    const k=3*m.n+m.k;
    if(this.inFlight.has(k)||this.conflict)return false;
    this.inFlight.add(k);
    this.api.move(m); // queued by the shared socket on a temporary disconnect
    return true;
  }
  serve(c){
    if(this.attack||this.count>=6||!pitchOK(c)||this.row().pitch)return false;
    const {kind,col,row,speed}=c;
    return this.push({k:1,n:this.count,kind,col,row,speed});
  }
  swing(m){
    if(!this.attack||!this.row().pitch||this.row().swing||this.count!==m.n||!swingOK(m))return;
    // A reload between swing and echo cannot silently grant a retry.
    try{
      stored();
      sessionStorage.setItem(syncKey,JSON.stringify({v:1,key:this.key,move:m}));
    }catch{}
    this.push(m);
  }
  restorePending(){
    if(!this.attack||!this.row().pitch||this.row().swing||this.count>=6)return false;
    try{
      const old=stored();
      return !!old&&old.key===this.key&&old.move.n===this.count&&this.push(old.move);
    }catch{return false}
  }
  verdict(n,row){
    const line=this.log[n];
    if(line?.swing&&!line.ack[this.index]&&n===this.count&&row){
      this.push(summary(n,row));
    }
  }
}
