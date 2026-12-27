const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
const el=id=>document.getElementById(id);
const ROUND_MS=80000;
const tiers=['簡単','ふつう','難しい'];
const priors=[.38,.74,.86,.43,.92,.45,.62,.34,.7,.56,.82,.9,.39,.65,.46,.78,...extraQuestions.map(q=>q[2]),...addedRatings];
let stats=[],seen=new Set(),level=0,index,round,phase='menu',count,remaining,deadline,interval,audio;
// Statistics use the original question index, including older variants with a
// different trap. Give the player a different set of correct answers when possible.
const topicOf=bank.map(([, ,words,bad])=>words.split(' ').filter(word=>word!==bad).sort().join(' '));
const recentTopics=[];
function chooseQuestion(pool) {
  const alternatives=pool.filter(i=>i!==index);
  const candidates=alternatives.length?alternatives:pool;
  let available=candidates.filter(i=>!seen.has(i));
  if (!available.length) {pool.forEach(i=>seen.delete(i));available=candidates;}
  const fresh=available.filter(i=>!recentTopics.includes(topicOf[i]));
  const choices=fresh.length?fresh:available;
  const next=choices[Math.floor(Math.random()*choices.length)];
  recentTopics.push(topicOf[next]);
  if (recentTopics.length>8) recentTopics.shift();
  seen.add(next);
  return next;
}
const bgm=new window.DobonRecordedBgm(()=>audio,()=>Math.max(0,deadline-playClock.performance.now()));
let bgmMuted=false;
try{bgmMuted=localStorage.getItem('asobiroom.dobon.bgm-muted')==='true'}catch{}
bgm.setEnabled(!bgmMuted);
const bgmToggle=document.createElement('button');
bgmToggle.id='bgmToggle';bgmToggle.type='button';bgmToggle.title='BGMを切り替える';
bgmToggle.setAttribute('aria-label','BGMのオン・オフ');
function renderBgmToggle(){bgmToggle.textContent=bgmMuted?'BGM OFF':'BGM ON';bgmToggle.setAttribute('aria-pressed',String(!bgmMuted))}
bgmToggle.onclick=()=>{
 bgmMuted=!bgmMuted;try{localStorage.setItem('asobiroom.dobon.bgm-muted',String(bgmMuted))}catch{}
 bgm.setEnabled(!bgmMuted);renderBgmToggle();
 if(!bgmMuted&&['play','judging','final'].includes(phase)){try{audio?.resume()}catch{}bgm.start();bgm.setUrgent(remaining<=30000)}
};
renderBgmToggle();el('audioControls').prepend(bgmToggle);
function groups(){
 const pools=[[],[],[]];
 bank.forEach((q,i)=>{
  const row=stats.find(s=>s.question===i&&s.total>0);
  const rate=row?row.wins/row.total:priors[i];
  pools[rate>=.70?0:rate>=.45?1:2].push(i);
 });
 return pools;
}
function updateLevels(){
 const pools=groups();
 [...el('levels').children].forEach((button,i)=>{
  button.disabled=!pools[i].length;
  const name=document.createElement('b'), total=document.createElement('small');
  name.textContent=tiers[i];
  total.textContent=pools[i].length+'問';
  button.replaceChildren(name,total);
 });
}
function summary(i){const s=stats.find(x=>x.question===i);return s?Math.round(100*s.wins/s.total)+'%（'+s.wins+' / '+s.total+'回）':'未プレイ（推定難易度）'}
function usableStats(rows) {
  return Array.isArray(rows) && rows.every(row => row && Number.isInteger(row.question) &&
    Number.isFinite(row.total) && row.total > 0 && Number.isFinite(row.wins) &&
    row.wins >= 0 && row.wins <= row.total);
}
let loaded=false;
try{
 const cached=JSON.parse(localStorage.getItem('dobon.rates.v1'));
 if(usableStats(cached)){stats=cached;loaded=true}
}catch{}

function displayRate(){
 if(phase==='menu')return;
 el('genre').textContent=tiers[level]+' ｜ '+bank[index][0]+' ｜ クリア率 '+(loaded?summary(index):'未接続（推定難易度）');
}
const prefix='dobon.pending.';
let inFlight=Promise.resolve();
function sync(){inFlight=inFlight.then(refresh);return inFlight}
async function refresh(){
 try{
 const keys=Object.keys(localStorage).filter(k=>k.startsWith(prefix));
 for(const key of keys){const body=localStorage.getItem(key);if(!body)continue;const res=await fetch(asobiApi('/api/stats'),{method:'POST',headers:{'Content-Type':'application/json'},body});if(!res.ok)throw Error();localStorage.removeItem(key)}
 const res=await fetch(asobiApi('/api/stats'));if(!res.ok)throw Error();const rows=await res.json();
 if(!usableStats(rows))throw Error('問題別の集計形式が異なります');
 stats=rows;loaded=true;try{localStorage.setItem('dobon.rates.v1',JSON.stringify(stats))}catch{}updateLevels();displayRate();el('status').textContent='';
 }catch{el('status').textContent='記録を同期できません。再接続時に再試行します。';if(!loaded){el('status').append(' ');const retry=document.createElement('button');retry.textContent='再読み込み';retry.onclick=sync;el('status').append(retry)}}
}
addEventListener('online',sync);sync();

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const sfxKey = 'asobiroom.dobon.se-muted';
let sfxMuted=false, effectsBus=null;
try { sfxMuted=localStorage.getItem(sfxKey)==='true'; } catch {}
function stopEffects() {
  if (!effectsBus) return;
  const bus=effectsBus;
  effectsBus=null;
  bus.gain.setTargetAtTime(0,bus.context.currentTime,.008);
  playClock.setTimeout(()=>bus.disconnect(),80);
}
function renderEffects() {
  el('sfxToggle').textContent=sfxMuted?'SE OFF':'SE ON';
  el('sfxToggle').setAttribute('aria-pressed',String(!sfxMuted));
}
el('sfxToggle').onclick=()=>{
  sfxMuted=!sfxMuted;
  try {localStorage.setItem(sfxKey,String(sfxMuted));} catch {}
  if (sfxMuted) stopEffects();
  else ping(784,0,.12,.065);
  renderEffects();
};
renderEffects();
function ping(hz,offset,length,gain,ratio=1,wave='sine') {
  if (sfxMuted || !audio || audio.state==='closed' || document.hidden) return;
  if (!effectsBus) {
    effectsBus=audio.createGain();
    effectsBus.connect((globalThis.AsobiRoom?.output(audio, 'effects') ?? audio.destination));
  }
  const t=audio.currentTime+offset;
  const o=audio.createOscillator(),env=audio.createGain();
  o.type=wave;
  o.frequency.setValueAtTime(hz,t);
  o.frequency.exponentialRampToValueAtTime(hz*ratio,t+length);
  env.gain.setValueAtTime(.0001,t);
  env.gain.exponentialRampToValueAtTime(gain,t+.006);
  env.gain.exponentialRampToValueAtTime(.0001,t+length);
  o.connect(env).connect(effectsBus);
  o.start(t);o.stop(t+length+.012);
}
function prime(b) {
  b.classList.add('pending');
  el('readout').textContent=count===9?'最後の2択…':'判定中…';
  [0,.31,.58,.795].forEach((delay,i)=>ping(920+i*185,delay,.067,.052,.25,'triangle'));
  if (count===9) {
    for (const delay of [0,.48]) {
      ping(93,delay,.22,.18,.51);
      ping(72,delay+.13,.17,.103,.61);
    }
  }
}
function ripple(target,ok) {
  if (reduced.matches || !target.animate) return;
  const origin=target.getBoundingClientRect();
  const cells=Array.from(el('choices').children);
  const distances=cells.map(cell=>{
    const r=cell.getBoundingClientRect();
    return Math.hypot((r.left-origin.left)/origin.width,(r.top-origin.top)/origin.height);
  });
  cells.forEach((cell,i)=>{
    const scale=cell===target?1.055:ok?1.022:.95;
    const y=cell===target?0:ok?-4:6;
    cell.animate([
      {transform:'none'},
      {transform:'translateY('+y+'px) scale('+scale+')',offset:.32},
      {transform:'none'}
    ],{delay:distances[i]*54,duration:330,easing:'ease-out'});
  });
}
function reveal(b,ok,detail) {
  b.classList.remove('pending');
  b.classList.add(ok?'safe':'bad','reveal');
  b.disabled=true;
  b.querySelector('.note').textContent=detail;
  b.setAttribute('aria-label',b.dataset.word+'、'+(ok?'正解':'ドボン')+'。'+detail);
  el('readout').textContent=(ok?'正解！ ':'ドボン！ ')+b.dataset.word+'　'+detail;
  ripple(b,ok);
  if (ok) {
    const root=293.665*2**([0,2,3,5,7,9,10,12,14,15][count-1]/12);
    ping(root,0,.36,.11,1,'triangle');
    ping(root*1.5,.066,.26,.071);
    ping(root*2,.13,.38,.057);
    if (count===10) [1,1.25,1.5,2].forEach((k,i)=>ping(k*523.25,.26+i*.095,.64,.072));
  } else {
    ping(125,0,.42,.24,.24);
    ping(232,0,.28,.098,.35,'triangle');
    ping(83,.17,.56,.105,.42,'triangle');
  }
}
function progress() {
  el('score').textContent='正解 '+count+' / 10';
  if (!el('track').childElementCount) {
    for (let i=0;i<10;i++) el('track').append(document.createElement('i'));
  }
  Array.from(el('track').children).forEach((led,i)=>led.classList.toggle('on',i<count));
  el('choices').classList.toggle('last-pair',count===9);
  el('leftCount').textContent=count===10?'10 / 10':count===9?'最後の2択':'あと '+(10-count)+' 個';
}
function updateUrgency() {
  const active=['play','judging','final'].includes(phase) && remaining>0;
  document.body.classList.toggle('dobon-urgent',active && remaining<=30000);
  document.body.classList.toggle('dobon-critical',active && remaining<=10000);
}
function clock() {
  const time=String(Math.ceil(remaining/1000));
  if (el('time').textContent!==time) el('time').textContent=time;
  el('shade').style.transform='scaleX('+(1-remaining/ROUND_MS)+')';
  updateUrgency();
}
function tick() {
  if (!['play','judging','final'].includes(phase)) return;
  remaining=Math.max(0,deadline-playClock.performance.now());
  clock();
  bgm.setUrgent(remaining<=30000);
  // Keep the committed last answer valid during both verdict delays.
  if (!remaining && phase!=='final') end('時間切れ！',false,'timeout');
}
let waitId,resolveWait;
function wait(ms) {
  return new Promise(resolve=>{
    resolveWait=resolve;
    waitId=playClock.setTimeout(()=>{resolveWait=null;resolve()},ms);
  });
}
function stopRound() {
  playClock.clearTimeout(waitId);
  resolveWait?.();
  resolveWait=null;
  playClock.clearInterval(interval);
  stopEffects();
  bgm.stop();
  clearFinale();
}
function review() {
  const details=document.createElement('details'), summary=document.createElement('summary');
  summary.textContent='11個の解説を見る';
  const list=document.createElement('dl');
  const [, ,words,bad]=bank[index];
  const answered=new Set(Array.from(el('choices').querySelectorAll('.tile.safe'),tile=>tile.dataset.word));
  // Keep the last two choices together after a close finish. Preserve the
  // published option index for every note, regardless of the shuffled board.
  const rows=words.split(' ').map((word,i)=>({
    word, note:notes[index][i], group:word===bad?0:answered.has(word)?2:1,
  }));
  rows.sort((a,b)=>a.group-b.group);
  for (const {word,note,group} of rows){
    const term=document.createElement('dt'), description=document.createElement('dd');
    term.className=['trap','missed','answered'][group];
    const badge=document.createElement('span');
    badge.textContent=['ドボン','残した正答','正解'][group];
    term.append(badge,' ',word);
    description.textContent=note;
    list.append(term,description);
  }
  const close=document.createElement('button');
  close.type='button';
  close.textContent='解説を閉じる';
  close.onclick=()=>{
    details.open=false;
    summary.focus({preventScroll:true});
    el('start').scrollIntoView({block:'center'});
  };
  details.append(summary,list,close);
  return details;
}
function end(message,won,kind) {
  if (phase==='end') return;
  stopRound();
  window.asobiPlayer?.result?.('dobon-quiz', {correct:count});
  if (won) window.asobiPlayer?.record('dobon-quiz','clear');
  phase='end';
  document.body.dataset.screen='end';
  updateUrgency();
  const bad=bank[index][3];
  el('choices').querySelectorAll('button').forEach(b=>{
    b.classList.remove('pending','reveal');
    if (b.dataset.word===bad) b.classList.add('bad');
    b.disabled=true;
  });
  el('readout').textContent='正解 '+count+' 個　残り '+Math.ceil(remaining/1000)+' 秒';
  const h=document.createElement('h2'),p=document.createElement('p');
  h.textContent=message;
  p.textContent='ドボンは「'+bad+'」。'+bank[index][4];
  el('result').replaceChildren(h,p,review());
  window.asobiShare?.mount(p,'dobon-quiz',[message,count+'/10個正解','残り '+Math.ceil(remaining/1000)+' 秒']);
  el('start').hidden=el('home').hidden=false;
  el('start').textContent='↻ もう一度';
  showFinale(kind,sfxMuted || document.hidden ? null : audio);
  try {
    localStorage.setItem(prefix+round,JSON.stringify({id:round,question:index,cleared:Number(won)}));
    sync();
  } catch { el('status').textContent='このブラウザで記録を保存できませんでした。'; }
}
async function select(b,j) {
  if (phase!=='play' || b.disabled) return;
  tick();
  if (phase!=='play') return;
  const token=round;
  phase=count===9?'final':'judging';
  prime(b);
  await wait(960);
  if (token!==round) return;
  tick();
  if (phase==='end' || phase==='menu') return;
  const ok=b.dataset.word!==bank[index][3];
  if (!ok) phase='final';
  else {count++;progress();}
  const restoreFocus=b.matches(':focus-visible');
  reveal(b,ok,notes[index][j]);
  await wait(1400);
  if (token!==round) return;
  tick();
  if (phase==='end' || phase==='menu') return;
  b.classList.remove('reveal');
  if (!ok || count===10) return end(ok?'10個正解！ クリア！':'ドボン！ ゲームオーバー',ok,ok?'clear':'bomb');
  phase='play';
  if (restoreFocus && document.activeElement===document.body) {
    const cells=Array.from(el('choices').querySelectorAll('.tile'));
    const next=cells.slice(cells.indexOf(b)+1).find(cell=>!cell.disabled) || cells.find(cell=>!cell.disabled);
    next?.focus({preventScroll:true});
  }
  if (count===9) el('readout').textContent='最後の2択！ 正しい方を選ぼう。';
}
function tile(word,j) {
  const b=document.createElement('button');
  b.className='tile';
  b.dataset.word=word;
  const title=document.createElement('span'),note=document.createElement('span');
  title.className='word';
  title.textContent=word;
  note.className='note';
  b.append(title,note);
  b.onclick=()=>select(b,j);
  return b;
}
function start() {
  stopRound();
  try {
    audio??=new (window.AudioContext||window.webkitAudioContext)();
    audio.resume().catch(()=>{});
  } catch {}
  const pool=groups()[level];
  if (!pool.length) {home();return;}
  window.asobiActivity?.play('dobon-quiz');
  index=chooseQuestion(pool);
  round=crypto.randomUUID();
  const q=bank[index];
  document.body.dataset.screen='play';
  for (const id of ['menu','intro','hint']) el(id).hidden=true;
  el('start').hidden=el('home').hidden=false;
  el('start').textContent='↻ 問題を変える';
  el('result').replaceChildren();
  el('genre').textContent=tiers[level]+' ｜ '+q[0];
  el('prompt').textContent=q[1]+'を選べ。';
  el('readout').textContent='正解を10個選ぼう。ドボンは1つ！';
  const buttons=q[2].split(' ').map(tile);
  for (let i=buttons.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [buttons[i],buttons[j]]=[buttons[j],buttons[i]];
  }
  const logo=document.createElement('div');
  logo.className='brandcell';
  logo.innerHTML='<span class="room-brand"><img src="/icon-192.png" alt="" width="27" height="27">asobiroom</span><strong id="leftCount"></strong>';
  el('choices').replaceChildren(...buttons,logo);
  el('viewport').scrollTop=0;
  count=0;
  remaining=ROUND_MS;
  deadline=playClock.performance.now()+remaining;
  phase='play';
  bgm.setUrgent(false);
  bgm.start();
  displayRate();
  progress();
  clock();
  interval=playClock.setInterval(tick,80);
}
function home() {
  stopRound();
  round=null;
  for (const id of ['result','choices','track','genre','prompt','readout']) el(id).replaceChildren();
  for (const id of ['menu','intro','hint']) el(id).hidden=false;
  el('start').hidden=el('home').hidden=true;
  phase='menu';
  document.body.dataset.screen='menu';
  el('viewport').scrollTop=0;
  remaining=ROUND_MS;
  clock();
  el('score').textContent='正解 0 / 10';
  sync();
}
tiers.forEach((name,i)=>{
  const b=document.createElement('button');
  b.textContent=name;
  b.onclick=()=>{level=i;start()};
  el('levels').append(b);
});
updateLevels();
el('start').onclick=async()=>{
  if (phase==='end') {
    const previous=round;
    // Give the latest difficulty stats a chance to arrive. Pending records
    // stay queued and keep syncing even when the connection is slow.
    await Promise.race([inFlight,new Promise(resolve=>playClock.setTimeout(resolve,600))]);
    if (phase!=='end' || previous!==round) return;
  }
  start();
};
el('home').onclick=home;
el('choices').addEventListener('keydown',e=>{
  if (phase!=='play' || !e.key.startsWith('Arrow')) return;
  const cells=Array.from(el('choices').querySelectorAll('.tile'));
  const cols=getComputedStyle(el('choices')).gridTemplateColumns.split(' ').length;
  const step={ArrowRight:1,ArrowLeft:-1,ArrowDown:cols,ArrowUp:-cols}[e.key];
  let i=cells.indexOf(e.target);
  if (i<0 || !step) return;
  e.preventDefault();
  for (i+=step;i>=0 && i<cells.length;i+=step) {
    if (!cells[i].disabled) {cells[i].focus();break;}
  }
});
function quiet() {
  bgm.stop();
  stopEffects();
  if (finaleBus) {finaleBus.disconnect();finaleBus=null;}
}
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) quiet();
  else {
    tick();
    if (['play','judging','final'].includes(phase)) bgm.start();
  }
});
window.addEventListener('pagehide',quiet);

globalThis.AsobiRoom?.connect({active: () => !['menu','end'].includes(phase)});
