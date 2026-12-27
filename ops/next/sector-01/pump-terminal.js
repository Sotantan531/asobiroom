import {chart} from './instruments.js';
import {pitch,pads,sigils,states,label,gap,open,cell,route} from './corridor.js';
import {tile,scan,ends} from './pump-radio.js';
import {outcomes} from './shift.js';
import {acoustics} from '../sector-common/spatial.js';
import {timeText,grant,clearCase} from '../sector-common/records.js';

function grid(board) {
  const unit=Math.min((board.width-5)/13,(board.height-6)/11);
  const left=(board.width-unit*12)/2,top=(board.height-unit*10)/2;
  const xy=p=>[left+p.x*unit/pitch,top+p.z*unit/pitch];
  function hit(event){
    const r=board.getBoundingClientRect();
    const i=Math.round(((event.clientX-r.left)*board.width/r.width-left)/unit);
    const j=Math.round(((event.clientY-r.top)*board.height/r.height-top)/unit);
    return open(i,j)?cell(i,j):null;
  }
  function draw(snapshot) {
    const {garden:g,target}=snapshot;
    chart(board,g,true,board.clientWidth<260?1.48:1.15);
    const ctx=board.getContext('2d');
    if(snapshot.u){
      const d=g.doors[snapshot.u-1];
      ctx.strokeStyle='#ebf5ae';ctx.lineWidth=2;
      const [x,y]=xy(d);
      ctx.strokeRect(x-unit*.5,y-6,unit,12);
    }
    if(!target)return;
    ctx.save();ctx.strokeStyle='#95fff3';ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(...xy(g.player));
    for(const p of route(g.player,target))ctx.lineTo(...xy(p));
    ctx.setLineDash([5,5]);ctx.stroke();ctx.setLineDash([]);
    ctx.beginPath();ctx.arc(...xy(target),18,0,Math.PI*2);ctx.stroke();
    ctx.restore();
  }
  return {hit,draw};
}

// The plate has a single channel. The rising crests carry the fuse imprint
// automatically so that neither microphone nor a separate chat is needed.
function signal(board,code) {
  const c=board.getContext('2d');
  const w=board.width,h=board.height;
  c.fillStyle='#06151a';c.fillRect(0,0,w,h);
  c.lineWidth=1;c.strokeStyle='#18383a';
  c.beginPath();
  for(let i=0;i<w;i+=16){c.moveTo(i,0);c.lineTo(i,h);}
  for(let j=0;j<h;j+=16){c.moveTo(0,j);c.lineTo(w,j);}
  c.stroke();c.beginPath();
  c.lineWidth=2.3;c.strokeStyle=code===undefined?'#577073':'#83dec7';
  for(let i=0;i<w;i++){
    const u=(i-w/2)/(w*.85);
    let y=0;
    for(let j=0;j<=code;j++){
      const x=(u-(j-code*.5)/4)*32;
      y+=Math.exp(-x*x)-.27*Math.exp(-((x-1.5)**2));
    }
    c.lineTo(i,h*(.7-.57*y+.012*Math.cos(i*1.94)+.023*Math.sin(i*.38)));
  }
  c.stroke();
  board.setAttribute('aria-label',code===undefined?'照合待ち':'大きな山が'+(code+1)+'つ');
}
const text=(el,copy)=>{if(el.textContent!==copy)el.textContent=copy;};
const hidden=()=>document.querySelector('[data-next-modal], [data-sector-research]')||document.hidden;
const row=(key,items,offset)=>'<div class="terminal-actions">'+items.map((s,i)=>
  '<button disabled data-'+key+'="'+i+'" title="数字キー '+(i+offset)+'">'+s+'</button>').join('')+'</div>';

export function terminal(root,seed,prefs,api) {
  const life=new AbortController(),options={signal:life.signal};
  const sound=acoustics(prefs.sound?prefs.volume*.005:0);
  let online=false,last=null,result=false,until=0,lock=0,pinLock=0,onAt=0;
  const q=s=>root.querySelector(s);
  root.className='monitor-01';
  root.innerHTML=`<article class="terminal01">
    <div class="chart01"><div class="terminal-top"><strong>２Ｐ　監視盤</strong><span data-seat-01></span></div>
      <canvas width="572" height="484" tabindex="0" aria-label="揚水棟の地図。地点を押すと１Ｐの画面に案内。矢印キーで移動し Enter でも送信できます"></canvas>
      <div class="terminal-line"><span data-locate>信号待ち</span><time></time></div>
      <p class="fine" data-sensor>水色は１Ｐ、赤は監視員。道を押して誘導。</p>
    </div>
    <div class="terminal-tools">
      <p class="serial" data-label>01-B　／　短波受信機</p>
      <p data-readout role="status">探索係の準備を待っています</p>
      <canvas width="400" height="72" aria-label="受信波形"></canvas>
      <p class="fine" data-match>合図が届いたら山の数に合う印を選択</p>
      ${row('stamp',sigils.map((v,i)=>(i+1)+' '+v),1)}
      <div class="terminal-line"><strong>遠隔ベル</strong><span data-bell>待機中</span></div>
      ${row('pulse',pads.map(p=>p.name),5)}
      <button data-release disabled>防水扉まで8m以内で解錠</button>
      <p class="fine" data-help>ベルで赤い点を遠ざける。扉も音が響く。</p>
    </div>
  </article>`;
  const board=q('.chart01 canvas'),trace=q('.terminal-tools canvas');
  const map=grid(board),stamps=[...root.querySelectorAll('[data-stamp]')],bells=[...root.querySelectorAll('[data-pulse]')];
  const door=q('[data-release]'),meter=q('[data-readout]'),help=q('[data-help]');
  let cursor=cell(6,9),cursorOn=false,delayed=0;
  signal(trace);
  function note(copy){
    until=performance.now()+2600;
    text(help,copy);
  }
  function ready(){
    return !result&&last&&online&&performance.now()-onAt<6500;
  }
  function controls(){
    if(result)return;
    const on=ready(),allow=on&&!last.paused&&performance.now()>=lock;
    for(const b of stamps)b.disabled=!(allow&&last.fuse);
    for(const b of bells)b.disabled=!(allow&&last.b===0);
    door.disabled=!(allow&&last.u&&!last.m);
    const msg=!online?'探索係が切断中':!last?'探索係の準備を待っています':
      last.paused?'探索係が地図や資料を確認中':!on?'次の信号を待っています':
      last.fuse?'ヒューズ '+last.fuse.tag+' を受信　印を選択':
      last.hidden?'１Ｐはロッカーに隠れている':last.pursuit?'追跡中　１Ｐを誘導しよう':
      last.garden.armed?'西口の水が引いた　A5 へ':
      (last.d&3)===3?'制御盤 F3 へ誘導':'ヒューズ A・B を探そう';
    text(meter,msg);meter.classList.toggle('critical',!!last?.pursuit);
    if(until<performance.now())text(help,'ベルで赤い点を遠ざける。扉も音が響く。');
  }
  function ack(send,delay=440){
    if(!send){note('送信できません。接続を確認してください');return;}
    sound.start(false);sound.play('click',null,.45);
    lock=performance.now()+delay;
    clearTimeout(delayed);
    delayed=setTimeout(controls,delay+20);
    controls();
  }
  function act(k,i){
    if(!ready()||last.paused||lock>performance.now())return;
    const sent=api.send({n:2,e:last.e,t:last.t,k,i,s:last.s});
    ack(sent);
    if(sent)note(['照合結果を送信','ベルの信号を送信','扉の信号を送信'][k]);
  }
  function point(p) {
    if(!ready()||!p||pinLock>performance.now())return;
    pinLock=performance.now()+350;
    if(api.send({n:3,e:last.e,t:last.t,r:tile(p)})){
      cursorOn=false;cursor=p;
      note(label(p)+' の案内を送信　12秒間');
    }else note('接続を確認してください');
  }
  function paint(){
    if(!last||result)return;
    map.draw(cursorOn?{...last,target:cursor}:last);
    text(q('[data-sensor]'),cursorOn?label(cursor)+' を Enter で送信':
      last.target?'案内中　'+label(last.target)+'　／　道を押して再指定':
      '水色は１Ｐ、赤は監視員。道を押して誘導。');
  }
  board.addEventListener('click',e=>point(map.hit(e)),options);
  window.addEventListener('resize',paint,options);
  board.addEventListener('keydown',e=>{
    const dir={ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowRight:[1,0]}[e.key];
    if(dir){
      e.preventDefault();
      const i=Math.round(cursor.x/pitch)+dir[0],j=Math.round(cursor.z/pitch)+dir[1];
      if(open(i,j)){cursor=cell(i,j);cursorOn=true;paint();}
    }else if(e.key==='Enter')point(cursor);
  },options);
  stamps.forEach((b,i)=>b.addEventListener('click',()=>act(0,i),options));
  bells.forEach((b,i)=>b.addEventListener('click',()=>act(1,i),options));
  door.addEventListener('click',()=>act(2,last.u-1),options);
  window.addEventListener('keydown',e=>{
    if(result||hidden()||e.defaultPrevented||e.repeat||e.altKey||e.metaKey||e.ctrlKey)return;
    const id=/^Digit([1-9])$/.exec(e.code)?.[1];
    if(id){e.preventDefault();[...stamps,...bells,door][Number(id)-1].click();}
  },options);
  const timer=setInterval(()=>{if(!hidden()&&!result)controls();},1700);
  function read(packet) {
    if(result)return;
    const prev=last,f=scan(packet,seed,last);
    if(!f)return;
    last=f;online=true;onAt=performance.now();
    const g=f.garden;
    text(q('[data-label]'),'01-B　／　'+states[f.l][1]+(f.resumed?'　参考記録':'　短波受信機'));
    text(q('time'),timeText(g.time).slice(0,-2));
    const range=Math.round(gap(g.enemy,g.player));
    text(q('[data-locate]'),'１Ｐ　'+label(g.player)+'　／　監視員 約'+range+'m');
    text(q('[data-bell]'),f.b?'あと '+f.b+'秒':'鳴らせます');
    text(door,f.m?'扉の復帰まで '+f.m+'秒':f.u?'防水扉 '+label(g.doors[f.u-1])+' を開ける':'防水扉まで8m以内で解錠');
    if(prev?.a!==f.a||prev?.e!==f.e){
      signal(trace,f.fuse?.code);
      if(f.fuse){
        text(q('[data-match]'),'大きな山の数に合う印を選択');
        sound.play('relay',null,.61);
      }else{
        text(q('[data-match]'),'合図が届いたら山の数に合う印を選択');
        if(prev?.fuse)note((f.d&prev.a)?'照合完了　ヒューズを回収':'再送信を待っています');
      }
    }
    if(f.pursuit&&!prev?.pursuit)sound.play('alarm',null,.35);
    controls();paint();
  }
  function end(summary) {
    if(result)return;
    result=true;
    clearInterval(timer);clearTimeout(delayed);
    const {score,outcome,resumed}=summary;
    if(score&&ends.includes(outcome)){grant('01.'+outcome);grant('pump.pair');clearCase('01');}
    const decision=outcome?outcomes[outcome][0]:score?'西口から脱出':'脱出失敗';
    root.innerHTML='<section class="paper01"><small class="serial">２Ｐ　／　監視盤</small><h2></h2><p></p>'+
      '<div class="pump-actions"><button class="go01" data-again>協力室へ</button><button data-quit>設定へ戻る</button></div></section>';
    text(q('h2'),decision);
    text(q('p'),(score?'２人で脱出　'+timeText(score):'次はベルで監視員を逆方向に誘導しよう。')+(resumed?'　参考記録':''));
    q('[data-again]').onclick=api.open;
    q('[data-quit]').onclick=api.quit;
  }
  return {
    read,end,
    status(value){online=value;controls();},
    close(){life.abort();sound.close();clearInterval(timer);clearTimeout(delayed);},
  };
}
