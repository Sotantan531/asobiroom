import {gateName,mission,score,grade,offset,advice,angle,roomName} from './gates.js';
import {crewMode,sum} from './referee.js';
import {day,kinds,route,slots,total} from './ledger.js';

const $=id=>document.getElementById(id);
const digits=n=>String(n).padStart(2,'0');
const date=n=>[String(n).slice(0,4),String(n).slice(4,6),String(n).slice(6)].join('/');
const moveLabel=m=>angle([m.x,m.z]).toFixed(1)+'°　強さ '+m.p.toFixed(1);
const body=$('tsBody');
function put(host,tag,value,style){
  const node=document.createElement(tag);
  if(value!=null)node.textContent=value;
  if(style)node.className=style;
  host.append(node);return node;
}
const box=(host=body,style='tsRow')=>put(host,'div',null,style);
const caption=(h,s)=>put(h,'small',s);
function button(h,id,title,task,style){
  const b=put(h,'button',title,style);
  if(id)b.id=id;
  b.onclick=()=>{if(b.isConnected&&!b.disabled)task(b);};
  return b;
}
export function message(s=''){
  $('tsNote').hidden=!s;$('tsNote').textContent=s;
}
export function modal(title){
  const dialog=$('tsDialog'),content=$('tsDContent');
  $('tsDTitle').textContent=title;
  content.replaceChildren();$('tsClose').textContent='閉じる';
  $('tsClose').onclick=()=>dialog.close();
  if(!dialog.open)dialog.showModal();
  dialog.firstElementChild.scrollTop=0;
  return content;
}
function check(title,question,text,task){
  const h=modal(title);
  put(h,'p',question);
  $('tsClose').textContent='取り消す';
  button(h,'tsConfirm',text,()=>{$('tsDialog').close();task();},'tsFull');
  $('tsClose').focus({preventScroll:true});
}
function help(){
  const h=modal('光の輪の遊び方');
  for(const [title,text] of [
    ['中央の白い点を2つの輪へ','スワイプで投げます。長さで強さを調整。微調整では角度と強さを数字で指定できます。輪自体にはぶつかりません。ずれの左右は投げ始めの位置から見た方向です。'],
    ['1つの輪につき200点','ハンガー中央の点が輪の面を初めて奥に通過したときに判定します。半径内は満点。半径の3倍まで距離に応じて減点します。'],
    ['フックの最接近で200点','フック中央とバーの軸が5cm以内で満点、45cm以上で0点。判定は実際の投球から測定します。'],
    ['掛けて安定で400点','掛けても落ちたら120点。掛けたまま振り戻るか安定すれば満点です。移動ラックは投げた瞬間から動きます。三連続の部屋は最初の1台で判定します。'],
    ['各項目の最高点を合算','1人なら各室で3投。リレーは1人1投ずつの交代制で、各室の先頭も交代します。各室400点で銅、740点で銀、1,000点で金。3室で3,000点を目指そう。'],
    ['日替わりと通信','本日の三室は日本時間の午前0時に更新。途中記録は開始日扱いです。通信は1人1台、投球ごとに角度・強さとセンサーの計測値を送ります。物理判定は各端末で行うため公式記録にはなりません。'],
    ['記録の保管','1台で遊んだ途中記録1件、最新12コース、日替わり31件、各問の一投ベストをこの端末に保存。映像は映像室で選んだ8本まで残せます。通常のタイムアタック記録とは別に保存します。']
  ]){
    put(h,'b',title);put(h,'p',text);
  }
}
function summary(h,run){
  const {table,score:value}=total(run);
  const routeNames=route(run);
  const levels=box(h,'tsSummary');
  for(const [i,id] of routeNames.entries()){
    const row=table[i],v=sum(row.scores);
    const line=box(levels,'tsSum');
    put(line,'small',digits(i+1));
    put(line,'b',gateName(id));
    put(line,'strong',row.rows.length?v+' pt':'—');
    put(line,'span',row.rows.length?grade(v):'').dataset.grade=grade(v);
  }
  return value;
}
function startOfDay(h,id,owner){
  const row=box(h,'tsCard tsDay');
  caption(row,'DAILY  ／  '+date(day(Date.now()))+'　JST');
  put(row,'h3','本日の三室');
  put(row,'p',route({seed:day(Date.now())}).map(v=>roomName(mission(v).level)).join(' → '));
  button(row,id,owner[0],owner[1],'tsPlay tsWide');
}
function award(host,level){
  const colors={
    金:['#fff7bd','#ffcc55','#d27625','#753915'],
    銀:['#ffffff','#c9ddea','#7e9cae','#273c4a'],
    銅:['#ffe5c8','#efb577','#ad5939','#642d20'],
    参加:['#d4f7e8','#88dec8','#247e78','#143c40']
  };
  const [light,mid,shade,ink]=colors[level];
  const medal=put(host,'div',null,'tsMedal');medal.dataset.grade=level;
  medal.setAttribute('aria-label',level+'メダル');
  medal.innerHTML=`<svg viewBox="0 0 154 113" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="tsMetal" x1="46" y1="8" x2="94" y2="84" gradientUnits="userSpaceOnUse">
        <stop stop-color="${light}"/><stop offset=".42" stop-color="${mid}"/>
        <stop offset=".57" stop-color="${light}"/><stop offset="1" stop-color="${mid}"/>
      </linearGradient>
      <g id="tsLeaves" stroke="${shade}" stroke-width="2" stroke-linecap="round">
        <path d="M44 88C10 72 9 47 19 25"/>
        <g fill="${mid}" stroke-width=".8">
          <path d="M16 35Q29 27 23 17Q14 22 16 35M15 53Q4 43 6 35Q17 42 15 53"/>
          <path d="M20 66Q7 62 6 51Q17 55 20 66M30 79Q14 77 12 68Q25 70 30 79"/>
          <path d="M17 58Q17 46 24 42Q27 50 17 58M24 72Q20 62 26 56Q32 67 24 72"/>
        </g>
      </g>
    </defs>
    <path d="M53 64L37 107L55 101L63 112L76 75L91 112L99 101L117 107L101 64Z" fill="#174d5e"/>
    <path d="M47 103L62 67M107 103L92 67" stroke="#81ddca" stroke-width="5"/>
    <use href="#tsLeaves"/><use href="#tsLeaves" transform="translate(154 0) scale(-1 1)"/>
    <circle cx="77" cy="52" r="43" fill="${shade}"/>
    <circle cx="77" cy="48" r="43" fill="url(#tsMetal)" stroke="${shade}" stroke-width="2"/>
    <circle cx="77" cy="48" r="35.5" stroke="${shade}" stroke-width="1.8"/>
    <path d="M77 17l2 4 5 1-4 3 1 4-4-2-4 2 1-4-4-3 5-1zM73 73h8" fill="${ink}" stroke="${ink}" stroke-width="1"/>
    <text x="77" y="61" fill="${ink}" text-anchor="middle" style="font:900 ${level==='参加'?23:31}px system-ui">${level}</text>
  </svg>`;
}
function raise(node,from,value){
  if(value<=from||matchMedia('(prefers-reduced-motion: reduce)').matches||$('app').classList.contains('tsReduce'))return;
  const clock=globalThis.AsobiRoom?.clock??globalThis;
  const start=clock.performance.now();
  const render=()=>{
    if(!node.isConnected)return;
    const t=Math.min(1,(clock.performance.now()-start)/330);
    node.textContent=String(Math.round(value-(value-from)*(1-t)**3));
    if(t<1)clock.requestAnimationFrame(render);
  };
  render();
}
function icon(host){
  const svg=put(host,'div',null,'tsArt');
  svg.setAttribute('aria-hidden','true');
  svg.innerHTML=`<svg viewBox="0 0 290 146" xmlns="http://www.w3.org/2000/svg" fill="none">
    <g stroke="#a4ecf9" opacity=".14" stroke-width="1">
      <path d="m1 110 250-4m-211 21 206-11M109 142l168-20M56 98l87 47m-45-49 100 40m-64-42 113 32m-72-35 108 25"/>
      <path d="M85 19v82m32-92v87m35-91v90m45-94v87m47-87v88M60 88l194-13M60 54l194-11M60 28l194-11"/>
    </g>
    <g stroke-linecap="round">
      <path d="M8 110Q105 -1 272 46" stroke="#fff" stroke-dasharray="4 5" stroke-width="2"/>
      <g transform="rotate(-18 72 62)">
       <ellipse cx="72" cy="62" rx="19" ry="34" stroke="#0f665e" stroke-width="8"/>
       <ellipse cx="72" cy="62" rx="19" ry="34" stroke="#83ffdf" stroke-width="4"/>
      </g>
      <g transform="rotate(-12 192 34)">
       <ellipse cx="192" cy="34" rx="14" ry="27" stroke="#a06a31" stroke-width="7"/>
       <ellipse cx="192" cy="34" rx="14" ry="27" stroke="#ffcf63" stroke-width="4"/>
      </g>
      <g transform="translate(132 41) rotate(32)" stroke-linejoin="round">
        <path d="M0 -11v-7c0-12 14-7 12 1" stroke="#fff" stroke-width="3.5"/>
        <path d="M0 -11l-36 32h72z" stroke="#d05a30" stroke-width="9"/>
        <path d="M0 -13l-36 32h72z" stroke="#ffa35d" stroke-width="5"/>
        <circle r="4" fill="#fff"/>
      </g>
      <path d="M230 45v58m50-46v62" stroke="#7fabb2" stroke-width="5"/>
      <path d="M230 45l50 12" stroke="#fb8c5e" stroke-width="6"/>
      <path d="M230 44l50 12m-58 62 20-28m27 45 20-28" stroke="#fff" stroke-width="2.5"/>
    </g>
  </svg>`;
}

export function desk({next,vault,book,begin,leave,room,launch,movie,share,challenge}){
  let back,view='home',crew=2,filter=0;
  const key=k=>k?grade(k):'挑戦中';
  function show(id,goBack,label='‹ 戻る'){
    view=id;
    $('tsBody').replaceChildren();
    back=goBack;
    $('tsBack').textContent=label;
    $('tsBack').onclick=()=>back();
    $('tsHelp').onclick=help;
    message(book.warning||vault.warning);
    $('tsDesk').scrollTop=0;
  }
  function section(title,sub){
    const row=box(body,'tsIntro');
    put(row,'h2',title);
    if(sub)caption(row,sub);
    return row;
  }
  function newGame(kind,seed,count=1){
    const before=book.data.open;
    if(before&&before.kind===kind&&before.seed===seed&&before.count===count)return begin(before);
    const go=()=>begin({kind,count,seed});
    if(!before)return go();
    check('別のコースを始める',kinds[before.kind]+'の途中記録（'+before.log.length+'投）を終了します。保存済みの一投ベストと映像は残ります。','新しく始める',go);
  }
  function home(){
    book.read();vault.load();
    show('home',leave,'‹ 部屋選択');
    const hero=box(body,'tsHero');
    const intro=box(hero,'tsCopy');
    caption(intro,'LIGHT RINGS　／　30 CHALLENGES');
    put(intro,'h2','光の輪');
    put(intro,'p','白い点を2つの輪に通そう。');
    icon(hero);
    const open=book.data.open;
    const invite=next?.roomInvite(crewMode);
    const target=challenge();
    if(invite)button(body,'tsInvite','届いた招待で通信リレーに参加　›',room,'tsPlay tsWide');
    if(target){
      const {kind,seed,score:goal}=target;
      const name=kind==='ring'?gateName(seed-1):'三室ツアー';
      button(body,'tsLetter','挑戦状　'+name+(goal!=null?'　目標 '+goal+' pt':'')+'　›',()=>newGame(kind,seed),'tsPlay tsWide');
    }
    if(open){
      const id=route(open)[Math.floor(open.log.length/slots(open))];
      const line=kinds[open.kind]+'　'+gateName(id)+'　'+open.log.length+'投済み';
      const resume=button(body,'tsResume','途中から再開　›',()=>begin(open),'tsResume');
      caption(resume,line);
    }
    const grid=box(body,'tsGrid');
    const best=book.data.daily.find(d=>d.date===day(Date.now()));
    const free=box(grid,'tsCard');
    caption(free,'10 ROOMS　×　3 LEVELS');
    put(free,'h3','一室チャレンジ');
    const list=book.data.best.filter(Boolean);
    const count=book.data.best.filter((m,i)=>m&&score(i,m.move)===1000).length;
    put(free,'p','挑戦 '+list.length+' / 30　満点の一投 '+count+' 本');
    button(free,'tsPick','30問から選ぶ　›',pick,'tsGo tsWide');
    startOfDay(grid,'tsToday',[best?'ベスト '+best.score+' pt　再挑戦':'各室3投で挑む　›',()=>newGame('today',day(Date.now()))]);
    const local=box(grid,'tsCard');
    caption(local,'RELAY　／　同じ端末で交代');
    const top=box(local,'tsParty');
    put(top,'h3','交代リレー');
    const select=put(top,'select');select.id='tsPlayers';
    select.setAttribute('aria-label','1台で協力する人数');
    for(const i of [2,3,4]){
      const o=put(select,'option',i+'人');o.value=i;o.selected=crew===i;
    }
    select.onchange=()=>{crew=Number(select.value);};
    put(local,'p','各室1人1投。4項目の最高点を合算。');
    button(local,'tsLocal','三室に挑む　›',()=>newGame('pair',day(Date.now()),crew),'tsWide');
    if(next){
      const crewBox=box(grid,'tsCard');
      caption(crewBox,'ONLINE　／　2～4人・招待制');
      put(crewBox,'h3','通信リレー');
      put(crewBox,'p','1人1台。部屋で抽選した3室で協力。');
      button(crewBox,'tsOnline','協力室を開く　›',room,'tsWide');
    }
    const menu=box();
    button(menu,'tsVault','映像保管庫 '+vault.list.length+'/8',archive);
    button(menu,'tsRecord','コース記録',records);
  }
  function pick(){
    show('pick',home);
    section('一室チャレンジ','1問3投。表示は一投での最高点です。');
    const filters=box(body,'tsFilters');
    for(const [i,title] of ['すべて','未挑戦','満点まで'].entries()){
      const b=button(filters,'tsFilter'+i,title,()=>{filter=i;pick();});
      b.setAttribute('aria-pressed',String(i===filter));
    }
    const grid=box(body,'tsMatrix');
    for(let level=1;level<=10;level++){
      const row=box(grid,'tsLine');
      put(row,'span',digits(level)+' '+roomName(level));
      const list=box(row,'tsPicks');
      for(let j=0;j<3;j++){
        const id=(level-1)*3+j,item=book.data.best[id],value=item&&score(id,item.move);
        if(filter===1&&item||filter===2&&value===1000)continue;
        const b=button(list,'tsGate'+id,gateName(id).split('・')[1],()=>newGame('ring',id+1));
        b.dataset.grade=key(value);
        b.setAttribute('aria-label',gateName(id)+'　'+(item?value+'点':'未挑戦'));
        caption(b,item?value+' pt · '+key(value):'未挑戦');
      }
      if(!list.children.length)row.remove();
    }
    if(!grid.children.length)put(grid,'p','この条件の問題はありません。');
  }
  function archive(){
    vault.load();show('archive',home);
    section('映像保管庫','端末に8本まで保存できます。');
    if(!vault.list.length){
      put(body,'p','練習で投げたら「軌道を見る」→「映像室」→「保存」。光の輪では集計後の「映像室」から保存できます。');
      return;
    }
    const grid=box(body,'tsMatrix');
    vault.list.forEach((film,i)=>{
      const h=box(grid,'tsLine tsTake');
      const desc=box(h,'tsMeta');
      put(desc,'b',film.gate==null?roomName(film.level):gateName(film.gate));
      caption(desc,date(day(film.at))+'　'+(film.success?'成功':'最短 '+(film.closest.dist*100).toFixed(1)+' cm'));
      caption(desc,angle(film.heading).toFixed(1)+'°　強さ '+film.power.toFixed(1));
      button(h,'tsView'+i,'見る',()=>movie(film,film.gate,'archive'),'tsGo');
      button(h,'tsRemove'+i,'削除',()=>{
        check('この投球を削除しますか？','取り消せません。保存した映像だけを削除し、一投ベストは残します。','映像を削除',()=>{
          const note=vault.remove(film);
          archive();message(note);
        });
      });
    });
  }
  function records(){
    show('records',home);
    section('コース記録','1台で完走した最新12件');
    const {records,daily}=book.data;
    if(!records.length)put(body,'p','コースを最後まで遊ぶと、ここに各室の記録が残ります。');
    const list=box(body,'tsMatrix');
    records.forEach((run,i)=>{
      const fold=put(list,'details');
      const name=kinds[run.kind]+(run.count>1?' '+run.count+'人':'');
      put(fold,'summary',date(day(run.at))+'　'+name+'　'+total(run).score+' pt');
      summary(fold,run);
      const kind=run.kind==='today'&&day(Date.now())!==run.seed?'tour':run.kind;
      button(fold,'tsRepeat'+i,'同じ配置で挑戦',()=>newGame(kind,run.seed,run.count),'tsWide');
    });
    if(daily.length){
      section('日替わりのベスト','過去31件まで');
      const grid=box(body,'tsMatrix');
      for(const row of daily)put(grid,'span',date(row.date)+'　'+row.score+' pt');
    }
  }
  function wait(results=false){
    show('wait',room,'協力室');
    section(results?'協力結果':'通信リレー');
    put(body,'p',results?'協力室から結果を確認できます。':'協力室を開き、全員が準備を終えたらホストが開始します。');
    button(body,'tsGoRoom','協力室を開く',room,'tsPlay tsWide');
  }
  function card(match,opts){
    const {seat,run,mine,ended,last,n,slots:shots,list,round,gate,own,pending}=match;
    const {table,score:value}=match.summary;
    show('card',seat?room:home,seat?'協力室':'‹ コース選択');
    const header=box(body,'tsCardHead');
    const desc=box(header,'tsMeta');
    caption(desc,kinds[run.kind]+(seat?'　あなた '+(seat.index+1)+'P':run.count>1?'　'+run.count+'人':''));
    put(desc,'h2',ended?'コース完走':pending?'通信中':'第'+(round+1)+'室　'+gate.name);
    const result=box(header,'tsPoints');
    result.setAttribute('aria-label','合計 '+value+' pt');
    let previous=value;
    if(last&&!pending)previous=total({...run,log:run.log.slice(0,-1)}).score;
    if(value>previous)caption(result,'＋'+(value-previous));
    const strong=put(result,'strong',String(value));strong.id='tsTotal';
    if(match.drawn!==run.log.length&&!match.backlog)raise(strong,previous,value);
    match.drawn=run.log.length;
    put(result,'span',' / '+list.length*1000+' pt');
    if(match.note)put(body,'p',match.note,'tsInfo');
    const columns=box(body,'tsColumns');
    const first=box(columns,'tsFirst');
    const report=box(columns,'tsReport');
    if(last){
      const {index,move:m}=last;
      const i=Math.floor(m.n/shots),which=list[i],id=gateName(which);
      const row=table[i];
      caption(report,id+'　'+(run.count>1?(index+1)+'P ':m.n%shots+1+'投目　')+'の結果');
      put(report,'h3','この一投 '+score(which,m)+' pt');
      put(report,'p',moveLabel(m));
      put(report,'p',advice(which,m),'tsHint');
      const h=box(report,'tsBars'),names=['第1環','第2環','最接近','安定'];
      const recent=row.rows.at(-1).gained;
      const labels=[offset(m.ax,m.ay),offset(m.bx,m.by),(m.d/10).toFixed(1)+' cm',['外れ','落下','成功'][m.h]];
      for(let k=0;k<4;k++){
        const metric=box(h,'tsMetric');
        put(metric,'b',names[k]);
        put(metric,'span',labels[k]);
        const gauge=put(metric,'meter');
        gauge.max=k===3?400:200;gauge.value=recent[k];
        gauge.setAttribute('aria-label',names[k]);
        put(metric,'strong',String(recent[k]));
      }
      caption(report,'輪は中心からのずれ（cm）　最接近はフックと軸の距離');
      const team=box(report,'tsOwners');
      put(team,'b','第'+(i+1)+'室の項目別ベスト　'+sum(row.scores)+' pt');
      const four=box(team,'tsFour');
      row.scores.forEach((v,k)=>{
        const cell=box(four,'tsMetricBest');
        caption(cell,names[k]);
        put(cell,'strong',String(v));
        if(run.count>1)caption(cell,row.owners[k]!=null?row.owners[k]+1+'P':'—');
      });
    }else{
      caption(report,'HOW TO PLAY');put(report,'h3','白い点を輪の中へ');
      put(report,'p','ハンガー中央を第1環と第2環に通してラックへ。掛けたまま安定させよう。');
      put(report,'p','2つの輪が各200点、最接近200点、安定400点。各室の項目別最高点を合算します。');
    }
    if(ended){
      const ratio=value/list.length;
      award(first,grade(Math.floor(ratio)));
      caption(first,(list.length>1?'各室の平均 '+Math.floor(ratio)+' pt　':'')+
        (ratio<400?'銅まであと '+(400*list.length-value)+' pt':ratio<740?'銀まであと '+(740*list.length-value)+' pt':
        ratio<1000?'金まであと '+(1000*list.length-value)+' pt':'すべての項目で満点！'));
      summary(first,run);
      const goal=challenge();
      if(goal?.score!=null&&goal.seed===run.seed&&goal.kind===run.kind)
        put(first,'p',value>=goal.score?'挑戦状の目標を達成！':'目標まであと '+(goal.score-value)+' pt');
      if(seat)button(first,'tsResults','協力室で結果を見る',room,'tsPlay tsWide');
      else{
        const kind=run.kind==='today'&&day(Date.now())!==run.seed?'tour':run.kind;
        button(first,'tsAgain','同じコースをもう一度',()=>newGame(kind,run.seed,run.count),'tsPlay tsWide');
        if(run.kind==='ring'&&run.seed<30)button(first,'tsAnother','次の問題に挑む',()=>newGame('ring',run.seed+1),'tsWide');
        if(next&&run.count===1)button(first,'tsChallenge','この配置で挑戦状を作る',()=>share(run,value),'tsWide');
      }
    }else if(own){
      const launchNo='第'+(n%shots+1)+'投';
      button(first,'tsNext',(match.recent?'続けて':'この部屋で')+launchNo+'へ　›',()=>launch(),'tsPlay tsWide');
      if(opts.choices.length){
        const selection=put(first,'select');selection.id='tsSource';
        selection.setAttribute('aria-label','一投の設定を復元');
        opts.choices.forEach(([title,m],i)=>{
          const o=put(selection,'option',title+' '+moveLabel(m));o.value=i;
        });
        button(first,'tsRecall','この設定を読み込んで調整',()=>launch(opts.choices[Number(selection.value)][1]),'tsWide');
      }
      if(opts.ghost){
        const item=put(first,'label',null,'tsCheck');
        const input=put(item,'input');input.type='checkbox';input.id='tsGuide';input.checked=opts.useGhost;
        input.onchange=()=>opts.guide(input.checked);
        put(item,'span','前の自分の軌道を重ねる');
      }
      if(gate.level===8)put(first,'p','ラックは投げた瞬間から動きます。');
      if(gate.level===9)put(first,'p','三連の最初の1台だけで判定します。');
    }else if(!last)put(first,'p','協力室では定型文を送れます。');
    if(mine){
      const clips=Array.from(match.footage.entries()).reverse();
      let selected=mine;
      if(clips.length>1){
        const pre=put(first,'select');pre.id='tsShots';pre.setAttribute('aria-label','映像室で見る一投を選択');
        clips.forEach(([n],idx)=>{
          const id=list[Math.floor(n/shots)];
          const m=run.log.find(row=>row.move.n===n).move;
          const option=put(pre,'option',(idx===0?'直前　':'')+'第'+(Math.floor(n/shots)+1)+'室 '+(n%shots+1)+'投目　'+score(id,m)+' pt');
          option.value=idx;
        });
        pre.onchange=()=>{
          const [n,film]=clips[Number(pre.value)];
          selected={film,id:list[Math.floor(n/shots)]};
        };
      }
      button(first,'tsFilm','映像室で自分の一投を見る',()=>movie(selected.film,selected.id,'card'),'tsGo tsWide');
    }
    if(!ended)summary(first,run);
    if(!ended&&!seat)caption(first,'投球ごとに途中保存。コース選択から再開できます。');
    if(opts.note)message(opts.note);
  }
  function returnTo(id){
    if(id==='archive')archive();
    else if(id==='pick')pick();
    else home();
  }
  return {home,archive,wait,card,returnTo,back:()=>back(),get view(){return view;},newGame};
}
