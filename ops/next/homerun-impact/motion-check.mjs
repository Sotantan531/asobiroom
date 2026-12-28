// Invoked from verify.mjs after registering the same in-memory game modules.
// No GL context required. Only the jersey decal and shadow canvas are stubbed.
import assert from 'node:assert/strict';

export async function verifyMotion(){
  const T=await import('dev:/billiards/vendor/three.module.min.js');
  const {createClub}=await import('dev:/homerun/club.js');
  const {seatingPlan,along}=await import('dev:/next/homerun-impact/stadium.js');
  const {dimensions}=await import('dev:/homerun/park.js?v=20261220c');
  for(const venue of ['classic','bay','dome']){
    const sizes=dimensions(venue,true),plan=seatingPlan(sizes);
    for(const side of [1,-1]){
      const row=plan.find(s=>s.kind==='bench'&&s.side===side);
      const [x,z]=along(side,24,18.288);
      assert.ok(Math.hypot(row.x-x,row.z-z)<1e-7);
      assert.ok(Math.abs(row.length-24)<1e-7);
      const wing=plan.find(s=>s.kind==='line'&&s.side===side);
      const [px,pz]=along(side,side===1?sizes.right:sizes.left,0);
      assert.ok(Math.hypot(wing.x+side*wing.length/2*Math.cos(wing.yaw)-px,
        wing.z-side*wing.length/2*Math.sin(wing.yaw)-pz)<1e-6);
    }
    for(const row of plan.filter(s=>s.kind==='home')){
      assert.ok(Math.abs(Math.hypot(row.x,row.z)-18.288)<.085);
    }
  }
  console.log('Foul poles, dugout offsets and backstop clearances OK in 3 parks');
  const {releasePhase,releasePoint,pitchedFrame}=await import('dev:/next/homerun-impact/mound.js');
  const noop=()=>{};
  globalThis.document={createElement:()=>({getContext:()=>({scale:noop,fillText:noop,strokeText:noop,
    createRadialGradient:()=>({addColorStop:noop}),fillRect:noop})})};
  const scene=new T.Scene(),club=createClub(T,scene,{batTrail:noop});
  delete globalThis.document;
  const {hitterRig,pitcherRig,batSweet}=club;
  const pos=new T.Vector3();
  const pitch={kind:0,duration:.46,start:0,bx:.045,by:.1,x:0,y:1,flutter:0};
  const near=(a,b,tol=1e-8)=>assert.ok(a.distanceTo(b)<tol,JSON.stringify({a,b}));
  const plate=new T.Vector3(0,1,0);
  const frame=(time)=>new T.Vector3().copy(pitchedFrame(pitch,time));
  const start=pitch.duration*releasePhase;
  const front=pitcherRig.legs[1].shoe;
  const anchor=new T.Vector3();
  const prev=[new T.Vector3(),new T.Vector3()];
  function continuity(rig,first){
    rig.limbs.forEach(({elbow},i)=>{
      if(!first)near(elbow.position,prev[i],.027);
      prev[i].copy(elbow.position);
    });
    for(const l of rig.legs){
      assert.ok(Math.abs(l.upper.scale.y+l.lower.scale.y-.906)<.013);
    }
  }
  for(let k=-900;k<=810;k++){
    const time=start+k/1000;
    club.updatePitcher(pitch,time,time<0?'windup':'pitch');
    if(k===-94)anchor.copy(front.position);
    if(k>=-94)near(front.position,anchor);
    if(k===-114)assert.ok(club.pitcher.userData.trunk.rotation.y<-.46);
    if(k===0){
      near(pitcherRig.limbs[0].hand.position,frame(time));
      near(club.ball.position,new T.Vector3().copy(releasePoint));
    }
    continuity(pitcherRig,k===-900);
  }
  near(frame(pitch.duration),plate);
  for(const side of [1,-1]){
    for(let k=-800;k<=340;k++){
      const dt=k/1000;
      club.updateBatter({x:0,y:1},dt,side,false,.07-dt);
      if(k===0){
        assert.ok(club.batter.userData.trunk.rotation.y*side<-.28);
        anchor.copy(hitterRig.legs[1].shoe.position);
      }
      if(k>=0)near(hitterRig.legs[1].shoe.position,anchor);
      continuity(hitterRig,k===-800);
    }
    for(let i=0;i<2500;i++){
      const x=(i%51-25)*.034,y=.25+(i%37)*1.70/36,delta=-.138+i%103*.002;
      club.updateBatter({x,y,delta},.07,side,false,-delta);
      near(batSweet.getWorldPosition(pos),plate.set(x,y,0));
      for(const limb of hitterRig.limbs){
        assert.ok(Math.abs(limb.upper.scale.y+limb.lower.scale.y-.724)<.001);
      }
      for(const leg of hitterRig.legs){
        assert.ok(Math.abs(leg.upper.scale.y+leg.lower.scale.y-.906)<.012);
      }
    }
  }
  club.resetDefense();
  club.update(true);
  for(const mesh of club.resting)assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
  console.log('Release, kinetic sequence, planted feet and 5000 left/right contact poses OK');
}
