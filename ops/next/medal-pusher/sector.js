import {$,item,put,reveal} from '../../labs/arcade/hall.js';
import {signals,launch,section,acts,bars} from './signals.js';

export function sector(frame,canAnalyse,earlier){
  reveal('report',canAnalyse);
  $('report').open=false;
  if(!canAnalyse)return;
  const {proof,lit}=frame,plan=signals(proof.seed);
  const used=proof.rails.map(launch),holes=['左','中央','右'];
  const findHit=(k,tape)=>tape.gates.some(code=>section(Math.floor(code/3))===k);
  let hint;
  function readings(k,i){
    if(k>=acts)return '—';
    const rows=used.filter(q=>q.i===i&&section(q.tick)===k);
    const target=plan[k].light[i];
    const side=i?'右':'左';
    if(!rows.length){
      hint??='区間'+(k+1)+'は'+side+'からの射出がありません。目標の表示が「次」に変わると次の区間に届きます。';
      return '未投';
    }
    const best=rows.reduce((a,b)=>Math.abs(a.angle-target)<=Math.abs(b.angle-target)?a:b);
    const error=target-best.angle;
    if(Math.abs(error)>3)
      hint??='区間'+(k+1)+'は'+side+'の角度をあと'+Math.abs(error)+'°'+(error>0?'上げる':'下げる')+
        'と、目標の'+target+'°に合います。';
    return best.angle+'° / '+lit[k][i]+'点';
  }
  const table=$('reportBody');
  table.replaceChildren();
  for(let k=0;k<bars;k++){
    const tr=item('tr'),hit=findHit(k,proof);
    const title=k<acts?k+1:'落下'+(k+1-acts);
    tr.append(item('th',title),item('td',readings(k,0)),item('td',readings(k,1)),
      item('td',holes[plan[k].lane]+(hit?' ○':' ×')));
    tr.lastElementChild.dataset.hit=String(hit);
    if(k<acts){
      for(let i=0;i<2;i++)tr.children[1+i].dataset.hit=String(lit[k][i]===160);
    }
    table.append(tr);
  }
  const [silver,gold,balls]=proof.tray;
  const raw=silver*12+gold*60+balls*180;
  const diff=earlier==null?'':'　前の最高と比べて指定穴 '+
    (proof.gates.length>earlier.proof.gates.length?'＋':'')+(proof.gates.length-earlier.proof.gates.length)+' 回';
  put('pickedUp','銀 '+silver+' 枚　金 '+gold+' 枚　球 '+balls+' 個'+(raw>1400?'（回収は1,400点上限）':'')+diff);
  if(!hint){
    hint=proof.gates.length===bars?'全区間の目標を達成！ 余った投入で手前の金とボールを狙ってみよう。':
      '左右の目標を全区間で達成！ 予備が落ちたら、余った投入で指定穴の奥の列を押そう。';
  }
  put('hint',hint);
}
