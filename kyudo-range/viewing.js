import { LINE_TIME } from './footwork.js?v=kyudo20261227';
// Presentation state stays outside the two shooting lines. Seeking never
// mutates the live queue, clocks, player form or random streams.
import { vec,clamp } from './engine.js?v=kyudo20261227';
import { actionAt } from './sequence.js?v=kyudo20261227';
import { speeds } from './taikai.js?v=kyudo20261227';
import { board } from './taikai-desk.js?v=kyudo20261227';
import { distanceLabel } from './sen.js?v=kyudo20261227';
import { TARGETS,entekiTargetX } from './targets.js?v=kyudo20261227';

const $=id=>document.getElementById(id);
const storage='asobiroom-kyudo-replay-v1';
const key=t=>t.field+'-'+t.lane;
const list=(match,el)=>{
  el.replaceChildren(new Option('自動選択',''));
  match.teams.forEach((team,i)=>team.members.forEach((p,lane)=>el.add(new Option((i?'後　':'前　')+p.initial,i+'-'+lane))));
};
// A long match can extend well past the panel's right edge. Follow the two
// latest hits/misses independently unless the viewer scrolled a line by hand.
function updateBoard(panel,round){
  const same=panel.dataset.round===String(round.index);
  const y=same?panel.scrollTop:0;
  const pinned=same?Array.from(panel.querySelectorAll('.tachi-scroll'),s=>
    Math.abs(s.scrollLeft-Number(s.dataset.follow))>1?s.scrollLeft:null):[];
  panel.replaceChildren();
  board(panel,round);
  panel.dataset.round=round.index;
  panel.scrollTop=y;
  panel.querySelectorAll('.tachi-scroll').forEach((s,i)=>{
    const mark=s.querySelector('.new-mark');
    if(!mark || s.scrollWidth<=s.clientWidth){s.dataset.follow='0';return}
    // Leave room for the next arrow, and keep the end totals at the finish.
    const right=(mark.nextElementSibling||mark).getBoundingClientRect().right;
    const edge=s.scrollWidth-s.clientWidth;
    const follow=round.fields[i].ended?edge:clamp(Math.ceil(right-s.getBoundingClientRect().right),0,edge);
    s.dataset.follow=follow;
    s.scrollLeft=pinned[i]??follow;
  });
}
let cache='',lastTime=-1;
export const localView={
  hide:false,slow:false,camera:'auto',yaw:.56,angle:.23,radius:4,selected:'',held:null,
  reset(match) {
    this.slow=match.rules.slow; this.hide=false; this.held=null;this.selected='';
    this.camera='auto';
    $('watchAngle').value='auto';
    $('jumpTurn').value='next';
    $('jumpTurn').querySelector('[value=mine]').hidden=match.allCPU;
    $('watchSlow').checked=this.slow;
    list(match,$('watchWho'));
    delete $('battleBoard').dataset.round;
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
      updateBoard($('battleBoard'),r);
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
  const sw=Math.max(120,w-(tall?0:tray)),sh=Math.max(100,h-(clip?$('tape').offsetHeight+10:tall?tray:0));
  const cam=online?.camera??(clip?$('tapeAngle').value:localView.camera);
  const selected=online?.selected??(clip?$('tapeWho').value:localView.selected);
  const priority=t=>{
    const phase=t.livePhase??actionAt(t,time).phase;
    return (t.hot?1:0)+({flight:7,kai:6,hiki:4,uchi:3,zanshin:2,lower:1}[phase]||0);
  };
  const live=[...actions.values()].sort((a,b)=>priority(b)-priority(a));
  let active=live[0];
  if(cam==='auto' && active && !selected && !clip){
    const prior=live.find(t=>key(t)===localView.held?.key);
    if(prior && time>=localView.held.since && time-localView.held.since<2.4)active=prior;
    if(!prior || key(active)!==localView.held?.key || time<localView.held.since)localView.held={key:key(active),since:time};
  }
  if(selected){
    const [field,lane]=selected.split('-').map(Number);
    active=live.find(t=>key(t)===selected)||{field,lane};
  }
  // The next archer may already be drawing, but an arrow in flight still
  // belongs to the archer who released it. Let the target camera keep the
  // point of contact until the next release, independently of the lane queue.
  let contact;
  if(!clip && !online && cam==='target' && !selected){
    const recent=match.round.fields.map(f=>f.history.at(-1)).filter(s=>s?.shot)
      .sort((a,b)=>b.landed-a.landed)[0];
    const airborne=flights.at(-1);
    if(airborne)active=airborne;
    else if(recent) {
      active={field:recent.side,lane:recent.lane};
      contact=recent.shot;
    }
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
    if(frame==='target'){
      const shot=online?.contact??contact;
      if(shot?.contact) {
        const {target,contact:p}=shot;
        if(shot.ground)center.copy(p);
        else {
          center.copy(target).lerp(p,.5);
          size=across=Math.max(far?1.62:.71,Math.hypot(p.x-target.x,p.y-target.y)+(far?1.22:.48));
        }
      }
      eye.copy(center).add((far?vec(.29,.66,2.3):vec(.355,.195,1.42)).multiplyScalar(size/(far?1.62:.71)));
    }
  }else if((frame==='left'||frame==='right')&&actor){
    center.copy(frame==='left'?actor.handL:actor.handR).applyQuaternion(actor.g.quaternion).add(actor.g.position);
    eye.copy(center).add(vec(.42,.12,frame==='left'?-.24:.24));
    size=across=.36;
  }else if(frame==='free'){
    const {radius:r,yaw:y,angle:a}=localView;
    eye.set(Math.cos(a)*Math.cos(y),Math.sin(a),Math.cos(a)*Math.sin(y)).multiplyScalar(r).add(center);
    size=across=r*.8;
  }else if(frame==='flight' && flights.some(t=>!selected || key(t)===selected)) {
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

// The two fields overlap, so neither the most recent start nor a timestamp
// alone identifies a shot. Retain the actual entry across jumps, including
// simultaneous releases, and reset the anchor after a free seek.
const who=s=>s.side+'-'+s.lane;
function recentShot(shots,time) {
  const past=shots.findLast(s=>s.release<=time);
  return past && time<=past.landed+1 ? past : shots.find(s=>s.release>time) || past;
}
export function tapeShot(t,selected) {
  const shots=selected?t.shots.filter(s=>who(s)===selected):t.shots;
  if(t.focus && (!selected || who(t.focus)===selected) && t.time>=t.focus.release-2.8 && t.time<=t.focus.landed+1)return t.focus;
  return recentShot(shots,t.time);
}
export function seekTape(t,kind,selected='') {
  const shots=selected?t.shots.filter(s=>who(s)===selected):t.shots;
  if(!shots.length){t.focus=null;return}
  const current=tapeShot(t,selected);
  const index=shots.indexOf(current);
  const beforeFirst=t.time<shots[0].release-2.8;
  let target;
  if(kind==='tie'||kind==='stand') {
    target=shots.find(s=>s.round>current.round || (kind==='stand' && s.round===current.round &&
      Math.floor(s.row/4)>Math.floor(current.row/4) && s.release>current.release));
  } else if(kind==='next')target=shots[beforeFirst?0:index+1];
  else if(kind==='back')target=shots[index-1];
  else target=current;
  if(!target) {
    if(kind==='back'){t.focus=null;t.time=0}
    return;
  }
  t.focus=target;
  const at=kind==='impact'?target.landed:target.release-(kind==='release'?.15:2.8);
  // No jump into a previous round if a short timeout or a skipped prep
  // left less than the requested pre-roll in this round.
  t.time=Math.max(t.clip.rounds.find(r=>r.index===target.round).started,at);
  if(kind==='impact')t.paused=true;
  t.last=0;
}
export function tapeCaption(r,teams,finished,shot,time) {
  const totals=teams.map((team,i)=>{
    const list=finished.filter(s=>s.side===i);
    const label=team.name+' ';
    if(r.line) return label+(list.length?distanceLabel(list[0].distance):'—');
    return label+list.filter(s=>s.hit).length+'中 / '+list.length+'射'+
      (r.target==='enteki'?' '+list.reduce((sum,s)=>sum+s.points,0)+'点':'');
  });
  const info=r.name+'　'+totals.join('　')+'　'+time.toFixed(1)+'秒';
  if(!shot || shot.round!==r.index)return {info,status:''};
  const position=r.line?'':(Math.floor(shot.row/4)+1)+'立 '+(shot.row%4+1)+'射　';
  const identity=(shot.side?'後　':'前　')+shot.name+'　'+position;
  const status=time<shot.release?'':time<shot.landed?'飛翔中':shot.timeout?'時間切れ・失':
    shot.fault?'失':shot.ground?'手前落ち':r.line?distanceLabel(shot.distance):
    (r.target==='enteki'?shot.points+'点':shot.hit?'的中':'外れ')+'　'+distanceLabel(shot.distance,1);
  return {info,status:identity+status};
}
function validClip(c){
  if(c?.v!==1 || !['arena','shrine','enteki'].includes(c.mode) ||
      !Array.isArray(c.teams) || c.teams.length!==2 || !Array.isArray(c.rounds) || !c.rounds.length)return false;
  const n=c.teams[0]?.members?.length;
  if(!n || n>6 || !c.teams.every(t=>Array.isArray(t?.members)&&t.members.length===n&&
    t.members.every(p=>p && typeof p.initial==='string')))return false;
  return c.rounds.every(r=>r && Object.hasOwn(TARGETS,r.target) && Number.isFinite(r.started) &&
    Number.isInteger(r.goal) && r.goal>0 && r.goal<=40 && Array.isArray(r.shots) && r.shots.length &&
    r.shots.length<=2*n*r.goal && r.shots.every(s=>s && [0,1].includes(s.side) &&
      Number.isInteger(s.lane) && s.lane>=0 && s.lane<n && Number.isInteger(s.row) && s.row>=0 && s.row<r.goal &&
      s.round===r.index && [s.started,s.release,s.landed].every(Number.isFinite) &&
      (s.fault || s.shot?.origin && Number.isFinite(s.shot.contactTime))));
}

export function installViewing({get,redraw,play,stop,view,free,skip}) {
  const saved=()=>{try{
    const c=JSON.parse(localStorage.getItem(storage));
    if(validClip(c))return c;
  }catch{}};
  $('lastMeet').hidden=!saved();
  $('lastMeet').onclick=()=>{const c=saved();if(c){$('localDesk').close();play(c)}};
  $('watchReview').onclick=()=>{
    const match=get().local;
    play(makeClip(match),match.endAt==null);
  };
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
    if(t.time>=t.end){t.time=0;t.focus=null}
    t.paused=!t.paused;t.last=0;redraw();
  };
  $('tapeTime').oninput=e=>{const t=get().tape;t.time=Number(e.target.value);t.focus=null;t.paused=true;redraw()};
  $('tapeStep').onclick=()=>{const t=get().tape;t.time=Math.min(t.end,t.time+1/60);t.paused=true;redraw()};
  const seek=kind=>{
    const t=get().tape;
    seekTape(t,kind,$('tapeWho').value);
    if(kind==='impact')$('tapeAngle').value='target';
    redraw();
  };
  for(const k of ['Back','Next','Release','Impact','Stand','Tie'])$('tape'+k).onclick=()=>seek(k.toLowerCase());
  $('tapeWho').onchange=()=>{
    const t=get().tape;
    t.focus=null;
    if($('tapeWho').value)seek('who');
    else redraw();
  };
  $('lastMeet').title='この端末で最後に終了した試合';
  return (clip,last)=>{
    const shots=clip.rounds.flatMap(r=>r.shots);
    list(clip,$('tapeWho'));
    const end=Math.max(Math.max(...shots.map(s=>s.landed))+2,(clip.rounds.at(-1).departing??0)+LINE_TIME);
    $('tapeTime').max=end;$('tapeRate').value=1;$('tapeAngle').value='auto';
    $('tapeClose').parentElement.scrollLeft=0;
    const t={clip,shots,end,rate:1,time:0,last:0,paused:false,focus:null,tips:new WeakMap()};
    if(last){
      t.focus=shots.reduce((a,b)=>b.landed>=a.landed?b:a);
      t.time=Math.max(clip.rounds.at(-1).started,t.focus.release-2.8);
    }
    return t;
  };
}
