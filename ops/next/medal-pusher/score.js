import {$,put,reveal,item} from '../../labs/arcade/hall.js';
import {cup,crew,month,finish,limit,verify,total} from './signals.js';
import {sector} from './sector.js';
import {label,goal,unit,proofLabel} from './parade.js';

const next=window.AsobiNext;
const scoretext=n=>n.toLocaleString('ja');
export function scores({park}){
  function standard(){
    reveal('report',false);
    put('earnedLabel','回収');put('unitLabel','枚');
    put('newAwards',prizes());put('resume','この台で続ける');
    reveal('arrival',false);reveal('monthly',false);reveal('invite',false);
    reveal('resume');reveal('visit');reveal('retry');reveal('quit');
    $('monthly').onclick=$('invite').onclick=null;
  }
  function prizes(){
    const n=park.round.length;
    if(!n)return '';
    return n>3?'記念メダル '+n+'種類を獲得！':'獲得　'+park.round.join('・');
  }
  function history(run,won=false){
    if(!next||run.logged||!run.valid||!run.played||run.kind==='challenge')return;
    run.logged=true;
    next.finish({
      mode:run.mode,score:run.score,label,unit,id:run.book?.id,won,highlight:run.score>=3200,
      historyOnly:run.online||run.seed!==month()
    });
  }
  function received(run){
    if(!run.completed||run.left)return;
    let msg;
    if(!run.ranks)msg=run.posted?'部屋へ送信　'+(run.arrived||0)+' / '+run.seat.count+' 人が終了':
      '送信できませんでした。部屋から接続をご確認ください。';
    else{
      const ranks=run.ranks;
      const mine=ranks.find(r=>r.index===run.seat.index);
      if(!mine||mine.score!==run.score)return;
      run.rank=mine.rank;
      if(run.mode===crew){
        const sum=ranks.reduce((n,r)=>n+r.score,0),need=goal*run.seat.count;
        msg='みんなで '+scoretext(sum)+' / '+scoretext(need)+unit+'　'+
          (sum>=need?'大成功！':'あと '+scoretext(need-sum)+unit);
        history(run,sum>=need);
      }else{
        msg='部屋の順位　'+mine.rank+'位 / '+ranks.length+'人';
        history(run,mine.rank===1);
      }
    }
    put('arrival',msg);reveal('arrival');
  }
  function finishDay(run,frame){
    const {proof,score,uncertain,lit}=frame;
    const stopped=proof.t===finish;
    const valid=stopped&&!uncertain&&verify(run.mode,run.seed,proof,score);
    const played=proof.rails.length>0;
    const current=run.kind==='month'&&run.seed===month();
    const earlier=current?park.season:null;
    const previous=earlier?.score;
    sector(frame,valid&&played,earlier);
    run.score=score;run.played=played;run.valid=valid;
    const changed=valid&&played&&current&&score>(previous??0);
    if(stopped&&!run.completed){
      run.completed=true;
      if(run.online){if(valid)run.posted=next.post(score,proof)}
      else if(valid&&played){
        if(current)park.parade(frame);
        if(current)history(run,score>=goal);
      }
    }
    const {aim,pair,gate,tray}=total(lit,proof.gates.length,proof.tray);
    const pairs=pair/120;
    const details=[['射出',aim],['左右',pair],['指定穴',gate],['回収',tray]];
    const book=stopped&&valid&&played&&current;
    const metric=run.online?run.mode===crew?'協力戦':'個人戦':run.kind==='challenge'?'挑戦状':'今月の台';
    put('title',!stopped?'パレード中断中':changed?'今月の自己ベスト！':metric+'　終演');
    put('earnedLabel','合計');put('unitLabel',unit);put('tally',scoretext(score));
    $('details').replaceChildren(...details.map(([k,v])=>{
      const pair=item('div');pair.append(item('dt',k),item('dd',scoretext(v)+unit));return pair;
    }));
    put('breakdown','左右成功 '+pairs+' 組　指定穴 '+proof.gates.length+' 回');
    const goalScore=run.kind==='challenge'?run.target:goal;
    const diff=goalScore==null?undefined:score-goalScore;
    const against=diff===undefined?'':diff===0?'同点！':diff>0?'目標を '+diff+unit+' 超えました':'目標まであと '+(-diff)+unit;
    put('remark',!stopped?'続きから再開できます。完走前の記録は残りません。':
      !valid?'記録を照合できませんでした。登録せず、前のデータを残しました。':
      !played?'メダルを投入すると記録が残ります。':
      run.online?'あなたの得点　'+scoretext(score)+unit:
      run.kind==='month'&&!current?'月が替わったため今回の記録は登録されません。':
      previous!=null&&current?'前の自己ベスト '+scoretext(previous)+unit+'　'+
        (score===previous?'同点':(score>previous?'＋':'−')+scoretext(Math.abs(score-previous))+unit):against);
    put('newAwards',book?prizes():'');
    put('saveInfo',park.note||(run.book?.unsaved?'このタブの通信途中記録は保存できません。':''));
    reveal('arrival',false);reveal('monthly',!!(book&&next?.league));
    reveal('invite',!!(valid&&played&&!run.online&&next?.share));
    reveal('resume',!stopped);reveal('retry',!run.online);
    reveal('quit',!run.online||!!run.left);reveal('visit',!!book);
    put('resume','続きから再開');
    $('monthly').onclick=()=>{
      if(!book)return;
      if(run.seed!==month()){put('saveInfo','月が替わりました。新しい台で挑戦してください。');return}
      next.league({mode:cup,label,score,unit,limit,proof,proofLabel});
    };
    $('invite').onclick=()=>{
      if(valid&&played&&!run.online)
        next.share({mode:cup,seed:run.seed,label,score,unit,params:{v:1}});
    };
    if(run.online)received(run);
    return stopped?'retry':'resume';
  }
  return {finishDay,standard,received};
}
