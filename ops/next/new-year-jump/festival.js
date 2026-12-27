import {festival,measure,cuts,jst,contestMonth,schedule,monthly,total,targetDate} from './solstice.js';
import {notes,freshCup,sum} from './journal.js';
import {hall} from './theatre.js';
import {randomSeed} from '../core/vault.js';
import {liveGame} from './play.js';
import {recorder} from './album.js';

function add(parent,tag,label='',cls=''){
  const n=document.createElement(tag);
  if(cls)n.className=cls;
  if(label)n.textContent=label;
  parent.append(n);return n;
}
function button(parent,label,click,cls=''){
  const b=add(parent,'button',label,cls);b.type='button';b.onclick=click;return b;
}
export function festivalApp(deps){
  const {root,reduce:soft,playClock:clock,audio}=deps;
  const net=window.AsobiNext;
  const scene=hall(deps);
  const view=add(root,'div','','ft-view');
  const row=(parent,cls='')=>add(parent,'div','','ft-row '+cls);
  let selected=contestMonth(Date.now())%100-1,autoLink=true;
  let exitHook=null,during=null,remote=null;
  const api={add,button,clock,view,scene,audio,soft,done,back,row,panel,clear,home,start,league,practice,net,rooms};
  const live=liveGame(api);
  const album=recorder(api);
  const panelSize=new ResizeObserver(()=>{if(!root.hidden)scene.resize();});
  function clear(tag){
    panelSize.disconnect();
    exitHook?.();exitHook=null;live.release();audio.stop();album.stop();during=null;
    view.replaceChildren();root.dataset.view=tag;view.scrollTop=0;
  }
  function panel(tag,kicker,title,desc=''){
    clear(tag);
    const card=add(view,'div','','ft-panel');
    panelSize.observe(card);
    const heading=add(card,'div','','ft-heading');
    add(heading,'span',kicker);
    button(heading,tag==='entry'?'通常版へ':'夜祭へ',tag==='entry'?leave:home,'ft-link');
    const h=add(card,'h2',title);
    h.tabIndex=-1;h.focus({preventScroll:true});
    if(desc)add(card,'p',desc);
    return card;
  }
  function open(kind,caption,fn,card,aside){
    const b=button(card,caption,fn,'ft-'+kind);
    if(aside)add(b,'small',aside);
    return b;
  }
  function leave(){
    if(net.roomActive())return rooms();
    net.closeRoom();clear('closed');scene.dispose();deps.leave();
  }
  function back(r){
    const kind=r?.kind;
    if(kind==='bell'||net.roomActive())return rooms();
    if(kind==='cup')cup();
    else if(kind==='tour')calendar();
    else if(kind==='local')local();
    else if(kind==='real')realtime();
    else if(kind==='learn')practice();
    else home();
  }
  function home(){
    if(net.roomActive())return rooms();
    const d=notes.read();
    const card=panel('entry','NEW YEAR JUMP　/　夜の部','四季の夜祭',
      '時計が消えたら心の中で数えよう。0秒の少し前に跳んで、空中でその瞬間を迎えよう！');
    const b=open('primary','十二夜めぐり',calendar,card,selected+1+'月　'+festival[selected]+'　›');
    b.dataset.action='tour';
    const grid=row(card,'ft-menu');
    open('choice','月間三跳',cup,grid,'同じ3会場で勝負');
    open('choice','時報と跳ぶ',realtime,grid,'今の時刻に合わせる');
    open('choice','1台でみんなと',local,grid,'2〜4人・同時押し');
    open('choice','通信で一緒に',rooms,grid,'2〜4人・招待制');
    const links=row(card,'foot');
    button(links,'頂点の練習',practice);
    button(links,'記念帳　'+sum(d)+' / 36',album.book);
    if(notes.problem)add(card,'p',notes.problem,'ft-note');
    scene.preview(selected);
  }
  function calendar(){
    const d=notes.read();
    const card=panel('tour','十二夜めぐり　/　'+sum(d)+' 星','夜を選ぶ');
    const all=add(card,'div','','ft-months');
    const detail=add(card,'p','','ft-note');
    const boxes=[];
    const enter=button(card,'',()=>start({kind:'tour',month:selected,seed:randomSeed(),cut:cuts[selected]}),'ft-primary');
    function choose(i){
      selected=i;
      boxes.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      detail.textContent='時計は残り'+(cuts[i]/1000).toFixed(1)+'秒で消灯。'+(d.months[i]?'最小誤差 '+measure(d.months[i].tap).ms+' ms':'空中で1星、誤差150 ms以内で2星、50 ms以内で3星。');
      enter.textContent=(i+1)+'月　'+festival[i]+'へ';
      scene.preview(i);
    }
    festival.forEach((name,i)=>{
      const b=button(all,(i+1)+'月',()=>choose(i));
      const earned=d.months[i]?measure(d.months[i].tap).stars:0;
      b.setAttribute('aria-label',(i+1)+'月 '+name+' '+earned+' 星');
      add(b,'small','★'.repeat(earned)+'☆'.repeat(3-earned));boxes.push(b);
    });
    choose(selected);
  }
  function practice(){
    const card=panel('learn','稽古　/　記録なし','頂点を重ねよう',
      '空中にいるのは0.600秒。時計を見ながら練習するときは、目盛りが赤い印に届く残り0.300秒で踏み切ろう。');
    button(card,'時計を見ながら跳ぶ',()=>start({kind:'learn',length:4600,cut:0,month:selected}),'ft-primary');
    button(card,'残り1秒で消灯',()=>start({kind:'learn',length:6400,cut:1000,month:selected}));
    const link=add(card,'a','攻略ガイドへ','ft-guide');
    link.href='/dev/platform/features/guides/new-year-jump/index.html';
    scene.preview(selected);
  }
  function invite(info){
    const attr=info.params;
    if(!Number.isInteger(attr.month)||attr.month<0||attr.month>11||!Number.isInteger(attr.cut)||attr.cut<1000||
      attr.cut>6200||!Number.isInteger(attr.length)||attr.length<7000||attr.length>12000||info.score<0||info.score>1000)return home();
    const card=panel('invite','挑戦状　/　記録なし',festival[attr.month],
      '挑戦者の記録は '+info.score+' pt。残り'+(attr.cut/1000).toFixed(2)+'秒で時計が消えます。');
    button(card,'同じ条件で跳ぶ',()=>start({month:attr.month,cut:attr.cut,length:attr.length,
      kind:'invite',opponent:info.score,seed:info.seed}),'ft-primary');
    scene.preview(attr.month);
  }
  function local(){
    const card=panel('local','同時ジャンプ　/　1台','一緒に跳ぼう',
      '横並びのボタンを1人1つずつ。PCは左から A・S・K・L キー。4人で遊ぶときは4点同時入力に対応した画面やキーボードを使ってください。');
    let count=2;
    const opts=row(card);
    for(const n of [2,3,4]){
      const b=button(opts,n+'人',()=>{
        count=n;
        for(const el of opts.children)el.setAttribute('aria-pressed',String(el===b));
        scene.preview(selected,Array(count).fill(-300));
      });
      b.setAttribute('aria-pressed',String(n===count));
    }
    button(card,'一斉にスタート',()=>start({kind:'local',month:selected,count,cut:2600}),'ft-primary');
    add(card,'p','全員が空中にいると記念印「輪になって」。同時に個人順位も決まります。','ft-note');
    scene.preview(selected,Array(count).fill(-300));
  }
  function realtime(){
    const card=panel('real','日本時間　/　端末時計','時報でジャンプ',
      '端末の時計で、年越しや分の変わり目をお祝い。残り10秒から始まります。実際の時刻とは端末の設定や処理の分だけずれることがあります。');
    const options=row(card,'ft-menu');
    for(const [key,label] of [['minute','次の分'],['hour','次の時報'],['day','明日の0時'],['year','次の元日']]){
      const now=Date.now(),target=targetDate(now,key);
      const cmd=open('choice',label,()=>{
        const boundary=targetDate(Date.now(),key);
        if(boundary!==target)return realtime();
        if(boundary-Date.now()<1800){msg.textContent='境目まであとわずかです。時刻が変わったら選び直してください。';return;}
        start({kind:'real',target:boundary,length:10000,cut:0,month:contestMonth(boundary)%100-1});
      },options,key==='year'?jst(target).slice(0,4)+'年':jst(target).slice(5,16).replace('T',' '));
      cmd.dataset.boundary=key;
    }
    const msg=add(card,'p','この画面は自動で時刻を更新します。待機中は画面を開いたままにしてください。','ft-note');
    const alarm=setTimeout(realtime,targetDate(Date.now(),'minute')-Date.now()+100);
    exitHook=()=>clearTimeout(alarm);
    scene.preview(selected);
  }
  function league(series){
    const proof=series?.month===contestMonth(Date.now())&&series?.taps?.length===3?series:null;
    net.league({mode:'midnights',label:'夜祭の月間三跳',unit:'pt',score:proof?total(proof.taps):undefined,proof,
      proofLabel:'3回の踏み切り時刻と対象月を得点の照合に使います。入力した時刻は保存しません。'});
  }
  function cup(){
    let {series,best}=notes.read();
    if(series?.month!==contestMonth(Date.now()))series=null;
    const target=series||freshCup();
    const slots=monthly(target.month);
    const card=panel('cup','日本時間　/　月間三跳','3つの夜を越えて',
      '1跳1,000点。頂点のずれ1 msにつき3点を引き、端数は四捨五入します。地面にいると0点。送信は最後に選べます。');
    const list=add(card,'ol','','ft-scores');
    slots.forEach(({month,cut},i)=>{
      const li=add(list,'li',festival[month]);
      add(li,'strong',i<target.taps.length?measure(target.taps[i]).value+' pt':'消灯 '+(cut/1000).toFixed(1)+' 秒前');
    });
    button(card,'第'+(target.taps.length+1)+'跳を始める',()=>start({...slots[target.taps.length],kind:'cup',series:target}),'ft-primary');
    button(card,best?.month===target.month?'今月のベスト '+total(best.taps)+' pt・順位':'月間ランキング',()=>league(best));
    scene.preview(slots[target.taps.length].month);
  }
  function start(info){
    if(net.roomActive()&&info.kind!=='bell')return rooms();
    const seed=info.seed||randomSeed();
    const data={...schedule(seed),seed,...info};
    data.caption=(info.kind==='cup'?'第'+(info.series.taps.length+1)+'跳　':'')+festival[data.month];
    clear('play');live.start(data);
  }
  function rooms(){
    net.room({mode:'bell',label:'夜祭の同時ジャンプ',unit:'pt',maxPlayers:4,concert:true,
      top:'calc(var(--asobi-bar,48px) + 4px)',
      onSync({skew}){live.sync(skew);},
      onStart(opts){
        remote={...opts,seat:opts.index,kind:'bell'};
        start(remote);
      },
      onResults(msg){
        const previous=live.finish();
        if(!msg.leaps||!remote||msg.turn!==remote.turn||!previous)return;
        const match={...previous,taps:msg.leaps,own:msg.index,players:msg.players};
        remote=null;
        done(match);
      },
      onLeave(){remote=null;if(!root.hidden&&(live.kind()==='bell'||during?.kind==='bell'))home();}
    });
  }
  function done(r){
    if(r.kind==='cup')r.series={month:r.series.month,taps:[...r.series.taps,r.taps[0]]};
    album.results(r);
    during=r;
  }
  document.addEventListener('keydown',e=>{
    if(root.hidden||document.querySelector('dialog[open]')||window.AsobiRoom?.clock.paused)return;
    if(live.active())live.keyboard(e);
    else if(e.key==='Escape')root.dataset.view==='entry'?leave():home();
  });
  return {
    enter(){
      if(autoLink){
        autoLink=false;
        if(location.hash==='#study-apex')return practice();
        const c=net.challenge('night');
        if(c)return invite(c);
        home();
        if(net.roomInvite('bell'))rooms();
      }else home();
    },
    resize:scene.resize,
    playing:()=>live.active()||root.dataset.view==='replay',
    realtime:()=>['real','bell'].includes(live.kind())||net.roomActive()
  };
}
