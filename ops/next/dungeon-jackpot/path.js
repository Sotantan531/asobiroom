import {el,note,button,group,row,picture,icon} from './widgets.js';
import {regions,region,reachable,labelOf,sigil,wisps} from './labyrinth.js';
const roman='ⅠⅡⅢ';
const available=(r,s)=>r.index===s.index?reachable(s).includes(r.lane):true;
const badge=(c)=>c.spirit?'灯・'+sigil[c.kind][0]:sigil[c.kind][0];
const color=c=>c.spirit?'#ffe299':sigil[c.kind][1];
export function routePage(ui,s){
  const area=region(s.index),routes=s.map[s.index],boss=routes.length===2;
  const box=ui.screen('route',(s.index+1)+'階　・　'+regions[area][0],
    boss?routes[0].foe.name+'の大扉':'進む扉を選ぶ',
    boss?'守護者は同じ。強化したい能力に合わせて大扉を選ぼう。':
    routes.some(r=>r.spirit&&available(r,s))?'灯のある部屋を探索すると精を救出できます。':regions[area][1]);
  const data=picture(s,'gates');
  const show=index=>ui.show({...data,selected:index},index==null?'扉を直接タップしても進めます':routes[index].name);
  show(null);
  for(const [i,route] of routes.entries()){
    if(!available(route,s))continue;
    const btn=button(box,'','spirePick'+i,()=>ui.put([i]),'spChoice');
    btn.style.setProperty('--sp-color',sigil[route.kind][1]);
    const near=()=>show(i);
    btn.onpointerenter=event=>{if(event.pointerType==='mouse')near();};btn.onfocus=near;
    icon(btn,route.kind);
    const item=group(btn),top=group(item,'spTitleRow');
    el(top,'b',roman[i]+'　'+(boss?route.name:badge(route)));el(top,'em',labelOf(route)+' ↑');
    if(!boss){
      const next=route.next.map(j=>s.map[s.index+1][j]);
      const detail=route.foe?route.foe.name+'と戦闘':sigil[route.kind][2];
      el(item,'small',detail);
      el(item,'small','次　'+(next[0]?.kind==='boss'?next[0].foe.name:next.map(badge).join(' ／ ')));
    }
  }
  if(s.index===0)note(box,'矢印の能力は10以上の出目が増えます。選択を確定するたびに自動保存。');
  ui.foot('塔の地図','spireMap',()=>mapPage(ui,s,area,ui.navigate));
  ui.foot('装備と能力','spireBag',()=>ui.kit(s));
  ui.foot('遊び方','spireGuide',()=>ui.rules(ui.navigate));
}
function drawMap(parent,s,area){
  function node(tag,attrs,root){
    const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [name,value] of Object.entries(attrs))n.setAttribute(name,value);
    root.append(n);return n;
  }
  const svg=node('svg',{viewBox:'0 0 334 320',class:'spTree',role:'img','aria-label':regions[area][0]+'の橋と分岐'},parent);
  const layer=node('g',{},svg);
  const start=area*4,end=start+4;
  const point=r=>[78+99*(r.lane+(r.kind==='boss'?.5:0)),43+78*(r.index-start)];
  for(let floor=start;floor<end;floor++){
    const here=floor===s.index;
    const tag=node('text',{x:12,y:point(s.map[floor][0])[1]+5,fill:here?'#ffe69c':'#bdbfd5','font-size':14},svg);
    tag.textContent=floor+1+'階';
    for(const d of s.map[floor]){
      const [x,y]=point(d),walked=s.path[floor]===d.lane;
      const live=here&&(s.path[floor]===undefined?available(d,s):walked);
      const muted=floor<=s.index&&!walked&&!live;
      if(floor<end-1){
        for(const j of d.next){
          const [u,v]=point(s.map[floor+1][j]);
          const followed=walked&&s.path[floor+1]===j;
          node('path',{d:'M'+x+' '+(y+11)+'C'+x+' '+(y+47)+' '+u+' '+(v-47)+' '+u+' '+(v-12),
            fill:'none',stroke:followed?'#fddd88':live?'#85d8ca':'#49536d','stroke-width':followed?4:live?3:1.7},layer);
        }
      }
      const group=node('g',{opacity:muted?.55:1},svg);
      node('rect',{x:x-38,y:y-20,width:76,height:40,rx:7,fill:live?'#173e46':'#20273a',
        stroke:walked?'#fad480':live?'#84e4d3':'#505b72','stroke-width':walked||live?2:1},group);
      const text=(str,dy,fill,size)=>{node('text',{x,y:y+dy,'text-anchor':'middle',fill,'font-size':size},group).textContent=str;};
      text(d.kind==='boss'?roman[d.lane]+' 守護者':badge(d),-2,color(d),d.spirit?12:13.5);
      text(labelOf(d),13,'#e9e6ef',11);
    }
  }
}
export function mapPage(ui,s,area,back){
  const box=ui.screen('map','地図　・　塔の番号 '+s.seed,regions[area][0],
    '上から下へ橋をたどります。金は通った扉、緑は今選べる扉です。',null);
  const spirit=s.map.slice(4*area,4*area+4).flat().find(c=>c.spirit);
  ui.show({...picture(s,'hero'),area},wisps[area][0]+'　・　'+wisps[area][1]);
  const tabs=row(box);
  regions.forEach((r,i)=>{
    const b=button(tabs,(i*4+1)+'〜'+(i*4+4)+'階','spireRegion'+i,()=>mapPage(ui,s,i,back));
    b.setAttribute('aria-pressed',String(i===area));
  });
  drawMap(box,s,area);
  note(box,wisps[area][0]+'　'+(s.spirits.includes(area)?'救出済み':
    (spirit.index+1)+'階の扉 '+roman[spirit.lane]+' にいます。'));
  const details=el(box,'details');el(details,'summary','扉ごとの行き先');
  for(const r of s.map.slice(4*area,4*area+4).flat()){
    const next=r.next.map(n=>roman[n]).join('、');
    note(details,(r.index+1)+'階 '+roman[r.lane]+' '+badge(r)+' → '+(next||'魔竜を討伐して登頂'));
  }
  ui.foot('戻る','spireBack',back,true);
}
