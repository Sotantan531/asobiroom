(()=>{
const $=q=>document.querySelector(q), canvas=$('canvas'),ctx=canvas.getContext('2d');
const title=$('h1').textContent,how=$('p').textContent,vol=$('input');
const key='asobiroom.dev.arcade.'+title;
function read(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}}
function save(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
const profile=read('asobiroom.dev.profile.v2',{}),name=String(profile.name||'ゲスト').slice(0,12);
const stats=read(key,{starts:0,ends:0,best:0});
let audio,volume=read('arcade.dev.volume',45);
function volumeUI(){vol.value=volume;$('#sound').textContent=volume?'音 ON':'音 OFF';save('arcade.dev.volume',volume)}
vol.oninput=()=>{volume=+vol.value;volumeUI()};
$('#sound').onclick=()=>{volume=volume?0:45;volumeUI();sfx('tap')};
volumeUI();
function sfx(kind){
 if(!volume||!window.AudioContext)return;
 audio??=new AudioContext();if(audio.state==='suspended')audio.resume();
 const f=({hit:680,miss:215,tap:380,bonus:940})[kind]||450;
 const t=audio.currentTime;
 for(const ratio of [1,2.13]){
  const o=audio.createOscillator(),g=audio.createGain();
  o.frequency.value=f*ratio;o.frequency.exponentialRampToValueAtTime(f*ratio*(kind==='miss'?.32:1.17),t+.1);
  g.gain.value=.001;g.gain.linearRampToValueAtTime(volume*.002/ratio,t+.005);
  g.gain.exponentialRampToValueAtTime(.0001,t+(kind==='bonus'?.38:.16));
  o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.4);
 }
}
let state='title',game,anchor,last,acc=0,frame=0;
ctx.scale(2,2);
function paint(){
 game.draw(state==='title');const [score,status]=game.hud();
 $('strong').textContent=score.toLocaleString();$('#status').textContent=status;
}
function panel(head,body,cta){
 $('article').hidden=false;$('#pause').hidden=true;$('#reset').hidden=state!=='paused';
 $('h1').textContent=head;$('p').textContent=body;$('#start').textContent=cta;
 $('#best').textContent=name+'  ／  端末ベスト '+stats.best.toLocaleString()+' pt';
}
function finish(score,reason){
 if(state!=='play')return;
 state='end';stats.ends++;const record=score>stats.best;
 stats.best=Math.max(score,stats.best);save(key,stats);
 panel(score.toLocaleString()+' pt',(record?'自己ベスト更新！ ':'')+reason,'もう一度');
}
function init(){game=createGame({ctx,finish,sfx});paint()}
function tick(now){
 if(state!=='play')return;
 acc+=Math.min(.25,Math.max(0,(now-last)/1000));last=now;
 while(acc>=1/120&&state==='play'){game.step(1/120);acc-=1/120}
 paint();if(state==='play')frame=requestAnimationFrame(tick);
}
function play(fresh){
 if(state==='play')return;
 if(fresh){state='play';init();stats.starts++;save(key,stats);acc=0}
 state='play';vol.blur();anchor=null;$('#pause').hidden=false;$('article').hidden=true;
 sfx('tap');last=performance.now();frame=requestAnimationFrame(tick);
}
function pause(){
 if(state!=='play')return;
 state='paused';anchor=null;cancelAnimationFrame(frame);panel('ひと休み',how,'つづける');
}
$('#pause').onclick=pause;$('#pause').ariaLabel='一時停止';
$('#start').onclick=()=>play(state!=='paused');$('#reset').onclick=()=>play(true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('pagehide',pause);
window.addEventListener('keydown',e=>{
 if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key==='Escape'){if(state==='paused')play(false);else pause();return}
 if(state!=='play'||e.target===vol)return;
 if(e.key.startsWith('Arrow'))e.preventDefault();
 game.key(e.key);
});
function point(e){
 const r=canvas.getBoundingClientRect();
 return [(e.clientX-r.x)*360/r.width,(e.clientY-r.y)*480/r.height];
}
canvas.onpointerdown=e=>{
 if(!e.isPrimary||e.button||state!=='play')return;
 e.preventDefault();vol.blur();canvas.setPointerCapture(e.pointerId);
 if(game.swipe)anchor=point(e);else game.tap(...point(e));
};
canvas.onpointercancel=()=>anchor=null;
canvas.onpointerup=e=>{
 if(!anchor||!e.isPrimary||state!=='play')return;
 const [x,y]=point(e),dx=x-anchor[0],dy=y-anchor[1];
 if(Math.hypot(dx,dy)>10)game.swipe(dx,dy);else game.tap(...anchor);
 anchor=null;
};
init();panel(title,how,'はじめる');
})();
