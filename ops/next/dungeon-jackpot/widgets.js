import {iconElement} from '/dev/refresh/labs/life-jackpot/paint.js';
import {labels,maxHP,stat} from '/dev/refresh/labs/dungeon-jackpot/adventure.js';
import {trials} from './journey.js';
import {orders} from './relics.js';
import {region,reachable} from './labyrinth.js';
import {empowered} from './duelist.js';

export const $=id=>document.getElementById(id);
export function el(parent,tag,text='',css=''){
  const node=document.createElement(tag);
  if(css)node.className=css;
  if(text!==''&&text!=null)node.textContent=text;
  parent?.append(node);
  return node;
}
export const group=(root,css='')=>el(root,'div','',css);
export const note=(root,s)=>el(root,'p',s,'spNote');
export const row=root=>group(root,'spRow');
export function button(parent,label,id,fn,css=''){
  const b=el(parent,'button',label,css);
  if(id)b.id=id;
  b.type='button';b.onclick=fn;return b;
}
export function icon(parent,name){
  const svg=iconElement(name);
  svg.setAttribute('aria-hidden','true');
  parent.append(svg);return svg;
}
export function option(parent,name,label,values,index,fn){
  const line=el(parent,'label','','spSelect');
  el(line,'span',label);
  const select=el(line,'select');select.id=name;
  for(const item of values)el(select,'option',item);
  select.selectedIndex=index;
  select.onchange=()=>fn(select.selectedIndex);
  return select;
}
export function facts(parent,entries){
  const bar=group(parent,'spFacts');
  for(const [title,value] of entries){
    const slot=group(bar);el(slot,'small',title);el(slot,'b',value);
  }
  return bar;
}
export const percent=v=>(v/10).toFixed(v%10?1:0)+'%';
export const description=s=>orders[s.order][0]+'　・　'+trials[s.trial]+'　・　'+(s.index+1)+'階';
export function stats(parent,s){
  const items=group(parent,'spStats');
  labels.forEach((label,index)=>{
    const line=group(items);el(line,'small',label);el(line,'b',index?stat(s,index):maxHP(s));
  });
}
export const picture=(s,kind)=>({
  kind,order:s.order,gear:s.loadout,area:region(s.index),spirits:s.spirits,
  ...(kind==='duel'?{enemy:s.duel.e,rage:empowered(s.duel)}:{}),
  ...(kind==='gates'?{doors:s.map[s.index],open:reachable(s),selected:s.choice?.lane}:{})
});
export function recap(m){
  const out=[m.name+(m.crit?'会心':'')+(m.dealt?' '+m.dealt:'')];
  if(m.heal)out.push('回復 '+m.heal);
  if(!m.enemy)out.push('撃破');
  else if(m.broke)out.push('構えを崩した');
  else out.push(m.dodge?'回避':m.intent+' −'+m.received);
  if(m.burn)out.push('炎 −'+m.burn);
  if(m.drain)out.push('気力 −1');
  return out.join(' ・ ');
}
