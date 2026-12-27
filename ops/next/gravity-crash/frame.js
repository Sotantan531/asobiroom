// The pilot locks the servos for a test. Carry its exact collision surfaces
// as one rigid body until a fall, instead of iterating 15 rigid joints every
// step. Split back at the actual centre of each limb with conserved velocity.
import {centroid,W,D,TIER} from './statics.js';
import {loadFriction,cull} from './bearing.js';
import {TOP} from '../../gravity-crash/assembly.js?v=20261220';

export function fixture(T,C,stage,s){
  const {world,robot,posts,links}=stage;
  const v=(x,y,z)=>new C.Vec3(x,y,z);
  const plate=posts[0].b.material,body=robot[0].b.material;
  const gravity=[9.82,3.71,1.62][s.moon];
  world.gravity.y=-gravity;
  loadFriction(C,world);cull(C,world);
  const foot=world.getContactMaterial(plate,body);
  foot.friction=s.ice?.032:.63;
  foot.restitution=.025;
  // Multiple simultaneous bottom contacts must not multiply the available
  // friction beyond the horizontal force the supports can actually carry.
  world.solver.iterations=18;
  world.solver.tolerance=1e-5;
  for(const r of robot)if(r.style==='prop'){
    // Some compound cargo is balanced on a bevel below the nominal boot
    // plane. Start just clear of the surface rather than firing out of it.
    r.b.updateAABB();
    const shim=Math.max(0,TOP-r.b.aabb.lowerBound.y);
    r.b.position.y+=shim;
    r.g.position.y+=shim;
  }
  const rack=stage.rack=[];
  const height=s.tower*2*TIER;
  if(height){
    const material=new C.Material('ribbed steel');
    for(const surf of [body,material,plate]){
      world.addContactMaterial(new C.ContactMaterial(material,surf,{
        friction:s.ice&&surf===plate?.03:.72,restitution:.018,
        contactEquationStiffness:1e8,contactEquationRelaxation:4,
      }));
    }
    for(let i=0;i<s.tower*2;i++){
      const b=new C.Body({mass:10.8,material,collisionFilterGroup:4,collisionFilterMask:-1,
        allowSleep:false,linearDamping:.14,angularDamping:.22,position:v(0,TOP+(i+.5)*TIER,0)});
      for(const z of [-1,1])b.addShape(new C.Box(v(W*.5,.075,D*.5)),v(0,z*(TIER-.15)*.5,0));
      for(const x of [-1,1])for(const z of [-1,1]){
        b.addShape(new C.Box(v(.132,(TIER-.3)*.5,.132)),v(x*(W*.5-.25),0,z*(D*.5-.25)));
      }
      const g=new T.Group();g.position.copy(b.position);
      stage.scene.add(g);world.addBody(b);
      rack.push({b,g,size:[W,TIER,D],index:i});
    }
    for(const p of robot){
      p.b.position.y+=height;p.initialY+=height;
      p.g.position.copy(p.b.position);
    }
  }
  // Bolted scaffolding and boot clamps hold during an operating test.
  // Each tier becomes a separate dynamic body on structural failure.
  const structure=robot.concat(rack);
  const center=centroid(structure);
  const core=new C.Body({
    position:v(center.x,center.y,center.z),mass:center.mass,
    collisionFilterGroup:2,collisionFilterMask:1|4,material:body,
    allowSleep:false,linearDamping:.087,angularDamping:.205,
  });
  for(const link of links)world.removeConstraint(link.j);
  const inertia=v(0,0,0);
  for(const r of structure){
    const b=r.b;
    world.removeBody(b);
    r.offset=b.position.vsub(core.position);
    r.rotation=b.quaternion.clone();
    // Fold the local tensor onto world axes and apply the parallel-axis
    // theorem. Cannon stores the diagonal of the inertia in the body basis.
    const [x,y,z]=r.size.map(n=>n/2);
    const local=v();
    C.Box.calculateInertia(v(x,y,z),b.mass,local);
    for(const axis of ['x','y','z']){
      const e=v();e[axis]=1;
      const d=b.quaternion.vmult(e);
      for(const k of ['x','y','z'])inertia[k]+=d[k]*d[k]*local[axis];
      inertia[axis]+=b.mass*(r.offset.lengthSquared()-r.offset[axis]**2);
    }
    for(const [i,shape] of b.shapes.entries()){
      const offset=r.offset.vadd(b.quaternion.vmult(b.shapeOffsets[i]));
      const q=b.quaternion.mult(b.shapeOrientations[i]);
      core.addShape(shape,offset,q);
    }
  }
  core.inertia.copy(inertia);
  core.invInertia.set(1/inertia.x,1/inertia.y,1/inertia.z);
  core.updateInertiaWorld(true);
  world.addBody(core);
  const d=v();
  function sync(){
    for(const r of structure){
      const b=r.b;
      core.quaternion.vmult(r.offset,d);
      core.position.vadd(d,b.position);
      core.quaternion.mult(r.rotation,b.quaternion);
      core.angularVelocity.cross(d,b.velocity);
      b.velocity.vadd(core.velocity,b.velocity);
      b.angularVelocity.copy(core.angularVelocity);
      b.aabbNeedsUpdate=true;
    }
  }
  let split=false;
  function release(){
    if(split)return;
    sync();split=true;
    world.removeBody(core);
    for(const part of structure){
      const {b,style}=part;
      b.previousPosition.copy(b.position);
      b.previousQuaternion.copy(b.quaternion);
      for(const shape of b.shapes)shape.body=b;
      if(!rack.includes(part)){
        b.collisionFilterGroup=style==='prop'?8:2;
        b.collisionFilterMask=1|4;
      }
      b.linearDamping=.045;
      b.angularDamping=.17;
      b.updateInertiaWorld(true);
      world.addBody(b);
    }
    for(const l of links){
      const {a,b,anchor}=l;
      if(a.style==='prop'||b.style==='prop'){
        l.broken=true;continue;
      }
      const u=v(anchor.x*a.g.scale.x,anchor.y*a.g.scale.y,anchor.z*a.g.scale.z);
      const joint=a.b.pointToWorldFrame(u),other=b.b.pointToLocalFrame(joint);
      const axis=b.b.position.vsub(a.b.position);
      if(axis.lengthSquared()<1e-7)axis.set(0,1,0);else axis.normalize();
      const neck=b.style==='head',end=['hand','foot','shoe'].includes(b.style);
      const angle=neck?.38:end?.58:b.style==='chest'?.36:1.16;
      const c=new C.ConeTwistConstraint(a.b,b.b,{
        pivotA:u,pivotB:other,axisA:a.b.vectorToLocalFrame(axis),axisB:b.b.vectorToLocalFrame(axis),
        angle,twistAngle:angle*.54,maxForce:13000,collideConnected:false,
      });
      l.j=c;world.addConstraint(c);
    }
    world.solver.iterations=Math.max(26,world.solver.iterations);
    world.broadphase.dirty=true;
  }
  function separate(){
    // Exclude overlaps between neighbouring pads until the shell has bent.
    // Dynamic bodies still collide with supports, floors and other tiers.
    for(const {b} of robot)b.collisionFilterMask|=2|8;
    world.broadphase.dirty=true;
  }
  return {core,gravity,sync,release,separate,bodies:[core],get split(){return split}};
}
