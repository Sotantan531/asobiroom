// Exercise world-space occlusion separately from the camera projection.
// In particular, standing still while opening a door must reveal its far side.
import assert from 'node:assert/strict';
import {portals} from '../../../sector-11/scene/portals.js';
import {Yard} from '../../../sector-11/engine/yard.js';
import * as T from '../../../sector-11/engine/three.js';

const empty={walls:[],stacks:[],doors:[],gates:[],boxes:[],floors:[]};
const opening={id:'oak',type:'door',at:0,w:1.2,h:2.2,rise:.4,y:0};
const wall={axis:'x',fix:0,lo:-5,hi:5,y:0,top:4,cuts:[opening]};
const slab={style:'stone',rot:0,x:0,y:0,z:0,w:3,h:2.8,dx:3,dy:0,dz:0};
const door=portals({...empty,walls:[wall],doors:[opening]});
const gate=portals({...empty,gates:[slab]});
const eye={position:{x:0,y:1.6,z:3},yaw:0};
const state={doors:[{angle:0}],gates:[{progress:0}]};
function prop(x=0,y=1,z=-3,dynamic=false){
  return {dynamic,box:{min:{x:x-.1,y:y-.1,z:z-.1},max:{x:x+.1,y:y+.1,z:z+.1}}};
}
let checks=0;
function test(clip,target,hidden,name){
  clip.prepare(eye,state);
  assert.equal(clip.hidden(target),hidden,name);
  checks++;
}
const vase=prop(), hunter=prop(0,1,-3,true), mullion=prop(0,3.12);
test(door,vase,true,'shut door');
const old=vase.clipEpoch;
eye.yaw+=.3;
test(door,vase,true,'turn');
assert.equal(vase.clipEpoch,old);
test(door,mullion,false,'fanlight above the leaf');
state.doors[0].angle=.00011;
test(door,vase,false,'first gap');
assert.notEqual(vase.clipEpoch,old);
const gap=vase.clipEpoch;
test(door,hunter,false,'moving statue in the gap');
hunter.box=prop(2).box;
test(door,hunter,true,'statue behind wall');
hunter.box=prop().box;
test(door,hunter,false,'statue returned');
state.doors[0].angle=-.9;
test(door,vase,false,'open to either side');
assert.equal(vase.clipEpoch,gap);
eye.position.x=2;
test(door,vase,true,'moved behind jamb');
eye.position.x=0;
test(door,vase,false,'returned');
state.doors[0].angle=0;
test(door,vase,true,'shut again');
eye.position.z=-1;
test(door,vase,false,'crossed door');
eye.position.z=3;
test(door,vase,true,'same side as at start');
test(gate,vase,true,'locked gate');
for(let i=0;i<4;i++){
  state.gates[0].progress=.25;
  test(gate,vase,true,'sliding');
  state.gates[0].progress=.5;
  test(gate,vase,false,'edge of sliding gate');
  state.gates[0].progress=1;
  test(gate,vase,false,'fully open');
  state.gates[0].progress=0;
  test(gate,vase,true,'new game');
}
// A rebuilt selector must never reuse a panel from an earlier camera.
state.doors[0].angle=.8;
test(door,vase,false,'different set of portals');
const upper=portals({...empty,floors:[{x:0,y:3,z:0,w:9,d:9}]});
const lamp=prop(0,5);
test(upper,lamp,true,'downstairs');
eye.position.y=3.1;
test(upper,lamp,false,'same storey');
eye.position.y=1.6;
test(upper,lamp,true,'back downstairs');
// The chain drive rests between strokes. Its links are not per-frame
// movers, but their support boxes do change during a winding stroke.
const drive=new Yard(new T.Scene(),null,true);
const link=drive.put('link',{x:2,y:1,z:-3,room:'works'});
const part=new T.BoxGeometry(.2,.2,.2);
part.computeBoundingSphere();part.computeBoundingBox();
drive.updateBounds(link,part);
state.doors[0].angle=0;
test(door,link,true,'moving chain behind wall');
link.matrix.setPosition(0,3.1,-3);
drive.updateBounds(link,part);
test(door,link,false,'same viewpoint after lifting chain');
part.dispose();drive.dispose();

// A short step can expose a previously hidden object. Reusing a decision
// to submit an extra mesh is harmless. Reusing a rejection is not.
const col={x:0,y:0,z:0,r:.5,h:4};
const aisle=portals({...empty,piers:[col]});
const edge=prop(.45,1);
test(aisle,edge,true,'near tangent');
eye.position.x=.15;
test(aisle,edge,false,'small step reveals edge');
eye.position.x=0;
test(aisle,prop(0,1,.25),false,'in front of column');
test(aisle,prop(0,1,-.18),false,'straddles column');
test(aisle,prop(0,7),false,'above capital');
test(aisle,prop(0,-2),false,'below foot');
test(aisle,prop(1.2),false,'beside column');
for(let i=0;i<96;i++){
  const a=i*Math.PI/48,dx=Math.sin(a),dz=Math.cos(a);
  eye.position={x:4*dx,y:1.3,z:4*dz};
  test(aisle,prop(-2*dx,1.6,-2*dz),true,'opposite side');
  test(aisle,prop(-2*dx+dz,1.6,-2*dz-dx),false,'past shaft');
}
console.log(checks,'occlusion checks passed');
