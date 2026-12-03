
const sets=window.choiceTenSets,$=id=>document.getElementById(id);
const total=120000, WAIT=960, SHOW=1400, labels={ab:['A','B'],tf:['○','×'],same:['同じ','違う'],meaning:['意味が近い','反対の意味']};
let current=0,questions=[],solved=[],phase='menu',deadline=0,interval=0,epoch=0,muted=false,audio,bgm,previous=-1,themeIndex=0,remainingMs=total,flash=-1;const seen=new Map();
try{muted=localStorage.getItem('asobiroom.choice-ten.bgm-muted')==='true'}catch{}if(window.DobonRecordedBgm){bgm=new window.DobonRecordedBgm(()=>audio,()=>Math.max(0,deadline-performance.now()),total/1000);bgm.setEnabled(!muted)}else if(window.AsobiBgm){bgm=new window.AsobiBgm('dobon',()=>audio);bgm.setEnabled(!muted)}

const MIN_SAMPLE=20,prior=[.96,.92,.88,.83,.77,.70,.63,.55,.47,.38];
let questionStats=Object.create(null),roundId='',statAvailable=false;
function score(q){const s=questionStats[q.uid],p=prior[q.difficulty-1];return s&&s.attempts>=MIN_SAMPLE?(s.correct+8*p)/(s.attempts+8):p}
// Number questions by actual observed accuracy; use the initial estimate only until a question has answers.
function numberScore(q){return score(q)}
function effectiveRank(q){const s=questionStats[q.uid];if(!s||s.attempts<MIN_SAMPLE)return q.difficulty;const v=score(q);return 1+prior.reduce((best,p,i)=>Math.abs(p-v)<Math.abs(prior[best]-v)?i:best,0)}
function rateText(q){const s=questionStats[q.uid];return s&&s.attempts?'みんなの正答率 '+Math.round(s.correct/s.attempts*100)+'%（'+s.attempts+'件'+(s.attempts<MIN_SAMPLE?'・参考値':'')+'）':statAvailable?'みんなの正答率：まだ回答なし':'みんなの正答率：集計未取得'}
async function refreshStats(){try{const r=await fetch('https://asobiroom-choice-rush-stats.aza106302.workers.dev/api/question-stats',{cache:'no-store'});if(!r.ok)throw Error();const data=await r.json();for(const [id,v] of Object.entries(data.stats||{})){if(!questionStats[id]||v.attempts>=questionStats[id].attempts)questionStats[id]=v}statAvailable=true}catch{}}
function showRate(q){$('answerRate').textContent=rateText(q)}
async function recordAnswer(q,value,round){try{const r=await fetch('https://asobiroom-choice-rush-stats.aza106302.workers.dev/api/question-answer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:q.uid,round,answer:q.format==='ab'?[q.a,q.b][value]:String(value)}),keepalive:true});if(!r.ok)throw Error();const v=await r.json();if(!questionStats[q.uid]||v.attempts>=questionStats[q.uid].attempts)questionStats[q.uid]=v;statAvailable=true;if(round===roundId&&questions[current]?.uid===q.uid){if(!$('explanation').hidden)showRate(q);const el=$('resultRate');if(el)el.textContent=rateText(q)}}catch{}}
refreshStats();
function active(){return phase==='play'||phase==='judging'||phase==='feedback'}
function soundLabel(){$('sound').textContent=muted?'♫ OFF':'♫ ON';$('sound').setAttribute('aria-pressed',String(!muted))}
soundLabel();$('sound').onclick=()=>{muted=!muted;try{localStorage.setItem('asobiroom.choice-ten.bgm-muted',String(muted))}catch{}soundLabel();bgm?.setEnabled(!muted);if(!muted&&active()){initAudio();bgm?.start();bgm?.setUrgent(remainingMs<=30000)}};
function initAudio(){try{audio??=new(window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{})}catch{}}
function se(ok){if(muted||!audio)return;const tones=ok?[[659.25,0,.15],[987.77,.075,.22],[1318.51,.16,.25]]:[[196,0,.17],[130.81,.16,.31]];for(const [freq,delay,duration] of tones){const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+delay;o.type=ok?'sine':'sawtooth';o.frequency.value=freq;g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(ok?.075:.095,t+.012);g.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+duration);o.onended=()=>{o.disconnect();g.disconnect();}}}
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
function revealNote(q){const same=q.format==='same',english=q.lang==='en-US';$('readA').hidden=!same||!q.readA;$('readB').hidden=!same||!q.readB;$('readA').textContent=same?(english?'/'+q.readA+'/':q.readA||''):'';$('readB').textContent=same?(english?'/'+q.readB+'/':q.readB||''):'';$('explainText').textContent=same?(english?(q.key===0?'米語では同じ発音です。':'米語では異なる発音です。')+([q.a,q.b].includes('hate')&&[q.a,q.b].includes('height')?' ヘイト／ハイト。':''):[q.a,q.b].some(w=>w.startsWith('祝詞'))&&[q.a,q.b].includes('糊塗')?'糊は「のり」とも読みますが、糊塗は「こと」。':q.key===0?'どちらも「'+q.readA+'」と読みます。':'異なる読み方です。'):q.note||'';showRate(q);$('explanation').hidden=false}
function hideNote(){for(const id of ['readA','readB']){$(id).hidden=true;$(id).textContent=''}$('explanation').hidden=true;$('explainText').textContent='';$('answerRate').textContent=''}
function render(){hideNote();const q=questions[current],fmt=q.format,ls=labels[fmt];$('theme').textContent=themeIndex===-2?'ミックス ｜ '+q.theme:q.theme;$('num').textContent=current+1;$('question').textContent=fmt==='tf'?'正しい？ 間違い？':q.q;$('a').textContent=fmt==='tf'?q.q:q.a;$('b').textContent=q.b;$('options').dataset.format=fmt;$('answerbox').dataset.format=fmt;$('remaining').textContent=solved.filter(x=>!x).length;for(const [id,value] of [['oa',$('a').textContent],['ob',$('b').textContent]]){$(id).className='option';$(id).classList.toggle('long',value.length>=9)}for(const [j,id] of ['answerA','answerB'].entries()){const b=$(id);b.textContent=ls[j];b.setAttribute('aria-label',ls[j]+(fmt==='ab'?' '+[q.a,q.b][j]:'')+'を選ぶ');b.className='answer';b.disabled=phase!=='play'||solved[current]}if(solved[current]){revealNote(q);$(q.key===0?'answerA':'answerB').classList.add('good');if(fmt==='ab')$(q.key===0?'oa':'ob').classList.add('good')}renderNav()}
function renderNav(){ $('nav').replaceChildren(...solved.map((done,i)=>{const b=document.createElement('button');b.className='tile'+(done?' clear':i===current?' selected':'')+(i===flash?' flash':'');b.setAttribute('aria-label','第'+(i+1)+'問'+(done?' クリア済み':''));b.setAttribute('aria-current',i===current&&!done?'true':'false');b.innerHTML=done?'<span class="clear-label">クリア</span>':'<span class="circle">'+(i+1)+'</span>';b.disabled=phase!=='play'||done;b.onclick=()=>{if(phase!=='play'||done)return;current=i;render();setStatus('右側のボタンで回答！')};return b}))}
function clock(){remainingMs=Math.max(0,deadline-performance.now());$('time').textContent=Math.ceil(remainingMs/1000);$('shade').style.width=(100*(1-remainingMs/total))+'%';document.body.classList.toggle('urgent-mode',active()&&remainingMs<=30000);bgm?.setUrgent(remainingMs<=30000)}
function tick(){if(!active())return;clock();if(remainingMs<=0)finish(false)}
async function start(i){const token=++epoch;clearInterval(interval);bgm?.stop();phase='loading';initAudio();setStatus('正答率を読み込み中…');renderNav();await Promise.race([refreshStats(),new Promise(resolve=>setTimeout(resolve,900))]);if(token!==epoch||phase!=='loading')return;roundId=crypto.randomUUID();if(i===-1){const opts=sets.map((_,j)=>j).filter(j=>j!==previous);i=opts[Math.floor(Math.random()*opts.length)]}previous=i;phase='play';loadSet(i);window.asobiActivity?.play('choice-ten');$('overlay').hidden=true;remainingMs=total;deadline=performance.now()+total;initAudio();bgm?.setUrgent(false);bgm?.start();clock();interval=setInterval(tick,80);setStatus('問題番号は自由に切り替えられます。')}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function answer(value){if(phase!=='play'||solved[current])return;tick();if(phase!=='play')return;const i=current,token=epoch,q=questions[i],ok=value===q.key;phase='judging';for(const id of ['answerA','answerB'])$(id).disabled=true;renderNav();const btn=value===0?'answerA':'answerB',opt=q.format==='tf'?'oa':q.format==='ab'?(value===0?'oa':'ob'):null;$(btn).classList.add('pending');if(opt)$(opt).classList.add('pending');setStatus('判定中…');await wait(WAIT);if(epoch!==token||phase!=='judging')return;tick();if(phase!=='judging')return;phase='feedback';$(btn).classList.remove('pending');$(btn).classList.add(ok?'good':'bad');if(opt){$(opt).classList.remove('pending');$(opt).classList.add(ok?'good':'bad')}se(ok);recordAnswer(q,value,roundId);if(ok){solved[i]=true;revealNote(q);flash=i;$('remaining').textContent=solved.filter(x=>!x).length;renderNav();setStatus('クリア！','ok');if(solved.every(Boolean)){window.asobiPlayer?.record('choice-ten','clear');phase='won';document.body.classList.remove('urgent-mode');clearInterval(interval);bgm?.stop()}}else{setStatus('不正解！ ゲームオーバー','no');finish(false,'wrong',value);return}await wait(SHOW);if(epoch!==token||!['feedback','won'].includes(phase))return;flash=-1;if(phase==='won'){finish(true);return}tick();if(phase!=='feedback')return;phase='play';render();setStatus('次に挑戦する問題番号を選んでください！','ok')}
function finish(ok,kind=ok?'clear':'timeout',wrongAnswer=null){document.body.classList.remove('urgent-mode');phase='end';epoch++;flash=-1;clearInterval(interval);bgm?.stop();render();const n=solved.filter(Boolean).length;$('dialog').innerHTML='<h1 class="result-title">'+(ok?'ALL CLEAR!':kind==='wrong'?'GAME OVER!':'TIME UP!')+'</h1><p><b>'+n+' / 10 問クリア</b><br>残り '+Math.ceil(remainingMs/1000)+' 秒</p><div id="resultReason" hidden></div><p id="resultRate"></p><button class="action" id="again">別のテーマで挑戦</button> <button class="minor" id="sameTheme">同じテーマで再挑戦</button> <button class="minor" id="back">タイトルへ</button>';if(kind==='wrong'){const q=questions[current];const choices=q.format==='ab'?[q.a,q.b]:labels[q.format];
const detail=$('resultReason');
detail.hidden=false;
const title=document.createElement('h2');
title.textContent='第'+(current+1)+'問の振り返り';
detail.append(title);
const prompt=(q.format==='same'||q.format==='meaning')?q.q+'　'+q.a+' ／ '+q.b:q.q;
const reading=q.format==='same'&&q.readA&&q.readB?q.a+'：'+q.readA+' ／ '+q.b+'：'+q.readB:'';
for(const contents of [prompt,'あなたの回答：'+choices[wrongAnswer]+' ／ 正解：'+choices[q.key],q.note||reading]){
  if(!contents)continue;
  const row=document.createElement('p');
  row.textContent=contents;
  detail.append(row);
}
$('resultRate').textContent=rateText(q)}
const review=document.createElement('details');review.id='roundReview';const summary=document.createElement('summary');summary.textContent='今回解いた問題を復習（'+n+'問正解'+(kind==='wrong'?'・1問誤答':'')+'）';review.append(summary);
const rows=document.createElement('ol');questions.forEach((q,i)=>{if(!solved[i]&&!(kind==='wrong'&&i===current))return;const row=document.createElement('li'),label=document.createElement('b'),answer=document.createElement('p'),note=document.createElement('small');const choices=q.format==='ab'?[q.a,q.b]:labels[q.format];label.textContent='第'+(i+1)+'問 '+(solved[i]?'○':'×')+' · '+q.q+(['same','meaning'].includes(q.format)?'　'+q.a+' ／ '+q.b:'');answer.textContent='正解：'+choices[q.key];note.textContent=q.note||(q.readA&&q.readB?q.a+'：'+q.readA+' ／ '+q.b+'：'+q.readB:'');row.append(label,answer,note);if(q.sourceUrl){const link=document.createElement('a');link.textContent='参照資料';link.href=q.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';row.append(link);}rows.append(row);});review.append(rows);if(!rows.children.length){const p=document.createElement('p');p.textContent='判定済みの問題はありません。';review.append(p);}$('resultRate').after(review);
$('overlay').hidden=false;const resultHeading=$('dialog').querySelector('h1');resultHeading.tabIndex=-1;resultHeading.focus({preventScroll:true});$('again').onclick=()=>start(-1);$('sameTheme').onclick=()=>start(themeIndex);$('back').onclick=menu;window.asobiShare?.mount($('resultRate'),'choice-ten',[n+'/10問クリア','残り '+Math.ceil(remainingMs/1000)+' 秒']);if(kind==='wrong'){const q=questions[current],link=document.createElement('a');link.className='minor';link.textContent='この問題の誤りを報告';link.href='mailto:asobiroom531@gmail.com?subject='+encodeURIComponent('2択ラッシュ 問題の報告')+'&body='+encodeURIComponent('問題ID：'+q.uid+'\nテーマ：'+q.theme+'\n問題：'+q.q+'\n選択肢：'+q.a+'／'+q.b+'\n報告内容：');$('dialog').append(link);if(q.sourceUrl){const source=document.createElement('a');source.className='minor';source.textContent='参照資料を開く';source.href=q.sourceUrl;source.target='_blank';source.rel='noopener noreferrer';$('dialog').append(source)}}}
const menuHtml=$('dialog').innerHTML;function menu(){refreshStats();document.body.classList.remove('urgent-mode');epoch++;phase='menu';clearInterval(interval);bgm?.stop();$('time').textContent=120;$('shade').style.width='0%';loadSet(0,true);$('dialog').innerHTML=menuHtml;for(const [i,s] of sets.entries()){const o=document.createElement('option');o.value=i;o.textContent=s.theme+'（'+s.qs.length+'問）';$('themeSelect').append(o)}$('bankCount').textContent=sets.length+'テーマ・全'+sets.reduce((n,s)=>n+s.qs.length,0)+'問';$('overlay').hidden=false;$('start').onclick=()=>start(Number($('themeSelect').value));setStatus('問題番号は自由に切り替えられます。')}
$('answerA').onclick=()=>answer(0);$('answerB').onclick=()=>answer(1);$('menu').onclick=menu;$('retry').onclick=()=>start(themeIndex);document.addEventListener('keydown',e=>{if(phase!=='play'||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.matches?.('input,textarea,select'))return;if(e.key.toLowerCase()==='a')answer(0);else if(e.key.toLowerCase()==='b')answer(1);else if(/^[0-9]$/.test(e.key)){const i=e.key==='0'?9:Number(e.key)-1;$('nav').children[i]?.click()}});document.addEventListener('visibilitychange',()=>{if(document.hidden)bgm?.stop();else if(active()){tick();if(active()&&!muted)bgm?.start()}});window.addEventListener('pagehide',()=>bgm?.stop());menu();

function fitText(el,maxWidth,maxHeight,min=9){if(!el||el.hidden||!el.textContent)return;el.style.fontSize='';let size=parseFloat(getComputedStyle(el).fontSize);if(!Number.isFinite(size))return;while(size>min&&(el.scrollWidth>maxWidth+1||el.scrollHeight>maxHeight+1)){size-=1;el.style.fontSize=size+'px'}}
function fitBoard(){
 const q=$('question');q.style.fontSize='';fitText(q,q.clientWidth,Math.max(12,q.parentElement.clientHeight-8));
 for(const [id,rid] of [['a','readA'],['b','readB']]){const t=$(id),rd=$(rid),parent=t.parentElement;if(parent.offsetHeight===0)continue;t.style.fontSize='';rd.style.fontSize='';const st=getComputedStyle(parent);const maxH=parent.clientHeight-parseFloat(st.paddingTop)-parseFloat(st.paddingBottom);const maxW=parent.clientWidth-parseFloat(st.paddingLeft)-parseFloat(st.paddingRight);if(!rd.hidden)fitText(rd,maxW,Math.max(14,maxH*.28));fitText(t,maxW,Math.max(10,maxH-(rd.hidden?0:rd.offsetHeight+4)))}
 const e=$('explanation'),et=$('explainText');if(!e.hidden){fitText(et,et.clientWidth,Math.max(10,e.clientHeight-$('answerRate').offsetHeight-5),9)}
 for(const id of ['answerA','answerB']){const el=$(id);fitText(el,el.clientWidth,el.clientHeight,10)}
 const d=$('dialog');d.style.transform='';if(!$('overlay').hidden){const area=$('overlay');const scale=Math.min(1,(area.clientHeight-12)/Math.max(1,d.offsetHeight),(area.clientWidth-12)/Math.max(1,d.offsetWidth));d.style.transform='scale('+Math.max(.1,scale)+')'}
}
function syncViewport(){const v=window.visualViewport;document.documentElement.style.setProperty('--view-height',Math.floor(v?.height||window.innerHeight)+'px');requestAnimationFrame(fitBoard)}
let fitPending=false;function queueFit(){if(fitPending)return;fitPending=true;requestAnimationFrame(()=>{fitPending=false;fitBoard()})}
window.addEventListener('resize',syncViewport);window.visualViewport?.addEventListener('resize',syncViewport);
new MutationObserver(queueFit).observe(document.querySelector('main'),{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','data-format']});
syncViewport();

