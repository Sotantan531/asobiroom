import {makeTrial,dt,mark,low,goalTop,R} from '../../labs/steel-ball/trial.js';
import {snapshot} from '../../labs/steel-ball/tape.js';
import {Carriage} from './carriage.js';
import {inspect,deadline,program,tools,ok} from './gauge.js';

const mm=q=>Math.round(q*1000);
const stride=12;

export class Press{
  constructor(T,C){
    this.tool=new Carriage(0,0);
    this.course=makeTrial(T,C,this.tool);
    this.frames=new Float32Array((deadline+1)*stride);
    this.buffer=new Float32Array(9);
  }
  load(line,cmd){
    const [c,b,d,p]=cmd;
    if(!ok(line,0,tools.length-1)||!program(c,b,d,p))throw RangeError('Rail program');
    this.line=this.tool.line=line;
    this.tool.phase=p;
    this.cmd=[c,b,d,p];
    this.course.reset();
    this.course.command(mark);
    this.row=this.result=null;
    this.drop=this.u=this.v=this.rim=this.ascent=this.latestContact=0;
    this.firstTouch=this.peaked=0;
    this.capture();
    return this;
  }
  get tick(){return this.course.ticks}
  get complete(){return !!this.row}
  // Return a compact frame on the 180 Hz timebase. Rewinding never
  // changes the state of the body or copies values back into the solver.
  read(k){
    const i=Math.max(0,Math.min(this.tick,Math.round(k)))*stride;
    return this.frames.subarray(i,i+stride);
  }
  capture(){
    const q=this.course,t=q.ticks*stride;
    this.frames.set(snapshot(this.buffer,q),t);
    this.frames[t+9]=q.ball.velocity.length();
    this.frames[t+10]=q.contact;
    this.frames[t+11]=q.peak;
  }
  lever(){
    const t=this.tick;
    if(!this.cmd[0]){
      if(t>=48&&t<=254)this.cmd[0]=t;
      else return false;
    }else if(!this.cmd[1]&&t>=this.cmd[0]+5&&t<=475){
      this.cmd[1]=t;
    }else return false;
    return true;
  }
  step(){
    if(this.row)return;
    const q=this.course,t=q.ticks,[c,b,d]=this.cmd;
    if(c&&t===c)q.command(low);
    if(b){
      if(t===b)q.command(d<=0?mark:low,d>=0?mark:low);
      if(d&&t===b+Math.abs(d))q.command(mark);
    }
    q.step();
    const p=q.ball.position,tick=q.ticks;
    if(p.z>=1.27&&!this.ascent)this.ascent=tick;
    if(q.contact&1)this.latestContact=tick;
    if(!this.firstTouch&&q.contact&2)this.firstTouch=tick;
    if(!this.drop&&p.y<=goalTop+R){
      this.drop=tick;this.u=mm(p.x);this.v=mm(p.z);
    }
    if(!this.rim&&q.inside&&p.y<=goalTop)this.rim=tick;
    this.capture();
    if(q.status==='play'&&tick<deadline)return;
    const status=q.status==='clear'?1:q.status==='miss'?0:2;
    this.row=[...this.cmd,status,this.drop,this.u,this.v,tick,mm(p.x),mm(p.y),mm(p.z),mm(this.tool.speed(q.ball)),Math.round(q.settled/dt)];
    this.result=inspect(this.line,this.row);
  }
  run(){
    while(!this.complete)this.step();
    return this;
  }
}
