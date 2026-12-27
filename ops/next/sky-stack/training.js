// Review the original release or recreate one turn with the exact cut
// geometry, wind, combo, focus stock and axis. Drills cannot call finish.
import {$,item,put} from '../../labs/arcade/hall.js';
import {units} from './cities.js';
import {proof,replay} from './lift.js';
import {summary} from './dock.js';

export class Training{
  constructor(game){
    this.game=game;
    $('skAnalyze').onclick=()=>this.show();
    $('skStop').onclick=()=>{
      if(this.record)this.close();
      else game.dock.dialog('skQuitCheck','工事を中止');
    };
  }
  show(){
    const {run,session,dock,studio}=this.game;
    const list=$('skLedger');
    list.replaceChildren();
    const good=run.rows.filter(r=>!r.result.perfect);
    const bias=good.length?good.reduce((a,r)=>a+r.offset,0)/good.length:0;
    let text='中心時刻からのずれは通常速度に換算します。';
    if(good.length>=2&&Math.abs(bias)>24)text+='今回は'+(bias>0?'早め':'遅め')+'に放す傾向でした。';
    if(!session)text+='1階だけの練習は記録に残りません。';
    list.append(item('p',text));
    for(const row of run.rows){
      const {stage,result,release}=row;
      const line=item('div','','sk-review');
      const head=item('b',(row.n+1)+'階　'+summary(row));
      const span=(stage.axis==='x'?stage.p.a:stage.p.b);
      const sign=release.air<0?'−':release.air>0?'+':'';
      const note=item('small',(stage.axis==='x'?'X':'Z')+'軸　風 '+sign+Math.abs(release.air).toFixed(1)+
        ' m/s　幅 '+(span*units).toFixed(1)+' m'+(row.focused?'　集中':''));
      const off=item('div','','sk-offset');
      off.style.setProperty('--target',Math.max(1,Math.min(99,50+result.delta/span*46))+'%');
      off.dataset.level=result.miss?'miss':result.perfect?'perfect':'normal';
      const buttons=item('div','','sk-line');
      const watch=item('button','この階を再生');
      watch.onclick=()=>{
        $('skModal').close();
        studio.rewatch(run);
        studio.skip(studio.strip.frames[row.n].drop);
      };
      buttons.append(watch);
      if(!session){
        const drill=item('button','ここで練習');
        drill.onclick=()=>{
          $('skModal').close();
          this.train(run,row);
        };
        buttons.append(drill);
      }
      line.append(head,note,off,buttons);
      list.append(line);
    }
    dock.dialog('skLedger','1階ごとの分析');
  }
  train(run,row){
    const g=this.game;
    this.record=run;this.reference=row;
    this.prefix=replay(run.spec,proof(run).inputs.slice(0,row.n));
    this.attempts=0;this.success=0;this.previous='';
    g.host.music.unlock();g.host.music.scene('play');
    g.set('Live');
    put('skStop','練習終了');
    g.ended=false;
    this.reset();
  }
  reset(){
    const g=this.game;
    g.run=this.prefix;
    g.begin();
    put('skPlace',(this.reference.n+1)+'階の練習');
    put('skScore','PERFECT '+this.success+'/'+this.attempts);
    put('skJudge',this.previous||'同じ1階を何度でも');
  }
  next(row){
    this.attempts++;
    this.success+=Number(row.result.perfect);
    this.previous=row.result.perfect?'PERFECT！':row.result.miss?'落下':Math.round(100*row.accuracy)+'％';
    this.reset();
  }
  close(){
    const g=this.game;
    g.ended=true;g.flight=null;
    g.run=this.record;
    this.record=null;this.prefix=null;
    put('skStop','戻る');
    g.host.music.scene('intro');
    g.set('End');
  }
}
