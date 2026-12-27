import {el,note,button,group,row,picture,icon,description,recap} from './widgets.js';
import {allowed,forecast,weak,command,empowered,intent,scorch} from './duelist.js';
const band=(a,b)=>a===b?String(a):a+'〜'+b;
const icons=['blade','spells','shield','heart','bolt'];
const colors=['#ffd497','#c2abff','#92cef5','#8bead2','#ffd567'];
export function battle(ui,s){
  const d=s.duel,e=d.e;
  const plan=intent(d),action=plan.name;
  const base=forecast(s,3);
  const next=plan.status==='void'?'撃破しないと塔が崩れます':
    (plan.heavy?'大技　':'反撃　')+action+'　'+band(base.min,base.max)+'ダメージ';
  const text=plan.status==='burn'?'炎上に注意。防御か構え崩しで阻止。':
    plan.status==='drain'?'気力を奪う技。防御か構え崩しで阻止。':plan.status==='void'?'最後の1手です。':
    (d.last?.charge?'守護者が覚醒。':'')+'弱点は'+command(s,weak(d))+'。構えを崩すと反撃なし。';
  const box=ui.screen('duel',description(s)+'　・　'+(d.turn+1)+'手目',
    e.name+(empowered(d)?'　覚醒':''),'');
  ui.show(picture(s,'duel'),d.last?recap(d.last):'弱点　'+command(s,weak(d))+'　・　構え '+d.left);
  const danger=group(box,'spDanger');
  el(danger,'b',next,plan.heavy?'spUrgent':'');
  el(danger,'span',text);
  if(d.burn)el(danger,'span','炎上　残り'+d.burn+'手 ・ 毎手HP −'+scorch(s)+'。薬で解除。','spUrgent');
  if(d.guarded||d.opening)el(danger,'small',[d.guarded?'防御後強化':'',d.opening?'構え崩し成功　次の攻撃1.3倍':''].filter(Boolean).join(' ・ '),'spSafe');
  const buttons=group(box,'spMoves');
  for(let i=0;i<5;i++){
    const p=forecast(s,i);
    const b=button(buttons,'','spirePick'+i,()=>ui.put([i]));
    b.disabled=!allowed(s,i);
    b.style.setProperty('--sp-color',colors[i]);
    if(i===4&&!b.disabled)b.className='wide';
    const label=el(b,'b');icon(label,icons[i]);
    el(label,'span',command(s,i)+(i===3?' ×'+s.potions:i===4?'　気力 '+s.power+'/3':''));
    if(i===4&&b.disabled){el(b,'small','奥義は気力3で発動');continue;}
    const detail=i===3?'回復 ＋'+p.heal:band(p.lo,p.hi)+' ・ 構え −'+p.poise;
    el(b,'small',detail);
    const message=p.lo>=d.hp?'撃破圏内':p.breaks&&plan.status!=='void'?'構えを崩す':
      i===2?'反撃 '+band(p.min,p.max):i===3?d.burn?'炎上を消す':'被弾に注意':weak(d)===i?'弱点':'通常';
    el(b,'strong',i===3&&b.disabled?s.potions?'HPは満タン':'残りなし':message);
  }
  note(box,'数値は会心・回避前の範囲。剣と魔法で気力＋1、防御は＋2。防御は次の攻撃も強化します。');
  if(plan.status!=='void')note(box,'次の反撃予定　'+intent(d,1).name+'。覚醒すると予定が変わります。');
  ui.foot('装備と能力','spireBag',()=>ui.kit(s));
  ui.foot('戦闘履歴','spireLog',()=>{
    const slot=ui.screen('log',description(s),'戦闘履歴','同じ戦闘中の手だけを表示します。');
    ui.show(picture(s,'duel'),e.name+'　・　'+d.turn+'手');
    const turns=s.log.at(-1).turns;
    if(!turns.length)note(slot,'まだ行動していません。');
    for(let i=turns.length-1;i>=0;i--){
      const turn=turns[i];const item=group(slot,'spBlock');
      el(item,'b',(i+1)+'手　'+recap(turn));note(item,'HP '+turn.hp+'　敵HP '+turn.enemy+'　出目 '+turn.n);
    }
    ui.foot('戻る','spireBack',ui.navigate,true);
  });
  ui.foot('遊び方','spireGuide',()=>ui.rules(ui.navigate));
}
