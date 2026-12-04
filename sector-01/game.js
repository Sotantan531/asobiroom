const walkSpeed=2.4,dashSpeed=4.5;
// Near the player all difficulties match ordinary player speed. Far away, smooth catch-up.
function enemySpeed(gap,level=prefs.level){const spec=levels[level],f=Math.max(0,Math.min(1,(gap-spec.accelStart)/(spec.accelFull-spec.accelStart)));return walkSpeed+(spec.farSpeed-walkSpeed)*f*f*(3-2*f);}
// Enemy stone footsteps: localized, gentler volume and faster distance fade.
const hearingRange=14;
function enemyFootVolume(gap){const f=Math.max(0,1-Math.max(0,gap)/hearingRange);return .13*Math.pow(f,1.5);}

const $=s=>document.querySelector(s),canvas=$('#world'),dialog=$('dialog');
let p,hunters=[],state='menu',switches=[],clock=0,angle=0,pitch=0,last=0,foot=0,notice=0,sound=true,ac,moveX=0,moveY=0,stickID=null,lookID=null,lastX,lastY,phase=0,keys={},scareTime=0;
const world=renderer(canvas),cover=renderer($('#cover'));
function titleArt(){
 if(state!=='menu'||!cover)return;
 const f=gardenProps.find(p=>p.kind==='fountain'),fx=f.x*mapScale,fz=f.z*mapScale;
 const camera=[fx+2.70*mapScale/1.1,1.21,fz-2.70*mapScale/1.1],statue={x:fx+.10*mapScale/1.1,z:fz+2.10*mapScale/1.1,pose:0,expression:0};
 statue.heading=statue.face=Math.atan2(statue.x-camera[0],statue.z-camera[2]);
 const el=$('#cover'),wide=el.clientWidth>el.clientHeight*1.2;
 const yaw=-Math.PI/4+(wide?-.13:.12);
 cover(camera,yaw,.08,[statue],[],false,0,false,true);
}
requestAnimationFrame(titleArt);window.addEventListener('resize',()=>{if(state==='menu')titleArt()});
let gardenWind,gardenWindGain;
function wind(active){
 if(!ac)return;
 if(!gardenWind){const buffer=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),data=buffer.getChannelData(0);let v=0;for(let i=0;i<data.length;i++){v=(v+(Math.random()*2-1)*.06)/1.025;data[i]=v;}gardenWind=ac.createBufferSource();gardenWind.buffer=buffer;gardenWind.loop=true;const filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=180;gardenWindGain=ac.createGain();gardenWindGain.gain.value=0;gardenWind.connect(filter).connect(gardenWindGain).connect(ac.destination);gardenWind.start();}
 gardenWindGain.gain.setTargetAtTime(active&&sound?.075:0,ac.currentTime,.22);
}
// Listener-space HRTF binaural sound: +X right, -Z forward in Web Audio.
const activeSteps=new Set();
function relativeSound(dx,dz,yaw){return {right:dx*Math.cos(yaw)-dz*Math.sin(yaw),front:dx*Math.sin(yaw)+dz*Math.cos(yaw)};}
function positionStep(v){
 if(!p||!ac)return;const x=v.follow?.x??v.x,z=v.follow?.z??v.z,dx=x-p.x,dz=z-p.z,gap=Math.hypot(dx,dz),{right,front}=relativeSound(dx,dz,angle),now=ac.currentTime;
 const loud=v.kind==='laugh'?.19*Math.pow(Math.max(0,1-gap/36),.8):enemyFootVolume(gap);
 v.gain.gain.setTargetAtTime(sound&&state==='play'?loud:0,now,.025);
 if(v.hrtf){const x=right,y=v.kind==='laugh'?.35:-.60,z=-front;
  if(v.spatial.positionX){v.spatial.positionX.setTargetAtTime(x,now,.025);v.spatial.positionY.setTargetAtTime(y,now,.025);v.spatial.positionZ.setTargetAtTime(z,now,.025);}else v.spatial.setPosition(x,y,z);
 }else if(v.spatial)v.spatial.pan.setTargetAtTime(Math.max(-.95,Math.min(.95,right/Math.max(.52,gap))),now,.025);
 const cutoff=(v.kind==='laugh'?3400:3200)/(1+gap*.023);
 v.filter.frequency.setTargetAtTime(v.hrtf?cutoff:cutoff*(front<0?.50:1),now,.025);
}
function spatialSample(buffer,monster,kind,rate=1){
 const src=ac.createBufferSource(),gain=ac.createGain(),filter=ac.createBiquadFilter();let spatial=null,hrtf=false;
 try{spatial=ac.createPanner();spatial.panningModel='HRTF';spatial.distanceModel='inverse';spatial.rolloffFactor=0;spatial.refDistance=1;spatial.maxDistance=36;hrtf=true;}catch{spatial=ac.createStereoPanner?.()||null;}
 src.buffer=buffer;src.playbackRate.value=rate;filter.type='lowpass';filter.frequency.value=2400;gain.gain.value=0;src.connect(filter);filter.connect(gain);if(spatial){gain.connect(spatial);spatial.connect(ac.destination)}else gain.connect(ac.destination);
 const v={x:monster.x,z:monster.z,follow:kind==='laugh'?monster:null,kind,spatial,hrtf,filter,gain};activeSteps.add(v);positionStep(v);
 src.onended=()=>{activeSteps.delete(v);src.disconnect();filter.disconnect();gain.disconnect();spatial?.disconnect()};src.start();
}
// Six stone impact variations: heavy thud, broadband grit and a short dragging tail.
function buildStoneStep(variant){
 const sr=ac.sampleRate,b=ac.createBuffer(1,Math.ceil(sr*.37),sr),out=b.getChannelData(0);
 let low=0,mid=0,prev=0,gravel=0;const weight=.86+variant*.045;
 for(let i=0;i<out.length;i++){const t=i/sr,n=Math.random()*2-1;low+=.045*(n-low);mid+=.24*(n-mid);gravel=.89*gravel+.11*(Math.random()*2-1);const attack=Math.min(1,t/.0025),thump=Math.exp(-t*35),scrape=Math.exp(-Math.max(0,t-.045)*14)*Math.min(1,t/.035),grain=(mid-low)*(.6+.4*Math.sin(2*Math.PI*(29+variant*3)*t));
 const ticks=(Math.random()<.004?Math.random()*2-1:0)*Math.exp(-t*16),ring=(Math.sin(2*Math.PI*(108+variant*7)*t)*.12+Math.sin(2*Math.PI*(182+variant*13)*t)*.06)*Math.exp(-t*31);
 out[i]=attack*weight*(.82*low*thump+.42*(mid-prev)*Math.exp(-t*65)+ring+.29*grain*scrape+.10*gravel*scrape+ticks*.28);prev=mid;}
 let peak=0;for(const x of out)peak=Math.max(peak,Math.abs(x));if(peak>.001)for(let i=0;i<out.length;i++)out[i]*=.78/peak;return b;
}
let stoneSamples=null,lastStone=-1;
function stoneFootstep(monster){
 if(!sound||!ac||!p||Math.hypot(monster.x-p.x,monster.z-p.z)>=hearingRange)return;
 if(!stoneSamples)stoneSamples=Array.from({length:6},(_,i)=>buildStoneStep(i));
 lastStone=(lastStone+1+Math.floor(Math.random()*5))%6;spatialSample(stoneSamples[lastStone],monster,'step',.93+Math.random()*.14);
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

$('#guide').onclick=()=>openModal('庭園での生存手順','庭園図は自分の向きに合わせて回転します。白い矢印があなた、黄色の◆が封印の欠片。黄色い円弧は最寄りの未回収の欠片を指し、全回収すると水色の円弧が北の鉄門を示します。難易度ごとに4・6・8個の欠片をすべて回収して脱出しましょう。水色の◆は探知器。拾ったあと、Rキーか探知ボタンで1回だけ30秒間石像の位置を表示できます。<br><br>至近距離の石像は通常移動と同じ速さ。難易度が高いほど近い距離から加速し、最高速度も上がります。ダッシュで距離を広げましょう。難易度によって霧の濃さも変わります。3体は追跡・回り込み・待ち伏せをします。石像は生垣越しでも画面の視野内にいる限り止まります。画面外では移動します。鎖と南京錠は欠片を全回収すると解除されます。<br><br>床トラップは通路の幅いっぱいに設置されています。赤く光ったら手前で止まり、針が引っ込んでから渡りましょう。ダッシュは3秒間加速し、終了から6秒で再使用できます。<br><br><b>PC</b>　WASDで移動、マウスまたは左右キーで視点操作、Shiftでダッシュ。<br><b>スマホ</b>　スティックで移動、空いている場所をスワイプして視点操作。欠片は触れるだけで回収。','閉じる',()=>{},false);
function sampleSwitches(level=prefs.level){const indices=level==='easy'?[0,1,3,5]:Array.from({length:levels[level].count},(_,i)=>i);return indices.map(i=>({x:shardSites[i][0],z:shardSites[i][1],on:false}));}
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
function start(){if(!world){openModal('3D描画を開始できません','WebGLを使用できるブラウザで開いてください。','戻る',home,false);return}if(!ac)try{ac=new (window.AudioContext||window.webkitAudioContext)()}catch{}ac?.resume().catch(()=>{});wind(true);inputsOff();p={...spawn};tacticalPlayerField=null;tacticalAt=-1;roleCheckAt=-1;primaryHunter=null;travelHeading={x:0,z:1};hunters=hunterSites.map(([x,z],i)=>({x,z,role:'chase',nearCommit:false,closeUntil:0,planUntil:0,heading:0,face:0,expression:i,pose:0,frozen:false,route:[],goalCell:-1,heard:0}));switches=sampleSwitches();resetTraps(switches);resetDetector();nextLaugh=18+Math.random()*20;stepWeight=0;warned=false;clock=foot=pitch=phase=angle=0;dashEnds=dashReady=0;updateDashButton();state='play';window.asobiActivity?.play('sector-01');$('#menu').hidden=true;$('#hud').hidden=false;setObjective();say('水色の◆は探知器。近づくと拾えます。');tone(160,.4,.08)}
function count(){return switches.filter(s=>s.on).length}
function setObjective(){let n=count();$('#objective').textContent=n===switches.length?'北の鉄門へ向かえ':'封印の欠片を回収　'+n+' / '+switches.length}
function say(text){$('#message').textContent=text;notice=3}
function pause(){if(state!=='play')return;state='paused';wind(false);inputsOff();document.exitPointerLock?.();openModal('一時停止','回収済み　'+count()+' / '+switches.length,'探索を再開',()=>{state='play';wind(true)})}
window.addEventListener('blur',inputsOff);$('#start').onclick=start;$('#pause').onclick=pause;document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function end(win,spiked=false){wind(false);state='end';if(win)window.asobiPlayer?.record('sector-01','clear');document.body.classList.remove('scare');document.exitPointerLock?.();inputsOff();if(win)tone(520,.8,.09);openModal(win?'脱出成功':spiked?'床の針に倒れた':'石像に捕まった',win?switches.length+'個の封印の欠片が揃い、鉄門の封印が解かれた。<br>脱出時間　'+Math.floor(clock/60)+'分 '+Math.floor(clock%60)+'秒':'回収済み　'+count()+' / '+switches.length+'<br>'+(spiked?'赤く光った床から離れ、針が沈んでから渡ろう。':'石を擦る音が迫ったら振り返れ。石像は視界の中では動けない。'),'もう一度挑戦',start);window.asobiShare?.mount($('#copy'),'sector-01',[win?'脱出成功':'探索終了','回収 '+count()+'/'+switches.length,'探索時間 '+Math.floor(clock)+' 秒'])}
function sting(){if(!sound||!ac)return;let buf=ac.createBuffer(1,ac.sampleRate*.56,ac.sampleRate),v=buf.getChannelData(0);for(let i=0;i<v.length;i++)v[i]=(Math.random()*2-1)*Math.exp(-5*i/v.length);let src=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain();src.buffer=buf;filter.type='bandpass';filter.frequency.setValueAtTime(2400,ac.currentTime);filter.frequency.exponentialRampToValueAtTime(370,ac.currentTime+.52);gain.gain.value=.36;src.connect(filter).connect(gain).connect(ac.destination);src.start();tone(162,.76,.16,'sawtooth');tone(615,.43,.07,'square')}
function caught(){wind(false);state='scare';scareTime=0;inputsOff();document.exitPointerLock?.();document.body.classList.add('scare');sting()}
function clearLine(a,b){let d=Math.hypot(a.x-b.x,a.z-b.z);for(let j=.05;j<d;j+=.09)if(!free(a.x+(b.x-a.x)*j/d,a.z+(b.z-a.z)*j/d))return false;return true}
function near(){return distance(gate,p)<.55&&clearLine(p,gate)?gate:null}
function use(){if(state!=='play'||!near())return;if(count()===switches.length)end(true);else say('鉄門は閉ざされている　残り '+(switches.length-count())+' 個')}
$('#use').onclick=use;
function collectShards(){
 for(const s of switches){if(s.on||distance(s,p)>.40||!clearLine(p,s))continue;s.on=true;tone(440,.22,.08,'triangle');setObjective();say(count()===switches.length?'全回収完了。水色の円弧を頼りに鉄門へ。':'封印の欠片を回収　'+count()+' / '+switches.length);}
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
// Eight-neighbour graph; every diagonal is tested against the actual hedge geometry.
const navDirections=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const walkLinks=Array.from({length:navCount},(_,id)=>{
 const links=[];if(!navValid[id])return links;const x=id%navWidth,z=Math.floor(id/navWidth);
 for(const [dx,dz] of navDirections){const i=x+dx,j=z+dz,n=j*navWidth+i;if(i<0||i>=navWidth||j<0||j>=navHeight||!navValid[n])continue;if(dx&&dz&&(!navValid[z*navWidth+i]||!navValid[j*navWidth+x]))continue;if(clearPassage(tileCenter(id),tileCenter(n)))links.push({id:n,cost:navStep*(dx&&dz?Math.SQRT2:1)});}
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
 const route=[];for(let id=last;id!==first;id=parents[id])route.push(tileCenter(id));route.reverse();if(!clearPassage(a,route[0],.18))route.unshift(tileCenter(first));if(distance(route[route.length-1],b)>.025&&clearPassage(route[route.length-1],b,.18))route.push({x:b.x,z:b.z});return route;
}
function navDistances(start,maxSteps=Infinity){const d=new Int32Array(navCount).fill(-1),q=new Int32Array(navCount);if(start<0)return {d,q,n:0};let n=1;d[start]=0;q[0]=start;for(let i=0;i<n;i++){const id=q[i];if(d[id]>=maxSteps)continue;for(const {id:j} of walkLinks[id])if(d[j]<0){d[j]=d[id]+1;q[n++]=j;}}return {d,q,n};}
let tacticalPlayerField=null,tacticalAt=-1,roleCheckAt=-1,primaryHunter=null;
function playerField(){if(!tacticalPlayerField||clock>=tacticalAt){const id=cell(p);if(!tacticalPlayerField||tacticalPlayerField.start!==id){tacticalPlayerField=navDistances(id);tacticalPlayerField.start=id;}tacticalAt=clock+.35;}return tacticalPlayerField;}
// Reassign tactical jobs by remaining navigable distance, not statue identity.
const roleNear=4.8,roleRelease=7.2;
function chooseHunterRoles(rows,previous){
 const sorted=[...rows].sort((a,b)=>a.path-b.path||a.gap-b.gap||a.index-b.index);
 const best=sorted[0];if(!best)return {primary:null,assignments:[]};
 const incumbent=sorted.find(r=>r.h===previous);
 const primary=incumbent&&incumbent.path<=best.path+.55?incumbent:best;
 const assignments=sorted.map(r=>{
  const committed=r.path<=roleNear||(r.gap<=3.2&&r.path<=5.8)||
   (r.arrived&&r.path<=7.2)||(r.committed&&r.path<roleRelease);
  return {...r,committed,role:r===primary||committed?'chase':null};
 });
 const free=assignments.filter(r=>!r.role);
 if(free.length===1){free[0].role=free[0].path>=8?'ambush':'flank';}
 else if(free.length>1){free[0].role='flank';for(let i=1;i<free.length;i++)free[i].role='ambush';}
 return {primary:primary.h,assignments};
}
// Trace a cheap predicted approach using the shared player distance field.
function predictedApproach(h,field){
 let id=cell(h);const route=[];if(id<0||field.d[id]<0)return {route,entry:null};
 for(let i=0;i<180;i++){
  route.push(navCenters[id]);if(field.d[id]<=0)break;
  let best=-1,cost=Infinity;
  for(const e of walkLinks[id])if(field.d[e.id]<field.d[id]&&field.d[e.id]>=0){
   const v=field.d[e.id]+e.cost/navStep*.18;if(v<cost){best=e.id;cost=v;}
  }
  if(best<0)break;id=best;
 }
 return {route,entry:route[Math.max(0,route.length-10)]||null};
}
function updateHunterRoles(force=false){
 if(!p||!hunters.length||(!force&&clock<roleCheckAt))return;
 roleCheckAt=clock+.20;
 const field=playerField();
 const rows=hunters.map((h,index)=>{
  const id=cell(h),gap=distance(h,p),reachable=id>=0&&field.d[id]>=0;
  const path=reachable?Math.max(gap,field.d[id]*navStep):gap+12;
  return {h,index,gap,path,committed:!!h.nearCommit,arrived:h.role!=='chase'&&!!h.tacticalGoal&&distance(h,h.tacticalGoal)<.70};
 });
 const plan=chooseHunterRoles(rows,primaryHunter);primaryHunter=plan.primary;
 const approaches=new Map(hunters.map(h=>[h,predictedApproach(h,field)]));
 const primaryEntry=approaches.get(primaryHunter)?.entry;
 // Do not send a second nearby attacker down the same approach when it is
 // still separated by hedges. A genuinely close, unobstructed attacker keeps chasing.
 for(const row of plan.assignments){
  const h=row.h,entry=approaches.get(h)?.entry;
  const shared=primaryEntry&&entry&&distance(entry,primaryEntry)<1.45;
  const canBranch=row.path>3.4&&row.gap>1.6&&!clearPassage(h,p,.18);
  if(h!==primaryHunter&&row.role==='chase'&&shared&&canBranch){
   row.role='flank';row.committed=false;row.divert=true;
  }
  h.approach=approaches.get(h);h.divert=!!row.divert;
 }
 for(const {h,role,committed,path} of plan.assignments){
  h.nearCommit=committed;h.playerPath=path;
  if(h.role===role)continue;
  // Tactical changes are rate-limited, but genuine close pursuit is immediate.
  if(role!=='chase'&&clock<(h.roleHoldUntil||0))continue;
  h.role=role;h.roleHoldUntil=clock+1.15;
  // Never follow the old long detour after becoming an attacker.
  h.route=role==='chase'?[]:h.route.slice(0,2);h.search=null;h.tacticalGoal=null;h.nextPlan=0;h.minPlan=0;h.smoothAt=0;h.stuckFor=0;
  if(role==='flank')h.flankSide=0;
 }
}
// Incremental weighted graph search. Penalize reserved routes, not just endpoints.
function beginSearch(count,links,seeds,allowed,edgeAllowed,score,edgeCost=()=>0){
 const job={parents:new Int32Array(count).fill(-1),depth:new Float32Array(count),costs:new Float64Array(count).fill(Infinity),closed:new Uint8Array(count),heap:[],best:-1,bestScore:Infinity,links,allowed,edgeAllowed,score,edgeCost,n:0,cursor:0};
 const push=(id,cost)=>{const a=job.heap;let i=a.length;const node=[id,cost];a.push(node);while(i>0){const p=(i-1)>>1;if(a[p][1]<=cost)break;a[i]=a[p];i=p;}a[i]=node;};
 job.push=push;
 for(const id of seeds)if(job.parents[id]===-1){job.parents[id]=-2;job.costs[id]=0;push(id,0);job.n++;}
 return job;
}
function advanceSearch(job,budget){
 const a=job.heap;
 function pop(){const v=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1][1]<a[j][1])j++;if(a[j][1]>=last[1])break;a[i]=a[j];i=j;}a[i]=last;}return v;}
 let work=0;
 while(a.length&&work++<budget){
  const [id,cost]=pop();if(job.closed[id]||cost!==job.costs[id])continue;job.closed[id]=1;job.cursor++;
  const score=job.score(id,job.depth[id],cost);
  if(score<job.bestScore){job.bestScore=score;job.best=id;}
  for(const {id:j,cost:step=navStep} of job.links[id]){
   if(job.closed[j]||!job.allowed(j)||!job.edgeAllowed(id,j))continue;
   const next=cost+step+job.edgeCost(id,j,step);
   if(next>=job.costs[j])continue;
   if(job.parents[j]===-1)job.n++;
   job.parents[j]=id;job.depth[j]=job.depth[id]+step/navStep;job.costs[j]=next;job.push(j,next);
  }
 }
 return a.length===0;
}
function searchRoute(job){const out=[];for(let id=job.best;id>=0;id=job.parents[id])out.push(id);return out.reverse();}
 // Fast broad-phase bounds for path planning. Exact mesh clipping is used only
 // for the actual statue and the final movement, never across the entire graph.
 function hiddenPoseAt(h,at){
  const facing=Math.atan2(at.x-p.x,at.z-p.z);
  return !inFrame({...h,x:at.x,z:at.z,heading:facing,face:facing});
 }
 const navCenters=Array.from({length:navCount},(_,id)=>tileCenter(id));
 function roleSide(at,px,pz,dir){return (at.x-px)*dir.z-(at.z-pz)*dir.x;}
 function startHiddenPlanner(h){
  const cam=playCamera(),aspect=Math.max(1,canvas.clientWidth)/Math.max(1,canvas.clientHeight);
  const sn=Math.sin(angle),cs=Math.cos(angle),st=Math.sin(cam.pitch),ct=Math.cos(cam.pitch),kx=1.48/aspect;
  const px=p.x,pz=p.z,dir={...travelHeading},hx=h.x,hz=h.z;
  const field=playerField(),cache=new Uint8Array(navCount),others=hunters.filter(o=>o!==h).map(o=>({x:o.x,z:o.z,goal:o.tacticalGoal||null}));
  // The flanker retains its own side. The ambusher takes the opposite side.
  const flanker=hunters.find(o=>o.role==='flank');
  if(flanker&&!flanker.flankSide)flanker.flankSide=((flanker.x-px)*dir.z-(flanker.z-pz)*dir.x>=0?1:-1);
  let side=h.role==='ambush'?-(flanker?.flankSide||1):(h.flankSide||1);
  const primaryEntry=primaryHunter?.approach?.entry;
  if(h!==primaryHunter&&primaryEntry&&roleSide(primaryEntry,px,pz,dir)*side>0)side=-side;
  const role=h.role,nearGoal=distance(h,p)<1.5||(h.nearCommit&&!h.divert);
  const startCell=cell(h),initialDistance=startCell>=0&&field.d[startCell]>=0?field.d[startCell]*navStep:distance(h,p);
  const pursueDirect=role==='chase'||nearGoal;
  const forward=role==='ambush'?4.5:.65,lateral=role==='ambush'?1.8:3.0;
  const target={x:px+dir.x*forward+dir.z*side*lateral,z:pz+dir.z*forward-dir.x*side*lateral};
  // Central sample plus a small buffer; exact movement check prevents entry.
  const hidden=(x,z)=>{
   const dx=x-cam.pos[0],dz=z-cam.pos[2],dy=.62-cam.pos[1],front=dx*sn+dz*cs;
   const Z=front*ct+dy*st,X=(dx*cs-dz*sn)*kx,Y=(dy*ct-front*st)*1.48;
   return Z<-.08||Z>40.15||Math.abs(X)>Z+.10||Math.abs(Y)>Z+.10;
  };
  // Statues are not obstacles in the navigation graph; even an occupied
  // bottleneck remains passable. Only the wall and view constraints are hard.
  const allowed=id=>{if(cache[id])return cache[id]===1;const at=navCenters[id],yes=hidden(at.x,at.z);cache[id]=yes?1:2;return yes;};
  const edgeAllowed=(a,b)=>{const u=navCenters[a],v=navCenters[b];return hidden((u.x+v.x)/2,(u.z+v.z)/2);};
  const x=Math.floor(hx/navStep),z=Math.floor(hz/navStep),seeds=[];
  for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
   const ix=x+dx,iz=z+dz,id=iz*navWidth+ix;
   if(ix<0||ix>=navWidth||iz<0||iz>=navHeight||!navValid[id])continue;
   const at=navCenters[id];
   if(distance(h,at)>.48||!allowed(id)||!clearPassage(h,at,.18)||!hiddenPoseAt(h,at)||!hiddenPoseAt(h,{x:(hx+at.x)/2,z:(hz+at.z)/2}))continue;
   seeds.push(id);
  }
  seeds.sort((a,b)=>distance(h,navCenters[a])-distance(h,navCenters[b]));
  // Mark the primary and teammates' forecast corridors with a soft cost.
  // Nearby cells are marked as well, so taking the adjacent grid lane is
  // not mistaken for a different corridor. Shared bottlenecks remain legal.
  const reserve=new Float32Array(navCount);
  if(!pursueDirect){
   for(const o of hunters){
    if(o===h)continue;
    const route=o===primaryHunter?(o.approach?.route||[]):(o.route?.length?o.route:o.approach?.route||[]);
    for(let i=0;i<Math.min(route.length,110);i+=2){
     const at=route[i],ix=Math.floor(at.x/navStep),iz=Math.floor(at.z/navStep);
     for(let dz=-3;dz<=3;dz++)for(let dx=-3;dx<=3;dx++){
      const x=ix+dx,z=iz+dz,j=z*navWidth+x;if(x<0||x>=navWidth||z<0||z>=navHeight||!navValid[j])continue;
      const gap=Math.hypot(dx,dz)*navStep;if(gap>.92)continue;
      reserve[j]=Math.max(reserve[j],(o===primaryHunter?1.6:1.0)*(1-gap/1.05));
     }
    }
   }
  }
  const score=(id,steps,cost)=>{
   if(field.d[id]<0)return Infinity;
   const at=navCenters[id],dx=at.x-px,dz=at.z-pz,ahead=dx*dir.x+dz*dir.z,lat=(dx*dir.z-dz*dir.x)*side,routeDist=steps*navStep,playerDist=field.d[id]*navStep;
   let crowd=0;
   for(const o of others){
    const gap=distance(at,o);if(gap<2.1)crowd+=(2.1-gap)*1.2;
    if(o.goal){const goalGap=distance(at,o.goal);if(goalGap<2.6)crowd+=(2.6-goalGap)*1.65;}
   }
   if(pursueDirect)return playerDist+routeDist*.15+crowd*.08;
   // A tactical destination is not the player's cell. Favor parallel or ahead
   // positions, but also keep a finite walking distance back to the player.
   const desiredDistance=role==='ambush'?6.0:4.1;
   const headingPenalty=role==='ambush'?Math.max(0,1.2-ahead)*1.6:Math.max(0,1.1-lat)*1.7;
   const targetError=distance(at,target);
   const mazePenalty=Math.max(0,playerDist-desiredDistance-3)*.85;
   const progressBonus=Math.max(0,initialDistance-playerDist)*.10;
   const sharedEntry=primaryEntry?Math.max(0,2.8-distance(at,primaryEntry))*1.7:0;
   const sharedCost=Math.max(0,cost-routeDist);
   const startPenalty=routeDist<.5&&initialDistance>3?3.2:0;
   return targetError*.85+Math.abs(playerDist-desiredDistance)*.42+headingPenalty+mazePenalty+routeDist*.12+sharedCost*.42+crowd+sharedEntry+startPenalty-progressBonus;
  };
  return beginSearch(navCount,walkLinks,seeds,allowed,edgeAllowed,score,(_a,b,step)=>reserve[b]*step);
 }
 let planBudget=0;
 // Shortcut grid paths into arbitrary-angle straight segments. The live
// movement check still runs at every step, including the precise frustum test.
function smoothHiddenRoute(h){
 if(h.route.length<2||clock<(h.smoothAt||0))return;
 h.smoothAt=clock+.16;
 for(let i=Math.min(6,h.route.length-1);i>0;i--){
  const at=h.route[i],gap=distance(h,at);
  if(gap>1.65||!clearPassage(h,at,.18))continue;
  const n=Math.max(2,Math.ceil(gap/.28));let safe=true;
  for(let j=1;j<=n;j++){const t=j/n;if(!hiddenPoseAt(h,{x:h.x+(at.x-h.x)*t,z:h.z+(at.z-h.z)*t})){safe=false;break;}}
  if(safe){h.route.splice(0,i);return;}
 }
}
function nextHiddenWaypoint(h){
  // A close attacker with an open corridor takes the straight route. The live
  // movement function still checks the exact visible frustum and collisions.
  if(h.role==='chase'&&distance(h,p)<=5.5&&clearPassage(h,p,.18)){
   const gap=distance(h,p),t=Math.min(1,.16/Math.max(.001,gap)),probe={x:h.x+(p.x-h.x)*t,z:h.z+(p.z-h.z)*t};
   if(hiddenPoseAt(h,probe)){h.search=null;h.route=[];h.tacticalGoal={x:p.x,z:p.z};return p;}
  }
  while(h.route.length&&distance(h,h.route[0])<.035)h.route.shift();
  const turn=Math.abs(Math.atan2(Math.sin(angle-(h.planAngle??angle)),Math.cos(angle-(h.planAngle??angle))));
  const changed=turn>.25||Math.abs(pitch-(h.planPitch??pitch))>.20||!h.planPlayer||distance(p,h.planPlayer)>.70;
  if(h.route.length&&(!clearPassage(h,h.route[0],.18)||!hiddenPoseAt(h,h.route[0]))){h.route=[];h.nextPlan=0;}
  // Keep walking the previous legal route while the next search runs.
  // Do not restart on every camera twitch; reject stale route prefixes instead.
  if(!h.search&&(!h.route.length||clock>=(h.nextPlan||0)||(changed&&clock>=(h.minPlan||0)))){
   h.search=startHiddenPlanner(h);h.planAngle=angle;h.planPitch=pitch;h.planPlayer={x:p.x,z:p.z};
   h.nextPlan=clock+.62;h.minPlan=clock+.30;
  }
  if(h.search&&planBudget>0){
   const quota=Math.min(planBudget,320);planBudget-=quota;
   const complete=advanceSearch(h.search,quota);
   if(complete||(!h.route.length&&h.search.best>=0)){
    const route=searchRoute(h.search).map(id=>navCenters[id]);if(complete)h.search=null;if(route.length)h.tacticalGoal={...route[route.length-1]};
    // The hunter may have moved while the search was running. Attach only
    // to a nearby waypoint with a clear, off-screen connecting segment.
    let attach=-1;for(let k=Math.min(7,route.length-1);k>=0;k--){const at=route[k];if(distance(h,at)<1.05&&clearPassage(h,at,.18)&&hiddenPoseAt(h,at)&&hiddenPoseAt(h,{x:(h.x+at.x)/2,z:(h.z+at.z)/2})){attach=k;break;}}
    if(attach>=0){const rest=route.slice(attach);if(rest.some(at=>distance(h,at)>.08)){h.route=rest;h.smoothAt=0;}}else if(!h.route.length)h.nextPlan=clock+.12;
   }
  }
  while(h.route.length&&distance(h,h.route[0])<.035)h.route.shift();
  smoothHiddenRoute(h);
  // When there is no path yet, take a safe direct step toward the player if possible.
  if(!h.route.length&&h.role==='chase'&&distance(h,p)<1.5&&clearPassage(h,p,.18))return p;
  return h.route[0]||null;
 }
// Ghost-through teammates while moving. Prefer a little separation and
// following at a modestly slower pace, but never reject a valid step for overlap.
function hunterStep(h,target,step){
 if(!target||step<=0)return null;const dx=target.x-h.x,dz=target.z-h.z,l=Math.hypot(dx,dz);if(l<.001)return null;
 const ux=dx/l,uz=dz/l,others=hunters.filter(o=>o!==h&&distance(h,o)<1.25&&clearLine(h,o));
 let pace=1;
 for(const o of others){const ax=o.x-h.x,az=o.z-h.z,ahead=ax*ux+az*uz,side=Math.abs(ax*uz-az*ux);
  // A follower slows gently, never queues at a standstill. Use stable order
  // for exactly coincident hunters so they can separate again.
  if((ahead>0||Math.hypot(ax,az)<.05&&hunters.indexOf(h)>hunters.indexOf(o))&&ahead<.72&&side<.42)
   pace=Math.min(pace,.66+.34*Math.min(1,Math.max(0,ahead)/.72));
 }
 const amount=Math.min(step*pace,l);
 const candidates=[0,Math.PI/9,-Math.PI/9,Math.PI/5,-Math.PI/5,Math.PI/3,-Math.PI/3,Math.PI/2,-Math.PI/2];let best=null,bestScore=-Infinity;
 for(const a of candidates){
  const cs=Math.cos(a),sn=Math.sin(a),v={x:h.x+amount*(ux*cs-uz*sn),z:h.z+amount*(uz*cs+ux*sn)};
  if(!clearPassage(h,v,.18)||!hiddenPoseAt(h,v)||!hiddenPoseAt(h,{x:(h.x+v.x)/2,z:(h.z+v.z)/2}))continue;
  const progress=l-distance(v,target);if(progress<=.000001)continue;
  let cost=0;
  for(const o of others){const before=distance(h,o),after=distance(v,o);
   const weight=o.frozen?.48:.22;
   // Bounded soft steering; no hard collision even at zero separation.
   cost+=weight*Math.max(0,.55-after)/.55+Math.max(0,before-after)/Math.max(amount,.001)*.08;
  }
  const score=progress/Math.max(.001,amount)-Math.min(.48,cost);
  if(score>bestScore){bestScore=score;best=v;}
 }
 return best;
}
// Continue making legal local progress while the full route is being searched.
// The exact screen freeze and wall tests are still mandatory for every step.
function recoveryTarget(h){
 const id=cell(h);if(id<0)return null;const field=playerField(),base=field.d[id],{q,n}=navDistances(id,5);
 let best=null,bestScore=-Infinity;
 for(let i=0;i<n;i++){const j=q[i],at=tileCenter(j),gap=distance(h,at);
  if(gap<.13||gap>1.1||field.d[j]<0||!clearPassage(h,at,.18)||!hiddenPoseAt(h,at)||!hiddenPoseAt(h,{x:(h.x+at.x)/2,z:(h.z+at.z)/2}))continue;
  const progress=(base-field.d[j])*navStep;
  const goal=h.tacticalGoal,goalProgress=goal?distance(h,goal)-distance(at,goal):0;
  const inertia=h.lastMove?((at.x-h.x)*h.lastMove.x+(at.z-h.z)*h.lastMove.z)/gap:0;
  const score=progress*1.7+goalProgress*.35+inertia*.20+gap*.15;
  if(score>bestScore){bestScore=score;best=at;}
 }
 // No aimless backwards shuffling while a genuine bottleneck is being searched.
 return bestScore>-.18?best:null;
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
 // Hedge occlusion deliberately does NOT affect freezing.
 const visible=pointOnScreen;
 for(const [key,rotation] of [['smallpose'+monster.pose,monster.heading],['smallhead'+monster.expression,monster.face]]){
  const {m,pts,lo,hi}=visionMesh(key),sr=Math.sin(rotation),cr=Math.cos(rotation);
  const project=v=>projectPoint(monster.x+v[0]*cr+v[2]*sr,v[1],monster.z-v[0]*sr+v[2]*cr,cam,angle,tilt,aspect);
  const corners=[];for(const x of [lo[0],hi[0]])for(const y of [lo[1],hi[1]])for(const z of [lo[2],hi[2]])corners.push(project([x,y,z]));
  if(clipPlanes.some(fn=>corners.every(v=>fn(v)<0)))continue;
  if(pts.some(v=>visible(project(v))))return true;
  if(clipPlanes.some(fn=>corners.some(v=>fn(v)<0)))for(let k=0;k<m.length;k+=21){
   let poly=[project(m.subarray(k,k+3)),project(m.subarray(k+7,k+10)),project(m.subarray(k+14,k+17))];
   for(const fn of clipPlanes){if(!poly.length)break;const out=[];for(let n=0;n<poly.length;n++){const u=poly[n],v=poly[(n+1)%poly.length],du=fn(u),dv=fn(v);if(du>=0)out.push(u);if((du>=0)!==(dv>=0)){const t=du/(du-dv);out.push(u.map((x,i)=>x+(v[i]-x)*t));}}poly=out;}
   if(poly.some(visible))return true;
  }
 }return false;
}
function pursue(monster,dt){
 if(distance(monster,p)<.40&&clearLine(monster,p)){caught();return;}
 // Check the pose actually drawn. A pose change at an edge must not leave a
 // statue frozen outside the rendered frustum.
 if(inFrame(monster)){
  if(!monster.frozen){const oldPose=monster.pose,oldExpression=monster.expression;monster.pose=(oldPose+1+Math.floor(Math.random()*3))%4;monster.expression=(oldExpression+1+Math.floor(Math.random()*3))%4;if(!inFrame(monster)){monster.pose=oldPose;monster.expression=oldExpression;}}
  monster.frozen=true;monster.motion='VIEW';monster.stuckFor=0;monster.search=null;monster.nextPlan=0;return;
 }
 monster.frozen=false;monster.motion='MOVE';
 const step=dt*enemySpeed(distance(monster,p));
 let target=nextHiddenWaypoint(monster),next=hunterStep(monster,target,step);
 if(!next){const alternate=recoveryTarget(monster);if(alternate){target=alternate;next=hunterStep(monster,target,step);}}
 const moved=next?distance(monster,next):0;
 const progress=next&&target?distance(monster,target)-distance(next,target):0;
 monster.stuckFor=moved>.0001?0:(monster.stuckFor||0)+dt;
 if(monster.stuckFor>.45){
  monster.nextPlan=0;monster.stuckFor=0;
  // Retain an in-flight search rather than repeatedly starting over.
  if(monster.route.length)monster.route=[];
 }
 if(!next||moved<.0001){monster.motion='REPLAN';return;}
 monster.lastMove={x:(next.x-monster.x)/moved,z:(next.z-monster.z)/moved};monster.x=next.x;monster.z=next.z;
 if(monster.route.length&&distance(monster,monster.route[0])<.025)monster.route.shift();
 monster.heading=monster.face=Math.atan2(monster.x-p.x,monster.z-p.z);
 monster.heard-=moved;if(monster.heard<=0){stoneFootstep(monster);monster.heard=.90;}
 if(distance(monster,p)<.52&&clearLine(monster,p))caught();
}
let stepWeight=0,nextLaugh=0;
// Five procedural human-like laughter profiles: glottal pulses, formant resonances,
 // breath noise, variable syllable timing, and a short diffuse echo.
const laughProfiles=[
 {pitch:123,formants:[520,1250,2380],beats:[.25,.23,.30,.45],breath:.23,fall:.29},
 {pitch:205,formants:[780,1580,2800],beats:[.16,.18,.19,.23,.32],breath:.18,fall:.19},
 {pitch:158,formants:[390,1120,2300],beats:[.39,.28,.43],breath:.58,fall:.34},
 {pitch:93,formants:[610,1020,2130],beats:[.23,.28,.22,.53],breath:.39,fall:.23},
 {pitch:248,formants:[590,1810,2920],beats:[.19,.31,.16,.27,.36],breath:.31,fall:.42}
];
let laughSamples=[],lastLaugh=-1;
function buildLaugh(profile){
 const sr=ac.sampleRate,gaps=profile.beats.map(()=>.045+Math.random()*.065),duration=profile.beats.reduce((a,b,i)=>a+b+gaps[i],.24)+.52,b=ac.createBuffer(1,Math.ceil(duration*sr),sr),out=b.getChannelData(0);
 let start=.11,phase=0,previous=0,noiseLow=0;const damp=[90,140,230];
 const filters=profile.formants.map((hz,i)=>{const r=Math.exp(-Math.PI*damp[i]/sr);return {a:2*r*Math.cos(2*Math.PI*hz/sr),b:-r*r,g:1-r,y1:0,y2:0};});
 for(let j=0;j<profile.beats.length;j++){const len=profile.beats[j],base=profile.pitch*(.94+Math.random()*.13)*(1-j*.026);
 for(let i=Math.floor(start*sr);i<Math.min(out.length,Math.floor((start+len)*sr));i++){
 const t=i/sr-start,u=Math.max(0,Math.min(1,t/len)),freq=base*(1+.18*Math.sin(Math.PI*u)-profile.fall*u+.032*Math.sin(2*Math.PI*7*t)+.014*Math.sin(2*Math.PI*19*t));phase=(phase+freq/sr)%1;
 const pulse=phase<.62?Math.sin(Math.PI*phase/.62)**1.8:0,noise=Math.random()*2-1;noiseLow=.75*noiseLow+.25*noise;
 const env=Math.min(1,u/.12)*Math.pow(Math.max(0,1-u),.8),exc=(pulse-previous)*3+profile.breath*(noise-noiseLow)*.45;previous=pulse;
 let sample=0;for(let k=0;k<filters.length;k++){const f=filters[k],y=f.a*f.y1+f.b*f.y2+f.g*exc;f.y2=f.y1;f.y1=y;sample+=y*[1,.58,.26][k];}
 out[i]=Math.tanh(sample*.95)*env*(.88+.12*Math.sin(2*Math.PI*17*t));}
 start+=len+gaps[j];}
 const delay=Math.floor(sr*.19),delay2=Math.floor(sr*.31);for(let i=delay;i<out.length;i++)out[i]+=.19*out[i-delay]+(i>=delay2?.11*out[i-delay2]:0);
 let peak=0;for(const x of out)peak=Math.max(peak,Math.abs(x));if(peak>.0001)for(let i=0;i<out.length;i++)out[i]*=.8/peak;return b;
}
function distantLaugh(){
 if(!sound||!ac||!hunters.length)return;
 const nearby=hunters.filter(h=>distance(h,p)<32);if(!nearby.length)return;
 lastLaugh=(lastLaugh+1+Math.floor(Math.random()*4))%5;
 if(!laughSamples[lastLaugh])laughSamples[lastLaugh]=buildLaugh(laughProfiles[lastLaugh]);
 const source=nearby[Math.floor(Math.random()*nearby.length)];spatialSample(laughSamples[lastLaugh],source,'laugh',.96+Math.random()*.08);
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
updateHunterRoles();planBudget=960;for(const hunter of hunters){pursue(hunter,dt);if(state!=='play')return}updateDetector();let target=near();$('#hint').textContent=warned?'⚠ 足元に針！　床板から離れろ':target?'鉄門：残り '+(switches.length-count())+' 個':''}
// Cache the immutable garden layout; redraw live player/detector/switch markers separately.
let miniBackground=null;
// Heading-up, player-centred local radar. Positive world Z is forward at yaw zero.
const miniSize=280,miniCenter=140,miniRadius=135,miniRange=6.5,miniScale=miniRadius/miniRange;
function miniPoint(x,z,origin,yaw){const dx=x-origin.x,dz=z-origin.z,{right,front}=relativeSound(dx,dz,yaw);return {x:miniCenter+right*miniScale,y:miniCenter-front*miniScale};}
function nearestShard(origin,items){let best=null,dist=Infinity;for(const s of items){if(s.on)continue;const d=Math.hypot(s.x-origin.x,s.z-origin.z);if(d<dist){dist=d;best=s;}}return best;}
function navigationArc(origin,yaw,items,exit=gate){const shard=nearestShard(origin,items),target=shard||exit;if(!target||!items.length)return null;const {right,front}=relativeSound(target.x-origin.x,target.z-origin.z,yaw);return {angle:Math.atan2(-front,right),exit:!shard};}
function mini(){
 const el=$('#mapview'),g=el.getContext('2d');if(el.width!==miniSize||el.height!==miniSize)el.width=el.height=miniSize;
 const C=miniCenter,R=miniRadius,k=miniScale;
 // Cache the whole layout once at local-map resolution, then rotate and crop it.
 if(!miniBackground){
  miniBackground=document.createElement('canvas');miniBackground.width=Math.ceil(gardenSize*k);miniBackground.height=Math.ceil(gardenDepth*k);
  const bg=miniBackground.getContext('2d'),yy=z=>miniBackground.height-z*k;
  bg.fillStyle='#29392f';bg.fillRect(.32*mapScale*k,yy(gardenDepth),45.66*mapScale*k,(gardenDepth-.32*mapScale)*k);
  bg.fillStyle='#9aaf9c';for(const [a,b,c,d] of walls)bg.fillRect(a*k,yy(d),Math.max(1,(c-a)*k),Math.max(1,(d-b)*k));
  for(const prop of gardenProps){const [a,b,c,d]=prop.rect.map(v=>v*mapScale);bg.fillStyle=prop.kind==='fountain'?'#67b8d6':'#6c8585';bg.fillRect(a*k,yy(d),(c-a)*k,(d-b)*k);}
 }
 g.clearRect(0,0,miniSize,miniSize);
 g.save();g.beginPath();g.arc(C,C,R,0,Math.PI*2);g.clip();
 g.fillStyle='#071510ed';g.fillRect(0,0,miniSize,miniSize);
 g.save();g.translate(C,C);g.rotate(-angle);g.drawImage(miniBackground,-p.x*k,-(miniBackground.height-p.z*k));g.restore();
 const point=(x,z)=>miniPoint(x,z,p,angle);
 const local=q=>Math.hypot(q.x-C,q.y-C)<R+9;
 const diamond=(q,r,color)=>{g.fillStyle=color;g.beginPath();g.moveTo(q.x,q.y-r);g.lineTo(q.x+r,q.y);g.lineTo(q.x,q.y+r);g.lineTo(q.x-r,q.y);g.closePath();g.fill();};
 for(const s of switches){if(s.on)continue;const q=point(s.x,s.z);if(local(q))diamond(q,5,'#ffbd61');}
 if(detector.status==='ground'){const q=point(detector.x,detector.z);if(local(q))diamond(q,7,'#65f3f2');}
 if(detector.status==='active'||(devPreview&&prefs.devRadar)){
  for(const h of hunters){const q=point(h.x,h.z);if(!local(q))continue;g.beginPath();g.arc(q.x,q.y,6,0,Math.PI*2);g.fillStyle=devPreview&&prefs.devRadar?(h.frozen?'#8cc9ff':h.motion==='REPLAN'?'#ffcc58':'#ff514a'):'#ff514a';g.fill();g.strokeStyle='#31100e';g.lineWidth=2;g.stroke();
   if(devPreview&&prefs.devRadar){g.font='bold 10px monospace';g.fillStyle='#fff';g.fillText(h.frozen?'V':h.motion==='REPLAN'?'R':'M',q.x+8,q.y-5);}
  }
 }
 const exit=point(gate.x,gate.z);if(local(exit)){g.save();g.translate(exit.x,exit.y);g.rotate(-angle);g.fillStyle=count()===switches.length?'#abf9c2':'#aaaea3';g.fillRect(-8,-3,16,6);g.restore();}
 // Local radar grid rings and fixed heading-up player arrow.
 g.strokeStyle='#d3e8d121';g.lineWidth=1;for(const r of [R*.46,R*.76]){g.beginPath();g.arc(C,C,r,0,Math.PI*2);g.stroke();}
 g.fillStyle='#06120fd9';g.beginPath();g.arc(C,C,24,0,Math.PI*2);g.fill();
 g.strokeStyle='#e5f2e756';g.lineWidth=2;g.beginPath();g.arc(C,C,20,0,Math.PI*2);g.stroke();
 const arc=navigationArc(p,angle,switches);
 if(arc!==null){g.save();g.strokeStyle=arc.exit?'#65e4ff':'#ffe36a';g.lineWidth=5;g.lineCap='round';g.shadowColor=arc.exit?'#45d7ff':'#ffd440';g.shadowBlur=12;g.beginPath();g.arc(C,C,20,arc.angle-Math.PI/6,arc.angle+Math.PI/6);g.stroke();g.shadowBlur=0;g.strokeStyle=arc.exit?'#d4faff':'#fff3ab';g.lineWidth=2;g.stroke();g.restore();}
 g.fillStyle='#eafff3';g.beginPath();g.moveTo(C,C-11);g.lineTo(C+7,C+7);g.lineTo(C,C+3);g.lineTo(C-7,C+7);g.closePath();g.fill();
 g.restore();
 g.beginPath();g.arc(C,C,R,0,Math.PI*2);g.strokeStyle='#a1bdabbd';g.lineWidth=3;g.stroke();
 // Compass N follows world north, while player heading stays up.
 const nx=C-Math.sin(angle)*(R-13),ny=C-Math.cos(angle)*(R-13);
 g.fillStyle='#102017e6';g.beginPath();g.arc(nx,ny,10,0,Math.PI*2);g.fill();
 g.fillStyle='#f0eade';g.font='bold 13px monospace';g.textAlign='center';g.textBaseline='middle';g.fillText('N',nx,ny);g.textAlign='start';g.textBaseline='alphabetic';
}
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
