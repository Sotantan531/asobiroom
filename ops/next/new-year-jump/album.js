import {measure,advise,total,ranking,poseAt,festival,jst,contestMonth,monthly} from './solstice.js';
import {notes,sum,badges,write} from './journal.js';

const lessons=['一度成功','3回連続成功','みんなで成功','時報で成功','各季節で成功','三跳で2,400 pt','全12会場で成功','36星を集める','誤差1 ms以内'];
const offset=({delta,ms})=>delta===null?'見送り':Math.abs(delta)<.05?'頂点一致':Math.abs(delta).toFixed(1)+' ms '+(delta<0?'早い':'遅い');
const labels={tour:'十二夜めぐり',cup:'月間三跳',local:'同時ジャンプ',real:'時報ジャンプ',bell:'通信ジャンプ',learn:'頂点の稽古',invite:'挑戦状'};
export function recorder(api){
  const {add,button,panel,row,view,scene,clock,start,league,back,clear,net}=api;
  let handle=0;
  function stop(){clock.cancelAnimationFrame(handle);handle=0;}
  function replay(month,taps,close,note){
    clear('replay');
    const controls=add(view,'div','','ft-scrub');
    const title=add(controls,'div','','ft-heading');
    add(title,'span',note||festival[month]+'  /  スロー再生');
    const time=add(title,'strong');
    const bar=add(controls,'input');
    const times=taps.filter(x=>x!==null);
    let pos=Math.min(-700,...times.map(t=>t-110)),begin=pos,end=Math.max(700,...times.map(t=>t+910)),run=false,last;
    let speed=Math.max(.25,(end-begin)/6800);
    Object.assign(bar,{type:'range',min:begin,max:end,step:1});
    bar.setAttribute('aria-label','目標時刻からの時間');
    const commands=row(controls);
    const play=button(commands,'一時停止',()=>{if(run)pause();else resume();});
    button(commands,'0秒へ',()=>{pause();pos=0;draw(true);});
    const angle=button(commands,'横から',()=>{
      const side=angle.textContent==='横から';
      scene.angle=side?.68:0;
      angle.textContent=side?'正面へ':'横から';draw(true);
    });
    const canvas=document.querySelector('#view');
    if(window.MediaRecorder&&canvas.captureStream){
      button(commands,'動画',()=>net.highlight({label:'夜祭の一瞬',canvas,duration:5600,start(){
        speed=(end-begin)/5000;pause();pos=begin;resume();
      },end(){if(controls.isConnected){pause();pos=0;draw(true);}}}));
    }
    button(commands,'戻る',close);
    function draw(force=false){
      bar.value=pos;time.textContent=(pos/1000).toFixed(3)+' 秒';
      scene.draw(clock.performance.now(),taps.map(tap=>poseAt(pos,tap)),false,0,force);
    }
    function frame(){
      const now=clock.performance.now();
      pos=Math.min(end,pos+(now-last)*speed);last=now;
      draw();if(pos===end)pause();else handle=clock.requestAnimationFrame(frame);
    }
    function resume(){
      play.textContent='停止';run=true;
      if(pos>=end)pos=begin;
      last=clock.performance.now();
      handle=clock.requestAnimationFrame(frame);
    }
    function pause(){stop();run=false;play.textContent='再生';}
    bar.oninput=()=>{pause();pos=Number(bar.value);draw(true);};
    scene.preview(month,taps,pos,'replay');resume();
  }
  function book(){
    const d=notes.read();
    const card=panel('book','四季の夜祭　/　この端末','記念帳　'+sum(d)+' 星',
      '挑戦 '+d.runs+' 回　・　連続成功 '+d.streak+' 回');
    if(d.recent)button(card,'前回をスロー再生',()=>replay(d.recent.month,d.recent.taps,book),'ft-primary');
    if(d.last.length){
      add(card,'p',advise(d.last));
      const chart=add(card,'div','','ft-timeline');
      for(const tap of d.last){
        const m=measure(tap),span=add(chart,'span');
        span.setAttribute('aria-label',offset(m));span.title=offset(m);
        if(m.delta===null)span.className='pass';
        else{
          span.style.setProperty('--mark',Math.max(-100,Math.min(100,m.delta/3)));
          span.className=m.ok?'hit':'miss';
        }
      }
      add(card,'small','上が遅め、下が早め。中央は頂点。直近28跳まで。');
    }
    const list=add(card,'dl','','ft-badges');
    badges.forEach((name,i)=>{
      const b=add(list,'div');
      add(b,'dt',name);const date=d.items[i];
      if(date)b.classList.add('earned');
      add(b,'dd',date?jst(date).slice(0,10):lessons[i]);
    });
    const open=d.months.map((m,i)=>m&&i).filter(x=>typeof x==='number');
    if(open.length){
      add(card,'p','各会場で一番近かった一跳');
      const buttons=row(card,'ft-menu');
      for(const i of open){
        const rec=d.months[i];
        button(buttons,(i+1)+'月　'+measure(rec.tap).ms+' ms',()=>replay(i,[rec.tap],book));
      }
    }
    scene.preview(open.at(-1)??11);
  }
  function results(r){
    const {kind,taps,month,own=0,series}=r;
    const tap=taps[own],m=measure(tap);
    const saved=notes.read();
    const cup=kind==='cup',Multi=taps.length>1,final=series?.taps.length===3;
    const score=cup?total(series.taps):m.value;
    const title=cup?'合計 '+score+' pt':Multi?taps.every(x=>measure(x).ok)?'みんなで空中！':'同時ジャンプ':
      m.ok?m.ms===0?'ぴったり頂点！':m.stars===3?'流れ星の一跳':'夜空に浮いた！':'地面にいました';
    const card=panel('score',labels[kind]+'　/　'+festival[month],title);
    if(!r.committed){
      r.committed=true;
      r.earlier=saved.months[month]?.tap??null;
      r.recent=saved.last;
      r.outcome=write(r);
      if(!['invite','learn'].includes(kind)&&(!cup||final)){
        net.finish({mode:cup?'midnights':kind==='tour'?'month-'+(month+1):kind,
          label:labels[kind]+'・'+(month+1)+'月',score,unit:'pt',id:r.id,
          won:cup?series.taps.every(x=>measure(x).ok):m.ok,highlight:!Multi&&m.stars===3});
      }
    }
    if(Multi){
      const ol=add(card,'ol','','ft-scores');
      ranking(taps).forEach(x=>{
        const name=(x.index+1)+'P'+(kind==='bell'&&own===x.index?'・あなた':'');
        const li=add(ol,'li',x.rank+'位　'+name);
        add(li,'strong',r.players?.[x.index]?.out?'退出':offset(x)+'　'+x.value+' pt');
      });
      add(card,'p','全員が空中にいた時間　'+Math.round(Math.max(0,Math.min(...taps)+600-Math.max(...taps))*(taps.every(x=>x!==null)?1:0))+' ms','ft-note');
    }else{
      const stat=add(card,'div','','ft-stat');
      add(stat,'strong',offset(m));add(stat,'b',m.value+' pt');
      if(kind==='tour')add(card,'p','★'.repeat(m.stars)+'☆'.repeat(3-m.stars)+'　'+(r.earlier!==null?
        '前のベスト '+measure(r.earlier).ms+' ms'+(m.ok&&m.ms<measure(r.earlier).ms?'　更新！':''):'150 ms で2星、50 ms で3星'),'ft-stars');
      if(cup)add(card,'p',series.taps.map((t,i)=>(i+1)+'跳 '+measure(t).value+' pt').join('　'));
      if(kind==='invite')add(card,'p','挑戦者 '+r.opponent+' pt　'+(score===r.opponent?'引き分け':score>r.opponent?'勝利':'あと'+(r.opponent-score)+' pt'));
      if(kind==='real')add(card,'p',jst(r.target).replace('T',' ')+' JST　端末時計');
      add(card,'p',advise(kind==='learn'||kind==='invite'?[tap]:[...r.recent,tap]),'ft-note');
    }
    const awards=add(card,'p','','ft-stars');
    r.outcome.then(list=>{awards.textContent=notes.problem||list.join(' / ');});
    const cmds=row(card);
    if(cup&&!final){
      button(cmds,'第'+(series.taps.length+1)+'跳へ',()=>start({...monthly(series.month)[series.taps.length],kind:'cup',series}),'ft-primary');
    }else if(cup){
      if(series.month===contestMonth(Date.now()))button(cmds,'順位・任意登録',()=>league(series),'ft-primary');
      else add(card,'p','対象月が終わったため送信できません。');
    }else if(kind==='bell'){
      button(cmds,'対戦室へ',api.rooms,'ft-primary');
    }else if(kind==='real')button(cmds,'次の時報',()=>back(r),'ft-primary');
    else button(cmds,'もう一度',()=>start({kind,seed:r.seed,month,cut:r.cut,length:r.length,count:r.count,opponent:r.opponent}),'ft-primary');
    button(cmds,cup?'三跳へ':kind==='tour'?'夜を選ぶ':kind==='learn'?'練習へ':kind==='bell'?'夜祭へ':'選び直す',()=>back(r));
    const tools=row(card,'ft-menu');
    const show=()=>results(r);
    if(taps.some(x=>x!==null))button(tools,'スロー再生',()=>replay(month,taps,show));
    if(r.earlier!==null&&!Multi&&kind==='tour')button(tools,'前のベストと',()=>replay(month,[tap,r.earlier],show,'左　今回　/　右　前のベスト'));
    if(['local','tour'].includes(kind))button(tools,'挑戦状',()=>net.share({mode:'night',label:festival[month],score:Math.max(...taps.map(x=>measure(x).value)),
      unit:'pt',seed:r.seed,params:{month,length:r.length,cut:r.cut}}));
    if(kind==='learn'){
      const link=add(tools,'a','攻略へ戻る','ft-guide');
      link.href='/dev/platform/features/guides/new-year-jump/index.html';
    }
    const parent=add(card,'div','','ft-share');
    scene.preview(month,taps,0,'score');
    if(kind!=='learn')window.asobiShare?.mount(parent,'new-year-jump',
      [labels[kind],festival[month],Multi?'最高 '+Math.max(...taps.map(t=>measure(t).value))+' pt':score+' pt　'+offset(m)],
      {imageOnly:true,best:r.earlier===null?'':measure(r.earlier).ms+' ms'});
  }
  return {stop,book,results};
}
