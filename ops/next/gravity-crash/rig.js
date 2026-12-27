import {TOP,POST_H,assemble,NORMAL_BASE} from '../../gravity-crash/assembly.js?v=20261220';
import {balance} from '../../gravity-crash/balance.js?v=20261220b';
import {dt,direction,clamp,polar,labels} from './catalog.js';
import {layout,centroid,inspect,victims} from './statics.js';
import {fixture} from './frame.js';

const y0=TOP-POST_H*.5;
const radians=b=>Math.acos(clamp(1-2*(b.quaternion.x**2+b.quaternion.z**2),-1,1));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const smooth=t=>Math.sin(Math.PI*clamp(t,0,1))**2;
export function field(cfg,n){
  const t=n*dt;
  const envelope=smooth((t-.06)/1.58);
  const speed=cfg.wind*Math.sqrt(envelope);
  const wave=[0,.017,.028,.041][cfg.quake]*envelope;
  const p=direction(cfg.dir);
  const slide=[0,.18,.29,.42][cfg.slide]*envelope;
  const x=slide+wave*Math.sin(13.9*t),z=wave*Math.cos(18.2*t+.35)*.53;
  return {x:p.x*x-p.z*z,z:p.z*x+p.x*z,speed};
}
export class Rig{
  constructor(T,C,spec,emit=()=>{}){
    this.C=C;this.spec=spec;this.emit=emit;
    this.stage=assemble(T,C,NORMAL_BASE[spec.pose],spec.pose,spec.seed);
    this.checks=balance(C,this.stage);
    this.live=layout(this.stage,this.checks,spec);
    this.frame=fixture(T,C,this.stage,spec);
    this.world=this.stage.world;
    this.map=new Map();
    for(const p of this.live){
      this.map.set(p.b,p);
      p.b.type=C.Body.KINEMATIC;
      p.b.updateMassProperties();
      p.b.aabbNeedsUpdate=true;
    }
    this.angle=direction(spec.dir);
    this.floor={x:0,z:0,speed:0};
    this.rows=[];
    this.safe=0;this.score=[];
    this.current=null;
    this.state='ready';
    this.loads=new Float64Array(64);
    this.coreY=this.frame.core.position.y;
    // Begin every test with the assembly touching the same static machine.
    // No asynchronous title animation or frame time enters the simulation.
    for(let n=0;n<18;n++){
      this.world.step(dt);this.measure();
    }
    this.freeze();
    this.initial=this.survey();
  }
  freeze(){
    for(const b of this.frame.bodies){
      b.velocity.setZero();b.angularVelocity.setZero();
    }
    this.frame.sync();
  }
  measure(){
    this.loads.fill(0);
    for(const e of this.world.contacts){
      const p=this.map.get(e.bi)||this.map.get(e.bj);
      if(p&&!p.gone&&e.enabled&&Math.abs(e.ni.y)>.5)
        this.loads[p.i]+=Math.max(0,e.multiplier||0)*Math.abs(e.ni.y);
    }
  }
  survey(omit=[]){return inspect(this.stage,this.checks,this.spec,omit)}
  preview(p){return this.survey(victims(this.live,p))}
  get done(){return ['pass','fail'].includes(this.state)}
  get active(){return ['run','fall'].includes(this.state)}
  get ready(){return this.state==='ready'}
  can(i){return this.ready&&this.live.some(p=>p.i===i&&!p.gone)}
  begin(i){
    if(!this.can(i))return false;
    const p=this.stage.posts[i],cut=victims(this.live,p);
    const prior=this.survey();
    const feet=this.stage.robot.filter(b=>b.style==='foot').map(({b})=>[b,b.position.clone()]);
    this.current={
      p,cut,feet,pre:prior,after:this.survey(cut),value:p.price,blast:cut.length-1,
      maxShift:0,shift:0,slip:0,direction:'右',tilt:0,time:0,delay:0,
      elapsed:0,crashAt:0,groundAt:0,impulse:0,passed:false,
    };
    this.tick=0;
    this.quiet=0;
    this.frame.core.angularDamping=.26;
    for(const b of cut)b.gone=true;
    this.state='run';
    this.emit('begin',this.current);
    return true;
  }
  actuate(row){
    const f=field(this.spec,this.tick);
    if(this.spec.ice&&this.spec.slide&&this.rows.length%2){
      f.x=-f.x;f.z=-f.z;
    }
    const dtInv=1/dt;
    const step=row.p.charge?13:113;
    const down=(POST_H+.09)*clamp(this.tick/step,0,1);
    for(const p of this.live){
      if(p.gone&&!row.cut.includes(p))continue;
      const b=p.b,cut=p.gone;
      if(!b.world)continue;
      if(cut&&this.tick===step){
        p.g.visible=false;
        this.world.removeBody(b);
        b.position.set(p.x,y0-POST_H-.09,p.z);
        if(p===row.p)this.emit('down',row);
        continue;
      }
      b.velocity.set((p.x+f.x-b.position.x)*dtInv,(y0-(cut?down:0)-b.position.y)*dtInv,(p.z+f.z-b.position.z)*dtInv);
      b.aabbNeedsUpdate=true;
    }
    this.world.broadphase.dirty=true;
    this.floor=f;
    if(this.frame.split)return;
    const v=(x,y,z)=>new this.C.Vec3(x,y,z);
    const {core}=this.frame;
    if(f.speed>0){
      // q = rho v² / 2. CdA for the porous load-bearing shell. Apply slightly
      // above the centre of mass to represent the shoulders and cargo.
      const factor=.5*1.225*([13,5].includes(this.spec.pose)?1.24:1.03)*f.speed**2;
      core.applyForce(v(this.angle.x*factor,0,this.angle.z*factor),v(0,.38,0));
    }
    if(row.p.charge&&this.tick===step){
      const lower=core;
      const origin=row.p;
      const x=lower.position.x-origin.x,z=lower.position.z-origin.z;
      const gain=.68/Math.max(1.1,Math.hypot(x,z));
      const impulse=v(x*gain,1.02,z*gain);
      impulse.scale(lower.mass,impulse);
      const rx=clamp(-x,-2.42,2.42),rz=clamp(-z,-1.7,1.7);
      lower.applyImpulse(impulse,v(rx,TOP-lower.position.y,rz));
      row.impulse=impulse.length();
      this.emit('blast',row);
    }
  }
  observe(row){
    const rig=this.frame;
    const tilt=Math.max(...rig.bodies.map(radians));
    const p=centroid(this.stage.robot.concat(this.stage.rack)),q=row.pre.center;
    const shift=distance(p,q);
    if(shift>row.shift){
      row.shift=shift;
      row.direction=labels[polar(p.x-q.x,p.z-q.z)];
    }
    row.tilt=Math.max(tilt,row.tilt);
    for(const [b,start] of row.feet){
      row.slip=Math.max(row.slip,Math.hypot(b.position.x-start.x-this.floor.x,b.position.z-start.z-this.floor.z));
    }
    row.delay=tilt>.59?row.delay+1:0;
    if(row.delay>=12||rig.core.position.y<this.coreY-.71||this.live.every(p=>p.gone)){
      row.crashAt=this.tick;this.state='fall';
      rig.release();this.emit('crash',row);
      return;
    }
    const stress=this.spec.wind||this.spec.quake||this.spec.slide;
    const elapsed=this.tick>=(stress?198:114);
    // Passive rotary damper after the pulse. A cycle is accepted only
    // after both linear and angular motion stay small for 32 steps.
    if(this.tick>260)rig.core.angularDamping=.77;
    const rest=elapsed&&rig.bodies.every(b=>b.velocity.lengthSquared()<.023&&b.angularVelocity.lengthSquared()<.0081);
    this.quiet=rest?this.quiet+1:0;
    if(this.quiet>=32){
      this.freeze();
      row.passed=true;
      this.score.push(row.value);
      this.safe++;
      this.state=this.safe===this.spec.goal?'pass':'ready';
      this.end();
    }else if(this.tick>=720){
      row.timeout=true;
      this.state='fail';this.end();
    }
  }
  end(){
    const r=this.current;
    r.elapsed=this.tick;
    this.rows.push(r);
    this.emit('end',r);
  }
  fall(row){
    const age=this.tick-row.crashAt;
    if(age===29)this.frame.separate();
    if(!row.groundAt){
      for(const e of this.world.contacts){
        if((e.bi.invMass&&e.bj.invMass)||e.multiplier<240)continue;
        const place=e.bi.position.vadd(e.ri);
        if(place.y>1.6)continue;
        row.groundAt=this.tick;
        this.emit('hit',place);break;
      }
    }
    if(age>=(this.spec.moon?450:314)){
      this.state='fail';this.end();
    }
  }
  step(){
    if(!this.active)return false;
    const row=this.current;
    row.time=++this.tick*dt;
    this.actuate(row);
    this.world.step(dt);
    for(const p of this.live)if(p.g.visible)p.g.position.copy(p.b.position);
    if(this.state==='run'){
      this.frame.sync();
      this.measure();
      this.observe(row);
    }else this.fall(row);
    return true;
  }
}
