import {PIN_COM,PIN_Z,DECK_END} from './physics.js?v=realism20261210r1';
const HOME=1.37,LOW=.290,FRONT=PIN_Z+.57,BACK=DECK_END-.52,clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)},lerp=(a,b,t)=>a+(b-a)*ease(t);
// Compressed automatic spotting cycle; the stopped bodies are owned by the machinery.
export class Pinsetter{
 constructor(physics,onSound=()=>{}){this.p=physics;this.sound=onSound;this.reset()}
 reset(){this.active=false;this.t=0;this.table=HOME;this.sweepY=.99;this.sweepZ=FRONT;this.grip=0;this.belt=0;this.label='';this.returnT=-1;this.heldIds=new Set();this.offsets=new Map()}
 start(fresh,onDone){this.reset();this.fresh=fresh;this.onDone=onDone;this.active=true;this.loaded=false;this.down=this.p.knocked();this.up=this.p.pins.filter(p=>!p.removed&&!this.down.includes(p));this.clearPins=fresh?this.p.pins.filter(p=>!p.removed):this.down;this.starts=new Map(this.p.pins.map(p=>{const b=p.body,q=b.quaternion,a=q.vmult({x:0,y:1,z:0},b.position.clone());return [p.id,{x:b.position.x,y:b.position.y,z:b.position.z,q:q.clone(),extent:.061+.16*Math.abs(a.z)}]}));this.p.removeBall();this.lastStage=-1;for(const p of this.up){const a=this.starts.get(p.id);this.offsets.set(p.id,{x:a.x-p.home.x,z:a.z-p.home.z})}this.heldIds=new Set(fresh?[]:this.up.map(p=>p.id))}
 finishNow(){if(!this.active)return;this.skipping=true;try{this.step(99)}finally{this.skipping=false}}
 step(dt){if(this.returnT>=0)this.returnT+=dt;if(!this.active)return;const t=this.t=Math.min(5.15,this.t+Math.max(0,dt)),fresh=this.fresh,stage=t<.55?0:t<1.35?1:t<1.65?2:t<2.35?3:t<3.22?4:t<3.62?5:t<4.35?6:t<4.60?7:8;
 if(stage!==this.lastStage){this.lastStage=stage;if(!this.skipping)this.sound(stage===2||stage===7?'clack':stage===4?'sweep':'motor')}
 this.label=['ガード下降','ピン検出','グリッパー閉鎖','残ピンを持ち上げる','デッドウッド回収','スイーパー復帰','ピン再配置','グリッパー開放','装置復帰'][stage];
 this.sweepY=t<.55?lerp(.99,.095,t/.55):t<4.60?.095:lerp(.095,.99,(t-4.60)/.55);
 this.sweepZ=t<2.35?FRONT:t<3.22?lerp(FRONT,BACK,(t-2.35)/.87):t<3.62?lerp(BACK,FRONT,(t-3.22)/.40):FRONT;
 this.belt=t>=2.35&&t<4.6?Math.min(1,(t-2.35)*3):0;
 this.table=fresh?(t<3.62?HOME:t<4.35?lerp(HOME,LOW,(t-3.62)/.73):t<4.60?LOW:lerp(LOW,HOME,(t-4.60)/.55)):(t<.55?HOME:t<1.35?lerp(HOME,LOW,(t-.55)/.80):t<1.65?LOW:t<2.35?lerp(LOW,HOME,(t-1.65)/.70):t<3.62?HOME:t<4.35?lerp(HOME,LOW,(t-3.62)/.73):t<4.60?LOW:lerp(LOW,HOME,(t-4.60)/.55));
 this.grip=fresh?(t<3.22?0:t<4.35?1:t<4.60?1-ease((t-4.35)/.25):0):(t<1.35?0:t<1.65?ease((t-1.35)/.30):t<4.35?1:t<4.60?1-ease((t-4.35)/.25):0);
 if(!fresh&&t>=1.35){for(const p of this.up){const a=this.starts.get(p.id),b=p.body,lift=t<4.60?Math.max(0,this.table-LOW):0,k=ease((t-1.35)/.30);b.position.set(a.x,lerp(a.y,PIN_COM+.002,k)+lift,a.z);b.quaternion.set(a.q.x*(1-k),a.q.y*(1-k),a.q.z*(1-k),a.q.w*(1-k)+k);b.quaternion.normalize();b.velocity.setZero();b.angularVelocity.setZero();b.aabbNeedsUpdate=true}}
 if(t>=2.35&&!this.loaded){for(const p of this.clearPins){const a=this.starts.get(p.id),b=p.body,z=Math.min(a.z,this.sweepZ-a.extent);const travel=Math.max(0,a.z-z),tip=this.up.includes(p)?ease(travel/.23):0;b.position.z=z;b.position.y=lerp(a.y,.064,tip)-Math.min(.75,Math.max(0,DECK_END-z)*.85);b.position.x=a.x;if(tip>0){const angle=-Math.PI*.48*tip;b.quaternion.set(Math.sin(angle/2),0,0,Math.cos(angle/2))}b.aabbNeedsUpdate=true}}
 if(t>=3.22&&!this.loaded){if(fresh){this.p.rack();this.heldIds=new Set(this.p.pins.filter(p=>!p.removed).map(p=>p.id));this.offsets.clear()}else for(const p of this.down){this.p.world.removeBody(p.body);p.removed=true}this.loaded=true}
 if(fresh&&this.loaded){for(const p of this.p.pins){if(p.removed)continue;p.body.position.y=PIN_COM+.002+(t<4.60?Math.max(0,this.table-LOW):0);p.body.velocity.setZero();p.body.angularVelocity.setZero();p.body.aabbNeedsUpdate=true;p.body.sleep()}}
 if(t>=5.15){this.active=false;this.returnT=0;this.table=HOME;this.sweepY=.99;this.sweepZ=FRONT;this.grip=0;this.belt=0;this.label='';this.heldIds.clear();this.offsets.clear();for(const p of this.p.pins)if(!p.removed){p.body.aabbNeedsUpdate=true;p.body.sleep()}const done=this.onDone;this.onDone=null;done?.()}}
}
