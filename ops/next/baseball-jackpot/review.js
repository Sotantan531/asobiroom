import {$,el,button,row,tags,section,note,select} from './widgets.js';
import {teams,series,mvp} from './clubs.js';
import {score} from './inning.js';
import {evaluate,handle} from './season.js';
import {moment,remember,detail,outcome} from './match.js';
import {medals,awards} from './medals.js';
import {picture} from './souvenir.js';

export const cameras=['中継','上空','横から','追尾'];
const final=m=>m.winner!==null;
function ledger(box,m){
  const table=el(box,'table','','wvLines');
  const head=el(table,'thead'),line=el(head,'tr');
  for(const title of ['球団','1','2','3',...(m.half>=6?['延']:[]),'計','安','本'])el(line,'th',title);
  const body=el(table,'tbody');
  for(const i of [0,1]){
    const r=el(body,'tr');
    el(r,'th',teams[m.teams[i].id][1]);
    for(let j=0;j<(m.half>=6?4:3);j++)el(r,'td',m.innings[i][j]??(final(m)?'×':'–'));
    el(r,'th',score(m)[i]);el(r,'td',m.hits[i]);el(r,'td',m.hr[i]);
  }
  if(m.relay.length){
    note(box,'飛距離決戦　'+m.relay.map((r,i)=>teams[m.teams[i].id][1]+' '+(r.length/10).toFixed(1)+' m').join(' ／ '));
    if(m.relay[0].length===m.relay[1]?.length)note(box,'打撃のずれが小さい方、安打数、先攻の順で判定。');
  }
}
export function rewards(ui){
  const {screen,show,foot,animate,stop,settings,notice}=ui;
  function replays(m,start,back){
    let cursor=start,cam=settings.cam,rate=1;
    const frames=m.record.map(p=>remember(m,p));
    const selected=()=>{
      const p=m.record[cursor];
      const box=screen('review','REPLAY　'+(cursor+1)+' / '+frames.length,
        outcome(p),detail(p));
      const seek=q=>{
        phase=q;
        slider.value=String(Math.round(q*500));
        show(moment(m,p,q,cam),remember(m,p),'再生 '+(q*50).toFixed()+'%',true);
      };
      const hold=()=>{
        stop();playing=false;play.textContent='再生';
      };
      select(box,'打席を選ぶ',frames,cursor,i=>{cursor=i;selected();},'waveEvent');
      const slider=el(box,'input');
      slider.id='waveSeek';slider.type='range';slider.min=0;slider.max=1000;
      slider.setAttribute('aria-label','再生位置');
      let phase=1,playing=false;
      slider.oninput=()=>{hold();seek(Number(slider.value)/500);};
      const line=row(box);
      const play=button(line,'再生','waveRewind',()=>{
        if(playing)return hold();
        if(phase>=1.99)seek(0);
        const from=phase;
        playing=true;play.textContent='停止';
        animate(1730*(2-from)/[.25,.5,1][rate],t=>seek(from+(2-from)*t),hold);
      });
      button(line,'打つ瞬間','waveImpact',()=>{hold();seek(1);});
      select(line,'再生速度',['0.25倍','0.5倍','1倍'],rate,i=>{hold();rate=i;},'waveRate');
      select(line,'カメラ',cameras,cam,i=>{cam=i;seek(phase);},'waveLens');
      note(box,'打撃・風・守備位置を再現します。大会の進行や得点は変わりません。');
      const save=button(box,'この場面の写真を保存','wavePhoto',async()=>{
        hold();save.disabled=true;
        try{await picture(ui,m,p);}
        catch{notice('保存できませんでした。端末の画像保存設定をご確認ください。');}
        finally{save.disabled=false;}
      });
      foot('前へ','wavePrev',()=>{cursor--;selected();}).disabled=cursor===0;
      foot('次へ','waveAhead',()=>{cursor++;selected();}).disabled=cursor===frames.length-1;
      foot('戻る','waveBack',back,true);
      seek(p.shot?1.425:1.02);
    };
    selected();
  }
  function record(m,back){
    const box=screen('record','スコアブック',teams[m.teams[0].id][1]+' 対 '+teams[m.teams[1].id][1],
      final(m)?teams[m.teams[m.winner].id][1]+' の勝利':'試合中　・　各打席を選ぶと再生できます。');
    show({kind:'play',ids:m.teams.map(x=>x.id),score:score(m),light:m.round,cam:1},'青波球場','記録');
    ledger(box,m);
    for(let i=m.record.length-1;i>=0;i--){
      const p=m.record[i];
      const b=button(box,'','',()=>replays(m,i,()=>record(m,back)),'wvChoice');
      el(b,'b',remember(m,p));el(b,'small',p.score.join(' − '));
    }
    if(!m.record.length)note(box,'最初の打席を終えると、ここに記録が残ります。');
    foot('戻る','waveBack',back,true);
  }
  function schedule(s,back){
    const box=screen('ladder','青波カップ','対戦表','左の球団が先攻。勝った球団と負けた球団の両方に、次の順位戦があります。');
    show({kind:'play',ids:[0,s.ladder[s.ladder.indexOf(0)^1]],light:s.round,cam:1},'8球団　・　全12試合','対戦表');
    for(let round=0;round<Math.min(3,s.rounds.length+1);round++){
      const data=s.rounds[round],order=data?.ladder||s.ladder;
      const group=section(box);
      el(group,'h3',['1回戦','2回戦','順位決定戦'][round]);
      for(let i=0;i<4;i++){
        const event=data?.fixture[i],[a,b]=event?.teams||[order[i*2],order[i*2+1]];
        const line=row(group,'wvPair');
        const result=event?.tally.join(' − ')||'対';
        el(line,'span',teams[a][1],a===0?'wvOurs':'');
        el(line,'b',result);
        el(line,'span',teams[b][1],b===0?'wvOurs':'');
        el(line,'small',event?.relay.length?'飛距離 '+teams[event.winner][1]:series(round,2*i));
      }
    }
    foot('戻る','waveBack',back,true);
  }
  function podium(s,back){
    const a=evaluate(s);
    const who=mvp(s);
    const box=screen('podium','青波カップ　/　最終結果',a.rank===1?'青波、優勝！':'総合 '+a.rank+' 位',
      '全3試合　'+a.wins+'勝 '+(3-a.wins)+'敗　'+a.points+' pt');
    const best=s.games.flatMap(m=>m.record.filter(p=>!(p.previous.half%2)));
    const highlight=[...best].sort((a,b)=>b.crossed.length-a.crossed.length||b.ruling.bases-a.ruling.bases)[0];
    const m=s.games.find(g=>g.record.includes(highlight));
    const last=s.games.at(-1);
    const view={kind:'poster',light:2,ids:[0,last.teams[1].id],trophy:a.rank===1,cup:a.rank===1,score:score(last),inning:series(2,a.rank-1)};
    const mvpLine='MVP　'+who.name+'　'+who.hits+'安打　'+who.rbi+'打点';
    const ribbon=a.rank===1?'優勝':'第'+a.rank+'位';
    show(view,mvpLine,ribbon);
    if(a.rank===1&&!settings.calm)animate(2850,t=>{
      show({...view,angle:.13*Math.sin(t*Math.PI),celebration:t*1.11},mvpLine,ribbon,true);
    },()=>show(view,mvpLine,ribbon));
    tags(box,[['得点',a.total],['失点',a.against],['安打',a.hits],['本塁打',a.homers]]);
    const earned=awards(s);
    if(earned.length)note(box,'大会メダル　'+medals.filter(([id])=>earned.includes(id)).map(([,title])=>title).join('、'));
    const target=ui.challenge;
    if(target&&s.seed===target.seed)note(box,'挑戦状 '+target.score+' pt に'+(a.points>=target.score?'到達！':'あと '+(target.score-a.points)+' pt'));
    const links=row(box);
    button(links,'全試合の記録','waveGames',()=>library(s,()=>podium(s,back)));
    button(links,'対戦表','waveBracket',()=>schedule(s,()=>podium(s,back)));
    const ladder=section(box);
    el(ladder,'b','最終順位');
    s.ladder.forEach((id,i)=>el(ladder,'p',(i+1)+'位　'+teams[id][0],id===0?'wvOurs':''));
    note(box,'順位点（8−順位）×1000 ＋ 1得点11 ＋ 1安打3 ＋ 1本塁打7。飛距離決戦は打撃成績に含まれません。');
    foot('名場面','waveReview',()=>replays(m,m.record.indexOf(highlight),()=>podium(s,back)));
    if(window.AsobiNext?.share)foot('挑戦状','waveShare',()=>window.AsobiNext.share(handle(s)));
    foot('大会受付へ','waveBack',back,true);
  }
  function library(s,back){
    const box=screen('games','3試合の記録','打席の記録','各試合と選手の成績を確認できます。試合を選ぶと全打席を再生できます。');
    show({kind:'play',cam:1,light:s.round,ids:[0,s.games[0].teams[1].id]},'青波球場','大会記録');
    s.games.forEach((g,i)=>{
      const b=button(box,'','waveGame'+i,()=>record(g,()=>library(s,back)),'wvChoice');
      el(b,'b','第'+(i+1)+'試合　対 '+teams[g.teams[1].id][1]);el(b,'small',score(g).join(' − '));
    });
    const list=section(box);
    for(const p of s.club.members){
      const unit=row(list,'wvLine');
      el(unit,'b',p.name);
      el(unit,'small',p.ab+'打数 '+p.hits+'安打 '+p.hr+'本塁打 '+p.rbi+'打点');
      if(p.pitcher)el(unit,'small',p.k+'奪三振');
    }
    foot('戻る','waveBack',back,true);
  }
  function conclusion(s,back){
    const m=s.games.at(-1),win=m.winner===0;
    if(s.stage==='podium')return podium(s,back);
    const box=screen('conclusion','試合結果　/　第'+s.games.length+'試合',
      win?'青波の勝利':'青波の敗戦',
      '次は'+series(s.round+1,s.ladder.indexOf(0))+'。相手は '+teams[s.ladder[s.ladder.indexOf(0)^1]][0]+'。');
    ledger(box,m);
    show({kind:'poster',light:s.round,ids:m.teams.map(x=>x.id),score:score(m),cup:win},'青波球場','試合終了');
    note(box,win?'次の練習はミートとパワーも強化。':'次戦へ。先発投手の疲労に気をつけよう。');
    foot('記録','waveBoard',()=>record(m,()=>conclusion(s,back)));
    foot('対戦表','waveBracket',()=>schedule(s,()=>conclusion(s,back)));
    foot('次の合宿へ','waveNext',()=>{if(ui.put(['next']))ui.navigate();},true);
  }
  return {replays,record,conclusion,schedule,podium};
}
