import { C,n,circle,line,poly,diamond,txt,lat,translate,group,path,tint,trace,tether,badge,ellipse,heading,lockColor,sheet } from './ink.mjs';
import { decks,levelOf } from './atlas-data.mjs';
import { corners,along } from './survey.mjs';
import { masonry,furniture,tread,isCut } from './floorwork.mjs';
import { aperture,northCuts,elevation } from './elevation.mjs';

const deg=Math.PI/180;
const c=Math.cos(26*deg),s=Math.sin(26*deg),up=Math.cos(23*deg),flat=Math.sin(23*deg);
const ppm=17.65,origin=889,base={'1':715,'0':1429,'-1':2105};
const depth=(x,z)=>s*x+c*z;
const project=(l,x,y,z)=>[origin+ppm*(c*x-s*z),base[l]+ppm*(depth(x,z)*flat-(y-decks[l].base)*up)];
const iso=(l,q,y)=>q.map(([x,z])=>project(l,x,y,z));
function solid(l,pts,y,h,top,front,side,edge='#85979a',w=.84) {
  let v='';
  const upper=iso(l,pts,y+h),lower=iso(l,pts,y);
  const area=pts.reduce((sum,[x,z],i)=>{const [a,b]=pts[(i+1)%pts.length];return sum+x*b-a*z;},0);
  for (let i=0;i<pts.length;i++){
    const j=(i+1)%pts.length;
    const da=pts[j][0]-pts[i][0],db=pts[j][1]-pts[i][1];
    if((s*db-c*da)*area>0)v+=poly([upper[i],upper[j],lower[j],lower[i]],Math.abs(da)>Math.abs(db)?front:side,edge,w);
  }
  return v+poly(upper,top,edge,w);
}
function rounded(l,q,y,h,r,top,front,side,edge,faces=10) {
  const shape=Array.from({length:faces},(_,i)=>[q.x+r*Math.cos(i*2*Math.PI/faces),q.z+r*Math.sin(i*2*Math.PI/faces)]);
  return solid(l,shape,y,h,top,front,side,edge,.65);
}
function turned(l,q,y,h,r) {
  const [x,z]=project(l,q.x,y+h,q.z),high=h*ppm*up,R=r*ppm,b=R*flat;
  const body=path(`M${n(x-R)} ${n(z)}V${n(z+high)}a${n(R)} ${n(b)} 0 0 0 ${n(2*R)} 0V${n(z)}Z`,'#716d60','#c2ac88',.72);
  let v=body;
  if(h>.94){
    v+=line(x-R*.64,z,x-R*.64,z+high+b*.78,C.label,.82);
    v+=line(x+R*.47,z,x+R*.47,z+high+b*.82,'#3e403d',1.8);
  }
  return v+ellipse(x,z,R,b,C.cut,C.label,.7);
}
function column(l,q) {
  const low=Math.max(q.y,decks[l].base);
  const max=q.style==='nave'||q.room==='nave'?l===0?5.76:13.34:low+1.86;
  const height=Math.min(q.y+q.h,max)-low;
  if(height<=0)return '';
  let s=turned(l,q,low,.23,q.r)+turned(l,q,low+.23,height-.48,q.r*.78);
  return s+turned(l,q,low+height-.25,.25,q.r);
}
function ribs(l,q) {
  let pts=[];
  for(let i=0;i<=24;i++) {
    const a=i/24,t=Math.abs(2*a-1);
    const x=q.x1+(q.x2-q.x1)*a,z=q.z1+(q.z2-q.z1)*a;
    const y=q.y+q.rise*Math.sqrt(Math.max(0,1-.6*t-.4*t*t));
    pts.push(project(l,x,y,z));
  }
  const w=q.radius*ppm*1.55;
  return trace(pts,'#303e3e',w+1.8)+trace(pts,'#a49478',w)+trace(pts.map(([x,z])=>[x,z-.95]),'#e9cfa2',1);
}
function vaultLines(l,bay) {
  let s='';
  for(const [i,{points}] of bay.paths.entries()) {
    if(i===3||i===5||i===4&&bay.z<15)continue;
    const pts=points.map(([x,y,z])=>project(l,bay.x+x,bay.y+y,bay.z+z));
    s+=trace(pts,i<2?C.cut:C.edge,i<2?1.7:1.15);
  }
  const crown=bay.paths[0].points[Math.floor(bay.paths[0].points.length/2)];
  s+=circle(...project(l,bay.x+crown[0],bay.y+crown[1],bay.z+crown[2]),3,C.gold,C.cut,1);
  return group(s,'opacity=".68"');
}
function staff(l,q) {
  const dx=Math.cos(q.rot)*q.w/2,dz=-Math.sin(q.rot)*q.w/2;
  const a=project(l,q.x-dx,q.y+q.h,q.z-dz),b=project(l,q.x+dx,q.y+q.h,q.z+dz);
  const posts=Math.max(1,Math.round(q.n/2));
  let v='';
  for(let i=0;i<=posts;i++) {
    const t=2*i/posts-1;
    const start=project(l,q.x+dx*t,q.y,q.z+dz*t),end=project(l,q.x+dx*t,q.y+q.h,q.z+dz*t);
    v+=line(...start,...end,C.edge,1.1);
  }
  return v+line(...a,...b,C.cut,1.55);
}
function detail(l,q) {
  const stone=['altar','dial','mill','tomb','bones','pedestal','collapse','hearth','reliquary'].includes(q.kind);
  const top=stone?'#a7a594':'#906848',face=stone?'#536264':'#674335',side=stone?'#3c4850':'#4f3532';
  const edge=stone?'#c9c4a9':'#cd9866';
  const hi=Math.min(q.h,q.kind==='organ'?4.5:2);
  if(q.kind==='barrel')return turned(l,q,q.y,hi,q.w*.5);
  if(q.kind==='pew') {
    const seat=solid(l,corners(q),q.y,.47,top,face,side,edge,.65);
    const back={...q,d:.094,z:q.z-.26*Math.cos(q.rot),x:q.x-.26*Math.sin(q.rot)};
    return seat+solid(l,corners(back),q.y+.46,.54,top,face,side,edge,.6);
  }
  let v=solid(l,corners(q),q.y,hi,top,face,side,edge,.66);
  if(q.kind==='tomb')v+=solid(l,corners({...q,w:q.w*.78,d:q.d*.86}),q.y+hi,.12,top,face,side,edge,.65);
  if(q.kind==='shelf'||q.kind==='organ'){
    const [a,b,d]=corners(q).slice(1),p=Math.abs(a[0]-b[0])>Math.abs(b[0]-d[0])?[a,b]:[b,d];
    for(let i=1;i<4;i++)v+=trace(iso(l,p,q.y+i*hi/4),edge,.65);
  }
  return v;
}
function floorArt(l,q) {
  const points=corners(q),base=solid(l,points,q.y-q.thickness,q.thickness,tint(q.room),'#47575a','#354047','#8a998d',1);
  const hatch=q.room==='procession'?'chess':q.material==='wood'?'parquet':'slabs';
  return group(base+poly(iso(l,points,q.y),'url(#'+hatch+')'),`data-axon-slab="${q.room}"`);
}
function lane(l,f,i) {
  const height=(f.y2-f.y1)/f.steps;
  const bottom=f.y1+i*height;
  return solid(l,tread(f,i),bottom-.12,height+.12,i%2?'#438375':'#467865','#294944','#24373d','#a0d7bd',.85);
}
function light(l,q) {
  const pos=project(l,q.x,q.y,q.z);
  // The wall surface is spanned by its local tangent and a vertical basis.
  const dx=Math.cos(q.rot),dz=-Math.sin(q.rot);
  const mat=[c*dx-s*dz,(s*dx+c*dz)*flat,0,up,...pos].map(v=>v.toFixed(4)).join(' ');
  return group(aperture(q,ppm),`transform="matrix(${mat})" opacity=".87"`);
}
function assemble(data,l) {
  const {m}=data,tier=decks[l].base;
  const here=q=>levelOf(q.y)===l;
  let v='';
  const objects=[];
  function send(q,svg,bias=0) {objects.push([depth(q.x,q.z)+bias,svg]);}
  // Main slabs and horizontal surface marks. Exterior floor faces remain
  // visible when the plates are exploded.
  const floors=m.floors.filter(here).sort((a,b)=>a.y-b.y||depth(a.x,a.z)-depth(b.x,b.z));
  for(const q of floors)v+=poly(iso(l,corners(q),q.y-.68),'#071218','#071218',10,'opacity=".76"');
  for(const q of floors)v+=floorArt(l,q);
  for(const q of m.rugs.filter(here))v+=poly(iso(l,corners(q),q.y+.02),C.carpet,'#b47b57',1.28);
  for(const q of m.water.filter(here)) {
    const [x,z]=project(l,q.x,q.y+.03,q.z);
    v+=group(ellipse(0,0,.5*q.w*ppm,.5*q.d*ppm,'url(#water)',C.trace,1.12),`transform="translate(${n(x)} ${n(z)}) scale(1 ${flat.toFixed(5)}) rotate(26)" opacity=".78"`);
  }
  for(const q of m.boxes.filter(q=>masonry.has(q.kind)&&isCut(q,l))) {
    const low=Math.max(q.y,tier-(q.room==='chapel'?2:0)),high=tier+1.54;
    if(high<=low)continue;
    const count=Math.ceil(q.w/3.2);
    for(let i=0;i<count;i++){
      const dist=q.w*((i+.5)/count-.5);
      const part={...q,w:q.w/count,x:q.x+Math.cos(q.rot||0)*dist,z:q.z-Math.sin(q.rot||0)*dist};
      send(part,solid(l,corners(part),low,high-low,C.cut,'#786f5d','#494e4d','#c9be9c',.83));
    }
  }
  for(const q of m.boxes.filter(q=>furniture.has(q.kind)&&here(q)))send(q,detail(l,q));
  for(const q of m.rails.filter(here))send(q,staff(l,q),-.1);
  for(const q of m.piers.filter(q=>isCut(q,l)))send(q,column(l,q));
  for(const q of m.cylinders.filter(q=>here(q)&&['jet','fountain','figure','tree'].includes(q.kind))) {
    let item='';
    if(q.kind==='fountain')item+=rounded(l,q,q.y,q.h,q.r,'#325869','#817762','#655a4f',C.edge,18);
    else item+=turned(l,q,q.y,q.h*.83,q.r*.76);
    if(q.kind==='tree'){
      for(let i=0;i<4;i++) {
        const a=i*1.33+q.z;
        item+=trace([project(l,q.x,q.y+.9,q.z),
          project(l,q.x+.87*Math.sin(a),q.y+2.4,q.z+.87*Math.cos(a)),
          project(l,q.x+1.61*Math.sin(a+.37),q.y+4.1,q.z+1.61*Math.cos(a+.37))],'#ae8663',1.7);
      }
    }
    send(q,item);
  }
  for(const f of data.flights.filter(f=>levelOf(f.y1)===l)) {
    for(let i=0;i<f.steps;i++) {
      const [x,z]=along(f,(i+.5)/f.steps);
      send({x,z},lane(l,f,i));
    }
  }
  for(const q of data.gates.filter(q=>q.level===l)) {
    send(q,solid(l,corners(q),q.y,Math.min(1.58,q.h),lockColor[q.lock],'#535450','#5f5343',lockColor[q.lock],.85));
  }
  for(const q of data.doors.filter(q=>q.level===l)) {
    const door={...q,x:q.mx,z:q.mz};
    send(door,solid(l,corners(door),q.y,1.52,q.lock?C.gold:C.ice,'#633f2b','#583d31',q.lock?C.gold:C.brass,1));
  }
  if(l===1) {
    for(const bay of data.ribs)send(bay,vaultLines(l,bay));
    for(const aperture of northCuts(m).filter(q=>q.y>6))send(aperture,light(l,aperture));
    const west=m.walls.filter(w=>w.room==='nave'&&w.fix===-11).flatMap(w=>w.cuts).filter(q=>q.type==='glass');
    for(const q of west)send(q,light(l,q));
  }
  if(l>=0) {
    for(const q of m.arcades.filter(q=>['nave','altar'].includes(q.room)&&(l===1?q.y>10:q.y<6))) {
      send({x:(q.x1+q.x2)/2,z:(q.z1+q.z2)/2},ribs(l,q));
    }
  }
  const geometry=objects.sort(([a],[b])=>a-b).map(([,svg])=>svg).join('');
  return group(v+geometry,`data-axon-level="${l}"`);
}
function guides(data) {
  let v='';
  for(const f of data.flights.filter(f=>f.levels.length===2)) {
    const [x,z]=f.high;
    const [a,b]=f.levels.map(l=>project(l,x,f.y2,z));
    v+=line(...a,...b,'#6fa099',1.5,'stroke-dasharray="6 8" opacity=".64"');
    for(const p of [a,b])v+=diamond(...p,5.7,C.ink,C.jade,1.3);
  }
  return group(v,'class="guides"');
}
function tags(data,l) {
  const coords=[...data.rooms.values()].filter(q=>q.level===l);
  if(l===-1)coords.push(data.nodes.get('north'));
  if(l===1)coords.push(data.nodes.get('entryUp'));
  let v='';
  const offset={apse:[-48,-65],altar:[31,-31],tower:[17,-54]};
  for(const q of coords) {
    const level=q.id==='chapel'?-6:q.id==='altar'?.6:decks[l].base;
    const [x,z]=project(l,q.x,level,q.z),[u,w]=offset[q.id]||[0,-43];
    const ring=tether(q.name,line(x,z,x+u,z+w,'#07131d',4.8)+line(x,z,x+u,z+w,C.gold,1.6)+
      circle(x,z,3.7,C.gold,C.ink,1)+badge(x+u,z+w,q.code,19),`data-axon-room="${q.id}"`);
    v+=ring;
  }
  for(const f of data.flights.filter(f=>levelOf(f.y1)===l)) {
    const [x,z]=along(f,.5),p=project(l,x,(f.y1+f.y2)/2,z);
    v+=tether(f.code+'　'+f.name,badge(...p,f.code,14.5,C.jade),`data-axon-stair="${f.code}"`);
  }
  return group(v,'class="tags"');
}
function roomKey(data) {
  const width=569,left=1753;
  let v='';
  const ys={'1':928,'0':1244,'-1':1776};
  for(const level of [1,0,-1]){
    const d=decks[level],y=ys[level];
    const rooms=[...data.rooms.values()].filter(q=>q.level===level);
    v+=heading(left,y,d.name+'　'+d.title,decks[level].base+' m',width);
    for(const [i,r] of rooms.entries()) {
      const h=y+70+Math.floor(i/2)*54;
      const x=i%2?left+304:left+19;
      v+=badge(x,h,r.code,16)+txt(x+29,h,r.name,21,C.label);
    }
  }
  return v;
}
function directions(x,y) {
  let v='';
  for(const [i,word] of [[0,'東'],[1,'南'],[2,'西'],[3,'北']]){
    const angle=i*Math.PI*.5+26*deg,a=Math.cos(angle),b=Math.sin(angle)*flat;
    v+=line(x,y,x+110*a,y+110*b,C.edge,1.3);
    v+=translate(poly([[7,0],[-10,-4],[-6,0],[-10,4]],i===3?C.ivory:C.edge),x+110*a,y+110*b,Math.atan2(b,a)/deg);
    v+=txt(x+147*a,y+161*b,word,21,i===3?C.ivory:C.edge,'middle');
  }
  return v+diamond(x,y,6,C.ink,C.gold,1.55);
}
function scaleReference() {
  const x=262,y=2253;
  const scale=(a,b)=>[x+ppm*(c*a-s*b),y+ppm*flat*(s*a+c*b)];
  let v='';
  for(let i=0;i<10;i++){
    const fill=i%2===0?C.gold:C.ink;
    v+=poly([scale(i,0),scale(i+1,0),scale(i+1,.7),scale(i,.7)],fill,C.edge,1.1);
    v+=poly([scale(0,i),scale(0,i+1),scale(-.7,i+1),scale(-.7,i)],fill,C.edge,1.1);
  }
  v+=lat(x,y-15,'0',17,C.label,'middle');
  v+=txt(433,2285,'東　10 m',19,C.label);
  v+=txt(176,2341,'南　10 m',19,C.label,'middle');
  return v;
}
function caption() {
  let v='';
  const labels=[['2F',260,'＋6.0 m','高廊と鐘楼'],['1F',984,'±0.0 m','大聖堂と修道院'],['B1',1695,'−4.0 m','納骨堂と封印室']];
  for(const [title,y,h,note] of labels) {
    v+=lat(91,y,title,53,C.gold,'start',.5)+txt(188,y+5,h,22,C.faint);
    v+=line(91,y+44,342,y+44,C.edge,1.3)+diamond(342,y+44,4.2,C.edge);
    v+=txt(93,y+78,note,24,C.label);
  }
  v+=directions(1513,317)+scaleReference();
  v+=heading(1753,2100,'立体図の見方','PROJECTION',567);
  v+=txt(1753,2168,'南東からの平行投影。各階の間隔を広げて示す。',20,C.label);
  v+=txt(1753,2215,'外壁は各階の床から 1.54 m で切断。屋根は省略。',20,C.label);
  v+=txt(1753,2262,'階段は緑、上下階の対応は縦の破線で示す。',20,C.label);
  v+=txt(1753,2309,'大聖堂の窓とアーチは一部を切断面より上に描く。',20,C.label);
  v+=txt(1753,2356,'番号は各階の平面図・経路図と共通。',20,C.label);
  return v;
}
export function whole(data) {
  let s=guides(data);
  for(const l of [1,0,-1])s+=assemble(data,l)+tags(data,l);
  s+=line(1719,196,1719,2400,C.rule,1.35)+elevation(data)+roomKey(data)+caption();
  return sheet({number:1,title:'聖堂と修道院の立体図',kicker:'ARCHITECTURAL SURVEY    /    AXONOMETRIC',
    height:2530,north:false,subtitle:'地上 2 階・地下 1 階　　全 30 室　　階段 11 本',hash:data.hash,body:s,
    footer:'図中の高さは大聖堂の床を基準とする。寸法と座標は各階の平面図を参照。',
    note:'主祭壇は ＋0.6 m、地下礼拝堂は −6.0 m。'});
}
