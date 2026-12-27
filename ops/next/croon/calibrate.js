import {$,put,item,reveal,clock} from '../../labs/arcade/hall.js';
import {angle} from '../../labs/croon/book.js';
import {mark,digits} from './menus.js';
import {encode,decode,solve} from './mechanics.js';
import {timeline} from './path.js';

const power=()=>$('crPower').valueAsNumber;
const tilt=()=>$('crTilt').valueAsNumber;
export const slot=i=>i===0?12:i;
export const notation=t=>{
  const a=decode(t);
  return 'ばね '+a.power+' ・ '+angle(a.tilt)+' ・ 目盛り '+slot(a.phase);
};
const approach=['赤穴まで少し遠い軌道','赤穴に接近する候補','赤穴に近い金の候補'];
export class Calibrate{
  constructor(game){
    this.game=game;
    this.cache=new Map();
    this.gears=Array(12);
    for(let j=1;j<=12;j++){
      const i=j%12,b=item('button',String(j));
      b.id='crTooth'+i;
      b.append(item('span'));
      b.onclick=()=>{if(game.enabled){this.phase=i;this.tune()}};
      this.gears[i]=b;$('crTeeth').append(b);
    }
    $('crPower').oninput=$('crTilt').oninput=()=>{if(game.enabled)this.tune()};
    $('crFire').onclick=()=>game.fire();
    $('crGhost').onclick=()=>{this.show=!this.show;this.showTrail()};
    window.addEventListener('keydown',e=>{
      if(!game.page||clock.paused||e.altKey||e.ctrlKey||e.shiftKey||e.metaKey||e.defaultPrevented||
        e.target.closest?.('select,dialog,input,textarea'))return;
      if(e.code==='KeyC'){
        if(!e.repeat){
          const el=$('crCamera');
          el.selectedIndex=(el.selectedIndex+1)%el.options.length;game.table.aim(el.value);
        }
        e.preventDefault();return;
      }
      if(e.code==='Space'&&!e.target.closest?.('button')){
        if(game.page==='Live'){e.preventDefault();if(!e.repeat)game.fire()}
        else if(game.page==='Replay'){e.preventDefault();if(!e.repeat)$('crPlay').click()}
        return;
      }
      if(!game.enabled)return;
      switch(e.code){
        case 'ArrowLeft':this.phase=(this.phase+11)%12;break;
        case 'ArrowRight':this.phase=(this.phase+1)%12;break;
        case 'KeyA':$('crPower').stepDown();break;
        case 'KeyD':$('crPower').stepUp();break;
        case 'ArrowUp':$('crTilt').stepUp();break;
        case 'ArrowDown':$('crTilt').stepDown();break;
        default:return;
      }
      e.preventDefault();this.tune();
    });
  }
  get token(){return encode(power(),tilt(),this.phase)}
  fill(t){
    const a=decode(t);
    this.phase=a.phase;
    $('crPower').value=a.power;
    $('crTilt').value=a.tilt;
    put('crEnergy',a.power+'/6');
    put('crGradient',(a.tilt===0?'水平':a.tilt>0?'手前 ':'奥 ')+angle(a.tilt));
  }
  group(board){
    const {kind,s,speed,dir}=board;
    const key=[kind,s,speed,dir,power(),tilt()].join(',');
    if(!this.cache.has(key)){
      const list=this.gears.map((b,i)=>solve(board,encode(power(),tilt(),i)).guide);
      if(this.cache.size>=36)this.cache.delete(this.cache.keys().next().value);
      this.cache.set(key,list);
    }
    const list=this.cache.get(key);
    this.gears.forEach((b,i)=>{
      b.dataset.hint=list[i];b.lastChild.textContent=['','◇','◆'][list[i]];
      b.setAttribute('aria-label','目盛り '+slot(i)+'　'+approach[list[i]]);
      mark(b,i===this.phase);
    });
    return list;
  }
  showTrail(){
    reveal('crGhost',!!this.ghost);
    mark($('crGhost'),this.show);
    this.game.host.run();
  }
  prepare(board,previous,message,config){
    this.board=board;this.ghost=previous;this.show=!!previous;
    const {run,album,host,session}=this.game;
    if(!previous&&!session&&run.spec.target==null&&run.spec.type==='star'){
      const best=album.best(run.spec);
      const hit=best?.rows.find(r=>r.hit&&r.board.s===board.s);
      if(hit)this.ghost=timeline(host,board,solve(board,hit.t,true),false);
    }
    put('crGhost',previous?'前の跡':'保存の跡');
    this.showTrail();
    this.fill(config??previous?.shot.command??(this.game.run.spec.id===0?109:26));
    this.tune(message,true);
  }
  tune(message='',silent=false){
    const {host,session,run}=this.game;
    const t=this.token;
    this.fill(t);
    const list=this.group(this.board);
    const shot=solve(this.board,t,true);
    const chosen=shot.guide;
    if(!silent){
      host.music.unlock();
      host.music.tone(328+slot(this.phase)*20,.057,.022,0,'triangle',280);
    }
    this.game.setShot(this.board,shot,false);
    const plate=(this.board.s===2?'奥':'手前')+'の赤穴へ';
    const state=!list.includes(2)?'金の候補なし。ばねか傾斜を変えてみよう。':
      chosen===2?'◆ 金の候補。発射してみよう。':chosen===1?'◇ 接近の候補。◆はさらに赤穴に近づきます。':'◆の目盛りを選んでみよう。';
    const same=this.ghost?.shot.command===t;
    put('crMark',session?.notice||plate);
    put('crDiagnostic','目盛り '+slot(this.phase)+' ／ 12');
    put('crMessage',message||(same?'前と同じ軌道。ひとつだけ設定を変えて比べよう。':state));
    this.totals(run.stock,run.score,run.passes);
    this.game.controls();
  }
  totals(left,score,passes){
    const {run,drill}=this.game;
    put('crLeft',drill?'練習 '+(drill.count+1)+'球目':'残り '+left+'球');
    put('crStage',drill?'赤入賞 '+drill.hits+'回':passes+' / '+run.spec.boards.length+' 段');
    put('crScore',drill?'記録なし':digits(score)+' 点');
  }
  during(data,row){
    const {run,session}=this.game;
    this.fill(row.t);this.group(row.board);
    this.totals(run.stock,run.score-row.points,run.passes-Number(row.hit));
    put('crMark',session?.coop?((run.rows.length-1)%session.seat.count+1)+'Pの発射':'転がりを追跡中');
    put('crMessage',notation(row.t));
    reveal('crGhost',false);
  }
  controls(){
    const {enabled,flight,session}=this.game;
    for(const input of [...this.gears,$('crPower'),$('crTilt')])input.disabled=!enabled;
    const button=$('crFire');
    button.disabled=!enabled&&!flight;
    put('crFire',flight?'最後まで送る':enabled?'発射':session?.pending?'送信中':'観戦中');
    if(!flight&&session?.notice)put('crMark',session.notice);
  }
}
