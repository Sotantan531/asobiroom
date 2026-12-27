// Private preview entry point. This timeline samples the production rig
// directly. No match, storage, networking or random sources are involved.
import { T, vec, clamp } from './engine.js?v=kyudo20261227';
import { buildArchers, dress } from './archers.js?v=kyudo20261227';
import { buildGear, FORWARD, LENGTH } from './gear.js?v=kyudo20261227';
import { DEFAULTS, ARROWS, TEMPO, COLLEGE_PRESETS } from './flight.js?v=kyudo20261227';
import { shootingForm } from './form.js?v=kyudo20261227';
import { formFor, normalizeForm, presets, timingFor } from './shooting-profile.js?v=kyudo20261227';
import { launch, setArrow, studioFloor } from './form-stage.js?v=kyudo20261227';
import { CompatibilityRenderer } from './software.js?v=kyudo20261227';
import { positionOnLine, ENTRY_TIME } from './footwork.js?v=kyudo20261227';
import { arrowKind, prepTime, readyAt, nockingCue, nockingAge } from './yatsugae.js?v=kyudo20261227';
import { poseShooter } from './shooter.js?v=kyudo20261227';
import { handLandmarks } from './hands.js?v=kyudo20261227';
import { toriyumi, hornDepth } from './toriyumi.js?v=kyudo20261227';
import { leftKnee } from './stance.js?v=kyudo20261227';
import { MODELS, STRINGS, visualBow } from './bows.js?v=kyudo20261227';
import { crossSection, yumiPath, UPPER, LOWER, HORN } from './yumi.js?v=kyudo20261227';
import { makeTarget } from './mato.js?v=kyudo20261227';
import { TARGETS } from './targets.js?v=kyudo20261227';

const zero={x:0,y:0};
const equipmentKeys=['bowSize','bowString','model','arrow'];
const speeds=[.1,.25,.5,1,2];
const cameras={
  front:['正面',0,.04,5.8], back:['背面',Math.PI,.05,5.8],
  left:['左側面',-1.57,.07,5.8], right:['右側面',1.57,.07,5.8],
  target:['的側',-1.39,-.12,3.52], first:['一人称',0,0,1],
  top:['真上',0,Math.PI/2-.002,3.8], diagonal:['斜め上',.73,.65,4.22],
  leftHand:['弓手',-.68,.13,.35], rightHand:['馬手',.35,.81,.42],
  nock:['矢番え',.17,.24,2.45], feet:['足元',.6,.64,2.65],
  upperTip:['末弭',.88,.37,.35], lowerTip:['本弭',.64,.31,.35], free:['自由',.48,.1,5.15],
};
const labels={
  skeleton:'関節・骨格',ik:'IK 目標',bow:'弓軸・二等辺',string:'弦の向き',
  fingers:'指の接触点',normal:'馬手の甲の法線',knee:'本弭と左膝',floor:'末弭と床',
  state:'動作状態',arrows:'四本の状態',
};
const holdNames={
  right:'馬手',left:'弓手',feed:'送り',serving:'中仕掛け',floor:'床',
  flying:'飛翔',shot:'射了',unused:'未使用',
};
const digits=['thumb','index','middle','ring','little'];
const colors=['#ffe08b','#70e9fa','#ff9884','#cda4ff','#bbf487'];
const timeText=t=>{
  const cs=Math.round(100*t);
  return Math.floor(cs/6000)+':'+(cs%6000/100).toFixed(2).padStart(5,'0');
};
const shotName=i=>(i+1)+'本目・'+(i%2?'乙矢':'甲矢');
const mm=n=>(Math.round(n*10000)/10).toFixed(1)+' mm';

// A clip has its own bounds for repeat and stepping, but never resets the
// preceding shots or changes how a frame is posed. All times are seconds.
export function motionTimeline(cfg) {
  const shots=[];
  const phases=[{id:'entry',label:'入場・足踏み',row:0,start:0,end:ENTRY_TIME}];
  let duration=ENTRY_TIME;
  for(let row=0;row<4;row++){
    const k=timingFor(cfg,row), kind=arrowKind(row,4), pair=kind==='haya';
    const start=duration;
    const prep=t=>start+t*k.prep;
    const ready=prep(readyAt(kind)), breathe=prep(prepTime(kind)), uchi=breathe+.63*k.prep;
    const hiki=uchi+TEMPO.uchi*k.uchi, daisan=hiki+TEMPO.daisan*k.hiki;
    const kai=hiki+TEMPO.hiki*k.hiki, release=kai+3.1*k.kai;
    const lower=release+1.05+.16*formFor(cfg).linger;
    const end=duration=release+2.38;
    const add=(id,label,start,end)=>phases.push({id,label,row,start,end});
    const flip=prep(pair?4.45:1.85), raise=prep(pair?5.6:3), pass=prep(pair?7.1:4.5);
    if(row===0) add('place','次の一手を置く',start,flip);
    else if(row===2) add('retrieve','次の一手を拾う',start,flip);
    else add('regrip','乙矢の持ち替え',start,flip);
    add('flip','弦返し',flip,raise);
    add('raise','弓起こし',raise,pass);
    add('nock','矢番え・全体',pass,prep(pair?11.4:8.8));
    // The two slides have distinct supports. These selectors zoom into
    // the same continuous nock interval without changing its duration.
    const elapsed=t=>prep(nockingAge(kind,t,cfg.shooting));
    for(const [id,label,from,to] of [
      ['feed1','一段目・篦を送る',9.12,9.59],
      ['switch','筈への持ち替え',9.59,10.08],
      ['feed2','二段目・筈を送る',10.08,10.6],
    ]) phases.push({id,label,row,parent:'nock',start:elapsed(from),end:elapsed(to)});
    add('wait','左膝に置いて待つ',prep(pair?11.4:8.8),ready);
    add('hook','取り懸け',ready,ready+2.7*k.prep);
    add('grip','手の内・物見',ready+2.7*k.prep,uchi);
    add('uchi','打起し',uchi,hiki);
    add('daisan','大三',hiki,daisan);
    add('hiki','引分け',daisan,kai);
    add('kai','会',kai,release);
    add('release','離れ',release,release+.22);
    add('zanshin','残心',release+.22,lower);
    add('lower','弓倒し',lower,end);
    shots.push({row,kind,start,release,end,sample(time){
      if(time<start) return {phase:'enter',age:time};
      if(time<breathe) return {phase:'prep',age:(time-start)/k.prep};
      if(time<uchi) return {phase:'breathe',age:time-breathe};
      if(time<hiki) return {phase:'uchi',age:(time-uchi)/k.uchi};
      if(time<kai) return {phase:'hiki',age:(time-hiki)/k.hiki};
      if(time<release) return {phase:'kai',age:time-kai};
      return {phase:'aftermath',age:time-release};
    }});
  }
  phases.unshift({id:'full',label:'四射通し',row:0,start:0,end:duration});
  function sample(time) {
    const shot=shots.find(s=>time<s.end)||shots[3];
    const clip=phases.find(p=>p.id!=='full'&&!p.parent&&time<p.end)||phases.at(-1);
    return {...shot.sample(time),row:shot.row,kind:shot.kind,release:shot.release,clip};
  }
  return {duration,phases,sample};
}

function makeInspector(canvas) {
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(35,1,.003,90);
  const context=canvas.getContext('webgl2',{antialias:true,alpha:false});
  const renderer=context?new T.WebGLRenderer({canvas,context,antialias:true}):new CompatibilityRenderer(canvas);
  studioFloor(scene);
  const actors=buildArchers(scene,false,0,0), {human}=actors;
  const gear=buildGear(scene,false), {bow}=gear;
  const string=bow.getObjectByName('tsuru');
  const face=makeTarget('standard');
  const mato=new T.Group();
  for(const mesh of [face.skin,face.rim]){
    mesh.count=1;
    mesh.setMatrixAt(0,new T.Matrix4());
    mato.add(mesh);
  }
  mato.rotation.x=-TARGETS.standard.tilt;
  scene.add(mato);
  let cfg,path,flight,tick=0;
  function configure(profile,equipment){
    cfg={...DEFAULTS,...equipment,shooting:normalizeForm(profile)};
    const f=formFor(cfg);
    cfg.height=1.68+.14*f.stature;
    cfg.build=1+.1*f.build;
    dress(human,cfg,()=>COLLEGE_PRESETS[cfg.college]||COLLEGE_PRESETS.H);
    gear.set(cfg);
    flight=launch(cfg);
    mato.position.copy(flight.shot.target);
    path=motionTimeline(cfg);
    return path;
  }
  const world=v=>v.clone().applyQuaternion(human.g.quaternion).add(human.g.position);
  const onBow=v=>v.clone().applyQuaternion(bow.quaternion).add(bow.position);
  function sample(time){
    const frame=path.sample(time);
    const {row,kind,phase,age,release,clip}=frame;
    const entry=phase==='enter'?{phase,progress:time/ENTRY_TIME,kind,row,goal:4}:null;
    positionOnLine(human,entry,0,0);
    const fired=phase==='aftermath';
    const pose=fired||phase==='kai'?flight.form:
      shootingForm(cfg,entry?'prep':phase,age,human.g.position.x,0,zero,zero,0,100);
    const p=poseShooter({human,gear,pose,phase,kind,row,goal:4,age,blend:0,entry,
      priorTurn:flight.turn,clock:time-release,flight:fired?flight:null,step:entry?.step??1,yaw:human.g.rotation.y});
    const arrow=gear.arrowPool[row];
    arrow.visible=true;
    arrow.otoya=kind==='otoya';
    if(fired) setArrow(arrow,flight,age);
    else {
      arrow.position.copy(p.nock);
      arrow.quaternion.setFromUnitVectors(FORWARD,p.dir);
    }
    for(let i=0;i<4;i++) if(i!==row) gear.arrowPool[i].visible=false;
    human.g.updateMatrixWorld(true);
    const hands=handLandmarks(human);
    const motion=human.motion;
    const arrows=human.quiver.map((shaft,index)=>{
      const flying=index===row&&fired;
      const hold=index<row?'shot':flying?(age<flight.shot.contactTime?'flying':'shot'):shaft.userData.hold;
      const record={index,kind:arrowKind(index,4),hold,finger:shaft.userData.finger||'',visible:index===row||shaft.visible};
      // Hidden transforms are pooled between frames. Never expose a stale
      // shaft position from a different seek as a previous shot's location.
      if(!record.visible) return {...record,nock:null,tip:null};
      const nock=index===row?arrow.position.clone():world(shaft.position);
      const axis=FORWARD.clone().applyQuaternion(index===row?arrow.quaternion:shaft.quaternion);
      if(index!==row) axis.applyQuaternion(human.g.quaternion);
      const tip=nock.clone().addScaledVector(axis,LENGTH);
      return {...record,nock,tip};
    });
    const curve=yumiPath(visualBow(cfg),p.stretch,p.snap,p.nocked);
    function horn(station) {
      const {y,z}=crossSection(curve,station);
      return onBow(vec(0,y,z));
    }
    const upper=horn(UPPER+HORN),lower=horn(-LOWER-HORN);
    const knee=world(leftKnee(human,motion.crouch||0)), floor=upper.clone().setY(0);
    const apex=upper.clone(),base=lower.clone();
    const bowSide=apex.distanceTo(base);
    const arrowSide=fired?null:apex.distanceTo(arrow.position);
    // The end of the stave has a rounded cap. Use the same support planes
    // as the floor and knee constraints, not the centreline of the wood.
    const rest=toriyumi(human);
    upper.y-=hornDepth(rest.upper,bow.quaternion);
    const outward=lower.clone().sub(knee).normalize();
    lower.addScaledVector(outward,-hornDepth(rest.lowerHorn,bow.quaternion,outward));
    const tsuru=[0,1,2].map(i=>onBow(vec().fromBufferAttribute(string.geometry.attributes.position,i)));
    const midpoint=bow.position.clone().lerp(tsuru[1],.5);
    const localZ=v=>human.g.worldToLocal(v.clone()).z;
    const points={midpoint,apex,base,head:world(human.head.position),knee,floor,upper,lower,tsuru,grip:bow.position.clone(),
      shoulders:[human.shoulderL,human.shoulderR].map(world),
      elbows:[human.elbowL,human.elbowR].map(world),goals:[human.handL,human.handR].map(world),
      feet:human.feet.map(f=>world(f.position))};
    const cue=phase==='prep'?nockingCue(kind,age,cfg.style,cfg.shooting,row,4)[0]:clip.label;
    const equipment={
      ...Object.fromEntries(equipmentKeys.map(id=>[id,cfg[id]])),
      stringColor:string.material.color.getHexString(),glove:formFor(cfg).glove,
      bowLength:visualBow(cfg).materialLength??2.21,
    };
    return {...frame,time,action:motion.action||phase,cue,arrows,hands,points,equipment,
      lowerToKnee:lower.clone().sub(knee).dot(outward),upperToFloor:upper.y,
      nockZ:fired?null:localZ(arrow.position),midpointZ:localZ(midpoint),
      bowSide,arrowSide,triangleDiff:fired?null:Math.abs(bowSide-arrowSide),
      thumbToMiddle:hands.left.thumbMiddleGap};
  }
  let view,az,el,range,zoom;
  const pan=vec();
  function reset(id){
    if(!Object.hasOwn(cameras,id)) throw new RangeError('視点がありません');
    view=id;
    [,az,el,range]=cameras[id];
    zoom=1;
    pan.set(0,0,0);
  }
  reset('front');
  function adjust(dx,dy,scale=1,move=false){
    zoom=clamp(zoom*scale,.3,8);
    if(move&&view!=='first') {
      const m=range/(zoom*canvas.clientHeight)*.62;
      pan.add(vec(-dx*m,dy*m,0).applyQuaternion(camera.quaternion));
    } else {
      az+=dx*.008;
      el=clamp(el+dy*.008,-1.54,Math.PI/2-.002);
    }
  }
  function render(data){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(2600000/(w*h)));
    if(w!==camera.userData.w||h!==camera.userData.h||dpr!==camera.userData.dpr){
      camera.userData={w,h,dpr};
      camera.aspect=w/h;
      if(context) renderer.setPixelRatio(dpr);
      renderer.setSize(w,h,false);
    }
    const {points}=data;
    const first=view==='first', close=view.endsWith('Hand')||view.endsWith('Tip');
    const center=human.g.position.clone().add(vec(0,1.51*human.scale,0));
    if(view.endsWith('Hand')) center.copy(points.goals[view==='leftHand'?0:1]);
    if(view.endsWith('Tip')){
      center.copy(points.tsuru[view==='upperTip'?0:2]).lerp(points.tsuru[1],.018);
    }
    if(view==='nock') center.copy(points.goals[0]).lerp(points.goals[1],.5);
    if(view==='feet') center.set(.25,.16,.15);
    if(view==='target') center.y=1.16*human.scale;
    if(view==='top'||view==='diagonal') center.y=1;
    camera.fov=first?clamp(80/zoom,18,110):35;
    if(first){
      const head=human.head;
      camera.position.copy(head.localToWorld(vec(-.033,0,-.105)));
      const ray=FORWARD.clone().applyEuler(new T.Euler(el,-az,0,'YXZ'))
        .applyQuaternion(head.quaternion).applyQuaternion(human.g.quaternion);
      camera.lookAt(ray.add(camera.position));
    } else {
      center.add(pan);
      const minAspect=(close || view==='nock') ? 1.05 : (view==='top' || view==='feet') ? .94 : .67;
      const fit=Math.max(1,minAspect/camera.aspect);
      camera.position.set(Math.cos(az)*Math.cos(el),Math.sin(el),Math.sin(az)*Math.cos(el))
        .multiplyScalar(range*fit/zoom).add(center);
      camera.lookAt(center);
    }
    human.head.visible=!first;
    string.visible=!!context||!close;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    gear.sync();
    actors.sync(camera);
    renderer.render(scene,camera,++tick);
    return {camera,w,h,dpr};
  }
  return {configure,sample,reset,adjust,render};
}

// Only project annotations. The character, hands and equipment are drawn
// and depth-tested by the same renderer used by the shooting studio.
function annotate(overlay,view,data,enabled) {
  overlay.hidden=![...enabled].some(id=>id!=='state'&&id!=='arrows');
  if(overlay.hidden) return;
  const {camera,w,h,dpr}=view;
  const {hands,points:p}=data;
  if(overlay.width!==Math.round(w*dpr)||overlay.height!==Math.round(h*dpr)) {
    overlay.width=Math.round(w*dpr);
    overlay.height=Math.round(h*dpr);
  }
  // Use a CPU canvas for independent guides. This avoids keeping stale GPU
  // tiles from the previous view when zooming straight to an empty layer.
  const ctx=overlay.getContext('2d',{willReadFrequently:true});
  ctx.setTransform(1,0,0,1,0,0);
  ctx.clearRect(0,0,overlay.width,overlay.height);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.lineJoin=ctx.lineCap='round';
  function project(v) {
    const q=v.clone().project(camera);
    return Math.abs(q.z)<=1?[w*(q.x+1)/2,h*(1-q.y)/2]:null;
  }
  function dot(v,color,r=3){
    const q=project(v);
    if(!q) return;
    ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(...q,r,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#12242e';ctx.lineWidth=1.25;ctx.stroke();
  }
  function line(points,color,options={}){
    let pen=null;
    ctx.beginPath();
    for(const v of points) {
      const q=project(v);
      if(!q){pen=null;continue}
      if(!pen) ctx.moveTo(...q);
      else {
        ctx.lineTo(...q);
        if(options.arrow){
          const angle=Math.atan2(q[1]-pen[1],q[0]-pen[0]);
          for(const a of [angle-.52,angle+.52]){
            ctx.moveTo(...q);
            ctx.lineTo(q[0]-9*Math.cos(a),q[1]-9*Math.sin(a));
          }
        }
      }
      pen=q;
    }
    ctx.strokeStyle=color;
    ctx.lineWidth=options.width||2;
    if(options.dash) ctx.setLineDash([5,4]);
    ctx.stroke();
    ctx.setLineDash([]);
    if(options.joints) for(const v of points) dot(v,color);
  }
  if(enabled.has('skeleton')){
    const neck=p.shoulders[0].clone().lerp(p.shoulders[1],.5);
    line([p.head,neck],'#d7ebff',{joints:true});
    line([hands.left.wrist,p.elbows[0],...p.shoulders,p.elbows[1],hands.right.wrist],'#a5deff',{joints:true});
    // There is no animated right knee joint in the pleated cloth.
    for(const v of [...p.feet,p.knee]) dot(v,'#a5deff');
    for(const hand of [hands.left,hands.right]) for(const key of digits) {
      const f=hand.fingers[key];
      line([hand.wrist,f.mcp,f.pip,f.dip,f.tip],'#a5deff',{width:1});
      for(const v of [f.mcp,f.pip,f.dip,f.tip]) dot(v,'#a5deff',1.7);
    }
  }
  if(enabled.has('ik')) [hands.left.wrist,p.goals[1]].forEach((v,i)=>{
    line([p.shoulders[i],v],'#ffd788',{dash:true});
    dot(v,'#ffd788',5);
  });
  if(enabled.has('bow')) {
    line([p.lower,p.grip,p.upper],'#ffb579',{joints:true});
    if(data.phase==='enter'||(data.phase==='prep'&&data.age<.75)){
      line([p.base,p.apex,data.arrows[data.row].nock,p.base],'#ffdf86',{dash:true,joints:true});
    }
  }
  if(enabled.has('string')){
    line(p.tsuru,'#fff6bb',{width:1.5});
    line([p.grip,p.tsuru[1]],'#fff6bb',{arrow:true});
    dot(p.tsuru[1],'#fff6bb');
  }
  if(enabled.has('knee')){
    line([p.lower,p.knee],'#fc9ca7',{dash:true,joints:true});
    dot(p.midpoint,'#a1ffdc');
    if(data.nockZ!==null) dot(data.arrows[data.row].nock,'#ffda84');
  }
  if(enabled.has('floor')) line([p.upper,p.floor],'#8af0cf',{dash:true,joints:true});
  if(enabled.has('normal')) {
    const start=hands.right.hand;
    line([start,start.clone().addScaledVector(hands.right.dorsal,.13)],'#ff8ec0',{arrow:true});
    dot(start,'#ff8ec0');
  }
  if(enabled.has('fingers')) for(const hand of [hands.left,hands.right]) {
    digits.forEach((key,i)=>dot(hand.fingers[key].contact,colors[i],4.2));
  }
}

function controls(root) {
  root.innerHTML=`
    <header><h1>一射の間 <small>四つ矢の動作確認</small></h1><a id="leave">ゲームへ戻る</a></header>
    <main>
      <div id="scene">
        <canvas id="rig" aria-label="四つ矢の立射。ドラッグで回転、ホイールで拡大"></canvas>
        <canvas id="overlay" aria-hidden="true"></canvas>
        <div id="state"><b id="cue"></b><code id="info"></code></div>
        <div id="arrows"></div>
      </div>
      <div class="timeline">
        <div class="seek"><input id="seek" type="range" min="0" step="any" aria-label="再生位置"><output id="time"></output></div>
        <div class="transport">
          <button id="prev" aria-label="1コマ戻す">−1</button>
          <button id="play">再生</button>
          <button id="next" aria-label="1コマ進める">＋1</button>
          <select id="speed" aria-label="再生速度"></select>
          <label><input type="checkbox" id="loop">反復</label>
        </div>
        <div class="clip"><select id="phase" aria-label="反復する動作"></select><button id="all">通しの先頭</button></div>
      </div>
    </main>
    <aside>
      <section>
        <h2>視点</h2>
        <div id="views"></div>
        <div class="zoom"><button id="out" aria-label="縮小">−</button><button id="home">視点を戻す</button><button id="in" aria-label="拡大">＋</button></div>
        <p>ドラッグで回転、ホイールかピンチで拡大。Shift ＋ ドラッグで移動。</p>
      </section>
      <section>
        <h2>射手・弓具</h2>
        <div class="outfit"><select id="glove" aria-label="弽"><option value="3">三つ弽</option><option value="4">四つ弽</option></select>
        <select id="profile" aria-label="射形"></select></div>
        <div class="equipment">
          <select id="bowSize" aria-label="弓の長さ">
            <option value="nami">並寸 221cm</option>
            <option value="nobi">二寸伸 227cm</option>
          </select>
          <select id="bowString" aria-label="弦"></select>
          <select id="model" aria-label="弓の種類"></select>
          <select id="arrow" aria-label="矢の種類"></select>
        </div>
      </section>
      <section>
        <h2>補助表示 <button id="clear">すべて消す</button></h2>
        <div id="toggles"></div>
        <div id="measure">
          <div id="triangleDiff"><span>執り弓の二辺差</span><output></output></div>
          <div id="knee"><span>本弭と左膝</span><output></output></div>
          <div id="nockZ"><span>筈の位置 Z</span><output></output></div>
          <div id="midpointZ"><span>握りと弦の中点 Z</span><output></output></div>
          <div id="floor"><span>末弭と床</span><output></output></div>
          <div id="normal"><span>馬手の甲・上向き成分</span><output></output></div>
          <div id="fingers"><span>弓手の親指と中指</span><output></output></div>
        </div>
        <div id="legend"></div>
        <details id="holders">
          <summary>四本の保持位置</summary>
          <ol></ol>
        </details>
        <p id="triangle">執り弓で、末弭から本弭と筈までの長さを比べます。各弭の先端中心を使います。</p>
        <p id="axis">射手の体の中心面が Z = 0。的側が負、馬手側が正です。</p>
        <p id="notes">指の点はメッシュ上の代表点です。弭の距離には先端の厚みを含めています。</p>
      </section>
      <p>空白キーで再生・停止、左右キーで1コマずつ移動（1/60 秒）。動作を選んで反復をオンにすると、その区間を繰り返します。</p>
    </aside>`;
  const $=id=>root.getElementById(id);
  const url=new URL(location.href);
  url.searchParams.delete('motion');
  $('leave').href=url.href;
  const nodes=[],holders=[];
  for(let i=0;i<4;i++){
    const node=document.createElement('span');
    $('arrows').append(node);
    nodes.push(node);
    const item=document.createElement('li');
    $('holders').querySelector('ol').append(item);
    holders.push(item);
  }
  for(const [id,[label]] of Object.entries(cameras)){
    const button=document.createElement('button');
    button.dataset.camera=id;
    button.textContent=label;
    $('views').append(button);
  }
  for(const [id,text] of Object.entries(labels)){
    const label=document.createElement('label');
    const input=document.createElement('input');
    input.type='checkbox';
    input.value=id;
    label.append(input,text);
    $('toggles').append(label);
  }
  for(const [i,name] of ['親指','人差し指','中指','薬指','小指'].entries()) {
    const key=document.createElement('span');
    key.style.color=colors[i];
    key.textContent=name;
    $('legend').append(key);
  }
  for(const [id,options] of [['model',MODELS],['bowString',STRINGS],['arrow',ARROWS]]) {
    for(const [key,{name,finish}] of Object.entries(options)){
      $(id).add(new Option(finish?name+'・'+finish.split('・')[0]:name,key));
    }
  }
  for(const v of speeds) $('speed').add(new Option(v+'倍',v,false,v===1));
  for(const name of Object.keys(presets)) $('profile').add(new Option(name,name));
  function readout(d,enabled){
    const {row,phase,age,cue,clip}=d;
    $('cue').textContent=(phase==='enter'?'':shotName(row)+'　')+cue;
    $('info').textContent=phase+'  '+age.toFixed(3)+' s　'+(Math.round(d.time*60))+' f';
    $('phase').dataset.current=clip.id;
    for(const a of d.arrows) {
      const node=nodes[a.index];
      node.textContent=(a.index+1)+(a.index%2?'乙':'甲')+'　'+holdNames[a.hold];
      holders[a.index].textContent=(a.index%2?'乙矢':'甲矢')+'　'+holdNames[a.hold]+(a.finger?'　'+a.finger:'');
      node.classList.toggle('active',phase!=='enter'&&a.index===row);
    }
    $('holders').hidden=!enabled.has('arrows');
    for(const id of ['arrows','state']) $(id).hidden=!enabled.has(id);
    $('axis').hidden=!enabled.has('knee');
    $('triangle').hidden=!enabled.has('bow');
    const seated=d.phase==='enter'||(d.phase==='prep'&&d.age<.75);
    const values={triangleDiff:seated?mm(d.triangleDiff):'—',nockZ:d.nockZ===null?'—':mm(d.nockZ),midpointZ:mm(d.midpointZ),floor:mm(d.upperToFloor),knee:mm(d.lowerToKnee),
      normal:d.hands.right.dorsal.y.toFixed(3),fingers:mm(d.thumbToMiddle)};
    for(const [id,value] of Object.entries(values)){
      $(id).hidden=!enabled.has(id==='triangleDiff'?'bow':id.endsWith('Z')?'knee':id);
      $(id).querySelector('output').textContent=value;
    }
    $('legend').hidden=!enabled.has('fingers');
    $('notes').hidden=!['fingers','floor','knee'].some(id=>enabled.has(id));
  }
  return {$,readout};
}

function cameraInput(canvas,adjust){
  const pointers=new Map();
  const span=()=>{
    const [a,b]=[...pointers.values()];
    return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));
  };
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
  };
  canvas.onpointermove=e=>{
    const prior=pointers.get(e.pointerId);
    if(!prior) return;
    const before=pointers.size===2?span():0;
    pointers.set(e.pointerId,e);
    if(before) adjust(0,0,span()/before);
    else if(pointers.size===1) adjust(e.clientX-prior.clientX,e.clientY-prior.clientY,1,e.shiftKey||e.buttons===2);
  };
  canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
  canvas.onwheel=e=>{
    e.preventDefault();
    adjust(0,0,Math.exp(-.0014*e.deltaY));
  };
}

export async function openMotionLab(){
  if(new URLSearchParams(location.search).get('motion')!=='1' ||
     !document.querySelector('script[data-game="kyudo"][data-experimental]')) return;
  if(window.motionLab) return window.motionLab;
  const host=document.createElement('div');
  host.id='motion-lab';
  const root=host.attachShadow({mode:'open'});
  const {$,readout}=controls(root);
  const css=document.createElement('link');
  css.rel='stylesheet';
  css.href=new URL('./motion-lab.css?v=kyudo20261227',import.meta.url).href;
  const styled=new Promise((resolve,reject)=>{css.onload=resolve;css.onerror=reject});
  root.prepend(css);
  document.body.append(host);
  await styled;
  const inspector=makeInspector($('rig'));
  let time=0,speed=1,path,selection,last,frame=0,playing=false,data;
  let enabled=new Set(['state','arrows']);
  function paint(){
    if(!$('rig').clientWidth||!$('rig').clientHeight) return;
    data=inspector.sample(time);
    annotate($('overlay'),inspector.render(data),data,enabled);
    readout(data,enabled);
    $('seek').value=time;
    $('time').textContent=timeText(time)+' / '+timeText(path.duration);
  }
  function bounds(){
    return $('loop').checked?selection:path.phases[0];
  }
  function slider(){
    const {start,end}=bounds();
    $('seek').min=start;
    $('seek').max=end;
  }
  function pause(){
    cancelAnimationFrame(frame);
    playing=false;
    $('play').textContent='再生';
  }
  function seek(t){
    if(!Number.isFinite(t)) throw new RangeError('時刻は秒単位で指定してください');
    time=clamp(t,0,path.duration);
    if(time<bounds().start||time>bounds().end){
      $('loop').checked=false;
      slider();
    }
    last=performance.now();
    paint();
  }
  function phase(id,row=0,fraction=0){
    const clip=path.phases.find(p=>p.id===id&&p.row===row);
    if(!clip) throw new RangeError('動作がありません');
    pause();
    selection=clip;
    $('phase').value=path.phases.indexOf(clip);
    slider();
    seek(clip.start+clamp(fraction,0,1)*(clip.end-clip.start));
  }
  function configure(profile,equipment={}){
    for(const id of equipmentKeys){
      if([...$(id).options].some(o=>o.value===equipment[id])) $(id).value=equipment[id];
    }
    pause();
    const previous=selection;
    const active=previous&&time>=previous.start&&time<=previous.end&&previous.id!=='full'
      ?previous:data?.clip;
    const fraction=active?(time-active.start)/(active.end-active.start):0;
    path=inspector.configure(profile,Object.fromEntries(equipmentKeys.map(id=>[id,$(id).value])));
    $('glove').value=profile.glove===4?4:3;
    $('phase').replaceChildren();
    path.phases.forEach(({row,label},i)=>{
      $('phase').add(new Option(i<2?label:(row+1)+'本目　'+label,i));
    });
    selection=previous?path.phases.find(p=>p.id===previous.id&&p.row===previous.row):path.phases[0];
    $('phase').value=path.phases.indexOf(selection);
    slider();
    const clip=active?path.phases.find(p=>p.id===active.id&&p.row===active.row):selection;
    seek(clip.start+fraction*(clip.end-clip.start));
  }
  function step(n){
    pause();
    const {start,end}=bounds();
    seek(clamp(time+n/60,start,end));
  }
  function tick(t){
    const {start,end}=bounds();
    time+=Math.max(0,t-last)*.001*speed;
    last=t;
    if(time>=end){
      if($('loop').checked) time=start+(time-start)%(end-start);
      else {time=end;pause()}
    }
    paint();
    if(playing) frame=requestAnimationFrame(tick);
  }
  function play(rate=speed){
    if(!speeds.includes(rate)) throw new RangeError('再生速度が範囲外です');
    pause();
    $('speed').value=speed=rate;
    const {start,end}=bounds();
    if(time<start||time>=end) seek(start);
    last=performance.now();
    playing=true;
    $('play').textContent='一時停止';
    frame=requestAnimationFrame(tick);
  }
  function camera(id){
    inspector.reset(id);
    for(const b of $('views').children) b.setAttribute('aria-pressed',b.dataset.camera===id);
    paint();
  }
  function adjust(...args){
    inspector.adjust(...args);
    paint();
  }
  function guides(ids){
    enabled=new Set([...ids].filter(id=>Object.hasOwn(labels,id)));
    for(const c of $('toggles').querySelectorAll('input')) c.checked=enabled.has(c.value);
    paint();
  }
  $('seek').oninput=e=>{pause();seek(+e.target.value)};
  $('play').onclick=()=>playing?pause():play();
  $('next').onclick=()=>step(1);
  $('prev').onclick=()=>step(-1);
  $('speed').onchange=e=>speed=+e.target.value;
  $('loop').onchange=()=>{
    slider();
    if(time<bounds().start||time>=bounds().end) seek(bounds().start);
    else paint();
  };
  $('all').onclick=()=>phase('full');
  $('phase').onchange=e=>{
    const clip=path.phases[+e.target.value];
    phase(clip.id,clip.row);
  };
  $('toggles').onchange=()=>guides([...$('toggles').querySelectorAll('input:checked')].map(c=>c.value));
  $('views').onclick=e=>{if(e.target.dataset.camera) camera(e.target.dataset.camera)};
  $('out').onclick=()=>adjust(0,0,.8);
  $('in').onclick=()=>adjust(0,0,1.25);
  $('home').onclick=()=>camera($('views').querySelector('[aria-pressed=true]').dataset.camera);
  $('clear').onclick=()=>guides([]);
  for(const id of ['profile','glove',...equipmentKeys]) $(id).onchange=()=>configure({...presets[$('profile').value],glove:+$('glove').value});
  cameraInput($('rig'),adjust);
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||root.activeElement?.matches('select,input[type=checkbox]')) return;
    if(e.code==='Space'){
      if(root.activeElement?.matches('button')) return;
      $('play').click();
    } else if(e.key==='ArrowLeft'||e.key==='ArrowRight') step(e.key==='ArrowRight'?1:-1);
    else return;
    e.preventDefault();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pause()});
  $('views').firstElementChild.setAttribute('aria-pressed','true');
  for(const c of $('toggles').querySelectorAll('input')) c.checked=enabled.has(c.value);
  configure({});
  new ResizeObserver(paint).observe($('scene'));
  for(const element of document.body.children) if(element!==host) element.inert=true;
  document.title='四つ矢の動作確認｜一射の間';
  // A detached copy keeps inspection scripts from modifying the live rig.
  window.motionLab={
    phase,seek,step,pause,play,camera,guides,configure,adjust,
    snapshot:()=>structuredClone(data),get time(){return time},get duration(){return path.duration},
    get phases(){return structuredClone(path.phases)},get playing(){return playing},get speed(){return speed},
  };
  return window.motionLab;
}
