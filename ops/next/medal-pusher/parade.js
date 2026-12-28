import {$,item,put,reveal,clock} from '../../labs/arcade/hall.js';
import {Seat} from './store.js';
import {int,signals,section,delay,span,rate,cup,crew,month,limit,finish,acts,launch,beamScore,verify,validate} from './signals.js';

const next=window.AsobiNext;
const axis=['左','中央','右'];
const deg=a=>(a>0?'+':'')+a+'°';
const sides=['L','R'];
const live=(id,text)=>{if($(id).textContent!==String(text))put(id,text)};
const attr=(node,key,value)=>{if(node.dataset[key]!==value)node.dataset[key]=value};
export const unit='点',goal=2600,label='ナイトパレード';
export const proofLabel='射出時刻・角度、指定穴の通過、回収数を送信し、得点を照合します。物理判定と回収は自己申告です。';
export function parade({state,reset,enter,park,audio,pad,fx,angles,resize,received,finishDay}){
  let run=null,first=true,waiting=false,lastCue=0;
  const inviteMode=next?.roomInvite?.(crew)?crew:next?.roomInvite?.(cup)?cup:null;
  const d=next?.challenge?.(cup);
  const card=d?.params?.v===1&&Object.keys(d.params).length===1&&int(d.score,0,limit)&&
    d.unit===unit&&d.better==='high'&&int(d.seed,1,2147483647)?d:null;
  function schedule(seed,board=$('lineup')){
    const rows=signals(seed).slice(0,acts),cols=[];
    for(const [key,name,val]of [
      ['no','区間',(_,i)=>String(i+1)],
      ['left','左',r=>deg(r.light[0])],
      ['right','右',r=>deg(r.light[1])],
      ['hole','穴',r=>axis[r.lane]]
    ]){
      cols.push(item('span',name));
      for(const [j,row]of rows.entries()){
        const v=item('span',val(row,j));v.dataset.line=key;cols.push(v);
      }
    }
    board.replaceChildren(...cols);
  }
  function ready(){
    if(first){
      first=false;
      if(card||inviteMode||location.hash==='#night')open();
      if(location.hash==='#park')$('parkGate').click();
    }
  }
  function open(){
    park.refresh();enter('parade');resize();
    const m=month(),best=park.season;
    put('monthName',Math.floor(m/100)+'年'+m%100+'月の台'+(best?'　最高 '+best.score+unit:''));
    put('planInfo','今月の目標。誤差3°以内で160点。左右とも160点なら120点と予備の1枚を追加。6秒の落下時間も指定穴と回収で加点。');
    put('quoted',inviteMode?'招待が届いています。'+(inviteMode===crew?'協力戦':'個人戦')+'から参加できます。':
      card?'挑戦状は記念メダル・月間記録の対象外です。':'');
    schedule(m);trial(false);
    $('ticketPlan')?.remove();
    if(card&&card.seed!==m){
      const ticket=item('details'),board=item('div');
      ticket.id='ticketPlan';board.className='scoreboard';
      ticket.append(item('summary','挑戦状の目標は今月と異なります'),board);
      schedule(card.seed,board);ticket.open=true;
      $('planInfo').after(ticket);
    }
    $('lastSeason').onclick=()=>{
      const result=park.season;
      if(!result||m!==month()){open();return}
      next.league({mode:cup,label,unit,limit,score:result.score,proof:result.proof,proofLabel});
    };
    if(card)put('challengeNight','挑戦状　'+card.score+unit+'に挑む');
    $('teamRoom').toggleAttribute('data-invited',inviteMode===crew);
    $('soloRoom').toggleAttribute('data-invited',inviteMode===cup);
    $('parade').scrollTop=0;
    const focus=inviteMode===crew?'teamRoom':inviteMode===cup?'soloRoom':card?'challengeNight':'startNight';
    $(focus).focus({preventScroll:true});
    if(card||inviteMode)$(focus).scrollIntoView({block:'nearest'});
  }
  function trial(locked){
    waiting=locked;
    reveal('daytime',!locked);reveal('startNight',!locked);
    reveal('lastSeason',!!(!locked&&park.season&&next?.league));
    reveal('challengeNight',!locked&&!!card);
    reveal('party',!locked&&!!next?.room);
  }
  function setup(enabled){
    $('game').toggleAttribute('data-night',enabled);
    $('game').toggleAttribute('data-multiplayer',!!run?.online);
    put('counterScore',enabled?'得点':'回収');put('counterSupply',enabled?'残り':'手持ち');
    put('counterBalls',enabled?'秒':'ボール');
    put('showLabel',enabled?'中断':'成績');
    reveal('refill',!enabled);reveal('finish',!run?.online);$('finish').disabled=false;
    reveal('checkpoint',enabled);reveal('starter',false);reveal('notice',false);
    for(const [i,s]of sides.entries()){
      const rail=$('rail'+s);
      rail.querySelector('.normalRail').hidden=enabled;
      rail.querySelector('.arc i').hidden=!enabled;
      reveal('target'+s,enabled);
      delete rail.dataset.aim;delete rail.dataset.earned;
      rail.removeAttribute('data-done');
      const b=$('drop'+s);
      b.querySelector('b').textContent=(i?'右':'左')+'から投入';
      b.disabled=false;$('aim'+s).disabled=false;$('aim'+s).removeAttribute('aria-description');
    }
  }
  function start(kind,seed,seat,mode=cup){
    const online=!!seat,book=online?new Seat(mode,seat):null;
    if(book?.invalid&&seat.resumed){
      trial(true);
      put('quoted','前の台の記録を読み取れません。保存データを残しました。部屋のボタンから退出できます。');
      return;
    }
    const rebuild=book?.rebuild;
    const spec={mode,seed,...(rebuild?{rebuild}:{})};
    run={kind,online,mode,seed,seat,book,spec,plan:signals(seed),posted:false,target:kind==='challenge'?card?.score:undefined,
      restoring:!!rebuild?.proof.t,warm:true,notice:0};
    lastCue=0;setup(true);
    reset('play',spec);
    if(rebuild)pad.restore(rebuild.angles);
  }
  function resetDay(){
    run=null;trial(false);setup(false);
  }
  $('paradeGate').onclick=open;
  $('daytime').onclick=()=>{
    if(waiting)return;
    enter('menu');resize();$('paradeGate').focus({preventScroll:true});
  };
  $('startNight').onclick=()=>{
    if(!waiting&&state()==='parade')start('month',month());
  };
  $('challengeNight').onclick=()=>{
    if(card&&!waiting&&state()==='parade')start('challenge',card.seed);
  };
  function retry(){
    if(!run||run.online)return;
    if(run.kind==='challenge'&&card)start('challenge',card.seed);
    else start('month',month());
  }
  function completedSeat(mode,seat){
    const book=new Seat(mode,seat);
    const proof=book.rebuild?.proof;
    const score=seat.confirmed;
    if(!proof||!verify(mode,seat.seed,proof,score))return false;
    // The server already knows the score. Rebuild the result from this
    // tab's verified inputs. Don't replay physics or post a second time.
    const lit=validate(mode,seat.seed,proof).beams;
    run={kind:'room',online:true,mode,seed:seat.seed,seat,book,posted:true,completed:true,
      restoring:false,warm:false,notice:0};
    setup(true);reveal('lookBack',false);reveal('print',false);
    finishDay(run,{proof,score,lit});
    enter('results');$('results').scrollTop=0;
    return true;
  }
  function match(mode){
    if(waiting||state()!=='parade')return;
    next.room({
      mode,label:mode===crew?'協力':'個人',unit,maxPlayers:4,cooperative:mode===crew,
      mount:()=>$(state()==='play'?'inRoom':state()==='results'?'atRoom':'nightRoom'),
      onStart(seat){
        if(seat.confirmed!=null){
          if(completedSeat(mode,seat))return;
          trial(true);
          put('quoted','送信済み　'+seat.confirmed+unit+'。ほかの参加者を待っています。');
          return;
        }
        start('room',seat.seed,seat,mode);
      },
      onState(msg){
        if(run?.online&&msg.status==='play'){
          run.arrived=msg.players.filter(p=>p.score!=null).length;
          if(run.completed)received(run);
        }
      },
      onResults(msg){
        const mine=msg.players.find(p=>p.index===msg.index);
        if(!run?.online&&mine?.score!=null)
          completedSeat(mode,{seed:msg.seed,index:msg.index,count:msg.players.length,turn:msg.turn,confirmed:mine.score});
        if(!run?.online){
          trial(true);put('quoted','終了した試合です。部屋から結果を確認し、再戦または退出できます。');
          return;
        }
        run.ranks=msg.ranks;
        received(run);
      },
      onLeave(){
        trial(false);
        if(run?.online){
          const leave=!run.completed;
          run.left=true;
          if(leave)reset('menu');
          else{
            reveal('quit',true);
            if(!run.ranks)put('arrival','部屋から退出しました。');
          }
        }else if(state()==='parade')put('quoted','');
      }
    });
  }
  $('soloRoom').onclick=()=>match(cup);
  $('teamRoom').onclick=()=>match(crew);

  function cue(frame){
    if(!run)return false;
    if(run.restoring){
      if(frame?.parade?.restoring)return false;
      run.restoring=false;run.warm=true;
    }
    if(!run.warm)return false;
    const now=clock.performance.now();
    if(!run.until)run.until=now+2090;
    if(now>=run.until){run.warm=false;reveal('starter',false);return false}
    const count=Math.ceil((run.until-now)/700);
    if(lastCue!==count){
      lastCue=count;
      const text=run.book?.rebuild?'台を復元しました　':'目標角を確認　';
      put('starter',text+count);
      reveal('starter');
      audio.tone(848,.062,.032,0,'nickel');
    }
    return true;
  }
  function update(f){
    if(!run||!f.parade)return;
    const {proof,restoring,remaining,score,closed,lit,rail}=f.parade,t=proof.t;
    if(run.book)run.book.save(f.parade,f.rails.map(q=>q.angle));
    if(restoring){
      put('starter','台を復元中　'+Math.floor(100*t/restoring)+'%');reveal('starter');
    }
    if(run.notice&&t>=run.notice){run.notice=0;reveal('notice',false)}
    live('score',score);live('left',remaining);live('ballCount',Math.ceil((finish-t)/rate));
    const bar=section(Math.max(1,t)),lane=run.plan[bar].lane;
    const hit=proof.gates.some(code=>section(Math.floor(code/3))===bar);
    const timing=(bar+1)*span-t;
    live('act',(bar<acts?'区間 '+(bar+1)+' / '+acts:'落下 '+(bar+1-acts)+' / 2')+'　'+(timing/rate).toFixed(1)+'秒');
    live('hole',(hit?'達成 ':'穴 ')+axis[lane]);
    $('timeLeft').firstElementChild.style.transform='scaleX('+timing/span+')';
    const flying=rail.map(launch);
    const shots=closed||!!restoring;
    $('finish').disabled=!!restoring||run.warm;
    for(const [i,s]of sides.entries()){
      const q=flying.find(row=>row.i===i);
      const tick=q?.tick??t+delay,forecast=section(tick);
      const predicted=forecast>bar;
      const rail=$('rail'+s),slider=$('aim'+s),b=$('drop'+s);
      if(b.disabled!==(shots||run.warm)){
        b.disabled=shots||run.warm;
        rail.toggleAttribute('data-done',shots);
        b.querySelector('b').textContent=shots?(restoring?'復元中':'投入終了'):(i?'右':'左')+'から投入';
      }
      const done=shots&&!q||forecast>=acts;
      const locked=done||run.warm;
      if(slider.disabled!==locked)slider.disabled=locked;
      const mark=rail.querySelector('.arc i');
      if(mark.hidden!==done)mark.hidden=done;
      if(done){
        live('target'+s,'最終角度');delete rail.dataset.earned;continue;
      }
      const target=run.plan[forecast].light[i];
      const earned=lit[forecast][i];
      const text=(predicted?'次 ':'目標 ')+deg(target);
      if($('target'+s).textContent!==text){
        put('target'+s,text);
        slider.setAttribute('aria-description',text);
        mark.style.setProperty('--beam',String((target+35)/70));
      }
      const val=beamScore(Math.abs(target-angles[i]));
      attr(rail,'aim',val===160?'exact':val===80?'near':'off');
      attr(rail,'earned',earned===160?'full':earned===80?'half':'none');
    }
    pad.light({...f,full:f.full||closed||!!restoring});
  }
  function event(e,f,pulse){
    if(!run||!f.parade)return;
    const show=(text,len)=>{
      run.notice=f.parade.proof.t+len;
      put('notice',text);reveal('notice');
    };
    if(e.type==='spot'){
      const {added,paired}=e.at;
      if(!added)return;
      const pos=e.n?'右':'左';
      show(paired?'左右成功 ＋120　予備を投入':pos+'レール　＋'+added,paired?79:48);
      if(added===160||paired)pulse();
      audio.tone(e.n?1336:1104,.114,.042,0,'nickel');
      if(paired)audio.tone(2214,.212,.043,.048,'nickel');
    }else if(e.type==='glow'){
      show(axis[e.n]+'の穴に成功　＋120',73);pulse();
      audio.tone(1602,.19,.037,0,'nickel',742);
    }
  }
  return {
    get run(){return run},ready,retry,resetDay,cue,update,event,
    locked:()=>!!run&&(run.restoring||run.warm),
    online:()=>!!run?.online&&!!next?.roomActive?.()
  };
}
