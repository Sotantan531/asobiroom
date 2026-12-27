import {circuit,training,merit,read,remember,challengeRoute} from './tour.js';
import {board,curve,insight} from './analysis.js';
const node = (parent,tag,text,cls) => {
  const e=document.createElement(tag);
  if(cls) e.className=cls;
  if(text!=null) e.textContent=text;
  parent.append(e);
  return e;
};
const btn=(parent,text,action,cls)=>{
  const e=node(parent,'button',text,cls);
  e.type='button';e.onclick=action;return e;
};
const byId=id=>document.getElementById(id);
const number=n=>String(n).padStart(2,'0');
const dist=stop=>stop.venue==='enteki'?'60 m':stop.target==='small'?'28 m・八寸':'28 m';
const goalText=s=>s.goal+s.unit+(s.goal===s.max?'':'以上');
const windLabel=w=>(w<0?'← ':w===0?'— ':'→ ')+Math.abs(w).toFixed(1);
const route=window.AsobiNext?.challenge();
const incoming=challengeRoute(route);
const when=at=>new Date(at).toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
const choose=(p,items,index,change)=>{
  const sel=node(p,'select');
  items.forEach((t,i)=>{node(sel,'option',t).value=String(i);});
  sel.selectedIndex=index;
  sel.onchange=()=>change(+sel.value);
  return sel;
};
export function notebook({start,flightAt,targets}) {
  const dialog=byId('seasonBook');
  const body=byId('seasonBody');
  const key='asobiroom:kyudo:seasons:v1';
  let last=null,frame;
  const stopReplay=()=>{cancelAnimationFrame(frame);frame=0;};
  dialog.onclose=stopReplay;
  function flip(title,tab) {
    stopReplay();
    body.replaceChildren();
    byId('seasonTitle').textContent=title;
    for(const el of dialog.querySelectorAll('[data-page]')) el.setAttribute('aria-pressed',String(el.dataset.page===tab));
    if(!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
    body.scrollTop=0;
  }
  function launch(s) {
    dialog.close();
    start(s);
  }
  function tour(first) {
    const data=read();
    const progress=merit(data||{best:{}});
    const selected=first||incoming||circuit.find(s=>(data?.best[s.id]?.score??-1)<s.goal)||circuit.at(-1);
    flip('四季の射会','tour');
    const line=node(body,'div',null,'ss-progress');
    node(line,'b',progress.level);
    node(line,'span','達成 '+progress.wins+' / 12　満点 '+progress.perfect);
    if(!data) node(body,'p','記録を読み込めません。保存を休止しています。');
    if(incoming) {
      const accept=btn(body,'挑戦状　'+incoming.name+'　目標 '+route.score+incoming.unit,()=>tour(incoming),'ss-letter');
      accept.title='挑戦状の会場を選ぶ';
    }
    const card=node(body,'article',null,'ss-card');
    const atlas=node(body,'div',null,'ss-atlas');
    for(const s of circuit) {
      const top=data?.best[s.id];
      const button=btn(atlas,'',()=>focus(s));
      button.dataset.sky=s.weather;
      button.dataset.stage=s.id;
      node(button,'small',s.season+'　'+number(s.id));
      node(button,'b',s.name);
      node(button,'span',top?(top.score>=s.goal?'達成　':'')+top.score+s.unit:'目標 '+goalText(s));
    }
    function focus(s) {
      for(const b of atlas.children) b.setAttribute('aria-pressed',String(Number(b.dataset.stage)===s.id));
      card.dataset.sky=s.weather;
      card.replaceChildren();
      const title=node(card,'div');
      node(title,'small','第'+s.id+'戦　'+dist(s)+'　四射');
      node(title,'h3',s.name);
      node(title,'p',s.hint);
      node(title,'small','横風 (m/s)　'+s.winds.map(windLabel).join('　'));
      btn(card,goalText(s)+' に挑む',()=>launch(s),'ss-main');
    }
    focus(selected);
    node(body,'small','会場は自由に選択できます。全12戦を達成すると全国制覇。全員が同じ選手・弓具で引分けから開始します。通常成績やXPには含めません。');
  }
  function practice(i=0,w=10) {
    flip('横風の稽古','practice');
    const frm=node(body,'div',null,'ss-lesson');
    node(frm,'h3','四射とも同じ横風で練習');
    node(frm,'p','矢所が風に流されたら、次の一射は風上に少しだけ狙いをずらします。近的と遠的で同じ風を試し、距離による違いも見てください。');
    const items=['standard','small','enteki'];
    const select=choose(frm,items.map(t=>targets[t].name),i,()=>{});
    select.setAttribute('aria-label','練習の的');
    const across=node(frm,'label','横風の向きと強さ');
    const breeze=node(across,'b');
    const slider=node(across,'input');
    Object.assign(slider,{type:'range',min:-30,max:30,value:w});
    const set=()=>{breeze.textContent=windLabel(Number(slider.value)/10)+' m/s';};
    slider.oninput=set;set();
    const group=node(frm,'div',null,'ss-switch');
    for(const n of [-20,0,20]) btn(group,n===0?'無風':windLabel(n/10),()=>{slider.value=n;set();});
    btn(frm,'稽古を始める',()=>launch(training(items[+select.value],+slider.value)),'ss-main');
    node(frm,'small','個人記録とXPの対象外。直近の矢所はこの端末で確認できます。');
    if(/^#study-(wind|far)$/.test(location.hash))
      btn(frm,'攻略ガイドへ戻る',()=>{location.href='/dev/platform/features/guides/kyudo/index.html#quick-practice';});
  }
  function book(active) {
    flip('射の記録','book');
    const data=read();
    const recent=data?.recent?.slice()||[];
    if (last && last.at!==recent[0]?.at) recent.unshift(last);
    if (!recent.length) {
      node(body,'p','ひとりで行射を終えると、ここで最近12回の矢所と弾道を振り返れます。');
      return;
    }
    const index=Math.max(0,recent.findIndex(r=>active?.at===r.at));
    const r=recent[index];
    const round=run=>(run.id>0?circuit[run.id-1]?.name:run.id===0?'稽古':'通常')+
      '　'+run.hits+' / '+run.shots.length+'中　'+when(run.at);
    choose(body,recent.map(round),index,i=>book(recent[i])).setAttribute('aria-label','過去の記録');
    let idx=r.shots.length-1, axis='face';
    const grid=node(body,'div',null,'ss-columns');
    const left=node(grid,'div'), right=node(grid,'div');
    const modes=node(left,'div',null,'ss-switch');
    for(const [view,title] of [['face','矢所'],['height','側面'],['top','上面']]){
      btn(modes,title,()=>{axis=view;refresh();}).dataset.axis=view;
    }
    const canvas=node(left,'canvas');
    canvas.width=800;canvas.height=576;
    canvas.setAttribute('aria-label','実際の矢所と軌道');
    const seek=node(left,'div',null,'ss-seek');
    const time=node(seek,'input');
    Object.assign(time,{type:'range',min:0,max:1000,value:1000});
    time.setAttribute('aria-label','飛翔時間');
    const toggle=btn(seek,'再生',()=>{
      if(frame){stop();return;}
      const current=r.shots[idx].trajectory;
      if(!current) return;
      const ms=Math.max(1200,current.contactTime*3500);
      const start=performance.now()-(+time.value===1000?0:+time.value/1000*ms);
      toggle.textContent='停止';
      function step(now) {
        time.value=(now-start)/ms*1000;
        draw();
        if(+time.value<1000) frame=requestAnimationFrame(step); else stop();
      }
      frame=requestAnimationFrame(step);
    });
    const stop=()=>{stopReplay();toggle.textContent='再生';};
    time.oninput=()=>{stop();draw();};
    const past=recent.slice(index+1).find(run=>run.id===r.id && run.shots[0].target===r.shots[0].target);
    const compare=node(left,'label');
    const check=node(compare,'input');
    check.type='checkbox';check.onchange=()=>draw();
    compare.append('前回の同種の的を重ねる（×）');
    const select=choose(right,r.shots.map((s,i)=>(i+1)+'射目　'+(s.hit?'的中':s.fault?'失':s.ground?'接地':'外れ')+
      (s.perfect?'　会心':'')),idx,i=>{idx=i;refresh();});
    select.setAttribute('aria-label','確認する射');
    const details=node(right,'article');
    function draw() {
      if(axis==='face') board(canvas,r.shots,idx,check.checked && past?past.shots:null);
      else curve(canvas,r.shots,idx,+time.value/1000,axis,flightAt);
    }
    function refresh() {
      stop();time.value=1000;
      const shot=r.shots[idx];
      details.replaceChildren();
      for(const b of modes.children) b.setAttribute('aria-pressed',String(b.dataset.axis===axis));
      seek.hidden=axis==='face'||!shot.trajectory;
      compare.hidden=!past||axis!=='face';
      node(details,'h3',targets[shot.target]?.name||'記録');
      if (shot.trajectory) {
        const t=shot.trajectory;
        node(details,'p','会 '+shot.kai.toFixed(2)+'秒　充実 '+Math.round(shot.charge)+'%　横風 '+windLabel(shot.wind)+' m/s');
        node(details,'p','初速 '+t.speed.toFixed(1)+' m/s　飛翔 '+t.contactTime.toFixed(3)+'秒');
        if (!shot.ground) node(details,'p','左右 '+(shot.x*100).toFixed(1)+' cm　上下 '+(shot.y*100).toFixed(1)+' cm（右・上が正）');
      }
      node(details,'p',insight(r.shots,shot),'ss-lesson');
      if (shot.trajectory) btn(details,'この風で練習',()=>practice(shot.target==='small'?1:shot.radius===.5?2:0,Math.round(shot.wind*10)));
      draw();
    }
    refresh();
    node(body,'small','軌道は実測の初速、矢の抵抗、横風を用いて再計算。散らばりは接地と失を除いた平均位置からの二乗平均平方根です。');
  }
  function record(run,stop,eligible) {
    const row=byId('seasonResult');
    row.replaceChildren();
    row.hidden=!eligible||!run.shots.length;
    if(row.hidden) return;
    last=run;
    const save=()=>remember(run);
    const result=Promise.resolve(navigator.locks?.request?navigator.locks.request(key,save):save());
    result.catch(()=>false).then(ok=>{
      if(!ok && last===run) node(row,'small','空き容量または保存データを確認してください。今回は一時表示のみです。');
    });
    if(stop) {
      const won=run.score>=stop.goal;
      const accepted=incoming?.id===stop.id;
      const verdict=accepted?(run.score>=route.score?'　挑戦状達成':'　挑戦状まであと '+(route.score-run.score)+stop.unit):'';
      node(row,'b',stop.name+'　'+run.score+stop.unit+'　'+(won?'目標達成':'目標 '+goalText(stop))+verdict);
      if(stop.id>0 && run.shots.length===4) {
        const packet={mode:'tour-'+stop.id,label:stop.name,score:run.score,unit:stop.unit,seed:stop.seed,
          params:{stage:stop.id},won,highlight:run.score===stop.max};
        if(window.AsobiNext){
          window.AsobiNext.finish(packet);
          btn(row,'挑戦状を作る',()=>window.AsobiNext.share(packet));
        }
        if(stop.id<circuit.length) btn(row,'次の会場へ',()=>launch(circuit[stop.id]));
      }
    }
    if(!stop && run.shots.length) window.AsobiNext?.finish({mode:'regular-'+run.shots.length,
      label:'行射・'+run.shots.length+'射',score:run.hits,unit:'中',
      won:run.shots.length>=4 && run.shots.length===run.hits,highlight:run.shots.length>=4 && run.shots.length===run.hits});
    btn(row,'矢所と弾道を比べる',()=>book(run),'ss-main');
  }
  dialog.querySelector('[data-page="tour"]').onclick=()=>tour();
  dialog.querySelector('[data-page="practice"]').onclick=()=>practice();
  dialog.querySelector('[data-page="book"]').onclick=()=>book();
  byId('seasonClose').onclick=()=>dialog.close();
  const opener=byId('seasonOpen');
  opener.disabled=false;
  opener.onclick=()=>tour();
  if(incoming) {opener.textContent='挑戦状を開く';tour();}
  else if(location.hash==='#tour') tour();
  else if(location.hash==='#study-wind') practice();
  else if(location.hash==='#study-far') practice(2);
  return {record,tour};
}
