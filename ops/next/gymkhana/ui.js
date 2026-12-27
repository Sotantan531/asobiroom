export const el=id=>document.getElementById(id);
export function add(parent,tag,label='',css=''){
  const v=document.createElement(tag);parent?.append(v);
  if(label!==null&&label!=='')v.textContent=String(label);
  if(css)v.className=css;
  return v;
}
export function button(node,title,action,css='',id=''){
  const v=add(node,'button',title,css);
  if(id)v.id=id;
  v.type='button';v.onclick=action;
  return v;
}
export function link(node,title,help,action,id,css=''){
  const v=button(node,'',action,'port-link '+css,id);
  const text=add(v,'span');
  add(text,'b',title);add(text,'small',help);
  add(v,'i','›').setAttribute('aria-hidden','true');
  return v;
}
export function check(parent,label,enabled,change){
  const row=add(parent,'label','','option');
  const input=add(row,'input');input.type='checkbox';
  input.checked=enabled;input.onchange=()=>change(input.checked);
  add(row,'span',label);
  return input;
}
export function choose(parent,title,options,index,action){
  const label=add(parent,'label','','option');
  add(label,'span',title);
  const select=add(label,'select');
  for(const [i,value] of options.entries())add(select,'option',value).value=String(i);
  select.value=String(index);
  select.onchange=()=>action(select.selectedIndex);
  return select;
}
export const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n);
export const pad=n=>String(n).padStart(2,'0');
export const two=parent=>add(parent,'div','','port-pair');
export const note=(parent,label)=>add(parent,'p',label,'small-note');
export const slogan=(parent,label)=>add(parent,'div',label,'port-kicker');
export const delta=value=>(value>0?'+':value<0?'−':'±')+(Math.abs(value)/1000).toFixed(3)+'秒';
