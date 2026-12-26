import { LINE_TIME } from './footwork.js?v=kyudo20261227';
// Presentation state stays outside the two shooting lines. Seeking never
// mutates the live queue, clocks, player form or random streams.
import { vec,clamp } from './engine.js?v=kyudo20261227';
import { actionAt } from './sequence.js?v=kyudo20261227';
import { speeds } from './taikai.js?v=kyudo20261227';
import { board } from './taikai-desk.js?v=kyudo20261227';
import { TARGETS,entekiTargetX } from './targets.js?v=kyudo20261227';

const $=id=>document.getElementById(id);
const storage='asobiroom-kyudo-replay-v1';
const key=t=>t.field+'-'+t.lane;
const list=(match,el)=>{
  el.replaceChildren(new Option('自動選択',''));
  match.teams.forEach((team,i)=>team.members.forEach((p,lane)=>el.add(new Option((i?'後　':'前　')+p.initial,i+'-'+lane))));
};
let cache='',lastTime=-1;
export const localView={
  hide:false,slow:false,camera:'auto',yaw:.56,angle:.23,radius:4,selected:'',held:null,
  reset(match) {
    this.slow=match.rules.slow; this.hide=false; this.held=null;this.selected='';
    this.camera='auto';
    $('watchAngle').value='auto';
    $('watchSlow').checked=this.slow;
    list(match,$('watchWho'));
    this.clear();
  },
  clear(){cache='';lastTime=-1},
  display(match,now){
    if(now-lastTime<.18)return;
    lastTime=now;
    const r=match.round;
    const hash=r.index+'|'+r.fields.map(f=>[f.shots,f.turn?.lane]).join('|');
    if(cache!==hash){
      cache=hash;
      $('battleBoard').replaceChildren();
      board($('battleBoard'),r);
      $('watchReview').disabled=!match.rounds.some(r=>r.fields.some(f=>f.shots));
    }
  },
  save(match,outcome){
    // Store just the most recent fixture. Exclude the internal model, tickets
    // and credentials. Durations + frozen launch replace per-frame bone data.
    const clip=makeClip(match,outcome);
    try{
      const file=JSON.stringify(clip);
      if(file.length>1500000)throw Error('limit');
      localStorage.setItem(storage,file);
      $('lastMeet').hidden=false;
    }catch{
      $('resultNote').textContent+='　空き容量または記録上限のため今回の再生は保存できません。';
    }
  },
};
export function makeClip(match,outcome='途中経過'){
  const rounds=match.rounds.map(r=>({
    index:r.index,target:r.target,goal:r.goal,name:r.name,started:r.started,line:r.line,entered:r.entered,departing:r.departing,moves:r.moves,
    shots:r.fields.flatMap(f=>f.history).sort((a,b)=>a.release-b.release),
  })).filter(r=>r.shots.length);
  return {v:1,mode:match.mode,teams:match.teams,rounds,outcome};
}
export function watchCamera(camera,match,actions,actors,time,viewport,laneX,height,flights,clip=false,online=null){
  const {w,h}=viewport;
  const tall=w/h<.91;
  const tray=localView.hide||clip?0:viewport.tray;
  const sw=Math.max(120,w-(tall?0:tray)),sh=Math.max(100,h-(clip?104:tall?tray:0));
  const cam=online?.camera??(clip?$('tapeAngle').value:localView.camera);
  const selected=online?.selected??(clip?$('tapeWho').value:localView.selected);
  const priority=t=>{
    const phase=t.livePhase??actionAt(t,time).phase;
    return (t.hot?1:0)+({flight:7,kai:6,hiki:4,uchi:3,zanshin:2,lower:1}[phase]||0);
  };
  const live=[...actions.values()].sort((a,b)=>priority(b)-priority(a));
  let active=live[0];
  if(cam==='auto' && active && !selected){
    const prior=live.find(t=>key(t)===localView.held?.key);
    if(prior && time>=localView.held.since && time-localView.held.since<2.4)active=prior;
    if(!prior || key(active)!==localView.held?.key || time<localView.held.since)localView.held={key:key(active),since:time};
  }
  if(selected){
    const [field,lane]=selected.split('-').map(Number);
    active=live.find(t=>key(t)===selected)||{field,lane};
  }
  const field=active?.field??0,lane=active?.lane??0,x=laneX(lane,field), far=match.mode==='enteki';
  const actor=actors.find(o=>o.field===field&&o.lane===lane);
  const center=vec(x,height+1.28,-.21),eye=vec();
  let size=3.1,across=2.55;
  const frame=cam==='auto'?'focus':cam;
  if(frame==='wide'||frame==='front'||frame==='back'){
    const side=frame==='back'?1:0;
    center.set(frame==='wide'?(laneX(0,0)+laneX(match.teams[0].members.length-1,1))/2:
      (laneX(0,side)+laneX(match.teams[0].members.length-1,side))/2,height+.86,-.8);
    across=frame==='wide'?Math.abs(laneX(0,0)-laneX(match.teams[0].members.length-1,1))+3.5:match.teams[0].members.length*(far?1.6:1.5)+1.65;
    size=frame==='wide'?7:4.4;
    // Fit both outer archers even on a tall phone. Once outside the
    // pavilion, stay above the rear wall with a clear line to their feet.
    const span=Math.max(size*h/sh,across*h/sw);
    const offset=frame==='wide'?vec(.1,2.5,4.2):vec(.8,2.3,4.2);
    if(span>9) offset.set(frame==='wide'?.01:.08,.75,.66).normalize().multiplyScalar(.64*span);
    eye.copy(center).add(offset);
  }else if(frame==='target'||frame==='path'){
    center.set(far?entekiTargetX(field,match.teams[0].members.length,match.teams[0].members.length>1):x,far?.97:.27,far?-60:-28);
    eye.copy(center).add(frame==='target'?vec(.28,.22,2.3):vec(1,1,12));
    size=across=frame==='path'?6:far?1.65:.92;
  }else if((frame==='left'||frame==='right')&&actor){
    center.copy(frame==='left'?actor.handL:actor.handR).applyQuaternion(actor.g.quaternion).add(actor.g.position);
    eye.copy(center).add(vec(.42,.12,frame==='left'?-.24:.24));
    size=across=.36;
  }else if(frame==='free'){
    const {radius:r,yaw:y,angle:a}=localView;
    eye.set(Math.cos(a)*Math.cos(y),Math.sin(a),Math.cos(a)*Math.sin(y)).multiplyScalar(r).add(center);
    size=across=r*.8;
  }else if(frame==='flight' && flights.length) {
    const arrow=flights.find(t=>key(t)===key(active||{}))?.arrow||flights[0].arrow;
    center.copy(arrow.position);
    eye.copy(center).add(vec(.55,.26,1.4));size=across=1.2;
  }else{
    eye.copy(center).add(frame==='rear'?vec(-1.26,.16,.62):frame==='mato'?vec(.48,.25,-3.6):vec(1.25,.11,.64));
  }
  camera.position.copy(eye);
  camera.lookAt(center);
  camera.fov=clamp(360/Math.PI*Math.atan(Math.max(size*h/sh,across*h/sw)*.5/eye.distanceTo(center)),9,112);
  camera.setViewOffset(w,h,(w-sw)/2,(h-sh)/2,w,h);
  camera.updateMatrixWorld(true);
}

export function installViewing({get,redraw,play,stop,view,free,skip}) {
  const saved=()=>{try{
    const c=JSON.parse(localStorage.getItem(storage));
    if(c?.v===1 && ['arena','shrine','enteki'].includes(c.mode) && c.teams?.length===2 && c.rounds?.length &&
      c.rounds.every(r=>Object.hasOwn(TARGETS,r.target)&&r.shots?.length))return c;
  }catch{}};
  $('lastMeet').hidden=!saved();
  $('lastMeet').onclick=()=>{const c=saved();if(c){$('localDesk').close();play(c)}};
  $('watchReview').onclick=()=>play(makeClip(get().local),true);
  $('watchSlow').onchange=e=>{localView.slow=e.target.checked};
  $('watchWho').onchange=e=>{localView.selected=e.target.value;redraw()};
  $('watchAngle').onchange=e=>{localView.camera=e.target.value;redraw()};
  $('watchHide').onclick=()=>{localView.hide=true;redraw()};
  $('showWatch').onclick=()=>{localView.hide=false;redraw()};
  for(const b of document.querySelectorAll('[data-view]'))b.addEventListener('click',()=>{
    localView.camera=b.dataset.view;$('watchAngle').value=b.dataset.view;
  });
  const canvas=$('world');
  let drag;
  canvas.addEventListener('pointerdown',e=>{if(free()){drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}});
  canvas.addEventListener('pointermove',e=>{
    if(!drag||!free())return;
    localView.yaw+=(drag[0]-e.clientX)*.012;
    localView.angle=clamp(localView.angle+(e.clientY-drag[1])*.01,-.24,1.5);
    drag=[e.clientX,e.clientY];redraw();
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null});
  canvas.addEventListener('wheel',e=>{
    if(!free())return;
    e.preventDefault();
    localView.radius=clamp(localView.radius*Math.exp(.001*e.deltaY),.55,15);redraw();
  },{passive:false});
  $('tapeRate').replaceChildren(...speeds.map(n=>new Option(n+'倍速',n)));
  $('tapeAngle').replaceChildren(...[...$('watchAngle').options].map(o=>o.cloneNode(true)));
  $('tapeClose').onclick=stop;
  $('tapeAngle').onchange=redraw;
  $('tapeRate').onchange=e=>{get().tape.rate=Number(e.target.value)};
  $('tapePlay').onclick=()=>{
    const t=get().tape;
    if(t.time>=t.end)t.time=0;
    t.paused=!t.paused;t.last=0;redraw();
  };
  $('tapeTime').oninput=e=>{const t=get().tape;t.time=Number(e.target.value);t.paused=true;redraw()};
  $('tapeStep').onclick=()=>{const t=get().tape;t.time=Math.min(t.end,t.time+1/60);t.paused=true;redraw()};
  const seek=kind=>{
    const t=get().tape;
    const shots=t.shots.filter(s=>!$('tapeWho').value||$('tapeWho').value===s.side+'-'+s.lane);
    if(!shots.length)return;
    const now=shots.findLast(s=>s.started<=t.time)||shots[0];
    const next=kind==='release'?now:kind==='back'?shots.findLast(s=>s.release<now.release):
      kind==='who'?shots.find(s=>s.started>=t.time)||shots[0]:
      shots.find(s=>s.release>now.release&&(kind==='tie'?s.round>now.round:kind==='stand'?s.round>now.round||Math.floor(s.row/4)>Math.floor(now.row/4):true));
    if(next)t.time=Math.max(0,next.release-(kind==='release'?.15:2.8));
    else if(kind==='back')t.time=0;
    redraw();
  };
  for(const k of ['Back','Next','Release','Stand','Tie'])$('tape'+k).onclick=()=>seek(k.toLowerCase());
  $('tapeWho').onchange=()=>seek('who');
  $('lastMeet').title='この端末で最後に終了した試合';
  return (clip,last)=>{
    const shots=clip.rounds.flatMap(r=>r.shots);
    list(clip,$('tapeWho'));
    const end=Math.max(Math.max(...shots.map(s=>s.landed))+2,(clip.rounds.at(-1).departing??0)+LINE_TIME);
    $('tapeTime').max=end;$('tapeRate').value=1;$('tapeAngle').value='auto';
    return {clip,shots,end,rate:1,time:last?Math.max(0,shots.at(-1).release-3):0,last:0,paused:false};
  };
}
