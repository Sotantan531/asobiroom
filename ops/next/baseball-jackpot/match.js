import {el,button,row,section,tags,note,style} from './widgets.js';
import {teams,talents,slots} from './clubs.js';
import {context,attacks,score,frame,bats,pitches,titles,description,arsenal,expected,delivery} from './inning.js';
import {canPitch} from './season.js';

const split=action=>action.length?action.join(' → '):'まだ記録なし';
export function outcome(play){
  if(play.previous.half>=8)return '飛距離 '+(play.shot?.distance||0).toFixed(1)+' m';
  const count=play.crossed.length;
  return (count===4?'満塁':'')+titles[play.ruling.kind]+(count?'　＋'+count+'点':'');
}
export function detail(p){
  const when=p.error<0?'早め':p.error>0?'遅め':'ぴったり';
  const window=p.precision?'芯に命中':when+' '+Math.abs(p.error)+' ms';
  const label=p.shot?Math.round(p.shot.speed*3.6)+' km/h・'+Math.round(p.shot.angle)+'°':'空振り';
  return pitches[p.pitch]+' '+p.speed+' km/h　'+bats[p.strike]+'　'+window+'　'+label;
}
export function moment(m,play,p,cam){
  const pre=play.previous;
  return {kind:'play',ids:m.teams.map(x=>x.id),half:pre.half,light:m.round,
    score:p>=1.91?play.score:pre.score,inning:pre.frame,outs:pre.outs,
    bases:pre.bases,p,event:play,pitch:play.pitch,cam};
}
export function remember(m,play){
  const t=play.previous;
  const spot=play.ruling.fielder;
  const result=outcome(play);
  const who=teams[m.teams[t.half%2].id][1];
  const distance=play.ruling.kind==='hr'?'　'+Math.round(play.shot.distance)+'m':'';
  return t.frame+'　'+who+' '+t.hitter+'　'+result+distance+
    (spot===undefined?'':'　'+slots[spot]);
}
function hint(p){
  if(p.previous.half>=8)return '打球の最初の着地点までの距離で決着。';
  const f=p.ruling.fielder;
  const was=p.precision?'芯に当たった。':'';
  if(p.ruling.kind==='hr')return (p.shot.distance>=140?'場外級の一発。':'フェンスを越えた。')+'推定 '+p.shot.distance.toFixed(1)+' m。';
  if(!p.shot)return p.error<0?'バットが早く出すぎた。次は少し待とう。':'振り遅れた。次は少し早く。';
  if(f!==undefined)return was+slots[f]+'が '+p.ruling.pickup.toFixed(2)+' 秒で捕球。'+
    (p.ruling.kind==='sacrifice'?'三塁からタッチアップ。':p.ruling.kind==='double'?'二塁から一塁へ転送して併殺。':
      p.ruling.kind==='fly'?'ノーバウンドでキャッチ。':p.ruling.bases?'送球より先に進塁。':'一塁でアウト。');
  return was;
}
function voice(audio,e){
  const kind=e.ruling.kind;
  if(kind==='miss'){
    audio.tone(845,.22,.137,0,'noise',173);
    audio.effect('glove');return;
  }
  audio.effect('bat',kind==='hr'?'HR':e.ruling.bases?'HIT':'OUT');
  if(e.precision){
    audio.tone(1420,.186,.044,.014,'sine',731);
    audio.tone(3880,.048,.034,.017,'noise',2211);
  }
}

export function matchPage(ui,s){
  const {screen,show,foot,put,navigate,audio,settings,animate,stop,notice}=ui;
  const m=s.live,c=context(m),practice=ui.practice;
  const hit=!attacks(m);
  const manual=settings.manual&&hit;
  const names=hit?bats:pitches;
  const wind=m.wind[1]>0?'追い風':m.wind[1]<0?'向かい風':'縦風なし';
  const condition=m.half>=8?'1打の飛距離で決着':m.half>=6?'延長　1死二塁から開始':(m.limit+1)+'／6 打席';
  const pre={kind:'play',ids:m.teams.map(x=>x.id),score:score(m),half:m.half,inning:frame(m),
    bases:m.bases.map(x=>x?.name||null),light:m.round,outs:m.outs,cam:settings.cam};
  const active=()=>show(pre,frame(m)+'　'+(hit?'攻撃':'守備')+'　'+condition,m.half>=8?'決着戦':m.outs+' OUT');
  const meter=q=>ui.meter(q);
  let pending=false;
  function next(){
    if(s.live)matchPage(ui,s);else navigate();
  }
  function result(play){
    const box=screen('receipt',(practice?'練習':play.previous.frame)+'　'+play.previous.hitter,outcome(play),detail(play));
    const home=play.ruling.kind==='hr';
    const impact=home?1.594:play.shot?1.84:1;
    show(moment(m,play,settings.calm?1:impact,settings.cam),hint(play),play.precision?'芯に命中':'1球勝負');
    tags(box,[[teams[0][1],play.score[0]],[teams[m.teams[1].id][1],play.score[1]],['打点',play.crossed.length]]);
    if(play.crossed.length)note(box,'ホームイン　'+play.crossed.join('・'));
    if(play.read>=5||play.read<=-5)note(box,play.read>=5?'打者が配球を読んだ。':'投手が狙いを外した。');
    if(practice)note(box,practice.summary());
    if(s.live){
      const t=play.previous.half!==m.half?'チェンジ　':'';
      el(box,'p',t+'次は '+frame(m)+'　'+context(m).hitter.name+' の打席');
    }
    foot('リプレイ','waveReview',()=>ui.replays(m,m.record.length-1,()=>result(play)));
    if(practice){
      foot('球種選択','waveBack',practice.intro);
      foot('もう一球','waveNext',practice.again,true);
    }else foot(s.live?'次の打席へ':'試合結果へ','waveNext',next,true);
  }
  function commit(call,error){
    const play=put(['pitch',call,error]);
    if(!play)return;
    const impact=error!==null?1:0;
    if(settings.calm||settings.fast===2){voice(audio,play);result(play);return;}
    const target=play.ruling.kind==='hr'?'HR':play.ruling.bases?'HIT':'OUT';
    const duration=(settings.fast===1?870:1900)*(impact?.58:1);
    screen('live',frameAt(play),'投球中',pitches[play.pitch]+'　'+play.speed+' km/h');
    let pitched=false,sound=false,star=false;
    const finish=()=>{stop();audio.effect('stands',target);result(play);};
    foot('演出を送る','waveSkip',finish,true);
    animate(duration,n=>{
      const p=impact+(2-impact)*n;
      if(p>.38&&!pitched){pitched=true;if(!impact)audio.effect('pitch');}
      if(p>=1&&!sound){
        sound=true;voice(audio,play);
        ui.headline(play.ruling.kind==='miss'?'空振り':play.precision?'芯を捉えた！':'打ち返した！');
      }
      if(!star&&p>1.48&&target==='HR'){
        star=true;
        audio.tone(212,.34,.079,0,'noise',2530);
        audio.tone(147,.28,.071,.171,'sine',61);
        if(play.crossed.length===4||play.shot.distance>=140)ui.cheer();
      }
      show(moment(m,play,p,settings.cam),p>=1.76?outcome(play):play.previous.hitter+' 対 '+play.previous.pitcher,
        p<1?'投球開始':'打球追跡',true);
    },finish);
  }
  function frameAt(p){return p.previous.frame+'　'+p.previous.hitter+' 対 '+p.previous.pitcher;}
  function aim(call){
    const {interval,pitch}=delivery(c,c.pitch);
    const box=screen('timing',frame(m)+'　'+bats[call],'金色の帯で打つ','白い線が真ん中に重なる瞬間にタップ。Spaceでも打てます。');
    note(box,'直球ほど早く来ます。最後まで見極めよう。');
    const duration=interval+159;
    let sound=false,released=false;
    const swing=elapsed=>{
      if(released)return;
      released=true;
      stop();meter(null);
      commit(call,Math.max(-180,Math.min(180,Math.round(elapsed-interval))));
    };
    foot('打つ！','waveSwing',()=>swing(ui.elapsed()),true);
    let still=settings.calm,painted=false;
    animate(duration,(v,ms)=>{
      const p=v*duration/interval;
      if(ms>75&&painted)still=true;
      meter(p);
      if(p>.42&&!sound){sound=true;audio.effect('pitch');}
      if(!painted||!still){
        painted=true;
        show({...pre,p:Math.min(.991,p),pitch},'白い線が金色の帯に重なったら打つ','手動打撃',true);
      }
    },()=>swing(duration),true);
  }
  function choose(call){
    if(pending)return;
    pending=true;
    if(manual)aim(call);else commit(call,null);
  }
  function bullpen(){
    const box=screen('relief','ブルペン','投手を交代','登板した投手は、この試合に戻れません。');
    active();
    for(const [i,p] of s.club.members.entries())if(p.pitcher){
      const b=button(box,'','waveArm'+i,()=>{
        if(put(['relief',i]))next();
      },'wvChoice');
      b.disabled=!canPitch(m,i);
      el(b,'b',p.name+'　'+talents[p.talent][0]);
      el(b,'small','肩 '+p.value[3]+'　疲労 '+p.fatigue);
    }
    foot('戻る','waveBack',next,true);
  }
  function coach(){
    const box=screen('coach',frame(m),'この半回を任せる？','ベンチコーチが次の攻守交代まで打撃か配球を決めます。各打席の結果が記録され、リプレイに残ります。');
    active();
    note(box,'打撃タイミングはおまかせになります。');
    foot('戻る','waveBack',next);
    foot('任せて進む','waveConfirm',()=>{
      const half=m.half;
      while(s.live&&m.half===half){
        const t=context(m);
        if(!put(['pitch',hit?t.attack:t.pitch,null]))return;
      }
      audio.effect('stands',score(m)[0]>score(m)[1]?'HIT':'OUT');
      result(m.record.at(-1));
    },true);
  }
  const teach=hit?description:arsenal;
  const rival=m.calls[1][hit?1:0];
  const box=screen('play',practice?'練習　/　'+practice.pitch:frame(m)+'　'+(hit?'青波の攻撃':'青波の守備'),
    hit?(c.slot+1)+'番　'+c.hitter.name:c.mound.name+' の配球',
    hit?'相手投手 '+c.mound.name+'　直球 '+c.kmh+' km/h':(c.slot+1)+'番 '+c.hitter.name+'　ミート '+c.hitter.value[0]+'　力 '+c.hitter.value[1]);
  active();
  const line=row(box,'wvCalls');
  for(const [i,value] of names.entries()){
    const b=button(line,'','waveCall'+i,()=>choose(i));
    el(b,'b',value);el(b,'small',teach[i]);
  }
  const caution=hit?(manual?'選んだら投球開始。金色の帯で打つ。':'選ぶと自動でスイング。'):'同じ球種が続くと読まれます。';
  note(box,caution);
  const line2=section(box);
  el(line2,'b','相手の直近　'+split(rival.slice(-3).map(i=>(hit?pitches:bats)[i])));
  note(line2,wind+' '+Math.abs(m.wind[1])+' m/s　横風 '+(m.wind[0]>=0?'右':'左')+Math.abs(m.wind[0])+' m/s');
  if(!hit)note(line2,'疲労 '+c.mound.fatigue+' / 100　'+talents[c.mound.talent][1]);
  else note(line2,talents[c.hitter.talent].join('　'));
  if(m.record.length)button(box,'打席の記録と再生','waveReview',()=>ui.replays(m,m.record.length-1,next));
  if(practice){foot('球種を変える','waveBack',practice.intro,true);return;}
  if(hit)style(foot(manual?'手動打撃':'自動打撃','waveManual',()=>{
    settings.manual=!manual;ui.saveSettings();next();
  }),manual);
  else if(m.half<8)foot('投手交代','waveRelief',bullpen);
  foot(hit?'攻撃を任せる':'守備を任せる','waveCoach',coach);
  foot('試合記録','waveBoard',()=>ui.record(m,next),true);
}
