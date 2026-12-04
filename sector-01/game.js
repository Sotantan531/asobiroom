const walkSpeed=2.4,dashSpeed=4.5;
// Near the player all difficulties match ordinary player speed. Far away, smooth catch-up.
function enemySpeed(gap,level=prefs.level){const f=Math.max(0,Math.min(1,(gap-4)/10));return walkSpeed+(levels[level].farSpeed-walkSpeed)*f*f*(3-2*f);}
const hearingRange=18;
function enemyFootVolume(gap){const f=Math.max(0,1-gap/hearingRange);return .19*Math.pow(f,1.25);}

const $=s=>document.querySelector(s),canvas=$('#world'),dialog=$('dialog');
let p,hunters=[],state='menu',switches=[],clock=0,angle=0,pitch=0,last=0,foot=0,notice=0,sound=true,ac,moveX=0,moveY=0,stickID=null,lookID=null,lastX,lastY,phase=0,keys={},scareTime=0;
const world=renderer(canvas),cover=renderer($('#cover'));
function titleArt(){cover?.([15.32,1.45,4.5],.10,-.06,[{x:15.65,z:6.6,heading:.12}],[],true,0,true)}
requestAnimationFrame(titleArt);window.addEventListener('resize',()=>{if(state==='menu')titleArt()});
let gardenWind,gardenWindGain,stoneStepBuffer;
function wind(active){
 if(!ac)return;
 if(!gardenWind){const buffer=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),data=buffer.getChannelData(0);let v=0;for(let i=0;i<data.length;i++){v=(v+(Math.random()*2-1)*.06)/1.025;data[i]=v;}gardenWind=ac.createBufferSource();gardenWind.buffer=buffer;gardenWind.loop=true;const filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=180;gardenWindGain=ac.createGain();gardenWindGain.gain.value=0;gardenWind.connect(filter).connect(gardenWindGain).connect(ac.destination);gardenWind.start();}
 gardenWindGain.gain.setTargetAtTime(active&&sound?.075:0,ac.currentTime,.22);
}
// Listener-space HRTF binaural sound: +X right, -Z forward in Web Audio.
const activeSteps=new Set();
function relativeSound(dx,dz,yaw){return {right:dx*Math.cos(yaw)-dz*Math.sin(yaw),front:dx*Math.sin(yaw)+dz*Math.cos(yaw)};}
function positionStep(v){
 if(!p||!ac)return;const dx=v.x-p.x,dz=v.z-p.z,gap=Math.hypot(dx,dz),{right,front}=relativeSound(dx,dz,angle),now=ac.currentTime;
 v.gain.gain.setTargetAtTime(enemyFootVolume(gap),now,.025);
 if(v.hrtf){const x=right,y=-.60,z=-front; // source at the ground, below the listener
  if(v.spatial.positionX){v.spatial.positionX.setTargetAtTime(x,now,.025);v.spatial.positionY.setTargetAtTime(y,now,.025);v.spatial.positionZ.setTargetAtTime(z,now,.025);}else v.spatial.setPosition(x,y,z);
 }else if(v.spatial)v.spatial.pan.setTargetAtTime(Math.max(-.95,Math.min(.95,right/Math.max(.52,gap))),now,.025);
 // Mild rearward muffling also supplies a front/back cue on stereo-only devices.
 v.filter.frequency.setTargetAtTime(v.hrtf?2300:(front<0?950:2300),now,.025);
}
function stoneFootstep(monster){
 if(!sound||!ac||!p||Math.hypot(monster.x-p.x,monster.z-p.z)>=hearingRange)return;
 if(!stoneStepBuffer){
  const length=Math.ceil(ac.sampleRate*.21);stoneStepBuffer=ac.createBuffer(1,length,ac.sampleRate);
  const data=stoneStepBuffer.getChannelData(0);let smooth=0,previous=0;
  for(let i=0;i<length;i++){const t=i/ac.sampleRate,n=Math.random()*2-1;smooth=.76*smooth+.24*n;const grit=(smooth-previous)*2.6;previous=smooth;data[i]=(.38*grit+.42*Math.sin(2*Math.PI*(235*t-180*t*t))+.15*Math.sin(2*Math.PI*(450*t-230*t*t)))*Math.min(1,t/.005)*Math.exp(-t*25);}
 }
 const src=ac.createBufferSource(),gain=ac.createGain(),filter=ac.createBiquadFilter();
 let spatial=null,hrtf=false;try{spatial=ac.createPanner();spatial.panningModel='HRTF';spatial.distanceModel='inverse';spatial.rolloffFactor=0;spatial.refDistance=1;spatial.maxDistance=hearingRange;hrtf=true;}catch{spatial=ac.createStereoPanner?.()||null;}
 src.buffer=stoneStepBuffer;src.playbackRate.value=.92+Math.random()*.16;filter.type='lowpass';filter.frequency.value=2300;gain.gain.value=0;
 src.connect(filter);filter.connect(gain);if(spatial){gain.connect(spatial);spatial.connect(ac.destination)}else gain.connect(ac.destination);
 const v={x:monster.x,z:monster.z,spatial,hrtf,filter,gain};activeSteps.add(v);positionStep(v);
 src.onended=()=>{activeSteps.delete(v);src.disconnect();filter.disconnect();gain.disconnect();spatial?.disconnect()};src.start();
}
function tone(freq,len,vol,type='sine',pan=0){
  if(!sound||!ac)return;
  const oscillator=ac.createOscillator(),gain=ac.createGain(),now=ac.currentTime;
  oscillator.type=type;
  oscillator.frequency.setValueAtTime(freq,now);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20,freq*.52),now+len);
  gain.gain.setValueAtTime(vol,now);
  gain.gain.exponentialRampToValueAtTime(.0001,now+len);
  oscillator.connect(gain);
  const spatial=pan!==0&&ac.createStereoPanner?.();
  if(spatial){
    spatial.pan.value=pan;
    gain.connect(spatial).connect(ac.destination);
    oscillator.onended=()=>{gain.disconnect();spatial.disconnect()};
  }else gain.connect(ac.destination);
  oscillator.start();
  oscillator.stop(now+len);
}
$('.audio').onclick=()=>{sound=!sound;wind(state==='play');$('.audio').textContent='▥　 SOUND '+(sound?'ON':'OFF')};
function openModal(title,copy,button,fn,back=true){window.asobiShare?.remove($('#copy'));dialog.querySelector('h2').textContent=title;$('#copy').innerHTML=copy;$('#confirm').textContent=button;$('#confirm').onclick=()=>{dialog.close();fn()};$('#back').hidden=!back;dialog.showModal()}
function home(){wind(false);state='menu';$('#hud').hidden=true;$('#menu').hidden=false;document.exitPointerLock?.();titleArt()}
$('#back').onclick=()=>{dialog.close();home()};dialog.oncancel=e=>{e.preventDefault();if(state==='paused'||state==='menu')$('#confirm').click();else $('#back').click()};
function inputsOff(){const ids=[stickID,lookID];keys={};moveX=moveY=0;stickID=lookID=null;$('#stick i').style.transform='';const host=$('#hud');for(const id of ids)if(id!==null&&host.hasPointerCapture(id))host.releasePointerCapture(id);}
onkeydown=e=>{if(state!=='play')return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code))e.preventDefault();keys[e.code]=true;if((e.code==='ShiftLeft'||e.code==='ShiftRight')&&!e.repeat)dash();if(e.code==='KeyR'&&!e.repeat)activateDetector();if(e.code==='KeyE'&&!e.repeat)use();if(e.code==='Escape'||e.code==='KeyP')pause()};onkeyup=e=>{keys[e.code]=false};
const hud=$('#hud');hud.onpointerdown=e=>{if(state!=='play'||e.button!==0||e.target.closest('button'))return;if(e.target.closest('#stick')){if(stickID!==null)return;stickID=e.pointerId;hud.setPointerCapture(stickID);stick(e);return}if(e.pointerType==='mouse'&&!document.pointerLockElement){try{hud.requestPointerLock?.()?.catch(()=>{})}catch{}}if(lookID!==null)return;lookID=e.pointerId;lastX=e.clientX;lastY=e.clientY;hud.setPointerCapture(e.pointerId)};
function stick(e){let r=$('#stick').getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/32,y=(e.clientY-r.top-r.height/2)/32,l=Math.max(1,Math.hypot(x,y));moveX=x/l;moveY=-y/l;$('#stick i').style.transform='translate('+moveX*29+'px,'+(-moveY*29)+'px)'}
function look(x,y){const gain=prefs.sensitivity/100;angle+=x*.004*gain;pitch=Math.max(-.3,Math.min(.3,pitch-y*.002*gain*(prefs.invert?-1:1)))}
hud.onpointermove=e=>{if(state!=='play')return;if(e.pointerId===stickID)stick(e);else if(document.pointerLockElement)look(e.movementX,e.movementY);else if(e.pointerId===lookID){look(e.clientX-lastX,e.clientY-lastY);lastX=e.clientX;lastY=e.clientY}};
hud.onpointerup=hud.onpointercancel=hud.onlostpointercapture=e=>{if(e.pointerId===stickID){stickID=null;moveX=moveY=0;$('#stick i').style.transform=''}if(e.pointerId===lookID)lookID=null};
const dashDuration=3, dashCooldown=6;
let dashEnds=0, dashReady=0;
function updateDashButton(){
  const button=$('#run');
  const remaining=Math.ceil(dashReady-clock);
  const label=clock<dashEnds?'加速中 '+Math.ceil(dashEnds-clock)+'秒':remaining>0?'あと '+remaining+'秒':'ダッシュ';
  button.disabled=clock<dashReady;
  if(button.textContent!==label)button.textContent=label;
}
function dash(){
  if(state!=='play'||clock<dashReady)return;
  dashEnds=clock+dashDuration;dashReady=dashEnds+dashCooldown;
  updateDashButton();
}
// Fire on pointerdown: a second finger must not wait for a synthesized click.
$('#run').addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();e.stopPropagation();dash();});
$('#run').onclick=e=>{if(e.detail===0)dash();};

$('#guide').onclick=()=>openModal('庭園での生存手順','庭園図は北が上。白い矢印があなた、黄色の◆が封印の欠片。6個すべてに近づいて回収し、北側の鉄門へ進むと脱出できます。水色の◆は探知器。拾ったあと、Rキーか探知ボタンで1回だけ30秒間石像の位置を表示できます。<br><br>近くの石像は通常移動と同じ速さ、遠くの石像は難易度に応じて速く追いつきます。ダッシュで距離を広げましょう。難易度によって霧の濃さも変わります。3体は追跡・回り込み・待ち伏せをします。画面に映っている石像は止まり、生垣の陰や画面外の石像は移動します。鎖と南京錠は欠片を全回収すると解除されます。<br><br>赤く光る床板から針が出るので注意。ダッシュは3秒間加速し、終了から6秒で再使用できます。<br><br><b>PC</b>　WASDで移動、マウスまたは左右キーで視点操作、Shiftでダッシュ。<br><b>スマホ</b>　スティックで移動、空いている場所をスワイプして視点操作。欠片は触れるだけで回収。','閉じる',()=>{},false);
function sampleSwitches(){return shardSites.map(([x,z])=>({x,z,on:false}))}
let warned=false,travelHeading={x:0,z:1};
let detector={status:'spent'};
function resetDetector(){
  const sites=detectorSites;
  const choices=sites.filter(([x,z])=>free(x,z)&&!switches.some(s=>s.x===x&&s.z===z)&&!plates.some(s=>s.x===x&&s.z===z));
  const [x,z]=choices[Math.floor(Math.random()*choices.length)];
  detector={x,z,status:'ground',expires:0};
  updateDetectorUI();
}
function updateDetectorUI(){
  const button=$('#detect');
  button.hidden=detector.status!=='ready'&&detector.status!=='active';
  button.disabled=detector.status==='active';
  button.textContent=detector.status==='active'?'探知中　'+Math.ceil(detector.expires-clock)+'秒':'探知器を使う［R］';
}
function activateDetector(){
  if(state!=='play'||detector.status!=='ready')return;
  detector.status='active';detector.expires=clock+30;updateDetectorUI();
  tone(780,.22,.07);say('探知開始。赤い点が3体の石像。');
}
function updateDetector(){
  if(detector.status==='ground'&&Math.hypot(p.x-detector.x,p.z-detector.z)<.78&&clearLine(p,detector)){
    detector.status='ready';say('探知器を入手。必要なときに1回だけ使える。');tone(490,.3,.07);
  }
  if(detector.status==='active'&&clock>=detector.expires){detector.status='spent';say('探知終了')}
  updateDetectorUI();
}
$('#detect').onclick=activateDetector;
function start(){if(!world){openModal('3D描画を開始できません','WebGLを使用できるブラウザで開いてください。','戻る',home,false);return}if(!ac)try{ac=new (window.AudioContext||window.webkitAudioContext)()}catch{}ac?.resume().catch(()=>{});wind(true);inputsOff();p={...spawn};tacticalPlayerField=null;tacticalAt=-1;travelHeading={x:0,z:1};hunters=hunterSites.map(([x,z],i)=>({x,z,role:['chase','flank','ambush'][i],closeUntil:0,planUntil:0,heading:0,face:0,expression:i,pose:0,frozen:false,route:[],goalCell:-1,heard:0}));switches=sampleSwitches();resetTraps(switches);resetDetector();nextLaugh=18+Math.random()*20;stepWeight=0;warned=false;clock=foot=pitch=phase=angle=0;dashEnds=dashReady=0;updateDashButton();state='play';window.asobiActivity?.play('sector-01');$('#menu').hidden=true;$('#hud').hidden=false;setObjective();say('水色の◆は探知器。近づくと拾えます。');tone(160,.4,.08)}
function count(){return switches.filter(s=>s.on).length}
function setObjective(){let n=count();$('#objective').textContent=n===switches.length?'北の鉄門へ向かえ':'封印の欠片を回収　'+n+' / '+switches.length}
function say(text){$('#message').textContent=text;notice=3}
function pause(){if(state!=='play')return;state='paused';wind(false);inputsOff();document.exitPointerLock?.();openModal('一時停止','回収済み　'+count()+' / '+switches.length,'探索を再開',()=>{state='play';wind(true)})}
window.addEventListener('blur',inputsOff);$('#start').onclick=start;$('#pause').onclick=pause;document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function end(win,spiked=false){wind(false);state='end';if(win)window.asobiPlayer?.record('sector-01','clear');document.body.classList.remove('scare');document.exitPointerLock?.();inputsOff();if(win)tone(520,.8,.09);openModal(win?'脱出成功':spiked?'床の針に倒れた':'石像に捕まった',win?'6個の封印の欠片が揃い、鉄門の封印が解かれた。<br>脱出時間　'+Math.floor(clock/60)+'分 '+Math.floor(clock%60)+'秒':'回収済み　'+count()+' / '+switches.length+'<br>'+(spiked?'赤く光った床から離れ、針が沈んでから渡ろう。':'石を擦る音が迫ったら振り返れ。石像は視界の中では動けない。'),'もう一度挑戦',start);window.asobiShare?.mount($('#copy'),'sector-01',[win?'脱出成功':'探索終了','回収 '+count()+'/'+switches.length,'探索時間 '+Math.floor(clock)+' 秒'])}
function sting(){if(!sound||!ac)return;let buf=ac.createBuffer(1,ac.sampleRate*.56,ac.sampleRate),v=buf.getChannelData(0);for(let i=0;i<v.length;i++)v[i]=(Math.random()*2-1)*Math.exp(-5*i/v.length);let src=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain();src.buffer=buf;filter.type='bandpass';filter.frequency.setValueAtTime(2400,ac.currentTime);filter.frequency.exponentialRampToValueAtTime(370,ac.currentTime+.52);gain.gain.value=.36;src.connect(filter).connect(gain).connect(ac.destination);src.start();tone(162,.76,.16,'sawtooth');tone(615,.43,.07,'square')}
function caught(){wind(false);state='scare';scareTime=0;inputsOff();document.exitPointerLock?.();document.body.classList.add('scare');sting()}
function clearLine(a,b){let d=Math.hypot(a.x-b.x,a.z-b.z);for(let j=.05;j<d;j+=.09)if(!free(a.x+(b.x-a.x)*j/d,a.z+(b.z-a.z)*j/d))return false;return true}
function near(){return distance(gate,p)<.55&&clearLine(p,gate)?gate:null}
function use(){if(state!=='play'||!near())return;if(count()===switches.length)end(true);else say('鉄門は閉ざされている　残り '+(switches.length-count())+' 個')}
$('#use').onclick=use;
function collectShards(){
 for(const s of switches){if(s.on||distance(s,p)>.40||!clearLine(p,s))continue;s.on=true;tone(440,.22,.08,'triangle');setObjective();say(count()===switches.length?'全回収完了。北の鉄門へ向かえ。':'封印の欠片を回収　'+count()+' / '+switches.length);}
 if(near()&&count()===switches.length){end(true);return true}return false;
}
const navStep=.30,navWidth=Math.ceil(gardenSize/navStep),navHeight=Math.ceil(gardenDepth/navStep),navCount=navWidth*navHeight;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const tileCenter=id=>({x:(id%navWidth+.5)*navStep,z:(Math.floor(id/navWidth)+.5)*navStep});
const navValid=new Uint8Array(navCount);
for(let i=0;i<navCount;i++){const p=tileCenter(i);navValid[i]=fitsAt(p.x,p.z,.19);}
function clearPassage(a,b,r=.19){const steps=Math.max(1,Math.ceil(distance(a,b)/.075));for(let i=0;i<=steps;i++){const t=i/steps;if(!fitsAt(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,r))return false;}return true;}
function cell(o){
 const x=Math.floor(o.x/navStep),z=Math.floor(o.z/navStep);let best=-1,d=Infinity;
 for(let dz=-3;dz<=3;dz++)for(let dx=-3;dx<=3;dx++){const i=x+dx,j=z+dz,id=j*navWidth+i;if(i<0||i>=navWidth||j<0||j>=navHeight||!navValid[id])continue;
 const p=tileCenter(id),gap=distance(o,p);if(gap<d&&clearPassage(o,p,.18)){d=gap;best=id;}}
 return best;
}
const walkLinks=Array.from({length:navCount},(_,id)=>{
 const links=[];if(!navValid[id])return links;const x=id%navWidth,z=Math.floor(id/navWidth);
 for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const i=x+dx,j=z+dz,n=j*navWidth+i;if(i>=0&&i<navWidth&&j>=0&&j<navHeight&&navValid[n]&&clearPassage(tileCenter(id),tileCenter(n)))links.push({id:n,cost:navStep});}
 return links;
});
// Min heap avoids quadratic scans on the reference maze's fine navigation mesh.
function pathTo(a,b){
 const first=cell(a),last=cell(b);if(first<0||last<0)return [];if(first===last)return clearPassage(a,b,.18)?[b]:[tileCenter(first)];
 const costs=new Float64Array(navCount).fill(Infinity),parents=new Int32Array(navCount).fill(-1),heap=[];
 const push=(node)=>{let i=heap.length;heap.push(node);while(i>0){const parent=(i-1)>>1;if(heap[parent][1]<=node[1])break;heap[i]=heap[parent];i=parent;}heap[i]=node;};
 const pop=()=>{let root=heap[0],end=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let child=i*2+1;if(child+1<heap.length&&heap[child+1][1]<heap[child][1])child++;if(heap[child][1]>=end[1])break;heap[i]=heap[child];i=child;}heap[i]=end;}return root;};
 const target=tileCenter(last),heuristic=id=>distance(tileCenter(id),target);
 costs[first]=0;push([first,heuristic(first),0]);
 while(heap.length){const [id,_,cost]=pop();if(cost!==costs[id])continue;if(id===last)break;for(const link of walkLinks[id]){const next=cost+link.cost;if(next>=costs[link.id])continue;costs[link.id]=next;parents[link.id]=id;push([link.id,next+heuristic(link.id),next]);}}
 if(parents[last]===-1)return [];
 const route=[];for(let id=last;id!==first;id=parents[id])route.push(tileCenter(id));route.reverse();if(!clearPassage(a,route[0],.18))route.unshift(tileCenter(first));return route;
}
function navDistances(start,maxSteps=Infinity){const d=new Int32Array(navCount).fill(-1),q=new Int32Array(navCount);if(start<0)return {d,q,n:0};let n=1;d[start]=0;q[0]=start;for(let i=0;i<n;i++){const id=q[i];if(d[id]>=maxSteps)continue;for(const {id:j} of walkLinks[id])if(d[j]<0){d[j]=d[id]+1;q[n++]=j;}}return {d,q,n};}
let tacticalPlayerField=null,tacticalAt=-1;
function playerField(){if(!tacticalPlayerField||clock>=tacticalAt){tacticalPlayerField=navDistances(cell(p),60);tacticalAt=clock+.6;}return tacticalPlayerField;}
function strategyTarget(h){
 const gap=distance(h,p);if(h.role==='chase'||gap<1.5)return p;
 if(h.tacticalPoint&&clock<(h.tacticalUntil||0)&&distance(p,h.tacticalPoint)<16&&(distance(h,h.tacticalPoint)>.45||h.role==='ambush'))return h.tacticalPoint;
 const field=playerField(),own=navDistances(cell(h)),dir=travelHeading,view={x:Math.sin(angle),z:Math.cos(angle)};
 const side=h.flankSide||(h.flankSide=((h.x-p.x)*dir.z-(h.z-p.z)*dir.x>=0?1:-1));
 let best=null,bestScore=-Infinity;
 for(let i=0;i<field.n;i+=3){const id=field.q[i],pd=field.d[id]*navStep,hd=own.d[id]*navStep;if(own.d[id]<0||pd<2.8||pd>18)continue;
 const at=tileCenter(id),dx=at.x-p.x,dz=at.z-p.z,dist=Math.hypot(dx,dz);if(dist<2.7||dist>12)continue;
 const ahead=dx*dir.x+dz*dir.z,lateral=(dx*dir.z-dz*dir.x)*side;
 if(h.role==='flank'&&(lateral<1.2||ahead<-.9))continue;if(h.role==='ambush'&&ahead<2.2)continue;
 const exposed=dx*view.x+dz*view.z>dist*.5&&clearLine(p,at);
 const separation=Math.min(8,...hunters.filter(o=>o!==h).map(o=>distance(at,o.tacticalPoint||o)));
 const timing=Math.max(0,hd/enemySpeed(gap)-pd/walkSpeed);
 const value=h.role==='flank'?2.1*lateral+.72*ahead-1.5*Math.abs(ahead-2.5):2.45*ahead-.48*Math.abs(lateral);
 const score=value+separation*.65-(exposed?5:0)-timing*3.6-hd*.10-Math.abs(dist-(h.role==='flank'?5.5:8))*.8;
 if(score>bestScore){bestScore=score;best=at;}}
 if(!best)for(let i=0;i<field.n;i+=4){const id=field.q[i],at=tileCenter(id),dx=at.x-p.x,dz=at.z-p.z,dist=Math.hypot(dx,dz),ahead=dx*dir.x+dz*dir.z,lat=(dx*dir.z-dz*dir.x)*side;if(own.d[id]<0||dist<2.4||dist>11||ahead<-.5)continue;const score=2*ahead+(h.role==='flank'?lat:0)-own.d[id]*navStep*.35;if(score>bestScore){bestScore=score;best=at;}}
 h.tacticalPoint=best||p;h.tacticalUntil=clock+(h.role==='ambush'?2.6:1.35);return h.tacticalPoint;
}
function nextWaypoint(h,goal){
  if(clearPassage(h,goal))return goal;
  const goalId=cell(goal);
  if(!h.route.length||!clearPassage(h,h.route[0],.18)||(h.goalCell!==goalId&&clock>=(h.nextPlan||0))){
    h.route=pathTo(h,goal);h.goalCell=goalId;h.nextPlan=clock+.35;
  }
  for(let i=Math.min(h.route.length-1,24);i>0;i--)if(clearPassage(h,h.route[i],.18)){h.route.splice(0,i);break}
  return h.route[0]||h;
}
// Exact frustum planes of the renderer; no padded viewing angle.
function playCamera(){const w=prefs.bob*stepWeight,side=.014*w*Math.sin(phase*.5);return {pos:[p.x+side*Math.cos(angle),.74+Math.sin(phase)*.022*w,p.z-side*Math.sin(angle)],pitch:pitch+.004*w*Math.sin(phase)};}
const visionMeshes=new Map();
function visionMesh(key){if(visionMeshes.has(key))return visionMeshes.get(key);const m=geom[key],pts=[],seen=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<m.length;i+=7){const v=[m[i],m[i+1],m[i+2]];for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v[k]);hi[k]=Math.max(hi[k],v[k]);}const id=v.map(x=>Math.round(x*45)).join(',');if(!seen.has(id)){seen.add(id);pts.push(v)}}const data={m,pts,lo,hi};visionMeshes.set(key,data);return data;}
function projectPoint(x,y,z,cam,yaw,tilt,aspect){const dx=x-cam[0],dy=y-cam[1],dz=z-cam[2],sn=Math.sin(yaw),cs=Math.cos(yaw),f=dx*sn+dz*cs,Z=f*Math.cos(tilt)+dy*Math.sin(tilt),X=(dx*cs-dz*sn)*1.48/aspect,Y=(dy*Math.cos(tilt)-f*Math.sin(tilt))*1.48;return [X,Y,Z,x,y,z];}
const clipPlanes=[v=>v[2]-.032,v=>40-v[2],v=>v[2]-v[0],v=>v[2]+v[0],v=>v[2]-v[1],v=>v[2]+v[1]];
const pointOnScreen=v=>clipPlanes.every(fn=>fn(v)>=-1e-7);
function rayRect(cam,x,z,r){let a=0,b=1;for(const [o,d,lo,hi] of [[cam[0],x-cam[0],r[0],r[2]],[cam[2],z-cam[2],r[1],r[3]]]){if(Math.abs(d)<1e-9){if(o<lo||o>hi)return false;continue}const l=(lo-o)/d,h=(hi-o)/d;a=Math.max(a,Math.min(l,h));b=Math.min(b,Math.max(l,h));if(a>b)return false;}return b>1e-5&&a<.99999;}
function inFrame(monster){
 const {pos:cam,pitch:tilt}=playCamera(),aspect=Math.max(1,canvas.clientWidth)/Math.max(1,canvas.clientHeight);
 const blockers=collisionWalls.filter(r=>r[2]>=Math.min(cam[0],monster.x-.6)&&r[0]<=Math.max(cam[0],monster.x+.6)&&r[3]>=Math.min(cam[2],monster.z-.6)&&r[1]<=Math.max(cam[2],monster.z+.6));
 const visible=v=>pointOnScreen(v)&&!blockers.some(r=>rayRect(cam,v[3],v[5],r));
 for(const [key,rotation] of [['smallpose'+monster.pose,monster.heading],['smallhead'+monster.expression,monster.face]]){
  const {m,pts,lo,hi}=visionMesh(key),sr=Math.sin(rotation),cr=Math.cos(rotation);
  const project=v=>projectPoint(monster.x+v[0]*cr+v[2]*sr,v[1],monster.z-v[0]*sr+v[2]*cr,cam,angle,tilt,aspect);
  const corners=[];for(const x of [lo[0],hi[0]])for(const y of [lo[1],hi[1]])for(const z of [lo[2],hi[2]])corners.push(project([x,y,z]));
  if(clipPlanes.some(fn=>corners.every(v=>fn(v)<0)))continue;
  if(blockers.some(r=>corners.every(v=>rayRect(cam,v[3],v[5],r))))continue;
  if(pts.some(v=>visible(project(v))))return true;
  if(clipPlanes.some(fn=>corners.some(v=>fn(v)<0)))for(let k=0;k<m.length;k+=21){
   let poly=[project(m.subarray(k,k+3)),project(m.subarray(k+7,k+10)),project(m.subarray(k+14,k+17))];
   for(const fn of clipPlanes){if(!poly.length)break;const out=[];for(let n=0;n<poly.length;n++){const u=poly[n],v=poly[(n+1)%poly.length],du=fn(u),dv=fn(v);if(du>=0)out.push(u);if((du>=0)!==(dv>=0)){const t=du/(du-dv);out.push(u.map((x,i)=>x+(v[i]-x)*t));}}poly=out;}
   if(poly.some(visible))return true;
  }
 }return false;
}
function pursue(monster,dt){if(Math.hypot(monster.x-p.x,monster.z-p.z)<.40&&clearLine(monster,p)){caught();return}if(!monster.frozen)monster.face=Math.atan2(monster.x-p.x,monster.z-p.z);const visible=inFrame(monster);if(!visible)monster.face=Math.atan2(monster.x-p.x,monster.z-p.z);
if(visible){
  if(!monster.frozen){
    monster.pose=(monster.pose+1+Math.floor(Math.random()*3))%4;
    monster.expression=(monster.expression+1+Math.floor(Math.random()*3))%4;
  }
  monster.frozen=true;return;
}
monster.frozen=false;
const target=nextWaypoint(monster,strategyTarget(monster));
const dx=target.x-monster.x,dz=target.z-monster.z,l=Math.hypot(dx,dz),speed=enemySpeed(distance(monster,p)),step=dt*speed;
const travel=l>0?Math.min(step/l,1):0;
const nextX=monster.x+dx*travel,nextZ=monster.z+dz*travel;
const crowded=hunters.some(other=>other!==monster&&Math.hypot(nextX-other.x,nextZ-other.z)<.62&&Math.hypot(nextX-other.x,nextZ-other.z)<Math.hypot(monster.x-other.x,monster.z-other.z));
if(crowded)return;
if(!fitsAt(nextX,nextZ,.18)){monster.route=[];return;}monster.x=nextX;monster.z=nextZ;
if(l<=step&&target===monster.route[0])monster.route.shift();
monster.heading=Math.atan2(monster.x-p.x,monster.z-p.z);
const dist=distance(monster,p);
// Accumulate actual movement distance: no footsteps while frozen or blocked.
monster.heard-=Math.hypot(dx*travel,dz*travel);
if(monster.heard<=0&&travel>0){
  stoneFootstep(monster);
  monster.heard=.90;
}
if(dist<.52&&clearLine(monster,p))caught()}
let stepWeight=0,nextLaugh=0;
function distantLaugh(){
 if(!sound||!ac)return;
 const now=ac.currentTime, pan=ac.createStereoPanner?.(),filter=ac.createBiquadFilter();
 filter.type='bandpass';filter.frequency.value=680;filter.Q.value=.8;
 if(pan){pan.pan.value=(Math.random()<.5?-1:1)*.68;filter.connect(pan);pan.connect(ac.destination)}else filter.connect(ac.destination);
 for(let i=0;i<4;i++)for(const echo of [0,1]){
   const t=now+i*.21+echo*.34, voice=ac.createOscillator(),gain=ac.createGain();
   voice.type='sawtooth';voice.frequency.setValueAtTime(298-i*16,t);voice.frequency.exponentialRampToValueAtTime(173-i*9,t+.15);
   gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(echo?.004:.016,t+.032);gain.gain.exponentialRampToValueAtTime(.0001,t+.17);
   voice.connect(gain);gain.connect(filter);voice.start(t);voice.stop(t+.18);
   voice.onended=()=>{voice.disconnect();gain.disconnect();if(i===3&&echo){filter.disconnect();pan?.disconnect()}};
 }
}
function update(dt){clock+=dt;if(clock>=nextLaugh){nextLaugh=clock+29+Math.random()*28;distantLaugh()}updateDashButton();if((notice-=dt)<=0)$('#message').textContent='';angle+=((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0))*dt*1.9*prefs.sensitivity/100;
let f=moveY+(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0),s=moveX+(keys.KeyD?1:0)-(keys.KeyA?1:0),fast=clock<dashEnds,v=dt*(fast?dashSpeed:walkSpeed)/Math.max(1,Math.hypot(f,s));let dx=(f*Math.sin(angle)+s*Math.cos(angle))*v,dz=(f*Math.cos(angle)-s*Math.sin(angle))*v;
function fits(x,z){return fitsAt(x,z,.18)}
const oldX=p.x,oldZ=p.z;
if(fits(p.x+dx,p.z))p.x+=dx;if(fits(p.x,p.z+dz))p.z+=dz;const moved=Math.hypot(p.x-oldX,p.z-oldZ);if(moved>.00001)travelHeading={x:(p.x-oldX)/moved,z:(p.z-oldZ)/moved};
stepWeight+=(Number(moved>.00001)-stepWeight)*Math.min(1,dt*10);if(moved>.00001){phase+=dt*(fast?15:10);if((foot-=moved)<0){tone(145,.075,.029,'triangle');tone(300+Math.random()*45,.043,.012,'triangle');foot=.83}}if(collectShards())return;const trap=tickTraps(p,clock);
if(trap==='hit'){
  world([p.x,.56,p.z],angle,-.55,hunters,switches,false,clock);
  tone(154,.48,.13,'sawtooth');end(false,true);return;
}
if(trap==='warning'&&!warned)tone(580,.2,.065,'square');
warned=trap==='warning';
for(const hunter of hunters){pursue(hunter,dt);if(state!=='play')return}updateDetector();let target=near();$('#hint').textContent=warned?'⚠ 足元に針！　床板から離れろ':target?'鉄門：残り '+(switches.length-count())+' 個':''}
// Cache the immutable garden layout; redraw live player/detector/switch markers separately.
let miniBackground=null;
function mini(){let el=$('#mapview'),g=el.getContext('2d');if(el.width!==280)el.width=el.height=280;let k=248/gardenSize,ox=16,oy=264,xx=x=>ox+x*k,yy=z=>oy-z*k;
if(!miniBackground){miniBackground=document.createElement('canvas');miniBackground.width=miniBackground.height=280;const bg=miniBackground.getContext('2d');bg.fillStyle='#0c1411cf';bg.fillRect(0,0,280,280);bg.fillStyle='#26332c';bg.fillRect(xx(.32*mapScale),yy(gardenDepth),45.66*mapScale*k,(gardenDepth-.32*mapScale)*k);bg.fillStyle='#8fae94';for(const [a,b,c,d] of walls)bg.fillRect(xx(a),yy(d),Math.max(.9,(c-a)*k),Math.max(.9,(d-b)*k));}
g.clearRect(0,0,280,280);g.drawImage(miniBackground,0,0);for(let s of switches){if(s.on)continue;g.fillStyle='#ffbd61';g.beginPath();g.moveTo(xx(s.x),yy(s.z)-4);g.lineTo(xx(s.x)+4,yy(s.z));g.lineTo(xx(s.x),yy(s.z)+4);g.lineTo(xx(s.x)-4,yy(s.z));g.closePath();g.fill()}if(detector.status==='ground'){
  const x=xx(detector.x),y=yy(detector.z);
  g.fillStyle='#65f3f2';g.beginPath();g.moveTo(x,y-7);g.lineTo(x+7,y);g.lineTo(x,y+7);g.lineTo(x-7,y);g.fill();
}
if(detector.status==='active'||(devPreview&&prefs.devRadar)){
  for(const h of hunters){g.beginPath();g.arc(xx(h.x),yy(h.z),6,0,2*Math.PI);g.fillStyle='#ff514a';g.fill();g.strokeStyle='#31100e';g.lineWidth=2;g.stroke()}
}
g.fillStyle=count()===switches.length?'#abf9c2':'#aaaea3';g.fillRect(xx(gate.x)-6,yy(gate.z)-3,12,6);g.fillStyle='#eee9d9';g.font='bold 13px monospace';g.fillText('N',7,14);if(devPreview&&prefs.devRadar){g.fillStyle='#ffb76a';g.fillText('DEV RADAR',155,14)}g.save();g.translate(xx(p.x),yy(p.z));g.rotate(angle);g.beginPath();g.moveTo(0,-9);g.lineTo(5,5);g.lineTo(0,3);g.lineTo(-5,5);g.closePath();g.fill();g.restore()}
function frame(t){let dt=Math.min(.06,(t-last)/1000);last=t;if(state==='play'){update(dt);if(state==='play'){for(const voice of activeSteps)positionStep(voice);const cam=playCamera();world(cam.pos,angle,cam.pitch,hunters,switches,false,clock);mini()}}if(state==='scare'){scareTime+=dt;let rush=.24+.94*Math.exp(-scareTime*10),shake=Math.exp(-scareTime*5)*.03;world([15.5+Math.sin(scareTime*70)*shake,1.76,6-rush-.15],0,-.025,[{x:15.5,z:6,heading:0,pose:2,face:0,expression:2,jumpscare:true}],[],true,0,true);if(scareTime>=1.20)end(false)}requestAnimationFrame(frame)}requestAnimationFrame(frame);


/* Model inspection uses exactly the portrait meshes and shader of the game, not images. */
if(new URLSearchParams(location.search).get('model')==='1'){
 state='model';$('#menu').hidden=true;$('#hud').hidden=true;document.body.classList.add('statue-inspector');
 const panel=document.createElement('section');panel.id='modelViewer';panel.setAttribute('aria-label','石像3Dモデルの確認');
 panel.innerHTML='<div class="model-title"><span>SECTOR 01 / MODEL INSPECTION</span><h1>風化した石像 Ver.2</h1><a href="'+location.pathname+'">ゲームへ戻る</a></div><div class="model-controls"><label>ポーズ<select id="modelPose"><option value="0">静かな哀悼</option><option value="1">両手を差し出す</option><option value="2">俯き・胸に手</option><option value="3">片手の誘い</option></select></label><label>表情<select id="modelFace"><option value="0">虚ろな無表情</option><option value="1">異様な笑顔</option><option value="2">大きく開いた口</option><option value="3">歪んだ薄笑い</option><option value="scare">ジャンプスケア（正面・大口）</option></select></label><label>回転<input id="modelOrbit" type="range" min="-180" max="180" value="0" aria-label="回転"></label><label>拡大<input id="modelZoom" type="range" min="0" max="100" value="0" aria-label="拡大"></label><div class="model-actions"><button id="modelRandom">ランダム</button><button id="modelReset">正面に戻す</button></div><p>ドラッグで回転 · 実際のゲーム用メッシュ（高精細表示）</p></div>';
 document.body.append(panel);const pose=$('#modelPose'),face=$('#modelFace'),orbit=$('#modelOrbit'),zoom=$('#modelZoom');
 let pending=false;function paintModel(){pending=false;const a=Number(orbit.value)*Math.PI/180,z=Number(zoom.value)/100,r=3.0-1.65*z,y=1.02+.65*z,cx=Math.sin(a)*r,cz=-Math.cos(a)*r;world([cx,y,cz],Math.atan2(-cx,-cz),0,[{x:0,z:0,heading:0,face:0,pose:Number(pose.value),expression:face.value==='scare'?2:Number(face.value),jumpscare:face.value==='scare'}],[],true,0,true);}
 const redraw=()=>{if(!pending){pending=true;requestAnimationFrame(paintModel)}};
 for(const el of [pose,face,orbit,zoom])el.addEventListener('input',redraw);
 $('#modelRandom').onclick=()=>{pose.value=(Number(pose.value)+1+Math.floor(Math.random()*3))%4;face.value=(Number(face.value==='scare'?2:face.value)+1+Math.floor(Math.random()*3))%4;redraw()};
 $('#modelReset').onclick=()=>{orbit.value=0;zoom.value=0;redraw()};
 let drag=null;canvas.addEventListener('pointerdown',e=>{drag={id:e.pointerId,x:e.clientX,start:Number(orbit.value)};canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;orbit.value=((drag.start+(e.clientX-drag.x)*.6+540)%360)-180;redraw()});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,()=>{drag=null});
 window.addEventListener('resize',redraw);redraw();
}
