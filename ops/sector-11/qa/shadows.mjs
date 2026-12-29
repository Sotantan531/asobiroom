// Exercise the real scissored depth targets, per-view clocks and state
// restoration without a GPU. Pixel checks are separate in lightfield.py.
import assert from 'node:assert/strict';
import * as T from '../../../sector-11/engine/three.js';
import {sun} from '../../../sector-11/engine/sun.js';
import {materials} from '../../../sector-11/engine/shade.js';
import {wingUniforms} from '../../../sector-11/engine/wingShadows.js';
import {beam,reading,cloisterMoon} from '../../../sector-11/world/moon.js';

const {solid,glazing,uniforms:u}=materials({});
for(const name of wingUniforms)assert(u[name]);
const old={},base={},scene={overrideMaterial:old},log=[];
let current=base,pass,interrupt=false;
const renderer={
  getRenderTarget(){return current;},
  setRenderTarget(target){current=target;},
  render(s,cam){
    const {uniforms,side,colorWrite}=s.overrideMaterial;
    assert.equal(s,scene);assert.equal(cam,pass.cam);
    assert(!colorWrite&&side===T.DoubleSide);
    const a=uniforms.bottom.value,b=uniforms.top.value;
    const {volume,moving,zones}=pass;
    const p=new T.Vector3().lerpVectors(a,b,.5);
    const projected=p.clone().applyMatrix4(u[['uSun','uCourtSun','uShelfSun'][volume]].value);
    const ray=[beam,cloisterMoon,reading][volume];
    const near=p.clone().add(new T.Vector3(-1,ray.fall,-ray.drift)).project(cam);
    for(const key of ['x','y']){
      assert(Math.abs(projected[key])<1);
      assert(Math.abs(near[key]-projected[key])<1e-6);
    }
    assert(near.z<projected.z);
    assert(!zones.misses(new T.Box3(a,b)));
    for(const axis of ['x','y','z']){
      const left=new T.Box3(a.clone(),b.clone());
      left.max[axis]=a[axis]-.0001;
      const right=new T.Box3(a.clone(),b.clone());
      right.min[axis]=b[axis]+.0001;
      assert(zones.misses(left)&&zones.misses(right));
    }
    const {width:w,height:h,viewport,scissor,scissorTest,depthTexture}=current;
    assert(depthTexture.isDepthTexture);
    if(volume){
      assert(scissorTest);
      assert.equal(w,h*.75);
      assert.deepEqual(scissor.toArray(),[0,(volume-1)*h/2,w,h/2]);
      assert(scissor.equals(viewport));
      const texel=u.uWingTexel.value.getComponent(Number(moving));
      assert.equal(texel*w,1);
    }else{
      assert(!scissorTest);
      assert.deepEqual(viewport.toArray(),[0,0,w,h]);
      assert.equal(w,h);
      assert.equal(u.uShadowTexel.value.getComponent(Number(moving))*w,1);
    }
    log.push([volume,Number(moving),w,h,current]);
    if(interrupt)throw Error('context lost');
  }
};
const yard={select(cam,detail,depth,zones,moving){
  assert.equal(detail,1);assert(depth&&cam.isOrthographicCamera);
  const volume=zones.has('nave')?0:zones.has('court')?1:zones.has('reading')?2:-1;
  assert(volume>=0);
  pass={cam,moving,volume,zones};
}};
const light=sun(renderer,scene,yard,u);
const run={};
let renders=0,checks=0;
function check(t,q,rooms,expected,state=run){
  const start=log.length;
  light.render(t,q,null,rooms?new Set(rooms.split(' ')):null,state);
  assert(current===base&&scene.overrideMaterial===old);
  const lines=log.slice(start);
  assert.equal(lines.map(([v,d])=>v*2+d).join(''),expected);
  if(!q)assert.deepEqual([u.uShadowEnable.value,...u.uWingOn.value.toArray()],[0,0,0]);
  for(const [v,d,,,target] of lines){
    const key=[['uShadow','uMovingShadow'],['uFixedWing','uLiveWing']][Math.sign(v)][d];
    assert.equal(target.depthTexture,u[key].value);
  }
  renders+=lines.length;checks++;
}
check(0,0,null,'');
check(0,2,'nave','01');
check(.015,2,'nave court','23');
check(.017,2,'nave library','45');
check(.020,2,'altar reading procession','3');
assert.deepEqual([u.uShadowEnable.value,...u.uWingOn.value.toArray()],[1,1,1]);
assert.equal(log[2][4],log[4][4]);
assert.equal(log[3][4],log[5][4]);
assert.notEqual(log[2][4],log[3][4]);
check(.063,2,null,'');
check(.067,2,null,'1');
check(.084,2,null,'5');
check(.087,2,null,'3');
check(.092,2,'ossuary','');
assert.deepEqual([u.uShadowEnable.value,...u.uWingOn.value.toArray()],[0,0,0]);
check(.096,2,null,'135');
check(.097,2,null,'135',{});
check(0,2,null,'135');
check(.5,3,null,'012345');
check(.5369,3,null,'');
check(.5371,3,null,'135');
check(.538,1,null,'012345');
check(.6549,1,null,'');
check(.6551,1,null,'135');
check(.7,0,null,'');
assert.equal(log.at(-1)[4].width,3);
check(.8,1,'cloister reading','2345');
light.invalidate();
check(.816,1,null,'012345');
light.invalidate();interrupt=true;
assert.throws(()=>light.render(1,1,null,null,run),/context lost/);
assert(current===base&&scene.overrideMaterial===old);
interrupt=false;
check(1,1,null,'012345');
const targets=new Set(log.map(e=>e[4])),released=new Set();
assert.equal(targets.size,4);
for(const t of targets)t.addEventListener('dispose',()=>released.add(t));
light.dispose();solid.dispose();glazing.dispose();
assert.equal(released.size,4);
console.log(JSON.stringify({checks,renders,volumes:3,targets:targets.size,released:released.size}));
