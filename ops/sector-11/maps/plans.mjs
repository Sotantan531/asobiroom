import { C,circle,line,poly,diamond,txt,lat,translate,group,rect,trace,tether,badge,heading,lockColor,sheet } from './ink.mjs';
import { levelOf,decks,metres,types,lockNames } from './atlas-data.mjs';
import { X,Z,door,gate,marker,scale,walkTrace,plate,hinge,grille } from './symbols.mjs';
import { floorwork,stairBadge } from './floorwork.mjs';

function grid() {
  let s='';
  for(let i=-35;i<=35;i+=5) {
    const x=X(i),z=Z(i);
    const stroke=i===0?'#34525e':'#233c48';
    s+=line(x,195,x,1661,stroke,i===0?1.6:.95);
    s+=lat(x,181,i,16,C.dim,'middle',.25);
    if(i<=30){
      s+=line(88,z,1700,z,stroke,i===0?1.6:.95);
      s+=lat(73,z,i,16,C.dim,'middle',.25);
    }
  }
  for(let i=-35;i<=35;i+=5)for(let j=-35;j<=30;j+=5) {
    const x=X(i),z=Z(j);
    s+=line(x-3.8,z,x+3.8,z,C.trace,.92)+line(x,z-3.8,x,z+3.8,C.trace,.92);
  }
  s+=lat(1701,181,'X',17,C.edge,'middle',.2)+lat(73,1658,'Z',17,C.edge,'middle',.2);
  return group(s,'class="grid"');
}
function roomName(q) {
  const alias={undercroft:'聖遺物庫',north:'北の地下回廊',entryUp:'上階踊り場'};
  const name=alias[q.id]||q.name;
  const size={nave:30,vespers:19,westLoft:20,eastLoft:20,belfry:20,altar:20,entryUp:18,library:23,archive:21,kitchen:20}[q.id]||22;
  const r=q.vertical?14:15;
  const w=name.length*size;
  let s='';
  if(q.vertical){
    const h=(size+3)*(name.length+1);
    s+=badge(0,-h/2-4,q.code,r);
    for(let i=0;i<name.length;i++)s+=txt(0,(size+3)*(i+1.18)-h/2,name[i],size,C.ivory,'middle','class="roomName"');
  } else {
    s+=badge(-w/2-3,0,q.code,r);
    s+=txt(r+5,0,name,size,C.ivory,'middle','class="roomName"');
  }
  return translate(tether(q.name+'　'+q.role,s),X(q.x),Z(q.z),0,1,`data-room="${q.id}"`);
}
function roomRoster(rooms,level) {
  let s=heading(1751,207,'室名と役割','CHAMBERS',566);
  const row=level===0?37:53;
  const y0=263;
  for(const [i,r] of rooms.entries()) {
    const y=y0+i*row;
    s+=lat(1769,y,r.code,22,C.gold,'middle',.6);
    s+=txt(1802,y,r.name,22,C.label);
    s+=txt(2061,y,r.role,20,C.soft);
    if(i<rooms.length-1)s+=line(1751,y+row/2,2317,y+row/2,'#28404a',.9);
  }
  return {s,end:y0+row*(rooms.length-1)};
}
function stairsList(flights,y,level) {
  let s=heading(1751,y,'階段と接続','STAIRCASES',566);
  const row=level===0?34.5:45;
  const y0=y+53;
  for(const [i,f] of flights.entries()){
    const z=y0+i*row;
    s+=badge(1768,z,f.code,14.2,C.jade)+txt(1799,z,f.name,20.5,C.ivory);
    const a=decks[levelOf(f.y1)].name,b=decks[levelOf(f.y2)].name;
    s+=lat(1999,z,a===b?a:a+' → '+b,19,C.jade,'start',.4);
    s+=txt(2262,z,metres(f.y1)+' → '+metres(f.y2)+' m',18.5,C.soft,'end');
    s+=txt(2317,z,f.steps+'段',17,C.faint,'end');
  }
  return {s,end:y0+row*(flights.length-1)};
}
function symbolKey(y,level,data) {
  const {poi,doors,gates,loops}=data;
  const filter=p=>p.level===level;
  const points=poi.filter(filter);
  let v=heading(1751,y,'図記号','LEGEND',566);
  const x=1771,w=2062;
  const row=level===0?43:54;
  let z=y+58;
  const label=(x,z,t)=>txt(x+32,z,t,20,C.label);
  v+=rect(x-19,z-6,38,12,C.cut)+rect(x-19,z-6,38,12,'url(#hatch)')+label(x,z,'切断した石壁');
  v+=line(w-20,z,w+20,z,C.edge,2.1);
  for(let i=-2;i<=2;i++)v+=circle(w+i*10,z,2.6,C.ivory);
  v+=label(w,z,'手すり');
  z+=row;
  v+=translate(hinge(28),x-14,z+13)+label(x,z,'開閉扉　'+doors.filter(filter).length+'枚');
  v+=translate(grille(43,6,C.jade,7),w,z)+label(w,z,'可動部　'+gates.filter(filter).length+'基');
  z+=row;
  const symbols=['shard','record',...['gear','altar','key','bell','secret','lever','dial','exit'].filter(key=>points.some(p=>p.type===key))];
  if(level===0)symbols.push('spawn');
  if(symbols.length%2)symbols.push('loop');
  const icons=[];
  for(const [i,t] of symbols.entries()){
    const u=i%2?w:x;
    if(t==='loop') {
      icons.push(line(u-21,z,u+21,z,C.ice,3,'stroke-dasharray="9 4"')+label(u,z,'回遊路の例'));
    } else {
      const total=points.filter(p=>p.type===t).length;
      const title={shard:'欠片候補　'+total+'地点',record:'手記　'+total+'点'}[t]||types[t];
      icons.push(translate(plate(t,1),u,z)+label(u,z,title));
    }
    if(i%2)z+=row;
  }
  v+=group(icons.join(''),'class="siteKey"');
  const locks=[...new Set([...doors,...gates].filter(p=>filter(p)&&p.lock).map(p=>p.lock))];
  z+=5;
  for(const [i,k] of locks.entries()){
    const u=i%2?w:x;
    v+=line(u-19,z,u+19,z,lockColor[k],3)+diamond(u,z,7.9,C.ink,lockColor[k],1.8)+circle(u,z,2.3,lockColor[k]);
    v+=label(u,z,lockNames[k]+'で開く');
    if(i%2)z+=row;
  }
  if(locks.length%2)z+=row;
  v+=group(txt(1751,z,'欠片は全館の各組（I ～ V）から一つずつ出現。',19,C.faint),'class="siteKey"');
  if(level===0)v+=group(txt(1751,z+41,'東回廊の回遊路は階段 D の下を通る。',19,C.faint),'class="routes"');
  if(level) {
    z+=41;
    const extra=level===1?'斜線は階下の床。上階の通路と区別して示す。':'西と北の地下回廊は同じ室番号を持つ。';
    v+=txt(1751,z,extra,19,C.faint);
    const key=level===1?'高廊の動線':'開通の手順';
    const stages=level===1?
      [['01','西と東の大階段は同じ踊り場で合流する。'],
        ['21','東回廊階段と螺旋階段の両方が通じる。'],
        ['22','隠し書棚を開けると院長室への近道になる。']]:
      [['25','禁書庫の歯車で二つの鉄格子を上げる。'],
        ['03','紋章を納めると階段 H と北の回廊が開く。'],
        ['29','石盤を三度回すと脱出通路に進める。']];
    let note=heading(1751,1482,key,'PASSAGES',566);
    for(const [i,[code,description]] of stages.entries())
      note+=badge(1769,1540+i*44,code,15)+txt(1802,1540+i*44,description,20,C.label);
    v+=group(note,'class="siteKey"');
  }
  return v;
}
function routes(data,level) {
  let v='';
  for(const loop of data.loops[level]){
    const pts=loop.points.map(p=>[X(p.x),Z(p.z)]);
    pts.push(pts[0]);
    v+=tether('回遊路の例　'+loop.length+' m',walkTrace(pts),
      `data-loop="${loop.length}" data-count="${loop.points.length}"`);
  }
  return group(v,'class="routes"');
}
function marginalia(data,level) {
  const rooms=[...data.rooms.values()].filter(r=>r.level===level);
  const flights=data.flights.filter(f=>f.levels.includes(level));
  const roster=roomRoster(rooms,level),stairs=stairsList(flights,roster.end+54,level);
  let s=line(1719,190,1719,1663,C.rule,1.15)+roster.s+stairs.s+symbolKey(stairs.end+52,level,data);
  const caption=level===-1?'北の逃走路と礼拝堂の回遊路':level===0?'身廊を通らずに巡る外周路':'聖歌隊席から図書室を巡る回遊路';
  const lengths=data.loops[level].map(x=>x.length+' m').join('　／　');
  const fx=level===0?96:level===1?101:152;
  const fy=level===0?252:level===1?1504:1512;
  if(level===0){
    s+=group(line(105,230,150,230,C.ice,2.9,'stroke-dasharray="9 4"')+
      txt(168,230,caption,21,C.label)+lat(544,230,lengths,21,C.ice,'end',.4),'class="routes"');
  } else {
    s+=group(line(fx,fy,fx+53,fy,C.ice,2.9,'stroke-dasharray="9 4"')+
      txt(fx+69,fy,caption,21,C.label)+lat(fx+69,fy+37,lengths,23,C.ice,'start',1),'class="routes"');
  }
  s+=scale(level===0?129:level===1?157:221,level===0?285:1630);
  return s;
}
function upperNotes(data) {
  let s='';
  for(const [x,z,label] of [[.1,-6.8,'大聖堂'],[26.4,-5.7,'図書室']]){
    s+=txt(X(x),Z(z),label,24,C.faint,'middle','letter-spacing="2" class="halo"');
    s+=txt(X(x),Z(z)+36,'吹き抜け',20,C.dim,'middle','letter-spacing="2" class="halo"');
  }
  const sx=171,sy=977,w=372;
  s+=heading(sx,sy,'二つの吹き抜け','HEIGHTS',w);
  const b=sy+412,m=14.6;
  for(const [x,h,n] of [[sx+91,data.rooms.get('nave').y2,'大聖堂'],[sx+281,data.rooms.get('library').y2,'図書室']]) {
    const y=b-h*m;
    s+=rect(x-60,y,120,b-y,'#152732',C.trace,1.4);
    for(const d of [-1,1])s+=rect(x+d*47-13,b-6*m,26,6,'#bba584',C.cut,1);
    s+=line(x-60,b-6*m,x+60,b-6*m,C.jade,1.2,'stroke-dasharray="4 3"');
    s+=lat(x,b-6*m-19,'+6 m',19,C.jade,'middle',.7)+lat(x,y-19,h+' m',20,C.gold,'middle',.75);
    s+=txt(x,b+31,n,21,C.label,'middle');
  }
  s+=line(sx,b,sx+w,b,C.edge,1.4)+txt(sx+w/2,b+73,'室境界の上端と高廊の高さ',19,C.faint,'middle');
  return group(s,'class="notes"');
}
function basementNotes(data) {
  const x=167,z=332,width=428;
  const stairs=['K','J'].map(code=>data.flights.find(f=>f.code===code));
  const px=22,y=z+181;
  let s=heading(x,z,'地下礼拝堂の高低差','SECTION',width);
  let edge=x+62;
  const pts=[[x,y],[edge,y]];
  for(const [i,f] of stairs.entries()){
    const dist=Math.abs(f.z2-f.z1);
    const dir=i===0?1:-1;
    const base=i===0?y:y+2*px;
    const steps=Array.from({length:f.steps},(_,j)=>[
      [edge+dist*px*j/f.steps,base+dir*2*px*(j+1)/f.steps],
      [edge+dist*px*(j+1)/f.steps,base+dir*2*px*(j+1)/f.steps]
    ]).flat();
    pts.push(...steps);
    s+=badge(edge+dist*px/2,y-33,f.code,15.5,C.jade);
    edge+=dist*px;
    if(!i) { edge+=(stairs[1].z1-f.z1)*px;pts.push([edge,base+2*px]); }
  }
  pts.push([x+width,y]);
  s+=poly([...pts,[x+width,y+2*px+23],[x,y+2*px+23]],'url(#shadow)')+trace(pts,C.cut,2.1);
  s+=line(x,y,x+width,y,C.jade,1.1,'stroke-dasharray="4 5"');
  s+=lat(x+width/2,y-79,'−4.0 m',23,C.gold,'middle',.4)+lat(x+width/2,y+88,'−6.0 m',23,C.gold,'middle',.4);
  s+=txt(x,y+128,'北の踊り場',19,C.faint)+txt(x+width,y+128,'南の納骨堂',19,C.faint,'end');
  s+=txt(x+width/2,y+164,'二つの階段を並べた展開断面',19,C.soft,'middle');
  return group(s,'class="notes"');
}
export function plan(data,level) {
  const {m,hash,doors,gates,poi,flights,nodes}=data,deck=decks[level];
  const here=q=>q.level===level;
  let s=grid()+floorwork(data,level)+routes(data,level);
  s+=doors.filter(here).map(door).join('')+gates.filter(here).map(gate).join('');
  s+=[...nodes.values()].filter(q=>here(q)&&Number.isFinite(q.x)).map(roomName).join('');
  s+=flights.filter(f=>f.levels.includes(level)).map(stairBadge).join('');
  if(level===1)s+=upperNotes(data);
  if(level===-1)s+=basementNotes(data);
  if(level===0)s+=marker({...m.spawn,id:'start',type:'spawn'});
  s+=group(poi.filter(here).map(marker).join(''),'class="sites"');
  const hunters=m.hunters.map((p,i)=>({...p,number:i+1,id:'hunter-'+(i+1),type:'hunter'})).filter(q=>levelOf(q.y)===level);
  if(hunters.length)s+=group(hunters.map(marker).join(''),'class="hunters" style="display:none"');
  s+=marginalia(data,level);
  return sheet({
    number:deck.number,title:deck.name+'　'+deck.title,kicker:'ARCHITECTURAL SURVEY    /    FLOOR PLAN',
    subtitle:deck.height,footer:'座標はメートル表記。東に向かって X が増え、北に向かって Z が減る。',
    note:'矢印は上り方向。扉の円弧は可動範囲の片側を示す。',hash,body:s,
  });
}
