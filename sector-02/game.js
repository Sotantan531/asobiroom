import {createManorRenderer} from './scene.js?v=renewal8atmosphere';
import {createGame,LEVELS,LOCK,circleDistance,getLockWindow} from './rules.js?v=20261124release';
import {createAudio} from './audio.js?v=renewal5';
const $=id=>document.getElementById(id),prefs={level:'normal',bob:1,sensitivity:100,sound:true,captions:false};
try{const p=JSON.parse(localStorage.getItem('sector02-settings-v1')||'{}');if(LEVELS[p.level])prefs.level=p.level;if([0,.5,1].includes(p.bob))prefs.bob=p.bob;if(Number.isFinite(p.sensitivity))prefs.sensitivity=Math.max(50,Math.min(180,p.sensitivity));if(typeof p.sound==='boolean')prefs.sound=p.sound;if(typeof p.captions==='boolean')prefs.captions=p.captions;}catch{}
const audio=createAudio();audio.setEnabled(prefs.sound);let renderer,noticeUntil=0,last=0,yaw=-.2,uiClock=0;
function notify(text){$('message').textContent=text;noticeUntil=performance.now()+1500;}
let judgmentUntil=0;function showJudgment(label,detail,kind){$('judgment').textContent=label+'  '+detail;$('judgment').dataset.kind=kind;judgmentUntil=performance.now()+1100;}function savePrefs(){try{localStorage.setItem('sector02-settings-v1',JSON.stringify(prefs));}catch{}}
function record(win){try{const rows=JSON.parse(localStorage.getItem('sector02-records-v3')||'{}'),key=prefs.level;rows[key]??={attempts:0,clears:0,best:null};rows[key].attempts++;if(win){rows[key].clears++;rows[key].best=rows[key].best===null?s.time:Math.min(rows[key].best,s.time);}localStorage.setItem('sector02-records-v3',JSON.stringify(rows));}catch{}}
function best(){let v;try{v=JSON.parse(localStorage.getItem('sector02-records-v3')||'{}')[prefs.level]?.best;}catch{}$('best').textContent=Number.isFinite(v)?'最速脱出 '+v.toFixed(1)+' 秒':'円環の鍵 / 接近する一体の気配';}
const cue=document.createElement('p');
cue.className='direction-cue';
cue.setAttribute('role','status');
cue.hidden=true;
$('viewLabel').after(cue);
let cueUntil=0;
const game=createGame((event,data)=>{
 audio.play(event,data);
 if(event==='step' && prefs.captions && data?.side){
  const direction=data.side<0?'左':'右';
  const distance=['','遠く','近づく足音','すぐ近く','最接近'][data.stage]||'足音';
  cue.textContent=direction+'の廊下 · '+distance;
  cueUntil=performance.now()+1800;
  cue.hidden=false;
 }
 if(['start','paused','caught','escape','home'].includes(event)){cue.hidden=true;cueUntil=0;}
if(event==='start'){window.asobiActivity?.play('sector-02');audio.active(true);}if(event==='unlock'){const perfect=data===LEVELS[s.level].perfect;showJudgment(perfect?'PERFECT':'GOOD','+'+data+'%',perfect?'perfect':'good');notify((perfect?'真芯で解錠':'解錠成功')+'　+'+data+'%');}if(event==='miss')showJudgment('MISS','金属音が響いた','miss');if(event==='empty')notify('フラッシュ残量不足！ 長押しで充電');if(event==='miss')notify(data?.noticed?'解錠音に気づかれた……　次の操作まで待機':'解錠失敗　次の操作まで待機');if(event==='pressure')notify('解錠 '+data+'%突破…… 足音が速くなる');if(event==='repel')notify('何かが後ろへ退いた……');if(event==='flash')notify('何も見えない……');if(event==='caught'){document.body.classList.add('scare');audio.active(false);}if(event==='escape'){notify('鍵が外れた……！');audio.active(false);}if(event==='win'||event==='lose'){record(event==='win');if(event==='win')window.asobiPlayer?.record('sector-02','clear');showResult(event==='win');}if(event==='paused'||event==='home')audio.active(false);if(event==='resumed')audio.active(true);});
const s=game.state;
function refreshSettings(){document.querySelectorAll('[data-difficulty]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.difficulty===prefs.level)));$('difficultyNote').textContent={easy:'接近はゆっくり · 円環の判定は広め',normal:'接近・判定は標準 · 終盤は気配に注意',hard:'接近は速め · 判定は狭め · ミス音に敏感'}[prefs.level];for(const input of $('options').querySelectorAll('[name]')){if(input.type==='checkbox')input.checked=prefs[input.name];else input.value=prefs[input.name];}$('options').querySelector('output').value=prefs.sensitivity+'%';$('options').querySelector('.level-info').textContent={easy:'接近2.5〜4.0秒 / フラッシュ5回 / 満充電2秒',normal:'接近1.25〜2.1秒 / フラッシュ3回 / 満充電3秒',hard:'接近1〜1.8秒 / フラッシュ2回 / 満充電4秒'}[prefs.level];document.querySelector('.audio').textContent=prefs.sound?'▥　SOUND ON':'▥　SOUND OFF';document.querySelector('.audio').setAttribute('aria-pressed',String(prefs.sound));best();}
function showDialog(title,copy,label,fn,back=true){window.asobiShare?.remove($('copy'));$('terminal').querySelector('h2').textContent=title;$('copy').innerHTML=copy;$('confirm').textContent=label;$('confirm').onclick=()=>{$('terminal').close();fn?.();};$('back').hidden=!back;if(!$('terminal').open)$('terminal').showModal();}
function home(){cancelInputs();if($('terminal').open)$('terminal').close();game.home();document.body.classList.remove('playing','scare');$('hud').hidden=true;$('menu').hidden=false;last=0;best();}
function start(){if(!renderer)return;cancelInputs();if($('terminal').open)$('terminal').close();audio.init();document.body.classList.remove('scare');document.body.classList.add('playing');$('menu').hidden=true;$('hud').hidden=false;$('pause').textContent='Ⅱ';yaw=0;last=0;judgmentUntil=0;$('judgment').textContent='';game.start(prefs.level);$('world').focus({preventScroll:true});renderUI();}
function pause(){if(s.phase==='play'){cancelInputs();game.pause();showDialog('一時停止','玄関の前で、息を潜めている。<br>再開するまで化け物は接近しません。','探索を再開',()=>{audio.init();game.pause();last=0;});}else if(s.phase==='paused'){if($('terminal').open)$('terminal').close();game.pause();last=0;}}
function showResult(win){document.body.classList.remove('scare');audio.active(false);$('hud').hidden=true;const time=s.time.toFixed(1);showDialog(win?'脱出成功':'屋敷に捕まった',win?'最後の南京錠が外れ、夜の冷たい空気が流れ込んだ。<br>脱出時間　'+time+' 秒':'音は、聞こえていた。<br>けれど、振り向くのが少し遅かった。<br><br>解錠　'+Math.floor(s.progress)+'%　成功 '+s.successes+'回<br>探索時間　'+time+' 秒','もう一度挑戦',start);const review=document.createElement('p');review.id='manorAttemptReview';review.style.cssText='padding:10px;border:1px solid #8d7887;border-radius:8px;line-height:1.6;font-size:.9em';const attempts=s.successes+s.misses;review.textContent='最高解錠率 '+Math.floor(s.peakProgress)+'% / 解錠成功 '+s.successes+'回・失敗 '+s.misses+'回'+(attempts?'（成功率 '+Math.round(s.successes*100/attempts)+'%）':'')+'。'+(win?'次は難易度を変えて挑戦できます。':s.misses>s.successes?'針が目標の範囲に入る瞬間を狙ってみよう。':'左右の物音を確認し、接近する化け物をフラッシュで退けよう。');$('copy').append(review);window.asobiShare?.mount($('copy'),'sector-02',[win?'脱出成功':'探索終了','解錠 '+Math.floor(s.progress)+'%','探索時間 '+time+' 秒']);}
function renderUI(){displayedNeedle=s.needle;const window=getLockWindow(s.level),front=s.look===0;$('count').textContent='成功 '+s.successes+'回';document.querySelectorAll('.lock-pin').forEach((pin,i)=>pin.classList.toggle('released',s.progress>=(i+1)*20));$('percent').textContent=Math.floor(s.progress)+'%';$('progress').style.width=s.progress+'%';$('target').setAttribute('stroke-dasharray',window*100+' '+(100-window*100));$('target').setAttribute('stroke-dashoffset',-(s.target-window/2)*100);$('needle').setAttribute('transform','rotate('+(s.needle*360)+' 100 100)');$('track').classList.toggle('aligned',circleDistance(s.needle,s.target)<=window/2);$('lockPanel').hidden=!front||s.phase==='escape';$('controls').hidden=s.phase==='escape';$('viewLabel').textContent=front?'LOCKED ENTRANCE':s.look<0?'LEFT CORRIDOR':'RIGHT CORRIDOR';$('action').textContent=front?'南京錠のピンを外す':'フラッシュを焚く';$('action').disabled=s.charging||(front?s.lockCooldown>0:s.flashCooldown>.01||s.energy<1);const cap=LEVELS[s.level].capacity;$('flashStatus').textContent=Math.floor(s.energy+1e-8)+' / '+cap;const cells=$('energyCells');if(cells.children.length!==cap){cells.replaceChildren(...Array.from({length:cap},()=>document.createElement('i')));}Array.from(cells.children).forEach((cell,i)=>cell.style.setProperty('--fill',Math.max(0,Math.min(1,s.energy-i))*100+'%'));$('charge').textContent=s.charging?'充電中 '+Math.floor(100*s.energy/cap)+'%':'⚡ 長押しで充電';$('charge').style.setProperty('--charge',100*s.energy/cap+'%');if(performance.now()>judgmentUntil)$('judgment').textContent='';$('charge').setAttribute('aria-pressed',String(s.charging));document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('selected',+b.dataset.view===s.look));const t=Math.floor(s.time);$('timer').textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');}
document.querySelectorAll('[data-difficulty]').forEach(b=>b.onclick=()=>{prefs.level=b.dataset.difficulty;savePrefs();refreshSettings();});
$('start').onclick=start;$('back').onclick=home;$('pause').onclick=pause;$('settings').onclick=()=>{refreshSettings();$('options').showModal();};$('guide').onclick=()=>{showDialog('操作ガイド','<p>南京錠の中央にある円環の針が、光る範囲に重なった瞬間に操作してください。成功で解錠ゲージが増え、中央で捉えると増加量が大きくなります。獲得したゲージは維持されます。フラッシュには残量制限があり、充電ボタン（PCはR）を長押しすると回復します。充電中は解錠・フラッシュができません。ミスでは減らず、次の操作までの待ち時間が延びます。さらにミスの音に化け物が反応し、次の接近が早まります。100%で脱出です。</p><p>解錠ゲージが一度50%・80%に達するたびに接近が加速します。終盤ほど針も速くなります。難易度で接近の速さ・間隔のばらつき・判定幅・ミス音への反応が変わります。</p><p>化け物は1体。左右ランダムに選ばれた細い廊下を、ランダムな間隔で4段階接近します。姿はフラッシュ時だけ見えます。遠くのきしみ、足音、荒い息、すぐそばの擦れる音と、距離によって気配が変わります。奥の箱・本棚・椅子・手前の柱を距離の目印にしてください。</p><p>途中の段階なら、その方向へのフラッシュで一段階後退させられます。最接近した化け物にフラッシュを当てると即襲撃。さらに次の段階まで放置すると、向きやフラッシュに関係なく襲われます。</p><p>スマホ：左右ボタンかスワイプで視点切替。正面は解錠、左右はフラッシュ。<br>PC：A/D・矢印で左右、Sで正面、Space/Eで解錠、Fでフラッシュ、Escで一時停止。</p><button id="practiceLock" type="button" class="secondary">解錠のタイミングを練習</button>','タイトルへ戻る',()=>{},false);
 $('practiceLock').onclick=practiceLock;
};
function practiceLock(){
 showDialog('解錠の練習','<p>白い針が黄色の範囲に入ったら、解錠を押してください。</p><div class="practice-meter" aria-hidden="true"><i id="practiceNeedle"></i></div><button type="button" class="secondary" id="practiceTry">解錠</button><p id="practiceResult" role="status">何度でも試せます。探索記録は変わりません。</p>','タイトルへ戻る',()=>{},false);
 const needle=$('practiceNeedle'), result=$('practiceResult'), started=performance.now();
 const width=getLockWindow(prefs.level);
 needle.parentElement.style.setProperty('--target-start',(50-width*50)+'%');
 needle.parentElement.style.setProperty('--target-end',(50+width*50)+'%');
 const position=now=>((now-started)/1000*LOCK.turnsPerSecond)%1;
 function update(now){
  if(!$('terminal').open||!needle.isConnected)return;
  needle.style.left=(position(now)*100)+'%';
  requestAnimationFrame(update);
 }
 $('practiceTry').onclick=()=>{
  const distance=circleDistance(position(performance.now()),.5);
  result.textContent=distance<=width/2?'解錠成功！ このタイミングです。':'タイミングを合わせて、もう一度。';
 };
 $('practiceTry').focus();
 requestAnimationFrame(update);
}

document.querySelector('.audio').onclick=()=>{prefs.sound=!prefs.sound;if(prefs.sound)audio.init();audio.setEnabled(prefs.sound);refreshSettings();savePrefs();};
$('options').addEventListener('input',e=>{const i=e.target;if(!Object.hasOwn(prefs,i.name))return;prefs[i.name]=i.type==='checkbox'?i.checked:i.name==='level'?i.value:Number(i.value);audio.setEnabled(prefs.sound);refreshSettings();savePrefs();});
$('terminal').addEventListener('cancel',e=>{if(s.phase==='paused'){e.preventDefault();pause();}else if(s.phase==='end'){e.preventDefault();home();}});
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{game.look(+b.dataset.view);renderUI();};let displayedNeedle=s.needle;function pressAction(){if(s.look===0)s.needle=displayedNeedle;game.action();renderUI();}for(const el of [$('action'),$('track')]){el.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();pressAction();});el.addEventListener('click',e=>{if(e.detail===0)pressAction();});}
window.addEventListener('keydown',e=>{if(e.target.closest?.('dialog')||e.target.matches?.('input,select'))return;const key=e.key.toLowerCase();if([' ','arrowleft','arrowright','arrowdown'].includes(key))e.preventDefault();if(key==='escape'){pause();return;}if(key==='r'){e.preventDefault();if(!e.repeat){chargeKey=true;syncCharge();}return;}if(e.repeat)return;if(['a','arrowleft'].includes(key))game.look(-1);if(['d','arrowright'].includes(key))game.look(1);if(['s','w','arrowdown'].includes(key))game.look(0);if(([' ','e','enter'].includes(key)&&s.look===0)||(key==='f'&&s.look!==0))pressAction();renderUI();});
const chargeBtn=$('charge'),world=$('world');let chargePointer=null,chargeKey=false,pointer=null;
function syncCharge(){game.charge(chargeKey||chargePointer!==null);renderUI();}
function stopCharge(e){if(chargePointer===null||chargePointer!==e.pointerId)return;const id=chargePointer;chargePointer=null;if(chargeBtn.hasPointerCapture(id))chargeBtn.releasePointerCapture(id);syncCharge();}
function stopLook(e){if(!pointer||(e&&pointer.id!==e.pointerId))return;const id=pointer.id;pointer=null;if(world.hasPointerCapture(id))world.releasePointerCapture(id);}
function cancelInputs(){const id=chargePointer;chargePointer=null;chargeKey=false;if(id!==null&&chargeBtn.hasPointerCapture(id))chargeBtn.releasePointerCapture(id);stopLook();game.charge(false);}
chargeBtn.addEventListener('pointerdown',e=>{if(s.phase!=='play'||e.button!==0||chargePointer!==null)return;e.preventDefault();chargePointer=e.pointerId;chargeBtn.setPointerCapture(e.pointerId);syncCharge();});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])chargeBtn.addEventListener(ev,stopCharge);
window.addEventListener('keyup',e=>{if(e.key.toLowerCase()==='r'){chargeKey=false;syncCharge();}});
window.addEventListener('blur',cancelInputs);window.addEventListener('pagehide',cancelInputs);
world.addEventListener('pointerdown',e=>{if(s.phase!=='play'||e.button!==0||pointer)return;pointer={id:e.pointerId,x:e.clientX,y:e.clientY};world.setPointerCapture(e.pointerId);});
world.addEventListener('pointerup',e=>{if(!pointer||pointer.id!==e.pointerId)return;const dx=e.clientX-pointer.x;stopLook(e);if(s.phase==='play'&&Math.abs(dx)>55*100/prefs.sensitivity){game.look(dx>0?-1:1);renderUI();}});
for(const ev of ['pointercancel','lostpointercapture'])world.addEventListener(ev,stopLook);
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelInputs();if(s.phase==='play')pause();}});
try{renderer=createManorRenderer($('world'));$('loading').textContent='';$('start').disabled=false;}catch(error){$('loading').textContent='3D空間を開始できませんでした。SafariまたはChromeで開き直してください。';$('start').disabled=true;console.error(error);}
refreshSettings();
function frame(now){const dt=last?Math.min(.25,(now-last)/1000):0;last=now;for(let remaining=dt;remaining>1e-7;remaining-=.05)game.update(Math.min(.05,remaining));renderUI();if(now>noticeUntil)$('message').textContent='';if(!cue.hidden&&now>=cueUntil)cue.hidden=true;const target=s.phase==='menu'?-.2:s.look*Math.PI/2;yaw+=(target-yaw)*Math.min(1,dt*8);const enemy=s.enemies[0],retreat=enemy?.retreat;const reveal=s.phase==='play'&&s.look!==0&&enemy?.side===s.look&&((s.flashTime>.06&&s.flashSide===s.look)||retreat)?{side:s.look,distance:retreat?retreat.from+(retreat.to-retreat.from)*Math.max(0,Math.min(1,(retreat.age-.45)/1.2)):enemy.reveal,turn:retreat?Math.max(0,Math.min(1,(retreat.age-.45)/.35))*Math.PI:0}:null;renderer?.render({time:now/1000,yaw:yaw+(s.phase==='play'?Math.sin(now*.0016)*.002*prefs.bob:0),reveal,menu:s.phase==='menu',scare:s.phase==='scare'?s.scare:0,escape:s.phase==='escape'?Math.min(1,s.escape/5.5):0,motion:prefs.bob,progress:s.progress});$('light-flash').style.opacity=s.flashTime>0?Math.pow(s.flashTime/.59,4)*.23:0;requestAnimationFrame(frame);}
requestAnimationFrame(frame);

