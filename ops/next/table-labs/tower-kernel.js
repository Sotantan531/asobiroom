import {accelerate} from './tower-solver.js';
import {tower,allowed} from './tower.js';
import {restoreBodies,sample} from './tower-state.js';

// Same mass, friction, contact and collapse thresholds as the original DEV
// tower. Keep simulation at 120 Hz even when rendering slower. Recreate a
// world at a turn boundary so replay, undo and the DEV arbiter do not depend
// on a previous user's framerate or Cannon's transient contact cache.
export const dt=1/120, airborne=132, settling=300;
export function stack(C,p,index=null,contact=null,fast=true) {
  if(index!==null&&!allowed(p,index))throw Error('Cannot pull that block');
  const world=new C.World({gravity:new C.Vec3(0,-9.82,0)});
  if(fast)accelerate(C,world);
  world.solver.iterations=24;
  world.defaultContactMaterial.friction=.58;
  world.defaultContactMaterial.restitution=.02;
  const ground=new C.Body({mass:0,shape:new C.Plane()});
  ground.quaternion.setFromEuler(-Math.PI/2,0,0);
  world.addBody(ground);
  const bodies=Array.from({length:54},()=>{
    const body=new C.Body({
      mass:.08,shape:new C.Box(new C.Vec3(1.35,.13,.435)),linearDamping:.2,angularDamping:.28
    });
    if(contact)body.addEventListener('collide',ev=>contact(body,ev));
    return body;
  });
  restoreBodies(p,bodies);
  for(const [i,body] of bodies.entries())if(i!==index)world.addBody(body);
  const predicted=index===null?null:tower.play(p,[index,0]);
  let tick=0,collapse=null,final=null;
  function next() {
    if(final||!predicted)return;
    world.step(dt);
    if(++tick===airborne){
      const b=bodies[index],h=18+Math.floor(p.ply/3),x=(p.ply%3-1)*.92,odd=h%2===1;
      b.position.set(odd?x:0,.29+h*.262,odd?0:x);
      b.quaternion.setFromEuler(0,odd?Math.PI/2:0,0);
      b.velocity.setZero();b.angularVelocity.setZero();b.aabbNeedsUpdate=true;
      world.addBody(b);
    }
    if(tick<airborne)return;
    if(!collapse){
      const fallen=[];
      for(const [i,{position:v}] of bodies.entries()){
        const level=Math.floor(predicted.slots[i]/3);
        if(Math.abs(v.x)>2||Math.abs(v.z)>2||v.y<.1||Math.abs(v.y-(.13+level*.262))>1)fallen.push(i);
      }
      if(fallen.length>=2)collapse={fallen,tick};
    }
    if(collapse?tick-collapse.tick>=90:tick>=airborne+settling){
      const action=[index,Number(!!collapse)];
      const frame=sample(bodies,predicted.slots);
      final={action,frame,fallen:collapse?.fallen??[]};
    }
  }
  return {bodies,next,get tick(){return tick;},get collapse(){return collapse;},get final(){return final;}};
}

export function decide(C,p,index){
  if(!allowed(p,index))return null;
  const run=stack(C,p,index);
  while(!run.final)run.next();
  return run.final;
}
