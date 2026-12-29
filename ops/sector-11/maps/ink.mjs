export const palette = {
  ink:'#09151d', edge:'#a5906d', rule:'#665e4e', gold:'#e6bd7b', ivory:'#f4ebcf',
  label:'#ebdfbd', faint:'#99b4b7', soft:'#aac3ca', dim:'#758e98', trace:'#496a76',
  ice:'#81cddd', blue:'#79a6d3', jade:'#8edbc1', coral:'#e38c77', violet:'#bea1d8',
  timber:'#95735b', cut:'#d7c9a6', carpet:'#64383f', floor:'#19323e', brass:'#b99b66',
};
export const C=palette;
export const lockColor={key:C.gold,lever:C.jade,altar:C.violet,dial:C.coral,bookSwitch:C.ice};
export const tint = room => {
  if (['court','cloister','tower','belfry','procession','confession','vespers'].includes(room))return '#1a393a';
  if (['east','reading','library','abbot','cells','archive','scriptorium','refectory','kitchen'].includes(room))return '#263141';
  if (['altar','choir','seal'].includes(room))return '#403439';
  if (['chapel','ossuary','undercroft','works','cellar'].includes(room))return '#243940';
  if (room==='escape')return '#3a3136';
  return C.floor;
};
export const n=v=>Number(v.toFixed(2));
const attrs=(color,width)=>color?` stroke="${color}" stroke-width="${n(width)}"`:'';
export function escape(value) {
  return String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}
export const group=(inside,att='')=>`<g ${att}>${inside}</g>`;
export const pose=(x,y,rot=0,s=1)=>`transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)}) scale(${n(s)})"`;
export const translate=(inside,x,y,rot=0,s=1,att='')=>group(inside,pose(x,y,rot,s)+' '+att);
export const line=(x1,y1,x2,y2,stroke=C.rule,width=1,att='')=>`<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" fill="none"${attrs(stroke,width)} ${att}/>`;
export const path=(d,fill='none',stroke,width=1,att='')=>`<path d="${d}" fill="${fill}"${attrs(stroke,width)} ${att}/>`;
export const rect=(x,y,w,h,fill='none',stroke,width=1,att='')=>`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${attrs(stroke,width)} ${att}/>`;
export const ellipse=(x,y,rx,ry,fill='none',stroke,width=1,att='')=>`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}"${attrs(stroke,width)} ${att}/>`;
export const circle=(x,y,r,fill='none',stroke,width=1,att='')=>ellipse(x,y,r,r,fill,stroke,width,att);
export const diamond=(x,y,r,fill,stroke,width=1)=>poly([[x-r,y],[x,y-r],[x+r,y],[x,y+r]],fill,stroke,width);
export const trail=(pts,close=false)=>pts.map(([x,y],i)=>(i?'L':'M')+n(x)+' '+n(y)).join('')+(close?'Z':'');
export const poly=(pts,fill='none',stroke,width=1,att='')=>path(trail(pts,true),fill,stroke,width,att);
export const trace=(pts,stroke,width=1,att='')=>path(trail(pts), 'none',stroke,width,att);
export const txt=(x,y,t,size=24,fill=C.label,anchor='start',extra='')=>`<text x="${n(x)}" y="${n(y)}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" ${extra}>${escape(t)}</text>`;
export const lat=(x,y,t,size=20,fill=C.gold,anchor='start',spacing=1.5,extra='')=>txt(x,y,t,size,fill,anchor,`class="roman" letter-spacing="${spacing}" ${extra}`);
export const tether=(title,body,attrs='')=>group(`<title>${escape(title)}</title>`+body,attrs);
export const use=(id,x=0,y=0,a=0,s=1,extra='')=>`<use href="#${id}" xlink:href="#${id}" ${pose(x,y,a,s)} ${extra}/>`;
export function ornament(x0,y,x1) {
  let v=line(x0,y,x1,y,C.rule,1.35);
  const x=(x0+x1)*.5;
  for(const sign of [1,-1]) {
    v+=path(`M${x+sign*62} ${y}q${-sign*29} 0 ${-sign*39} -5t${-sign*18} 5q${sign*7} 11 ${sign*20} 4t${sign*38} -4`,'none',C.edge,1.5);
    v+=diamond(x+sign*67,y,3.7,C.edge);
  }
  return v+diamond(x,y,8,C.ink,C.edge,1.4)+diamond(x,y,3.5,C.gold);
}
export function heading(x,y,title,latin,width) {
  return diamond(x+5,y+1,5.3,C.gold)+txt(x+24,y,title,27,C.ivory,'start','letter-spacing="1"')+
    lat(x+width,y+1,latin,16,C.edge,'end',2)+
    line(x,y+26,x+width,y+26,C.rule,1.3)+line(x,y+26,x+82,y+26,C.gold,1.5);
}
export function badge(x,y,code,r=16,stroke=C.gold) {
  return circle(x,y,r,C.ink,stroke,1.5)+
    lat(x,y+.7,code,Math.round(r*1.22),C.ivory,'middle',0,'font-weight="bold"');
}
function compass() {
  let s=circle(0,0,32,C.ink,C.edge,1)+circle(0,0,29,'none',C.rule,.8)+circle(0,0,22,'none',C.edge,1);
  for(let a=0;a<360;a+=7.5)s+=translate(line(0,-29,0,a%45===0?-22:-26,C.gold,a%45===0?1.7:.8),0,0,a);
  for(let a=45;a<360;a+=90)s+=translate(poly([[-4,-5],[0,-26],[4,-5],[0,1]],C.edge,C.rule,.9),0,0,a);
  for(let a=0;a<360;a+=90)s+=translate(path('M-7 -7L0 -42L7 -7L0 0Z',C.ink,C.gold,1.15)+path('M0 0L0 -42L-7 -7Z',C.gold),0,0,a);
  return s+circle(0,0,5,C.ink,C.gold)+diamond(0,0,2.6,C.gold);
}
function frames(w,h) {
  const corners=[[0,0,0],[w,0,90],[w,h,180],[0,h,270]];
  let s=rect(0,0,w,h,'url(#paper)')+rect(0,0,w,h,'url(#grain)')+
    rect(28,28,w-56,h-56,'none',C.edge,1.2)+rect(36,36,w-72,h-72,'none',C.rule,.9);
  const knot=path('M117 28H28V117M48 28Q38 46 14 20Q42 46 28 48M28 90Q15 67 39 54T54 39Q65 16 90 28M24 12L36 24L24 36L12 24Z','none',C.edge,1.4)+
    path('M36 36Q32 62 44 55Q55 44 59 36M36 42Q38 45 43 47Q42 40 36 36M96 28L105 25L114 28L105 31ZM28 96L31 105L28 114L25 105Z',C.brass,C.brass,.65);
  for(const [x,y,a] of corners)s+=translate(knot,x,y,a);
  return s;
}
export function definitions() {
  return `<defs>
  <style>
    @font-face{font-family:Survey;src:url(data:font/woff2;base64,@@FONT@@) format("woff2");font-weight:400}
    text{font-family:Survey,"Noto Serif CJK JP","Hiragino Mincho ProN","Yu Mincho",serif;dominant-baseline:central}
    .roman{font-family:"Liberation Serif",Georgia,"Times New Roman",serif;font-variant-numeric:lining-nums tabular-nums}
    .halo{stroke:#07131d;stroke-width:6;paint-order:stroke fill;stroke-linejoin:round}
    .roomName{stroke:#09171f;stroke-width:7;paint-order:stroke fill;stroke-linejoin:round}
    .mono{font-family:"Liberation Mono",monospace}
    path{stroke-linejoin:round}
  </style>
  <radialGradient id="paper"><stop stop-color="#122631"/><stop offset="1" stop-color="#07141c"/></radialGradient>
  <pattern id="grain" width="19" height="23" patternUnits="userSpaceOnUse">
    <path d="M0 3h19M0 11h19M0 17h19M7 0v23" stroke="#bfd8cb" stroke-width=".45" opacity=".026"/>
    <path d="M3 4h1M15 3h1M8 16h1M17 18h1" stroke="#dbc9ae" stroke-width=".6" opacity=".095"/>
  </pattern>
  <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
    <path d="M1 0V6" stroke="#41392e" stroke-width=".96" opacity=".55"/>
  </pattern>
  <pattern id="water" width="19" height="12" patternUnits="userSpaceOnUse">
    <path d="M3 2H13M9 7H19" stroke="#86b5c7" stroke-width="1" opacity=".35"/>
  </pattern>
  <pattern id="shadow" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
    <path d="M1 0V11" stroke="#72858c" stroke-width="1.15" opacity=".38"/>
  </pattern>
  <pattern id="parquet" width="18" height="36" patternUnits="userSpaceOnUse">
    <path d="M0 0V36M9 0V36M0 2H9M9 19H18" stroke="#d6b38a" stroke-width="1.1" opacity=".17"/>
  </pattern>
  <pattern id="chess" width="32" height="32" patternUnits="userSpaceOnUse">
    <path d="M0 0H16V16H0ZM16 16H32V32H16Z" fill="#85ada9" opacity=".19"/>
  </pattern>
  <pattern id="slabs" width="42" height="42" patternUnits="userSpaceOnUse">
    <path d="M0 0H42V42M0 21H42M21 0V42" stroke="#91aab4" stroke-width=".9" opacity=".15" fill="none"/>
  </pattern>
  <g id="rose">${compass()}</g>
  </defs>`;
}
export function sheet({number,title,kicker,subtitle,width=2400,height=1800,footer='',note='',body,hash,north=true}) {
  let frame=frames(width,height);
  const corner=width-105;
  frame+=circle(116,92,42,'none',C.edge,1.25)+circle(116,92,37,'none',C.rule,1.1)+lat(116,90,'11',54,C.gold,'middle',-1);
  frame+=lat(188,64,kicker,19,C.brass,'start',3.2)+txt(185,109,title,43,C.ivory,'start','letter-spacing="3.2"');
  frame+=txt(900,98,subtitle,22,C.soft);
  frame+=lat(width-208,65,'SECTOR 11   /   THE SILENT CATHEDRAL',19,C.edge,'end',2.25);
  frame+=txt(width-208,108,'隔離区画 11　沈黙の聖堂',23,C.label,'end','letter-spacing="2"');
  frame+=use('rose',corner,99,0,.92);
  if(north)frame+=lat(corner,52,'N',18,C.gold,'middle',0);
  frame+=ornament(69,155,width-69);
  frame+=line(69,height-91,width-69,height-91,C.rule,1.2);
  frame+=txt(79,height-62,footer,19,C.soft);
  if(note)frame+=txt(1170,height-62,note,18,C.soft,'middle');
  frame+=lat(width-285,height-62,'SURVEY   '+hash.toUpperCase(),16,C.dim,'end',1.45);
  frame+=line(width-256,height-79,width-256,height-47,C.edge,1.3);
  frame+=lat(width-84,height-63,'PLATE  0'+number+'  /  05',23,C.gold,'end',2.1);
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escape(title)}"><title>${escape(title)}｜隔離区画11　沈黙の聖堂</title><desc>${escape(subtitle)}。ゲーム内の測量データから作成した設計図。</desc>${definitions()}${frame}${body}</svg>`;
}
