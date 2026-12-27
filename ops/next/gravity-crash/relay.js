// A selection and at most four confirmations per turn. Even a complete
// four-seat game needs <=60 entries, so the room can replay the whole log.
import {valid} from './catalog.js';
export class Relay{
  constructor(api,seat,rig,notify){
    this.api=api;this.seat=seat;this.rig=rig;this.notify=notify;
    this.history=[];this.sent=new Set();this.stopped=false;
    this.open=new Set(rig.live.map(p=>p.i));
    this.key='gc-'+[seat.seed,seat.turn,seat.index].join('-');
  }
  get next(){return this.rig.rows.length%this.seat.count}
  get own(){return this.next===this.seat.index}
  push(m){
    const tag=2*m.n+m.k;
    if(this.stopped||this.sent.has(tag))return false;
    this.sent.add(tag);
    this.api.move(m);
    return true;
  }
  choose(i){
    if(!this.own||!this.rig.can(i)||!this.open.has(i))return false;
    return this.push({k:1,n:this.rig.rows.length,i});
  }
  receive({index,move:m}){
    const {count}=this.seat;
    if(this.stopped||!valid(index,0,count-1)||!m||!valid(m.n,0,this.rig.spec.goal-1))return;
    if(m.k===1){
      const prev=this.history[m.n-1];
      if(index!==m.n%count||this.history.length!==m.n||!this.open.has(m.i)||
         (prev&&(!prev.confirmed||!prev.pass)))return;
      const p=this.rig.stage.posts[m.i];
      this.open.delete(m.i);
      // The log may lead our rendering after a reconnection. Never rely on
      // a particular browser's current animation time when validating it.
      if(p.charge)for(const other of this.rig.live)
        if(Math.hypot(p.x-other.x,p.z-other.z)<.975)this.open.delete(other.i);
      this.history.push({i:m.i,ack:new Set()});
    }else if(m.k===2){
      const row=this.history[m.n];
      if(!row||row.i!==m.i||row.ack.has(index)||!valid(m.safe,0,1))return;
      if(row.ack.size&&row.pass!==m.safe)this.stopped=true;
      row.pass=m.safe;
      row.ack.add(index);
      row.confirmed=row.ack.size===count;
    }else return;
    this.notify();
  }
  progress(){
    if(this.stopped)return 'invalid';
    const n=this.rig.rows.length,entry=this.history[n];
    if(n){
      const last=this.history[n-1],result=this.rig.rows.at(-1);
      if(!last||last.i!==result.p.i||
        (last.ack.size&&last.pass!==Number(result.passed))){this.stopped=true;return 'invalid'}
      if(!last.ack.has(this.seat.index)){
        this.push({k:2,n:n-1,i:last.i,safe:Number(result.passed)});
      }
      if(!last.confirmed)return 'confirm';
    }
    if(this.rig.done)return 'final';
    if(entry)return 'play';
    if(this.sent.has(2*n+1))return 'sending';
    return this.own?'choose':'watch';
  }
}
