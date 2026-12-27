export const $=id=>document.getElementById(id);
export function el(parent,tag,value='',name=''){
  const node=document.createElement(tag);
  if(value||value===0)node.textContent=String(value);
  if(name)node.className=name;
  parent.append(node);return node;
}
export const row=(box,name='')=>el(box,'div','','wvRow '+name);
export const note=(box,value)=>el(box,'p',value,'wvNote');
export const section=box=>el(box,'div','','wvBlock');
export function button(box,text,id,fn,name=''){
  const b=el(box,'button',text,name);
  if(id)b.id=id;
  b.onclick=fn;
  return b;
}
export function select(box,desc,list,current,event,id){
  const element=el(box,'select');
  if(id)element.id=id;
  element.setAttribute('aria-label',desc);
  list.forEach((label,i)=>{
    const option=el(element,'option',label);
    option.value=i;
  });
  element.selectedIndex=current;
  element.onchange=()=>event(element.selectedIndex);
  return element;
}
export function option(box,label,choices,value,fn,id){
  const line=row(box,'wvSetting');
  el(line,'b',label);
  return select(line,label,choices,value,fn,id);
}
export function tags(box,entries){
  const line=row(box,'wvTags');
  for(const [label,value] of entries){
    const item=el(line,'span');
    el(item,'small',label);el(item,'b',value);
  }
  return line;
}
export function style(b,on){
  b.setAttribute('aria-pressed',String(!!on));
  return b;
}
export const format=t=>t.toLocaleString('ja-JP');
export const plural=(n,suffix)=>String(n)+suffix;
