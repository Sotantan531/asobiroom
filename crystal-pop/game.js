'use strict';
const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
const grandPrix = globalThis.AsobiGrandPrix;
const $ = selector => document.querySelector(selector);
const canvas = $('#board'), ctx = canvas.getContext('2d');
const { palette, jewel } = crystalArt;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const unit = f => Math.min(1, Math.max(0, f));
const center = i => [(i % game.n + .5) * 720 / game.n, (Math.floor(i / game.n) + .5) * 720 / game.n];
let game = new CrystalGame(), playing = false, paused = false, helpPaused = false;
let selected = -1, cursor = 0, keyboard = false, down = null, hint = null;
let displayBoard, swapAnim, fallAnim, comboAnim, recoil;
let particles = [], beams = [], rings = [], labels = [], maxCombo = 0, scored = 0;
let lastAction = 0, clockStart = 0, frozen = 0, waitState;
let raf = 0, wakeTimer, deadlineTimer, toastTimer;

// Every animation and engine phase uses the same pause-aware game clock.
const time = () => paused ? frozen : playClock.performance.now() - clockStart;
function scheduleWait() {
  if (!waitState || paused) return;
  waitState.timer = playClock.setTimeout(() => {
    const { resolve } = waitState;
    waitState = null;
    resolve();
  }, Math.max(0, waitState.until - time()));
}
function wait(ms) {
  return new Promise(resolve => {
    waitState = { until: time() + ms, resolve };
    scheduleWait();
  });
}
function resetEffects() {
  playClock.clearTimeout(wakeTimer);
  playClock.clearTimeout(deadlineTimer);
  playClock.clearTimeout(toastTimer);
  playClock.cancelAnimationFrame(raf);
  raf = 0;
  if (waitState) {
    playClock.clearTimeout(waitState.timer);
    waitState.resolve();
    waitState = null;
  }
  comboAnim?.cancel();
  $('#combo').textContent = '';
  $('#toast').classList.remove('show');
  particles = []; rings = []; beams = []; labels = [];
  displayBoard = swapAnim = fallAnim = recoil = down = hint = null;
  maxCombo = scored = lastAction = cursor = 0;
  selected = -1;
  keyboard = false;
  crystalAudio.stop();
}
function toast(text) {
  $('#toast').textContent = text;
  $('#toast').classList.add('show');
  playClock.clearTimeout(toastTimer);
  toastTimer = playClock.setTimeout(() => $('#toast').classList.remove('show'), 1550);
}
function updateTime() {
  playClock.clearTimeout(deadlineTimer);
  const hard = game.mode === 'hard';
  const ms = Math.max(0, 90000 - time()), sec = Math.ceil(ms / 1000);
  $('#time').textContent = hard ? sec + 's' : '—';
  $('#timeBox').classList.toggle('urgent', hard && sec <= 15);
  if (!hard || paused || !playing) return;
  if (!sec) {
    if (!game.busy) { game.dead = true; game.reason = '時間切れ！'; finish(); }
    return;
  }
  deadlineTimer = playClock.setTimeout(updateTime, ms - (sec - 1) * 1000 + 1);
}
function hud() {
  const left = game.remainingObjectives();
  $('#score').textContent = game.score.toLocaleString();
  $('#target').textContent = game.target.toLocaleString();
  $('#moves').textContent = game.moves;
  if (grandPrix && playing) {
    $('#target').textContent = 'GP';
    $('#objectiveStatus').textContent = '5手で最高スコアを狙おう';
    $('#obstacles').textContent = game.moves + '手';
    $('#progress').style.width = (5 - game.moves) * 20 + '%';
    return;
  }
  $('#obstacles').textContent = left;
  const goal = game.mode === 'easy' ? '宝箱を最下段へ' : '障害物をすべて消そう';
  $('#objectiveStatus').textContent = left ? (game.score < game.target ? '目標スコア ＋ ' : '') + goal : game.score >= game.target ? '目標達成！' : '障害物クリア！ あとは目標スコアへ';
  $('#progress').style.width = Math.min(100, game.score / game.target * 100) + '%';
}
function pulse(node) {
  if (!reduced) node.animate([{ transform: 'scale(1.17)', color: '#fff8b3' }, { transform: 'none' }], { duration: 270, easing: 'ease-out' });
}
function cascade(title) {
  const node = $('#combo');
  node.textContent = title;
  comboAnim?.cancel();
  comboAnim = node.animate(reduced ? [{opacity:1},{opacity:1}] : [
    { opacity: 0, transform: 'scale(.65)' },
    { opacity: 1, transform: 'rotate(-5deg) scale(1.1)', offset: .18 },
    { opacity: 1, transform: 'rotate(-5deg)', offset: .65 },
    { opacity: 0, transform: 'translateY(-24px)' }
  ], { duration: 620, easing: 'ease-out' });
}
function burst(i, color, count) {
  const [x,y] = center(i);
  for (let j = 0; j < count && particles.length < (reduced ? 14 : 185); j++) {
    const a = Math.random()*2*Math.PI, v = reduced ? .025 : .1+Math.random()*.39;
    particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-.075,angle:a,
      start:time(),duration:300+Math.random()*240,color,size:3+Math.random()*6});
  }
}
function effects(phase, mix) {
  const events = game.events.splice(0);
  let power = false, all = false, shell, points = [];
  const start = time();
  for (const e of events) {
    if (['pop','ice','chain','slime','stone','create','grow'].includes(e.type)) {
      const color = {ice:'#b9f5ff',slime:'#a1f680',grow:'#a1f680',chain:'#d5deec'}[e.type];
      burst(e.at, color || palette[e.color] || '#fce5ae', e.type==='pop' ? 10 : 14);
      points.push(center(e.at));
      if (e.type==='ice' || e.type==='chain') shell = e.type;
    }
    if (['line','big','mix','all','rainbow','warp','treasure'].includes(e.type)) {
      const [x,y] = center(e.at);
      if (rings.length < 12) rings.push({x,y,start,color:e.type==='warp'?'#b98aff':'#fff0aa',max:e.type==='all'?650:e.type==='big'?160:275});
      burst(e.at,'#fff7dd',26);
      if (!['warp','treasure'].includes(e.type)) power = true;
      if (e.type === 'all') {
        all = true;
        for (let i=0; i<game.n**2; i++) burst(i, palette[i%palette.length], 2);
      }
      if (e.type==='line' || (e.type==='mix' && mix!=='square')) {
        if (beams.length < 12) beams.push({x,y,start,axis:e.axis || 'both',wide:mix==='wide'?720/game.n*2.7:16});
      }
      if (e.type==='treasure') {
        toast('宝箱ゲット！ ＋700点 / ＋2手');
        crystalAudio.treasure();
        pulse($('#moves'));
      }
    }
    if (e.type==='shuffle') toast('手詰まり！ シャッフルしました');
  }
  if (phase === 'clear') {
    const n = game.combo;
    maxCombo = Math.max(maxCombo,n);
    crystalAudio.chime(n,power,shell);
    if (all || n > 1 || power) cascade(all ? 'ALL CLEAR!' : n>1 ? n+' COMBO!' : 'BURST!');
    if (!reduced && (power || n>1)) recoil = {start, force:power?8:Math.min(7, n+1)};
    if (game.score > scored) {
      const x = points.reduce((a,p)=>a+p[0],0) / (points.length || 1);
      const y = points.reduce((a,p)=>a+p[1],0) / (points.length || 1);
      labels.push({x:Math.max(90,Math.min(630,x)),y:Math.max(90,Math.min(680,y)),value:game.score-scored,start});
      pulse($('#score'));
    }
  }
  scored = game.score;
}
function drawEffects(t) {
  particles = particles.filter(p => t-p.start < p.duration);
  for (const p of particles) {
    const age = t-p.start, f = age/p.duration;
    ctx.save();
    ctx.translate(p.x+p.vx*age,p.y+p.vy*age+(reduced?0:.00044)*age*age);
    ctx.rotate(p.angle + f*4); ctx.globalAlpha = 1-f*f;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.moveTo(-p.size,0); ctx.lineTo(0,-p.size*1.6);
    ctx.lineTo(p.size,0); ctx.lineTo(0,p.size); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#ffffffb0'; ctx.fillRect(-1,-p.size,2,p.size); ctx.restore();
  }
  beams = beams.filter(b=>t-b.start<340);
  for (const b of beams) {
    const life = 1-unit((t-b.start)/340);
    ctx.globalAlpha = life*(reduced ? .24 : .75);
    for (const wide of [b.wide*life,5*life]) {
      ctx.fillStyle = wide>5 ? '#b590ff' : '#fff';
      if (b.axis!=='v') ctx.fillRect(0,b.y-wide/2,720,wide);
      if (b.axis!=='h') ctx.fillRect(b.x-wide/2,0,wide,720);
    }
  }
  rings = rings.filter(r=>t-r.start<480);
  for (const r of rings) {
    const life = 1-unit((t-r.start)/480);
    ctx.globalAlpha = life; ctx.strokeStyle = r.color; ctx.lineWidth = 7*life;
    ctx.beginPath(); ctx.arc(r.x,r.y,(1-life*life)*(reduced?32:r.max)+6,0,7); ctx.stroke();
  }
  labels = labels.filter(l=>t-l.start<600);
  for (const l of labels) {
    const f = unit((t-l.start)/600), y = l.y - (reduced ? 0 : 50*Math.sqrt(f));
    ctx.globalAlpha = 1-f**3;
    ctx.font = '900 34px system-ui'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.lineWidth = 7; ctx.strokeStyle = '#261b57'; ctx.fillStyle = '#fff7be';
    ctx.strokeText('+'+l.value,l.x,y); ctx.fillText('+'+l.value,l.x,y);
  }
  ctx.globalAlpha = 1;
}
function outline(i, color, width, s) {
  const [x,y] = center(i);
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.roundRect(x-s*.455,y-s*.455,s*.91,s*.91,s*.12); ctx.stroke();
}
function draw(t) {
  ctx.clearRect(0,0,720,720);
  ctx.save();
  if (recoil) {
    const f = unit((t-recoil.start)/260);
    const kick = Math.sin(5*Math.PI*f)*(1-f)**2*recoil.force;
    ctx.translate(kick*.5,kick);
    if (f===1) recoil = null;
  }
  const s = 720/game.n;
  for (let i=0; i<game.board.length; i++) {
    const [x,y] = center(i);
    ctx.fillStyle = (i%game.n+Math.floor(i/game.n))%2 ? '#1c2340' : '#242c4c';
    ctx.beginPath(); ctx.roundRect(x-s*.47,y-s*.47,s*.94,s*.94,s*.1); ctx.fill();
  }
  for (const portal of game.portals || []) {
    for (const [i,c] of [[portal.from,'#bd80ff'],[portal.to,'#72e6ff']]) {
      const [x,y] = center(i);
      ctx.strokeStyle=c; ctx.lineWidth=5; ctx.beginPath(); ctx.ellipse(x,y+s*.35,s*.39,s*.1,0,0,7); ctx.stroke();
      ctx.fillStyle=c; ctx.font='bold '+s*.16+'px sans-serif'; ctx.textAlign='left';
      ctx.fillText(i===portal.from?'IN':'OUT',x-s*.4,y+s*.45);
    }
  }
  const board = displayBoard || game.board;
  for (let i=0; i<board.length; i++) {
    const p = board[i];
    if (!p) continue;
    let [x,y] = center(i), scale = down?.i === i && !reduced ? .9 : 1;
    if (!reduced && swapAnim && (i===swapAnim.a || i===swapAnim.b)) {
      const [xx,yy] = center(i===swapAnim.a?swapAnim.b:swapAnim.a);
      const f = unit((t-swapAnim.start)/150), ease = f*f*(3-2*f);
      x += (xx-x)*ease;
      y += (yy-y)*ease;
      scale *= 1 + .12*Math.sin(Math.PI*f)*(i===swapAnim.a?1:-1);
    }
    const move = fallAnim?.items[i];
    if (!reduced && move) {
      const f = unit((t-fallAnim.start-move.delay)/move.duration);
      const k = f<.82 ? (f/.82)**2 : 1+.037*Math.sin((f-.82)*Math.PI/.18);
      if (move.warp) {
        // A portal has two ends. Don't drag a piece diagonally across intervening cells.
        const [entryX,entryY] = center(move.warp.from), [,exitY] = center(move.warp.to);
        if (f<.5) { x = entryX; y = move.y+(entryY-move.y)*f*2; }
        else y = exitY+(y-exitY)*(f-.5)*2;
        scale *= Math.abs(2*f-1);
      } else {
        x += (move.x-x)*(1-k); y += (move.y-y)*(1-k);
        if (move.clipY !== undefined && y < move.clipY + s*.5) {
          ctx.save(); ctx.beginPath(); ctx.rect(x-s*.5,move.clipY,s,720); ctx.clip();
          jewel(ctx,p,x,y,s*scale,t); ctx.restore(); continue;
        }
      }
    }
    jewel(ctx,p,x,y,s*scale,reduced ? 0 : t);
  }
  if (selected>=0) outline(selected,'#ffffff',5,s);
  if (keyboard && !game.busy) outline(cursor,'#9adfff',3,s);
  if (playing && !game.busy && t-lastAction>=5000) {
    hint ??= game.possible();
    ctx.globalAlpha = reduced ? 1 : .65+.33*Math.sin(t*.006);
    for (const i of hint || []) outline(i,'#a9ffdd',4,s);
    ctx.globalAlpha = 1;
  }
  drawEffects(t);
  ctx.restore();
}
function requestDraw() {
  playClock.clearTimeout(wakeTimer);
  if (!raf && playing && !paused) raf = playClock.requestAnimationFrame(frame);
}
function frame() {
  raf = 0;
  if (!playing || paused) return;
  const t = time();
  draw(t);
  if (swapAnim || fallAnim || particles.length || beams.length || rings.length || recoil || labels.length) requestDraw();
  else if (!reduced && (hint || game.board.some(p => p?.slime || p?.special==='rainbow'))) {
    wakeTimer = playClock.setTimeout(requestDraw, 44);
  } else if (!hint && !game.busy) wakeTimer = playClock.setTimeout(requestDraw, Math.max(1,5001-(t-lastAction)));
}
function drawLesson() {
  const c = $('#sample').getContext('2d');
  c.clearRect(0,0,520,204);
  const row = [1,0,3,0,4,4,2,0,1,3];
  row.forEach((color,i) => {
    const x = 52 + (i%5)*104, y = i<5 ? 50 : 154;
    c.fillStyle = i===2 || i===7 ? '#62559f' : '#2c3155';
    c.beginPath(); c.roundRect(x-47,y-47,94,94,13); c.fill();
    jewel(c,{c:color},x,y,94,0);
  });
  c.beginPath();
  c.moveTo(260,74); c.lineTo(260,130); c.moveTo(244,89); c.lineTo(260,74); c.lineTo(276,89);
  c.lineCap='round'; c.lineJoin='round'; c.lineWidth=15; c.strokeStyle='#18172d'; c.stroke();
  c.lineWidth=8; c.strokeStyle='white'; c.stroke();
}
function planFall() {
  const size=720/game.n, origins=game.fallOrigins, groups=new Map();
  function segment(i) {
    const col=i%game.n;
    let row=Math.floor(i/game.n);
    while(row>0) {
      const p=game.board[(row-1)*game.n+col];
      if(p && (p.stone || p.slime || p.chain || p.ice)) break;
      row--;
    }
    return {key:col+'-'+row,row};
  }
  game.board.forEach((p,i) => {
    if (origins.has(p)) return;
    const key = segment(i).key;
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(i);
  });
  const items = game.board.map((p,i) => {
    const from = origins.get(p);
    if (from===i) return null;
    const [x,y] = center(i);
    let sx=x, sy, clipY, warp;
    if (from!==undefined) {
      [sx,sy]=center(from);
      if (sx!==x) warp=game.portals?.find(v=>v.to%game.n===i%game.n && v.from%game.n===from%game.n);
    } else {
      const seg=segment(i), list=groups.get(seg.key);
      sy=(seg.row-list.length+list.indexOf(i)+.5)*size;
      clipY=seg.row*size;
    }
    return {x:sx,y:sy,clipY,warp,delay:(i%game.n)*8,duration:Math.min(540,160+Math.sqrt(Math.abs(y-sy)/size)*100)};
  });
  return {start:time(),items};
}
function activity() { lastAction = time(); hint = null; requestDraw(); }
function canPlay() {
  return playing && !paused && !game.busy && !game.dead && !(game.mode==='hard' && time()>=90000);
}
async function exchange(a,b) {
  if (!canPlay()) return;
  activity();
  selected=-1;
  if (!game.legal(a,b)) {
    crystalAudio.reject();
    toast(!game.movable(a) || !game.movable(b) ? '氷・鎖・障害物は動かせません' : '3つそろう場所に入れ替えてね');
    return;
  }
  const types = [game.board[a].special,game.board[b].special];
  const mix = types.every(t=>t==='big')?'square':types.includes('big') && types.includes('line')?'wide':'cross';
  displayBoard = game.board.slice();
  swapAnim = {a,b,start:time()};
  crystalAudio.swap();
  const active = game;
  await active.play(a,b,async phase => {
    if (game!==active || !playing) return;
    if (phase==='swap') {
      hud();
      await wait(150);
      if (game!==active || !playing) return;
      displayBoard=swapAnim=null;
    } else if (phase==='clear') {
      effects(phase,mix);
      hud();
      requestDraw();
      await wait(240);
    } else if (phase==='fall') {
      fallAnim = planFall();
      effects(phase);
      hud();
      requestDraw();
      await wait(Math.max(0,...fallAnim.items.filter(Boolean).map(m=>m.duration+m.delay))+20);
      if (game===active) fallAnim=null;
    } else if (phase==='done') {
      effects(phase);
      hud();
      activity();
    }
  });
  if (game!==active || !playing) return;
  if (game.mode==='hard' && time()>=90000 && !game.won) { game.dead=true; game.reason='時間切れ！'; }
  if (game.dead) finish();
}
function showPanel(id) {
  for (const name of ['menu','result','paused']) {
    const panel = $('#'+name);
    panel.hidden = id !== name;
    if (!panel.hidden) panel.scrollTop = 0;
  }
  $('main').classList.toggle('choosing',id==='menu');
  canvas.inert = !!id;
  $('#pause').disabled = !playing;
  $('#pause').textContent = paused ? '▶' : 'Ⅱ';
  $('#pause').setAttribute('aria-label',paused ? 'ゲームを再開' : '一時停止');
}
function start(mode) {
  resetEffects();
  game = new CrystalGame(mode, grandPrix?.random);
  if (grandPrix) { game.moves = 5; game.target = Infinity; }
  window.asobiActivity?.play('crystal-pop');
  playing=true; paused=false; clockStart=playClock.performance.now();
  showPanel('');
  $('#modeTag').textContent=mode.toUpperCase();
  $('#status').textContent='隣の宝石へスワイプ、または2つを順にタップ。5秒待つとヒントが光るよ。';
  canvas.focus({preventScroll:true});
  hud(); updateTime(); requestDraw();
  crystalAudio.start();
  crystalAudio.select();
}
function finish() {
  if (!playing) return;
  playing=false;
  playClock.clearTimeout(deadlineTimer);
  playClock.clearTimeout(wakeTimer);
  draw(time());
  if (grandPrix) return grandPrix.finish(game.score);
  window.asobiPlayer?.result?.('crystal-pop', {combo:maxCombo, hard:+(!!game.won && game.mode==='hard')});
  if (game.won) window.asobiPlayer?.record('crystal-pop','clear');
  showPanel('result');
  $('#resultKicker').textContent=game.won?'BRILLIANT!':'ONE MORE SPARK';
  $('#resultTitle').textContent=game.won?'ステージクリア！':game.reason || 'チャレンジ終了';
  const left = game.remainingObjectives();
  const detail = game.won ? '残り '+game.moves+' 手' :
    left ? (game.mode==='easy' ? '残りの宝箱 ' : '残りの障害物 ')+left+' 個' :
    '目標まで '+Math.max(0,game.target-game.score).toLocaleString()+' 点';
  $('#resultText').textContent='最大 '+maxCombo+' 連鎖  ·  '+detail;
  $('#finalScore').textContent=game.score.toLocaleString();
  let best=game.score;
  try {
    best=Math.max(best,Number(localStorage.getItem('crystal-pop-best-'+game.mode)) || 0);
    localStorage.setItem('crystal-pop-best-'+game.mode,best);
  } catch {}
  $('#best').textContent=game.mode.toUpperCase()+' BEST  '+best.toLocaleString();
  window.asobiShare?.mount($('#resultText'),'crystal-pop',[game.score.toLocaleString()+' pt',game.won?'ステージクリア！':'チャレンジ終了',game.mode.toUpperCase()+' ・ 最大 '+maxCombo+' 連鎖'],{best:game.mode.toUpperCase()+' '+best.toLocaleString()+' pt'});
  crystalAudio.fanfare(game.won);
  $('#retry').focus({preventScroll:true});
}
function setPause(value) {
  if (!playing || paused===value) return;
  down=null;
  if (value) {
    frozen=time();
    if (waitState) playClock.clearTimeout(waitState.timer);
    comboAnim?.pause();
    crystalAudio.stop();
    playClock.clearTimeout(wakeTimer);
    playClock.clearTimeout(deadlineTimer);
  } else clockStart=playClock.performance.now()-frozen;
  paused=value;
  showPanel(paused?'paused':'');
  if (paused) $('#resume').focus({preventScroll:true});
  else {
    canvas.focus({preventScroll:true});
    crystalAudio.start();
    if (comboAnim?.playState==='paused') comboAnim.play();
    scheduleWait();
    requestDraw();
    updateTime();
  }
}
function toMenu() {
  playing=paused=false;
  resetEffects();
  showPanel('menu');
  $('#modeTag').textContent='MATCH 3';
  $('#status').textContent='4つ以上でボムが誕生。ボム同士を交換すると、強力なミックスコンボ！';
  drawLesson();
  draw(0);
}
function point(e) {
  const r=canvas.getBoundingClientRect();
  const x=Math.floor((e.clientX-r.left)/r.width*game.n), y=Math.floor((e.clientY-r.top)/r.height*game.n);
  return x>=0 && y>=0 && x<game.n && y<game.n ? y*game.n+x : -1;
}
function tap(i) {
  activity();
  if (selected===i) { selected=-1; return; }
  if (selected>=0 && game.near(selected).includes(i)) { void exchange(selected,i); return; }
  selected=cursor=i;
  crystalAudio.select();
}
canvas.addEventListener('pointerdown', e => {
  if (!canPlay() || down || e.button!==0 || !e.isPrimary) return;
  const i=point(e);
  if (i<0) return;
  canvas.setPointerCapture(e.pointerId);
  down={id:e.pointerId,i,x:e.clientX,y:e.clientY,step:canvas.getBoundingClientRect().width/game.n};
  keyboard=false;
  activity();
});
function swipe(e, release) {
  if (down?.id!==e.pointerId) return;
  const d=down, dx=e.clientX-d.x, dy=e.clientY-d.y;
  if (!release && Math.max(Math.abs(dx),Math.abs(dy))<d.step*.4) return;
  down=null;
  requestDraw();
  if (!canPlay()) return;
  if (Math.max(Math.abs(dx),Math.abs(dy))<=d.step*.22) { tap(d.i); return; }
  let [x,y]=game.xy(d.i);
  if (Math.abs(dx)>Math.abs(dy)) x+=Math.sign(dx);
  else y+=Math.sign(dy);
  if (x>=0 && y>=0 && x<game.n && y<game.n) void exchange(d.i,y*game.n+x);
}
canvas.addEventListener('pointermove',e=>swipe(e,false));
canvas.addEventListener('pointerup',e=>swipe(e,true));
for (const type of ['pointercancel','lostpointercapture']) canvas.addEventListener(type,e=>{
  if (down?.id===e.pointerId) { down=null; requestDraw(); }
});
canvas.addEventListener('keydown', e => {
  if (!canPlay() || down) return;
  let [x,y]=game.xy(cursor);
  const from=cursor;
  if (e.key==='ArrowLeft') x--;
  else if (e.key==='ArrowRight') x++;
  else if (e.key==='ArrowUp') y--;
  else if (e.key==='ArrowDown') y++;
  else if (e.key===' ' || e.key==='Enter') { if (!e.repeat) tap(cursor); }
  else if (e.key==='Escape') selected=-1;
  else return;
  e.preventDefault();
  keyboard=true;
  cursor=Math.max(0,Math.min(game.n-1,y))*game.n+Math.max(0,Math.min(game.n-1,x));
  if (e.shiftKey && cursor!==from && !e.repeat) void exchange(from,cursor);
  activity();
});
for (const b of document.querySelectorAll('[data-mode]')) b.onclick=()=>start(b.dataset.mode);
$('#sound').onclick=()=>{
  const enabled=crystalAudio.toggle(playing && !paused);
  $('#sound').textContent=enabled?'♪ ON':'♪ OFF';
  $('#sound').setAttribute('aria-pressed',String(enabled));
};
$('#pause').onclick=()=>setPause(!paused);
$('#resume').onclick=()=>setPause(false);
$('#backMenu').onclick=toMenu;
$('#retry').onclick=()=>start(game.mode);
$('#choose').onclick=toMenu;
$('#help').onclick=()=>{
  helpPaused=playing && !paused;
  if (helpPaused) setPause(true);
  $('#guide').showModal();
};
$('#closeHelp').onclick=$('#closeHelpBottom').onclick=()=>$('#guide').close();
$('#guide').addEventListener('close',()=>{
  if (helpPaused && !document.hidden) setPause(false);
  helpPaused=false;
});
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) {
    if (playing) setPause(true);
    else crystalAudio.stop();
  }
});
toMenu();
grandPrix?.ready(() => start('easy'));

globalThis.AsobiRoom?.connect({ active: () => playing });
