// Independent, read-only sampling for the shooting studio and shot review.
// A review retains the exact launch vector, time of contact and torque. A
// preview uses the same solver at neutral aim and consumes no match randoms.
import { T, vec, clamp, smooth, Batch } from './engine.js?v=kyudo20261227';
import { buildArchers, dress } from './archers.js?v=kyudo20261227';
import { buildGear, FORWARD, LENGTH } from './gear.js?v=kyudo20261227';
import { poseShooter } from './shooter.js?v=kyudo20261227';
import { shootingForm, carryForm } from './form.js?v=kyudo20261227';
import { TEMPO, COLLEGE_PRESETS, TSUNOMI, solveRelease, flightAt } from './flight.js?v=kyudo20261227';
import { timingFor, formFor } from './shooting-profile.js?v=kyudo20261227';
import { prepTime, readyAt, nockingCue } from './yatsugae.js?v=kyudo20261227';
import { CompatibilityRenderer } from './software.js?v=kyudo20261227';
import { POWER_STROKE } from './bows.js?v=kyudo20261227';
import { makeTarget } from './mato.js?v=kyudo20261227';
import { TARGETS } from './targets.js?v=kyudo20261227';

export const cameras={
  upper:'上半身',front:'正面',back:'背面',side:'脇正面',target:'的側',right:'馬手側',
  top:'上方',leftHand:'弓手の手元',rightHand:'馬手の手元',arrow:'飛翔追従',impact:'矢所',
};
export const guides=['肩の水平線','中心線','矢の水平線','馬手肘の軌道','馬手拳の軌道','弓手の軌道','打起しの高さ','大三の位置','会の位置'];
const views={
  upper:[.12,.024,1.99],front:[0,.03,5.68],back:[Math.PI,.03,5.6],side:[.68,.13,3.48],
  target:[-1.62,.06,3.4],right:[1.64,.048,3.28],top:[.22,1.54,3.5],
  leftHand:[-.6,.07,.32],rightHand:[-.58,.32,.378],arrow:[.94,.21,1.52],impact:[1.45,.07,1.04],
};
const zero={x:0,y:0};
export function timeline(cfg,kind,recording) {
  const k=timingFor(cfg);
  const feet=1.78, breathe=feet+prepTime(kind)*k.prep;
  const uchi=breathe+.63*k.prep, hiki=uchi+TEMPO.uchi*k.uchi, kai=hiki+TEMPO.hiki*k.hiki;
  const shot=recording?.shot;
  const release=recording?.early ? .35 : kai+(recording?clamp(recording.kai||.35,.35,18):3.1*k.kai);
  const end=release+Math.max(2.38,(shot?.contactTime||0)+.7);
  const marks={
    '足踏み':.05, '胴造り':feet+.6*k.prep,
    '弦返し':feet+(kind==='haya'?5.55:2.95)*k.prep,
    '矢番え':feet+(kind==='haya'?9.4:6.8)*k.prep,
    ...(kind==='haya'?{'取矢':feet+8.62*k.prep,'待機':feet+12.64*k.prep}:{}),
    '弓構え':feet+(readyAt(kind)+3.8)*k.prep, '打起し':hiki-.01,
    '大三':hiki+TEMPO.daisan*k.hiki, '引分け':hiki+1.74*k.hiki,'会':kai+.18,
    '離れ':release, '残心':release+.55,'弓倒し':release+1.57,
  };
  if (recording?.early) for(const key of Object.keys(marks).slice(0,-3)) delete marks[key];
  if(shot) marks['着弾']=release+shot.contactTime;
  function sample(t){
    if(t>=release) {
      const age=t-release;
      return {phase:'aftermath',age,step:1,label:age<.22?'離れ':age<1.08?'残心':'弓倒し'};
    }
    // The movements before a recorded launch are an illustration of the
    // saved profile, never claimed to be tracked hand inputs.
    if(recording?.early) return {phase:'kai',age:0,step:1,label:'離れの直前'};
    if(t<breathe){
      const age=Math.max(0,t-feet)/k.prep;
      return {phase:'prep',age,step:clamp(t/feet,0,1),
        label:t<feet?'足踏み':nockingCue(kind,age,cfg.style,cfg.shooting,recording?.row,recording?.goal)[0]};
    }
    if(t<uchi) return {phase:'breathe',age:t-breathe,step:1,label:'弓構え'};
    if(t<hiki) return {phase:'uchi',age:(t-uchi)/k.uchi,step:1,label:'打起し'};
    if(t<kai) return {phase:'hiki',age:(t-hiki)/k.hiki,step:1,label:t<=marks['大三']+.08?'大三':'引分け'};
    return {phase:'kai',age:t-kai,step:1,label:'会'};
  }
  return {sample,marks,end,release,uchi,kai};
}

export function launch(cfg,recording) {
  if(recording) {
    const form=carryForm(recording.form);
    // Keep old review coordinates (including a raised shooting deck).
    return {...recording,form:{...form,shooting:cfg.shooting},releasedAt:0};
  }
  const form=shootingForm(cfg,'kai',3,0,0,zero,zero,0,100);
  const shot=solveRelease(cfg,form,zero,0,100,3,zero,()=>.5,{x:0,y:.27,z:-28});
  return {form,shot,releasedAt:0,snap:.105,
    turn:Math.PI*(TSUNOMI[cfg.tsunomi]?.turn||1)*(.8+.4*(cfg.torque??.5))};
}

export function setArrow(arrow,flight,t){
  const {shot,form}=flight;
  const contact=shot.contactTime;
  const age=Math.min(t,contact);
  const state=flightAt(shot,age);
  const travel=shot.drag ? -shot.speed*Math.expm1(-shot.drag*age)/shot.drag : shot.speed*age;
  const nocked=1-smooth((travel-POWER_STROKE*form.stretch)/.4);
  const dir=vec(state.vx,state.vy,state.vz).normalize().lerp(form.dir,nocked).normalize();
  if(t>contact) {
    const decay=t-contact;
    dir.x+=.021*Math.sin(decay*94)*Math.exp(-12*decay);
    dir.normalize();
  }
  arrow.position.set(state.x,state.y,state.z).lerp(form.origin,nocked).addScaledVector(dir,nocked*travel-LENGTH);
  arrow.quaternion.setFromUnitVectors(FORWARD,dir);
  // Opposite fletching helicities. No change to the impact coordinates.
  arrow.rotateZ((arrow.otoya?-1:1)*Math.max(0,age-.018)*10);
}

export function studioFloor(scene) {
  const panels=new Batch();
  for(let i=-18;i<18;i++){
    const z=(i+.5)*.275;
    panels.box([0x867056,0x8a755d,0x917961,0x8a735e][Math.abs(i)%4],[0,-.032,z],[13,.061,.2735]);
  }
  panels.box(0xeedfc6,[0,-.001,0],[1.3,.001,.014]);
  const floor=panels.mesh(scene,new T.MeshStandardMaterial({roughness:.82}));
  floor.userData.stageStatic=true;
  const h=new T.HemisphereLight(0xfff7ec,0xa2bab7,1.46);
  const key=new T.DirectionalLight(0xffeee0,2);
  key.position.set(2,4,-3);
  const edge=new T.DirectionalLight(0xcde4ff,1.76);
  edge.position.set(-2,3,2);
  scene.add(h,key,edge);
  scene.background=new T.Color('#344b4b');
  return floor;
}

export function createStage(canvas,overlay,base,uniform,recording) {
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(35,1,.003,90);
  const context=canvas.getContext('webgl2',{antialias:true,alpha:false});
  const renderer=context?new T.WebGLRenderer({canvas,context,antialias:true}):new CompatibilityRenderer(canvas);
  const floor=studioFloor(scene);
  const actors=buildArchers(scene,false,0,0);
  const human=actors.human;
  const gear=buildGear(scene,false);
  const string=gear.bow.getObjectByName('tsuru');
  // Guide samples need joints and contact points, not a remesh of the
  // entire bow for each intermediate arm pose.
  const skeleton={bow:new T.Group(),draw(){},fade(){}};
  const arrow=gear.arrowPool[0];
  const desired=base.mode==='enteki'&&!TARGETS[base.target]?.range ? base.farTarget||'enteki' : base.target;
  const target=Object.hasOwn(TARGETS,desired)?desired:'standard';
  const {skin,rim}=makeTarget(target);
  const mato=new T.Group();
  for(const mesh of [skin,rim]) {
    mesh.count=1;
    mesh.setMatrixAt(0,new T.Matrix4());
    mato.add(mesh);
  }
  mato.rotation.x=-TARGETS[target].tilt;
  scene.add(mato);
  const ctx=overlay.getContext('2d');
  const outfit=()=>uniform||COLLEGE_PRESETS[base.college]||COLLEGE_PRESETS.H;
  let flight,cfg,path,kind,tracks,view,az,el,distance,zoom=1,tick=0;
  const center=vec();
  function reset(v) {
    view=v;
    [az,el,distance]=views[v];
    zoom=1;
  }
  reset('upper');
  function rotate(x,y) {
    az+=x*.009;
    el=clamp(el+y*.007,-.98,1.56);
  }
  function magnify(amount) { zoom=clamp(zoom*amount,.36,4.8); }
  function setup(shooting,arrowKind){
    const f=formFor({shooting});
    kind=arrowKind;
    cfg={...base,target,shooting,height:1.68+.14*f.stature,build:1+.1*f.build};
    path=timeline(cfg,kind,recording);
    dress(human,cfg,outfit);
    flight=launch(cfg,recording);
    const feet=flight.form.base||{x:0,y:0};
    human.g.position.set(feet.x,feet.y,0);
    floor.position.copy(human.g.position);
    mato.position.copy(flight.shot.target);
    gear.set(cfg);
    arrow.otoya=kind==='otoya';
    tracks=null;
    return path;
  }
  function pose(time,traceOnly=false) {
    const sample=path.sample(time);
    const fired=time>=path.release;
    const {phase,age,step}=sample;
    const clock=fired?age:time-path.release;
    const pose=fired||phase==='kai'?flight.form:shootingForm(cfg,phase,age,human.g.position.x,human.g.position.y,zero,zero,0,100,flight.shot.target.x);
    const p=poseShooter({human,gear:traceOnly?skeleton:gear,pose,phase,kind,age,clock,step,
      row:recording?.row,goal:recording?.goal,priorTurn:recording?.priorTurn,flight:fired?flight:null,blend:0});
    if(traceOnly) return sample;
    arrow.visible=true;
    if(fired) setArrow(arrow,flight,age);
    else{
      arrow.position.copy(p.nock);
      arrow.quaternion.setFromUnitVectors(FORWARD,p.dir);
    }
    return sample;
  }
  const world=p=>p.clone().applyQuaternion(human.g.quaternion).add(human.g.position);
  function trace() {
    const tracks=[[],[],[]];
    const times=Array.from({length:76},(_,i)=>path.uchi+(path.kai-path.uchi)*i/75);
    for(const t of times) {
      pose(t,true);
      [human.elbowR,human.handR,human.handL].forEach((p,i)=>tracks[i].push(world(p)));
    }
    for(const name of ['打起し','大三','会']) {
      pose(path.marks[name],true);
      tracks.push([world(human.handR),world(human.handL)]);
    }
    return tracks;
  }
  function drawGuides(selected,width,height){
    ctx.clearRect(0,0,width,height);
    const a=human;
    const o=human.g.position;
    const shoulder=world(a.shoulderL), heel=world(a.feet[0].position);
    const line=(points,color,marker=false)=>{
      ctx.strokeStyle=ctx.fillStyle=color;
      ctx.lineWidth=1.5;
      ctx.beginPath();
      let pen=false;
      for(const point of points){
        const p=point.clone().project(camera);
        if(Math.abs(p.z)>1){pen=false;continue}
        const x=width*(p.x+1)/2, y=height*(1-p.y)/2;
        if(pen) ctx.lineTo(x,y);
        else ctx.moveTo(x,y);
        if(marker){ctx.moveTo(x+3,y);ctx.arc(x,y,3,0,Math.PI*2);ctx.moveTo(x,y)}
        pen=true;
      }
      ctx.stroke();
    };
    const horizontal=(p,w=.84)=>line([p.clone().add(vec(0,0,-w)),p.clone().add(vec(0,0,w))],'#f6cd78');
    if(selected.has(0)) horizontal(shoulder);
    if(selected.has(1)) line([vec(heel.x,o.y,o.z),vec(heel.x,o.y+2.04,o.z)],'#f6cd78');
    if(selected.has(2)) horizontal(arrow.position,1.2);
    for(let i=3;i<9;i++) if(selected.has(i)&&tracks) line(tracks[i-3],
      ['#ffd694','#e48b74','#68efe0','#f8d15b','#eb9c83','#88ede5'][i-3],i>=6);
  }
  function paint(time,selected) {
    const w=canvas.clientWidth, h=canvas.clientHeight;
    if(!w||!h) return;
    const dpr=Math.min(window.devicePixelRatio||1,2,Math.sqrt(2000000/(w*h)));
    if(overlay.width!==Math.round(w*dpr)||overlay.height!==Math.round(h*dpr)){
      renderer.setPixelRatio(dpr);
      renderer.setSize(w,h,false);
      overlay.width=Math.round(w*dpr); overlay.height=Math.round(h*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      camera.aspect=w/h;
      camera.updateProjectionMatrix();
    }
    if(!recording?.early&&!tracks&&[...selected].some(n=>n>=3)) tracks=trace();
    const frame=pose(time);
    const feet=human.g.position;
    const f=human.scale;
    const overhead=view==='top';
    const upper=view==='upper';
    const full=view==='front'||view==='back';
    center.copy(feet).add(vec(0,(upper?1.355:full?1.52:1.08)*f,0));
    if(view==='leftHand') center.copy(world(human.handL));
    if(view==='rightHand') center.copy(world(human.handR)).add(vec(.012,-.028,.021));
    if(view==='arrow') center.copy(arrow.position).add(vec(0,0,-.46));
    if(view==='impact') center.copy(mato.position);
    const tight=view==='leftHand'||view==='rightHand';
    // MeshRaster draws 1 px lines over all surfaces. At hand scale,
    // use just the depth-tested 3D cord to preserve finger occlusion.
    string.visible=!!context||!tight;
    const fit=Math.max(1,(tight?1.2:upper?1.58:overhead?1:full?.66:1)/camera.aspect);
    const scale=view==='impact'?TARGETS[target].radius/.18:full?Math.max(1,f):1;
    camera.position.set(Math.cos(az)*Math.cos(el),Math.sin(el),Math.sin(az)*Math.cos(el))
      .multiplyScalar(distance*fit*scale/zoom).add(center);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    gear.sync();
    actors.sync(camera);
    renderer.render(scene,camera,++tick);
    drawGuides(selected,w,h);
    return frame;
  }
  function close(){
    // The archers use shared materials with the match scene. Never dispose
    // those from the secondary context.
    scene.traverse(o=>{
      if(o.isInstancedMesh) o.dispose();
      o.geometry?.dispose();
      if(!o.userData.lineupBatch && o.material) {
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
    renderer.dispose?.();
    renderer.forceContextLoss?.();
  }
  return {setup,paint,reset,rotate,magnify,close};
}
