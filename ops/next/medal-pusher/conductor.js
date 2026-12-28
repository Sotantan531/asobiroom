import {crew,cup,delay,lastShot,supply,finish,signals,stream,section,
  launch,encode,beams,fire,total,validate} from './signals.js';

// A procession is clocked only by the existing board's 90 Hz steps.
// Old free-play input dispatch and its bank remain independent of this class.
export class Conductor {
  constructor({mode,seed,rebuild},emit){
    if(mode!==crew&&mode!==cup)throw Error('Unknown parade');
    this.seed=seed;
    this.mode=mode;
    this.t=0;
    this.plan=signals(seed);
    this.random=stream(seed);
    this.emit=emit;
    this.held=[false,false];
    this.tap=[false,false];
    this.flight=[0,0];
    this.lit=beams();
    this.rails=[];
    this.gates=[];
    this.tray=[0,0,0,0];
    this.rebuild=rebuild;
    this.stop=rebuild?.proof?.t||0;
    this.queue=[];
    if(rebuild){
      validate(mode,seed,rebuild.proof,true);
      if(!Array.isArray(rebuild.rail)||rebuild.rail.length>2||
        rebuild.proof.rails.length+rebuild.rail.length>supply)throw Error('Recovery rail');
      for(const code of [...rebuild.proof.rails,...rebuild.rail]){
        const cmd=launch(code);
        cmd.at=cmd.tick-delay+1;
        if(cmd.at>this.stop||rebuild.rail.includes(code)&&cmd.tick<=this.stop)throw Error('Recovery time');
        this.queue.push(cmd);
      }
    }
  }
  get ended(){return this.t===finish}
  get count(){return this.rails.length+Number(!!this.flight[0])+Number(!!this.flight[1])}
  get closed(){return this.t+delay>lastShot||this.count>=supply}
  input({command,i,value},world){
    if(this.ended||this.t<this.stop||i!==0&&i!==1)return;
    if(command==='angle')world.angle(i,value);
    if(command==='tap')this.tap[i]=true;
    if(command==='hold')this.held[i]=!!value;
  }
  event(type,i,world){
    if(type==='launch'){
      const tick=this.t,angle=world.launchers[i].angle;
      if(this.flight[i]!==tick)throw Error('Inconsistent launch tick');
      this.flight[i]=0;
      this.rails.push(encode(tick,i,angle));
      const {added,paired}=fire(this.lit,this.plan,tick,i,angle);
      this.emit('spot',i,{added,paired});
      if(paired){
        const lane=this.plan[section(tick)].lane;
        if(world.gift(lane))this.emit('stock',lane,world.reserve);
      }
    }
    if(type==='payout')this.tray[3]++;
    if(!this.rails.length)return;
    if(type==='collect')this.tray[i===5?1:0]++;
    if(type==='ball')this.tray[2]++;
    if(type!=='checker')return;
    const bar=section(this.t),prior=this.gates.at(-1);
    if(this.plan[bar].lane!==i||prior!=null&&section(Math.floor(prior/3))===bar)return;
    this.gates.push(this.t*3+i);
    this.emit('glow',i,bar);
  }
  step(world){
    if(this.ended)return;
    const open=!this.closed;
    this.t++;
    for(let i=0;i<2;i++){
      const step=this.queue[0];
      const restoring=this.t<=this.stop;
      const trigger=restoring?step&&step.at===this.t&&step.i===i:this.tap[i]||this.held[i];
      this.tap[i]=false;
      if(!trigger||!open||this.count>=supply)continue;
      if(restoring)world.angle(i,this.queue.shift().angle);
      if(world.drop(i))this.flight[i]=this.t+delay-1;
      else if(restoring)throw Error('Recovery conflict');
    }
    world.tick();
    if(this.t===this.stop){
      const expected=validate(this.mode,this.seed,this.rebuild.proof,true);
      const got=validate(this.mode,this.seed,this.proof(),true);
      if(this.queue.length||expected.score!==got.score||
        ['rails','gates','tray'].some(k=>String(this[k])!==String(this.rebuild.proof[k])))
        this.uncertain=true;
      if(this.rebuild.angles)for(let i=0;i<2;i++)world.angle(i,this.rebuild.angles[i]);
      this.rebuild=null;
    }
  }
  proof(){
    return {v:1,mode:this.mode,seed:this.seed,t:this.t,rails:this.rails.slice(),gates:this.gates.slice(),tray:this.tray.slice()};
  }
  frame(world){
    const summary=total(this.lit,this.gates.length,this.tray);
    const proof=this.proof();
    const rail=[];
    for(let i=0;i<2;i++){
      if(this.flight[i])rail.push(encode(this.flight[i],i,world.launchers[i].angle));
    }
    rail.sort((a,b)=>a-b);
    return {proof,rail,score:summary.score,reserve:world.reserve,
      remaining:supply-this.count,closed:this.closed,
      restoring:this.t<this.stop?this.stop:0,uncertain:!!this.uncertain,
      lit:this.lit.slice().map(b=>b.slice())};
  }
}
