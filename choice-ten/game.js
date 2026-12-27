const playClock = globalThis.AsobiRoom?.clock ?? globalThis;

const sets=window.choiceTenSets,$=id=>document.getElementById(id);
const total=120000, WAIT=960, SHOW=1400, labels={ab:['A','B'],tf:['○','×'],same:['同じ','違う'],meaning:['意味が近い','反対の意味']};
let current=0,questions=[],solved=[],phase='menu',deadline=0,interval=0,epoch=0,muted=false,audio,bgm,previous=-1,themeIndex=0,remainingMs=total,flash=-1;
try{muted=localStorage.getItem('asobiroom.choice-ten.bgm-muted')==='true'}catch{}if(window.DobonRecordedBgm){bgm=new window.DobonRecordedBgm(()=>audio,()=>Math.max(0,deadline-playClock.performance.now()),total/1000);bgm.setEnabled(!muted)}else if(window.AsobiBgm){bgm=new window.AsobiBgm('dobon',()=>audio);bgm.setEnabled(!muted)}

const MIN_SAMPLE=20,prior=[.96,.92,.88,.83,.77,.70,.63,.55,.47,.38];
let questionStats=Object.create(null),roundId='',statAvailable=false;
function score(q){const s=questionStats[q.uid],p=prior[q.difficulty-1];return s&&s.attempts>=MIN_SAMPLE?(s.correct+8*p)/(s.attempts+8):p}
// Number questions by actual observed accuracy; use the initial estimate only until a question has answers.
function numberScore(q){return score(q)}
function effectiveRank(q){const s=questionStats[q.uid];if(!s||s.attempts<MIN_SAMPLE)return q.difficulty;const v=score(q);return 1+prior.reduce((best,p,i)=>Math.abs(p-v)<Math.abs(prior[best]-v)?i:best,0)}
function rateText(q){const s=questionStats[q.uid];return s&&s.attempts?'みんなの正答率 '+Math.round(s.correct/s.attempts*100)+'%（'+s.attempts+'件'+(s.attempts<MIN_SAMPLE?'・参考値':'')+'）':statAvailable?'みんなの正答率：まだ回答なし':'みんなの正答率：集計未取得'}
async function refreshStats(){try{const r=await fetch('https://asobiroom-choice-rush-stats.aza106302.workers.dev/api/question-stats',{cache:'no-store'});if(!r.ok)throw Error();const data=await r.json();for(const [id,v] of Object.entries(data.stats||{})){if(!questionStats[id]||v.attempts>=questionStats[id].attempts)questionStats[id]=v}statAvailable=true}catch{}}
function showRate(q){$('answerRate').textContent=rateText(q);queueFit()}
// The stats service identifies an A/B answer by its original text, even after
// the two cards have been shuffled. Edited captions never change that identity.
function statsAnswer(q,value) {
  if (q.format!=='ab') return String(value);
  const label=value===0?q.a:q.b;
  return q.statsLabels?.[label] ?? label;
}
async function recordAnswer(q,value,round) {
  try {
    const r=await fetch('https://asobiroom-choice-rush-stats.aza106302.workers.dev/api/question-answer',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({id:q.uid,round,answer:statsAnswer(q,value)}),keepalive:true
    });
    if (!r.ok) throw Error();
    const v=await r.json();
    if (!questionStats[q.uid]||v.attempts>=questionStats[q.uid].attempts) questionStats[q.uid]=v;
    statAvailable=true;
    if (round===roundId&&questions[current]?.uid===q.uid) {
      if (!$('explanation').hidden) showRate(q);
      const el=$('resultRate');
      if (el) el.textContent=rateText(q);
    }
  } catch {}
}
const feedback = createRushFeedback(() => audio, () => !muted);
document.documentElement.style.setProperty('--judge-time', WAIT + 'ms');
function active(){return phase==='play'||phase==='judging'||phase==='feedback'}
function soundLabel(){$('sound').textContent=muted?'♫ OFF':'♫ ON';$('sound').setAttribute('aria-pressed',String(!muted))}
soundLabel();$('sound').onclick=()=>{muted=!muted;try{localStorage.setItem('asobiroom.choice-ten.bgm-muted',String(muted))}catch{}soundLabel();if(muted)feedback.resetSound();bgm?.setEnabled(!muted);if(!muted&&active()){initAudio();bgm?.start();bgm?.setUrgent(remainingMs<=30000)}};
function initAudio(){try{audio??=new(window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{})}catch{}}
function setStatus(s,cls=''){$('status').textContent=s;$('status').className='status '+cls}

// Keep recently presented IDs across reloads, and avoid repeated topics and words in a round.
const historyKey='asobiroom.choice-ten.seen.v2';
let recentIds=[];try{const x=JSON.parse(localStorage.getItem(historyKey)||'[]');if(Array.isArray(x))recentIds=x.filter(v=>typeof v==='string').slice(-6000)}catch{}
function categoryOf(q){
 const t=q.theme||'',p=q.q||'',f=q.family||'';
 if(t==='日本と世界 どっち？'){
 if(/生産|発電|収穫|輸出|産出/.test(p))return '生産・産業';
 if(/人口/.test(p))return '人口';
 if(/面積/.test(p))return '面積';
 if(/標高|最高峰|山|砂漠/.test(p))return '地形';
 if(/気候|季節|夏|冬|熱帯/.test(p))return '気候';
 if(/首都|赤道|北極/.test(p))return '位置';
 return '地理その他';
 }
 if(q.format==='same'||q.format==='meaning')return q.format;
 if(/首都|県庁所在地|行政庁所在地/.test(p))return '都市';
 if(/通貨/.test(p))return '通貨';
 if(/元素記号|原子番号/.test(p))return '元素';
 if(/分類|何の仲間|は.*類である/.test(p))return '分類';
 if(/面積|人口|大きい|長い|高い/.test(p))return '比較';
 if(/食品:/.test(f))return '食品';
 if(/文化:/.test(f))return '文化・作品';
 if(/競技:/.test(f))return '競技';
 if(/生産|発電|収穫/.test(p))return '産業';
 return q.theme||q.format;
}
function itemTokens(q){
 if(q.format==='same'||q.format==='meaning')return [q.a,q.b].filter(Boolean);
 if(q.theme==='日本と世界 どっち？')return [q.a,q.b].filter(w=>w&&w!=='日本');
 if(q.family)return [q.family];
 if(q.theme==='漢字の読み方')return [q.q.replace(/\s*の読み方は？$/,'')];
 return [];
}
function loadSet(i,preview=false){
 themeIndex=i;
 const source=i===-2?sets.flatMap(s=>s.qs.map(q=>({...q,id:q.uid,theme:s.theme}))):sets[i].qs.map(q=>({...q,id:q.uid,theme:sets[i].theme}));
 const pool=source.map(q=>({...q,_rank:effectiveRank(q),_cat:categoryOf(q),_tokens:itemTokens(q)}));
 const picked=new Set(),usedTokens=new Set(),usedFamily=new Set(),cats=new Map(),stems=new Map(),recency=new Map(recentIds.map((id,j)=>[id,j])),roundKeys=[0,0];
 questions=[];
 for(let rank=1;rank<=10;rank++){
   const rest=pool.filter(q=>!picked.has(q.uid));if(!rest.length)break;
   let candidates=rest.filter(q=>q._rank===rank);
   if(!candidates.length){const near=Math.min(...rest.map(q=>Math.abs(q._rank-rank)));candidates=rest.filter(q=>Math.abs(q._rank-rank)===near)}
   // Prefer new words/countries, but never leave a rank empty.
   const distinct=candidates.filter(q=>q._tokens.every(t=>!usedTokens.has(t))&&(!q.family||!usedFamily.has(q.family)));if(distinct.length)candidates=distinct;
   // Reserve two opportunities for industry questions in the Japan/world theme when that rank has them.
   if(i!==-2&&sets[i].theme==='日本と世界 どっち？'&&[4,7].includes(rank)&&(cats.get('生産・産業')||0)<2){
     const industry=candidates.filter(q=>q._cat==='生産・産業');if(industry.length)candidates=industry;
   }
   const diverse=candidates.filter(q=>(cats.get(q._cat)||0)<2);if(diverse.length)candidates=diverse;
   if(candidates.some(q=>!recency.has(q.uid)))candidates=candidates.filter(q=>!recency.has(q.uid));
   // Mix related question types without forcing a fixed right-answer pattern.
   const priority=q=>{
     let v=(cats.get(q._cat)||0)*1.8;
     if(q.format!=='same'&&q.format!=='meaning')v+=(stems.get(q.q)||0)*4;
     if(q.format==='same'||q.format==='meaning')v+=Math.max(0,roundKeys[q.key]-roundKeys[1-q.key]-1)*1.5;
     if(recency.has(q.uid))v+=recency.get(q.uid)/Math.max(1,recentIds.length)*2;
     return v+Math.random()*2.2;
   };
   let chosen=candidates[0],best=Infinity;for(const q of candidates){const p=priority(q);if(p<best){best=p;chosen=q}}
   if(!chosen)break;
   picked.add(chosen.uid);for(const t of chosen._tokens)usedTokens.add(t);if(chosen.family)usedFamily.add(chosen.family);
   cats.set(chosen._cat,(cats.get(chosen._cat)||0)+1);stems.set(chosen.q,(stems.get(chosen.q)||0)+1);if(chosen.format==='same'||chosen.format==='meaning')roundKeys[chosen.key]++;
   const item={...chosen};delete item._rank;delete item._cat;delete item._tokens;
   if(item.format==='ab'&&Math.random()<.5){[item.a,item.b]=[item.b,item.a];item.key=1-item.key}
   // Reverse same/meaning pair display without changing the answer or stable question ID.
   if((item.format==='same'||item.format==='meaning')&&Math.random()<.5){[item.a,item.b]=[item.b,item.a];if(item.format==='same')[item.readA,item.readB]=[item.readB,item.readA]}
   questions.push(item);
 }
 questions.sort((a,b)=>numberScore(b)-numberScore(a)||a.difficulty-b.difficulty);
 if(!preview){recentIds=recentIds.filter(id=>!picked.has(id)).concat([...picked]).slice(-6000);try{localStorage.setItem(historyKey,JSON.stringify(recentIds))}catch{}}
 solved=Array(questions.length).fill(false);current=0;flash=-1;render()
}
function revealNote(q) {
  const pair=q.format==='same',english=q.lang==='en-US';
  for (const id of ['readA','readB']) {
    const reading=pair?q[id]:'';
    $(id).hidden=!reading;
    $(id).textContent=reading&&english?'/'+reading+'/':reading||'';
  }
  let note=q.note;
  if (pair&&english) {
    note=q.key===0?'代表的な米語の発音は同じです。':'代表的な米語の発音は異なります。';
    if ([q.a,q.b].includes('hate')&&[q.a,q.b].includes('height')) note+=' hate はヘイト、height はハイト。';
  } else if (pair&&[q.a,q.b].includes('祝詞')&&[q.a,q.b].includes('糊塗')) {
    note='糊は「のり」とも読みますが、糊塗は「こと」です。';
  }
  $('explainText').textContent=note;
  showRate(q);
  $('explanation').hidden=false;
}
function hideNote(){for(const id of ['readA','readB']){$(id).hidden=true;$(id).textContent=''}$('explanation').hidden=true;$('explainText').textContent='';$('answerRate').textContent=''}
const board = document.querySelector('.board');
const options = [$('oa'),$('ob')];
const answers = [$('answerA'),$('answerB')];
const menuHtml = $('dialog').innerHTML;
let fitPending = false;
let shownSecond = -1;
let delayTimer, releaseDelay;

function render() {
  hideNote();
  const q=questions[current], fmt=q.format;
  $('theme').textContent=themeIndex===-2?'ミックス ｜ '+q.theme:q.theme;
  $('num').textContent=current+1;
  $('question').textContent=fmt==='tf'?'正しい？ 間違い？':q.q;
  $('a').textContent=fmt==='tf'?q.q:q.a;
  $('b').textContent=q.b;
  $('options').dataset.format=$('answerbox').dataset.format=fmt;
  answers.forEach((b,j)=>{
    b.textContent=labels[fmt][j];
    const option=fmt==='ab'?'「'+[q.a,q.b][j]+'」':'';
    b.setAttribute('aria-label',labels[fmt][j]+option+'を選ぶ');
    b.className='answer';
    options[j].className='option';
  });
  if (solved[current]) {
    revealNote(q);
    answers[q.key].classList.add('good');
    if (fmt==='ab') options[q.key].classList.add('good');
  }
  renderNav();
  queueFit();
}
function selectQuestion(i) {
  if (phase!=='play' || solved[i] || questions[i]===undefined) return;
  current=i;
  render();
  feedback.choose($('question'),i);
  setStatus(questions[i].format==='ab'?'答えのカードか A・B をタップ':'答えを選んでください');
}
function renderNav() {
  const count=solved.filter(Boolean).length, nav=$('nav');
  $('remaining').textContent=questions.length-count;
  $('progress').textContent=count+' / '+questions.length+' 問クリア';
  const ready=phase==='play' && !solved[current];
  answers.forEach(b=>b.disabled=!ready);
  // Only A/B cards denote answers. Reading and meaning pairs are prompts.
  for (const el of options) {
    if (ready && questions[current].format==='ab') {
      el.setAttribute('role','button');
      el.tabIndex=0;
    } else {
      el.removeAttribute('role');
      el.removeAttribute('tabindex');
    }
  }
  if (nav.children.length!==solved.length) {
    nav.replaceChildren(...solved.map((_,i)=>{
      const b=document.createElement('button');
      b.onclick=()=>selectQuestion(i);
      return b;
    }));
  }
  solved.forEach((done,i)=>{
    const b=nav.children[i];
    b.className='tile'+(done?' clear':i===current?' selected':'')+(i===flash?' flash':'');
    b.setAttribute('aria-label','第'+(i+1)+'問'+(done?' クリア済み':''));
    b.setAttribute('aria-current',String(i===current && !done));
    if (b.dataset.done!==String(done)) {
      b.dataset.done=String(done);
      const text=document.createElement('span');
      text.className=done?'clear-label':'circle';
      text.textContent=i+1;
      b.replaceChildren(text);
    }
    b.disabled=phase!=='play' || done;
  });
}
function clock() {
  remainingMs=Math.max(0,deadline-playClock.performance.now());
  const sec=Math.ceil(remainingMs/1000);
  if (sec!==shownSecond) {
    shownSecond=sec;
    $('time').textContent=sec;
    document.body.classList.toggle('urgent-mode',active() && remainingMs<=30000);
    bgm?.setUrgent(remainingMs<=30000);
  }
  $('shade').style.transform='scaleX('+(1-remainingMs/total)+')';
}
function tick() {
  if (!active()) return;
  clock();
  if (remainingMs<=0) finish(false);
}
function showView(view) {
  document.body.dataset.view=view;
  $('overlay').hidden=view==='game';
  board.inert=view!=='game';
  if (board.inert) $('overlay').scrollTop=0;
}
function wait(ms) {
  return new Promise(resolve=>{
    releaseDelay=resolve;
    delayTimer=playClock.setTimeout(()=>{releaseDelay=null;resolve()},ms);
  });
}
function stopRound() {
  epoch++;
  playClock.clearInterval(interval);
  playClock.clearTimeout(delayTimer);
  releaseDelay?.();
  releaseDelay=null;
  document.body.classList.remove('urgent-mode');
  bgm?.stop();
  feedback.reset();
}
async function start(i) {
  if (phase==='loading') return;
  stopRound();
  const token=epoch;
  phase='loading';
  initAudio();
  const startButton=$('start') || $('sameTheme');
  if (startButton) {
    startButton.textContent='読み込み中…';
    startButton.disabled=true;
  }
  setStatus('正答率を読み込み中…');
  renderNav();
  await Promise.race([refreshStats(),wait(900)]);
  if (token!==epoch || phase!=='loading') return;
  playClock.clearTimeout(delayTimer);
  releaseDelay=null;
  roundId=crypto.randomUUID();
  if (i===-1) {
    const opts=sets.map((_,j)=>j).filter(j=>j!==previous);
    i=opts[Math.floor(Math.random()*opts.length)];
  }
  previous=i;
  phase='play';
  loadSet(i);
  window.asobiActivity?.play('choice-ten');
  showView('game');
  shownSecond=-1;
  remainingMs=total;
  deadline=playClock.performance.now()+total;
  initAudio();
  bgm?.setUrgent(false);
  bgm?.start();
  clock();
  interval=playClock.setInterval(tick,80);
  feedback.choose($('question'),0);
  setStatus('難問は後回しに。番号を選ぶと問題が切り替わります。');
}
async function answer(value) {
  if (phase!=='play' || solved[current]) return;
  tick();
  if (phase!=='play') return;
  const i=current, token=epoch, q=questions[i], ok=value===q.key;
  const btn=answers[value], opt=q.format==='tf'?options[0]:q.format==='ab'?options[value]:null;
  phase='judging';
  renderNav();
  btn.classList.add('pending');
  opt?.classList.add('pending');
  feedback.lock(btn,WAIT);
  setStatus('判定中…');
  await wait(WAIT);
  if (epoch!==token || phase!=='judging') return;
  tick();
  if (phase!=='judging') return;
  phase='feedback';
  btn.classList.replace('pending',ok?'good':'bad');
  opt?.classList.replace('pending',ok?'good':'bad');
  recordAnswer(q,value,roundId);
  if (!ok) { finish(false,'wrong'); return; }
  solved[i]=true;
  revealNote(q);
  flash=i;
  renderNav();
  const won=solved.every(Boolean);
  feedback.score(btn,$('nav').children[i],solved.filter(Boolean).length,won,remainingMs<=30000);
  setStatus(won?'全問クリア！':'正解！','ok');
  if (won) {
    window.asobiPlayer?.record('choice-ten','clear');
    phase='won';
    document.body.classList.remove('urgent-mode');
    playClock.clearInterval(interval);
    bgm?.stop();
  }
  await wait(SHOW);
  if (epoch!==token || !['feedback','won'].includes(phase)) return;
  flash=-1;
  if (phase==='won') { finish(true); return; }
  tick();
  if (phase!=='feedback') return;
  phase='play';
  renderNav();
  setStatus('次の問題番号を選んでください','ok');
  queueFit();
}
function questionText(q) {
  if (q.format==='tf') return q.q;
  return q.q+'　'+q.a+' ／ '+q.b;
}
function answerText(q) {
  return q.format==='ab'?[q.a,q.b][q.key]:labels[q.format][q.key];
}
function addSource(container,q,number) {
  if (!q.sourceUrl) return;
  const source=document.createElement('a');
  source.textContent='参照資料を開く';
  source.setAttribute('aria-label','第'+number+'問の参照資料を新しいタブで開く');
  source.href=q.sourceUrl;
  source.target='_blank';
  source.rel='noopener noreferrer';
  container.append(source);
}
// Give players time to read explanations after the clock stops. The missed
// question already has its own panel, and unattempted answers stay hidden.
function addReview(dialog) {
  const count=solved.filter(Boolean).length;
  if (!count) return;
  const review=document.createElement('details');
  review.className='review';
  const summary=document.createElement('summary');
  summary.textContent='正解した'+count+'問を振り返る';
  review.append(summary);
  questions.forEach((q,i)=>{
    if (!solved[i]) return;
    const item=document.createElement('section');
    const prompt=document.createElement('h2');
    prompt.textContent='第'+(i+1)+'問　'+questionText(q);
    const answer=document.createElement('strong');
    answer.textContent='正解　'+answerText(q);
    const note=document.createElement('p');
    note.textContent=q.note;
    item.append(prompt,answer,note);
    addSource(item,q,i+1);
    review.append(item);
  });
  const close=document.createElement('button');
  close.type='button';
  close.className='minor';
  close.textContent='振り返りを閉じる';
  close.onclick=()=>{review.open=false;summary.focus()};
  review.append(close);
  review.addEventListener('toggle',()=>{
    if (review.open) summary.scrollIntoView({block:'start'});
  });
  dialog.append(review);
}
function finish(ok,kind=ok?'clear':'timeout') {
  stopRound();
  phase='end';
  flash=-1;
  renderNav();
  const n=solved.filter(Boolean).length;
  const dialog=$('dialog');
  window.asobiPlayer?.result?.('choice-ten', {correct:n, left:ok?Math.floor(remainingMs/1000):0});
  dialog.className='dialog result';
  dialog.dataset.kind=kind;
  dialog.innerHTML='<h1 id="heading"></h1><p class="result-count"></p>'+
    '<p id="resultPrompt"></p><p id="resultReason"></p><p id="resultRate"></p>'+
    '<div class="result-buttons"><button class="action" id="sameTheme">同じテーマでもう一度</button>'+
    '<button class="minor" id="again">別のテーマで挑戦</button><button class="minor" id="back">タイトルへ</button></div>'+
    '<div class="result-links"></div>';
  $('heading').textContent=ok?'ALL CLEAR!':kind==='wrong'?'GAME OVER':'TIME UP';
  const lines=[n+' / 10 問クリア','残り '+Math.ceil(remainingMs/1000)+' 秒'];
  dialog.querySelector('.result-count').textContent=lines.join('　');
  $('sameTheme').onclick=()=>start(themeIndex);
  $('again').onclick=()=>start(-1);
  $('back').onclick=menu;
  if (!ok) feedback.miss();
  window.asobiShare?.mount($('resultRate'),'choice-ten',lines);
  if (kind==='wrong') {
    const q=questions[current], links=dialog.querySelector('.result-links');
    $('resultPrompt').textContent='第'+(current+1)+'問　'+questionText(q);
    $('resultReason').textContent='正解は「'+answerText(q)+'」。'+q.note;
    $('resultRate').textContent=rateText(q);
    const link=document.createElement('a');
    link.textContent='この問題の誤りを報告';
    link.href='mailto:asobiroom531@gmail.com?subject='+encodeURIComponent('2択ラッシュ 問題の報告')+'&body='+encodeURIComponent('問題ID：'+q.uid+'\nテーマ：'+q.theme+'\n問題：'+q.q+'\n選択肢：'+q.a+'／'+q.b+'\n報告内容：');
    links.append(link);
    addSource(links,q,current+1);
  }
  addReview(dialog);
  showView('result');
  $('sameTheme').focus({preventScroll:true});
}
function menu() {
  stopRound();
  phase='menu';
  refreshStats();
  $('time').textContent=120;
  $('shade').style.transform='scaleX(0)';
  $('dialog').className='dialog';
  delete $('dialog').dataset.kind;
  $('dialog').innerHTML=menuHtml;
  for (const [i,s] of sets.entries()) {
    const o=document.createElement('option');
    o.value=i;
    o.textContent=s.theme+'（'+s.qs.length+'問）';
    $('themeSelect').append(o);
  }
  $('bankCount').textContent=sets.length+'テーマ・全'+sets.reduce((n,s)=>n+s.qs.length,0)+'問';
  showView('menu');
  $('start').onclick=()=>start(Number($('themeSelect').value));
}

answers.forEach((btn,i)=>{
  btn.onclick=()=>answer(i);
  const option=options[i];
  option.onclick=()=>{if (option.hasAttribute('role')) answer(i)};
  option.onkeydown=e=>{
    if (!option.hasAttribute('role') || e.repeat || !['Enter',' '].includes(e.key)) return;
    e.preventDefault();
    answer(i);
  };
});
$('menu').onclick=menu;
$('retry').onclick=()=>start(themeIndex);
document.addEventListener('keydown',e=>{
  if (phase!=='play' || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key.toLowerCase()==='a') answer(0);
  else if (e.key.toLowerCase()==='b') answer(1);
  else if (/^[0-9]$/.test(e.key)) selectQuestion(e.key==='0'?9:Number(e.key)-1);
});
function quiet() { bgm?.stop(); feedback.reset(); }
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) quiet();
  else if (active()) {
    tick();
    if (active() && !muted) bgm?.start();
  }
});
window.addEventListener('pagehide',quiet);

// Only re-measure changed content and viewport sizes, never on clock ticks.
function fitText(el,w,h,min=11) {
  if (el.hidden || !el.textContent || !el.offsetWidth) return;
  el.style.fontSize='';
  let high=Math.floor(parseFloat(getComputedStyle(el).fontSize));
  if (el.scrollWidth<=w+1 && el.scrollHeight<=h+1) return;
  let low=min;
  while (low<high) {
    const mid=Math.ceil((high+low)/2);
    el.style.fontSize=mid+'px';
    if (el.scrollWidth>w+1 || el.scrollHeight>h+1) high=mid-1;
    else low=mid;
  }
  el.style.fontSize=low+'px';
}
function fitBoard() {
  if (board.inert) return;
  const q=$('question');
  fitText(q,q.clientWidth,q.parentElement.clientHeight-10);
  for (const [id,rid] of [['a','readA'],['b','readB']]) {
    const t=$(id),rd=$(rid),parent=t.parentElement;
    if (!parent.offsetHeight) continue;
    const st=getComputedStyle(parent);
    const h=parent.clientHeight-parseFloat(st.paddingTop)-parseFloat(st.paddingBottom);
    const w=parent.clientWidth-parseFloat(st.paddingLeft)-parseFloat(st.paddingRight);
    if (!rd.hidden) fitText(rd,w,Math.max(14,h*.28),10);
    fitText(t,w,Math.max(12,h-(rd.hidden?0:rd.offsetHeight+5)));
  }
  if (!$('explanation').hidden) {
    const judge=$('explanation').parentElement, note=$('explainText');
    const h=judge.clientHeight-$('status').offsetHeight-$('answerRate').offsetHeight-7;
    fitText(note,judge.clientWidth,Math.max(h,12),10);
  }
  for (const btn of answers) fitText(btn,btn.clientWidth,btn.clientHeight,12);
}
function queueFit() {
  if (fitPending) return;
  fitPending=true;
  playClock.requestAnimationFrame(()=>{fitPending=false;fitBoard()});
}
function syncViewport() {
  const height=window.visualViewport?.height || innerHeight;
  document.documentElement.style.setProperty('--view-height',Math.floor(height)+'px');
  queueFit();
}
window.addEventListener('resize',syncViewport);
window.visualViewport?.addEventListener('resize',syncViewport);
menu();
syncViewport();

globalThis.AsobiRoom?.connect({active: () => !['menu','end'].includes(phase)});
