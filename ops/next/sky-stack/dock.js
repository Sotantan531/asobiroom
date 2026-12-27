import {$,item,reveal,put,room} from '../../labs/arcade/hall.js';
import {route,crew,month,event,climate,moods,crowns,needed,workshop,job,int,challenge,floorsToMetres,units} from './cities.js';
import {proof} from './lift.js';

const mark=(k,n)=>$(k).setAttribute('aria-pressed',String(n));
export const digits=n=>n.toLocaleString('ja-JP');
const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n);
function stat(label,value){
  const el=item('span','','sk-stat');
  el.append(item('small',label),item('b',value));
  return el;
}
function timing(ms){
  const n=Math.round(Math.abs(ms));
  return n<=3?'中心ぴったり':(n/1000).toFixed(3)+'秒'+(ms>0?'早い':'遅い');
}
export function summary(row){
  const {result:r}=row;
  return (r.miss?'落下':r.perfect?'PERFECT':Math.round(100*row.accuracy)+'％')+'　'+timing(row.offset);
}
export function scoreInfo(run,session){
  const {spec,score,won,stars}=run;
  const label=session&&spec.mode===route?'高層ビル対戦':spec.name;
  const mode=session&&spec.mode===route?'sky-match':spec.mode;
  return {mode,label,score,unit:'点',won,better:'high',highlight:stars===3,
    ...(session?{id:session.id}:{})};
}
function tutorial(run){
  const row=run.rows.at(-1);
  const q=run.stack.at(-1);
  if(!run.won){
    const bonus=run.focus?'集中を使うと針がゆっくり動きます。':'再生で放す位置を確かめましょう。';
    return (row.n+1)+'階は'+timing(row.offset)+'。'+bonus;
  }
  if(run.stars===3)return '三つ星の仕上がり！　屋上の短い辺は'+(Math.min(q.a,q.b)*units).toFixed(1)+' m。';
  if(Math.min(q.a,q.b)<.96)return '★2には屋上の短い辺が7.2 m以上必要です。5連続 PERFECT で幅が回復します。';
  if(run.stars===1)return '★2は平均の重なり78％以上。再生で大きく削れた階を見直せます。';
  return '★3は平均90％以上、PERFECT '+Math.ceil(run.spec.goal/4)+'回以上が目標です。';
}

export class Dock{
  constructor(game){
    this.game=game;
    this.tab=0;this.zone=0;this.plot=0;this.coop=false;this.rotate=0;this.time=0;
    this.prepared=false;
    const {album,host}=game;
    for(let i=0;i<4;i++)$('skTab'+i).onclick=()=>this.select(i);
    climate.forEach(({name},i)=>$('skDistrict').add(new Option((i+1)+'　'+name,i)));
    for(let i=0;i<3;i++){
      const btn=item('button');
      btn.id='skSite'+i;
      btn.onclick=()=>{this.plot=i;this.render()};
      $('skSites').append(btn);
    }
    for(let i=3;i<=20;i++)$('skGoal').add(new Option(i+'階',i));
    for(let i=0;i<=18;i++)$('skWind').add(new Option(i+'m/s',i));
    $('skGoal').value='4';
    $('skWind').value='5';
    $('skPanorama').onclick=()=>this.expand(!this.full);
    $('skPrev').onclick=()=>this.changeZone((this.zone+5)%6);
    $('skNext').onclick=()=>this.changeZone((this.zone+1)%6);
    $('skDistrict').onchange=e=>this.changeZone(Number(e.target.value));
    $('skRotate').onclick=()=>{this.rotate=(this.rotate+1)%4;game.queue()};
    $('skTime').onclick=()=>{this.time=(this.time+1)%3;this.describe();game.queue()};
    $('skDecline').onclick=()=>{this.incoming=null;this.select(0)};
    $('skRoof').onchange=e=>{
      const n=Number(e.target.value);
      if(int(n,0,needed.length-1)&&needed[n]<=album.view.count)album.edit(data=>(data.roof=n,true));
      this.render();
    };
    for(const k of ['skGoal','skWind','skGuide'])$(k).onchange=()=>this.render();
    $('skSeed').oninput=()=>this.render();
    $('skShuffle').onclick=()=>{
      $('skSeed').value=1+crypto.getRandomValues(new Uint32Array(1))[0]%2147483647;
      this.render();
    };
    $('skDuel').onclick=()=>{this.coop=false;this.render()};
    $('skCrew').onclick=()=>{this.coop=true;this.render()};
    $('skClose').onclick=host.title;
    $('skGo').onclick=()=>{
      const spec=this.choose();
      if(this.tab===3&&!this.incoming)game.connect(this.coop?crew:route);
      else if(spec)game.start(spec);
    };
    $('skHow').onclick=()=>this.dialog('skManual','クレーンの使い方');
    $('skDismiss').onclick=()=>$('skModal').close();
    $('skModal').onclose=()=>{
      room?.resume();
      game.studio.release();
    };
    $('skArchive').onclick=()=>this.archive();
    $('skPicture').onclick=()=>game.studio.photo();
    $('skPhoto').onclick=()=>game.studio.photo(game.run);
    $('skChime').onchange=e=>{
      album.edit(data=>(data.chime=e.target.checked,true));
      if(e.target.checked){host.music.unlock();host.music.tone(690,.08,.048,0,'sine',804)}
    };
    $('skPulse').onchange=e=>{
      album.edit(data=>(data.pulse=e.target.checked,true));
      game.vibrate(19);
    };
    $('skAbort').onclick=()=>{$('skModal').close();game.back()};
    $('skExit').onclick=()=>game.back();
    $('skRetry').onclick=()=>game.start(game.run.spec);
    $('skMoveOn').onclick=()=>{
      const {id}=game.run.spec;
      const next=Array.from({length:18},(_,j)=>(id+1+j)%18).find(k=>!album.view.runs[k]?.won);
      this.incoming=null;this.tab=0;
      this.locate(job(next??(id+1)%18));this.render();
      game.start(job(this.zone*3+this.plot));
    };
    $('skReplay').onclick=()=>game.studio.rewatch(game.run);
    $('skLeague').onclick=()=>{
      const {run}=game;
      if(run.spec.seed===month()&&!game.session&&run.spec.target==null)
        game.api.league({...scoreInfo(run),limit:4600,proof:proof(run)});
      else put('skSaveNote','月が変わりました。新しい月例杯から参加してください。');
    };
  }
  dialog(key,title){
    put('skModalTitle',title);
    for(const child of $('skContents').children)child.hidden=child.id!==key;
    if(!this.game.online)room?.pause();
    $('skModal').showModal();
    $('skContents').scrollTop=0;
  }
  archive(){
    const area=$('skAlbum');
    area.replaceChildren();
    this.game.album.view.runs.forEach((run,i)=>{
      if(!run?.won)return;
      const b=item('button',climate[run.spec.zone].name+'　'+run.spec.name);
      b.append(item('small',stars(run.stars)+' '+run.score+'点'));
      b.onclick=()=>{
        $('skModal').close();
        this.locate(run.spec);
        this.game.studio.rewatch(run,true);
      };
      area.append(b);
    });
    if(!area.childElementCount)area.append(item('p','街づくりで1棟完成すると、ここから工程を再生できます。'));
    this.dialog('skAlbum','保存した建物');
  }
  open(){
    const {album,api}=this.game;
    album.refresh();
    if(!this.prepared){
      this.prepared=true;
      this.incoming=challenge(api?.challenge());
      if(this.incoming)this.locate(this.incoming);
      else if(api?.roomInvite(crew)||api?.roomInvite(route)){
        this.coop=!!api.roomInvite(crew);this.tab=3;
      }else{
        const id=album.view.runs.findIndex(r=>!r?.won);
        if(id>=0)this.locate(job(id));
      }
    }
    this.expand(false);
  }
  locate(s){this.zone=s.zone;this.plot=s.plot;this.time=climate[s.zone].time}
  select(i){
    this.tab=i;
    if(i===1)this.locate(event(route,month()));
    this.render();
    $('skBody').scrollTop=0;
  }
  changeZone(zone){this.zone=zone;this.time=climate[zone].time;this.render()}
  expand(on){
    this.full=on;
    $('skPort').toggleAttribute('data-full',on);
    reveal('skPan',on);reveal('skDesk',!on);reveal('skPicture',on);
    put('skPanorama',on?'戻る':'街を見る');
    this.render();
  }
  choose(){
    if(this.incoming)return this.incoming;
    const id=this.zone*3+this.plot;
    if(this.tab===2){
      const seed=$('skSeed').value;
      if(!/^[1-9]\d{0,9}$/.test(seed)||!int(+seed,1,2147483647))return;
      return workshop(id,+seed,+$('skGoal').value,+$('skWind').value,$('skGuide').checked);
    }
    if(this.tab===3)return;
    return this.tab===1?event(route,month()):job(id);
  }
  describe(){
    const {time,zone}=this;
    const {runs,count,stars}=this.game.album.view;
    put('skTime','空・'+moods[time]);
    put('skCount',count+'/18 棟');
    const made=runs.filter(r=>r?.won&&r.spec.zone===zone).length;
    put('skPanTitle',climate[zone].name+'　完成 '+made+'/3棟　全都市 ★'+stars+'/54');
  }
  render(){
    this.describe();
    const {incoming,tab,zone,plot,coop}=this;
    const {album}=this.game;
    const {count,data,runs,best}=album.view;
    $('skRoof').replaceChildren(...crowns.map((name,i)=>{
      const locked=count<needed[i];
      const option=new Option(locked?needed[i]+'棟で解放':name,i);
      option.disabled=locked;
      return option;
    }));
    $('skRoof').value=data.roof;
    $('skChime').checked=!!data.chime;
    $('skPulse').checked=!!data.pulse;
    reveal('skHaptics',!!navigator.vibrate);
    reveal('skTabs',!incoming);
    reveal('skIncoming',!!incoming);
    if(incoming)put('skTarget','挑戦状　目標 '+digits(incoming.target)+'点');
    for(let i=0;i<4;i++)mark('skTab'+i,i===tab);
    reveal('skCity',!incoming&&[0,2].includes(tab));
    reveal('skSites',!incoming&&tab===0);
    reveal('skStudio',!incoming&&tab===2);
    reveal('skRadio',!incoming&&tab===3);
    mark('skDuel',!coop);mark('skCrew',coop);
    $('skDistrict').value=zone;
    for(let i=0;i<3;i++){
      const v=runs[zone*3+i],key='skSite'+i;
      $(key).replaceChildren(item('b',climate[zone].slots[i]),item('span',v?.won?stars(v.stars):job(zone*3+i).goal+'階'));
      $(key).setAttribute('aria-label',(i+1)+'番 '+$(key).textContent);
      mark(key,i===plot);
    }
    const spec=this.choose(),comms=tab===3&&!incoming;
    const error=comms||spec?'':'配置には 1〜2147483647 の整数を指定してください。';
    let title='',message='',cta='工事を始める';
    if(comms){
      title=coop?'みんなの電波塔':'高層ビル対戦';
      message=coop?'2〜4人で1階ずつ交代。集中は全員で2回。1人が外すと全員の工事が終わります。':
        '2〜4人が同じ条件で1棟ずつ積みます。全員が終わったら得点で順位を発表。月例杯とは別の対戦です。';
      cta=coop?'協力室を開く':'対戦室を開く';
    }else if(spec){
      const city=climate[spec.zone];
      title=spec.name+'　'+city.type;
      if(incoming){
        message=city.name+'で同じ風に挑戦。街と月例杯の記録は変わりません。';
        cta='挑戦する';
      }else if(tab===0){
        const past=runs[spec.id];
        message=past?.won?'最高 '+digits(past.score)+'点。星か得点を伸ばすと街の建物が更新されます。':
          (spec.guide?'点線は着地点。':'点線なし。')+'針が緑なら成功。中央の黄色で PERFECT！';
      }else if(tab===1){
        title=spec.name+'　'+spec.seed%100+'月';
        message=city.name+'で日本時間の月替わり。結果から任意で月間リーグに参加できます。'+
          (best?.spec.seed===spec.seed?'今月の最高 '+digits(best.score)+'点。':'');
        cta='月例杯に挑戦';
      }else{
        message='記録なしの自由練習。完成すると同じ配置の挑戦状を作れます。';
        cta='練習する';
      }
    }
    put('skName',title);reveal('skName',!!title);
    put('skDetails',message);reveal('skDetails',!!message);
    put('skGo',cta);
    const goal=spec?.goal??20;
    $('skInfo').replaceChildren(stat('目標',goal+'階'),stat('高さ',floorsToMetres(goal)+' m'),stat('風速上限',spec?spec.wind+' m/s':'8〜14 m/s'));
    reveal('skInfo',!!spec||comms);
    const compact=spec?spec.name+'　'+goal+'階・'+floorsToMetres(goal)+'m　風 '+spec.wind+'m/s':title;
    $('skBanner').replaceChildren(item('b',compact),item('span',message));
    this.alert(error||album.message);
    $('skGo').disabled=!!error;
    this.game.queue();
  }
  alert(text){
    put('skAlert',text||'');
    reveal('skAlert',!!text);
  }
  result(run,previous,updated,unlocked,ranking){
    const {spec,won,score,rows,stack,perfect,accuracy}=run;
    const {session,album}=this.game;
    const n=stack.length-1,average=n?Math.round(100*accuracy/n):0;
    put('skRank',won?'完成！ '+stars(run.stars):'工事終了');
    put('skAddress',climate[spec.zone].name+'　'+(session&&spec.mode===route?'高層ビル対戦':spec.name));
    put('skTotal',digits(score)+'点　'+n+'/'+spec.goal+'階');
    $('skStats').replaceChildren(stat('高さ',floorsToMetres(n)+' m'),stat('PERFECT',perfect+'回'),stat('平均の重なり',average+'％'));
    const practice=spec.kind==='studio';
    let best=session?(spec.mode===crew?'全員で'+n+'階を建設':'対戦室で順位を確認'):
      spec.target!=null?'挑戦状 '+digits(spec.target)+'点　'+(score>spec.target?'記録を超えました！':score===spec.target?'同点':'あと'+(spec.target-score)+'点'):
      practice?'練習のため記録には残りません。':
      (previous?'前の最高 '+digits(previous.score)+'点　'+(score-previous.score>0?'+':'')+(score-previous.score)+'点':'最初の記録');
    if(updated&&won&&spec.kind==='site'&&!album.message)best+='　街に建物を保存';
    if(unlocked)best+='　屋根「'+unlocked+'」を獲得';
    put('skBest',best);
    put('skTip',tutorial(run));
    $('skBanner').replaceChildren(item('b',best),item('span',tutorial(run)));
    put('skSaveNote',session||practice||spec.target!=null?'':album.message);
    put('skExit',session?'通信を終了':'工務店');
    reveal('skRetry',!session);
    reveal('skMoveOn',!session&&spec.target==null&&spec.kind==='site'&&won);
    reveal('skSend',!session&&(!practice||won));
    reveal('skLeague',ranking);
    $('skSheet').scrollTop=0;
    this.game.queue();
  }
}
