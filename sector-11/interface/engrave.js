import {story} from './survey.js';

const tau=2*Math.PI;
const line=(g,x,z,end,finish)=>{
  g.beginPath();g.moveTo(x,z);g.lineTo(end,finish);g.stroke();
};
function circle(g,x,z,r,fill=false){
  g.beginPath();g.arc(x,z,r,0,tau);if(fill)g.fill();else g.stroke();
}
function steps(g,f,n){
  const {x1,x2,z1,z2,w}=f;
  const d=Math.hypot(x2-x1,z2-z1),high=story(f.y1)!==story(f.y2);
  const count=Math.max(3,Math.round(d/.77));
  const width=w*.5;
  g.save();
  g.translate(x1,z1);g.rotate(Math.atan2(z2-z1,x2-x1));
  g.fillStyle=high?'#605036':'#4b473b';g.fillRect(0,-width,d,w);
  g.strokeStyle=high?'#e1c18a':'#aa9877';
  g.lineWidth=.125;
  for(let i=0;i<=count;i++)line(g,d*i/count,-width,d*i/count,width);
  g.lineWidth=.22;
  for(const side of [-1,1])line(g,0,side*width,d,side*width);
  if(high){
    if(story(f.y1)!==n){g.translate(d,0);g.rotate(Math.PI);}
    g.strokeStyle='#231e19';g.lineWidth=.77;
    for(const pass of [0,1]){
      if(pass){g.strokeStyle='#fff1ca';g.lineWidth=.265;}
      const h=d*.6;
      line(g,d*.22,0,h+1.12,0);
      line(g,h,-.83,h+1.12,0);line(g,h,.83,h+1.12,0);
    }
  }
  g.restore();
}

function partition(g,o,leaf){
  const {fix,axis,lo,hi,cuts}=o;
  const base=[-2.91,1.15,7.12][leaf.n];
  g.save();
  if(axis==='x')g.translate(0,fix);
  else{g.translate(fix,0);g.rotate(Math.PI/2);}
  function edge(a,b){
    if(b<=a)return;
    g.lineWidth=.51;g.strokeStyle='#11181e';line(g,a,0,b,0);
    g.lineWidth=.27;g.strokeStyle='#af9e7c';line(g,a,0,b,0);
  }
  let t=lo;
  for(const p of cuts){
    if(base<p.y||base>p.y+p.h+p.rise)continue;
    const a=p.at-p.w/2,b=p.at+p.w/2;
    if(p.type==='books'&&!leaf.archiveOpen)continue;
    if(p.type==='entry')continue;
    edge(t,a);
    t=b;
    if(['glass','grille','window','rose'].includes(p.type)){
      g.strokeStyle='#74939d';g.lineWidth=.16;
      for(const sign of [-1,1])line(g,a,.135*sign,b,.135*sign);
    }else if(p.type==='door'){
      // Draw the conventional drafting symbol, not a live sensor that
      // gives away an unseen statue operating the leaf.
      g.strokeStyle='#d1b888';g.lineWidth=.17;
      line(g,a,0,a,-p.w*.86);
      g.lineWidth=.082;
      g.beginPath();g.arc(a,0,p.w*.86,-Math.PI/2,0);g.stroke();
    }else if(p.type==='iron'&&!(p.lock==='altar'?leaf.altar:p.lock==='lever'?leaf.lever:leaf.escape)){
      g.strokeStyle='#d89562';g.lineWidth=.19;
      for(let x=a+.16;x<b;x+=.39)line(g,x,-.31,x,.31);
      line(g,a,0,b,0);
    }
  }
  edge(t,hi);g.restore();
}
function furnishing(g,map,leaf,small) {
  const active=p=>story(p.y)===leaf.n&&leaf.marked(p.room);
  g.fillStyle='#172024';
  g.strokeStyle=small?'#c4b38e9e':'#d0bd906b';
  g.lineWidth=small?.178:.116;
  for(const p of map.piers)if(active(p)){
    circle(g,p.x,p.z,Math.max(.28,p.r),true);circle(g,p.x,p.z,Math.max(.28,p.r));
  }
  const box=(p,w,d)=>{
    g.save();g.translate(p.x,p.z);g.rotate(-(p.rot||0));
    g.fillRect(-w/2,-d/2,w,d);
    g.strokeRect(-w/2,-d/2,w,d);g.restore();
  };
  for(const p of map.benches)if(active(p))box(p,p.scale*3.5,.6);
  for(const p of map.stacks)if(active(p))box(p,p.w,p.d);
  for(const p of map.boxes)if(active(p)){
    if(['table','tomb','desk','bed','pedestal','wardrobe','fireplace'].includes(p.kind))box(p,p.w,p.d);
  }
  for(const p of map.props)if(active(p)&&p.id==='fountain'){
    for(const r of [1.73,1.49,.64])circle(g,p.x,p.z,r);
  }
}

// Draw paired stops, leaving the walkable width visibly open. A continuous
// line would turn the three breaks in each court balustrade into a wall.
function jambs(g,passages,small){
  const weight=small?.39:.241;
  for(const {x,z,w,rot} of passages){
    g.save();g.translate(x,z);g.rotate(-rot);
    for(const side of [-1,1]){
      const t=side*(w/2-.046);
      g.beginPath();
      g.moveTo(t+.38*side,-.382);g.lineTo(t,-.382);
      g.lineTo(t,.382);g.lineTo(t+.38*side,.382);
      g.strokeStyle='#111518d9';g.lineWidth=weight+.236;g.stroke();
      g.strokeStyle=small?'#ffdfa1':'#e5c086';g.lineWidth=weight;g.stroke();
    }
    g.restore();
  }
}

// Canvas coordinates match the metre grid. Both charts use this path.
// Everything here derives from the floor plan or the player's own route.
export function engraving(g,map,leaf,small=false){
  const {floor,n}=leaf;
  const clip=new Path2D();
  for(const f of floor){
    const x=f.x-.5*f.w,z=f.z-.5*f.d;
    g.fillStyle=!leaf.seen.has(f.room)?'#1c242a':f.room===leaf.room?'#4d4535':'#374046';
    g.fillRect(x,z,f.w,f.d);
    clip.rect(x,z,f.w,f.d);
  }
  g.save();g.clip(clip);
  g.strokeStyle='#d6c59711';g.lineWidth=.094;
  for(let x=-80;x<80;x+=1.01)line(g,x,-40,x+65,37);
  furnishing(g,map,leaf,small);
  for(const rail of map.rails)if(story(rail.y)===n){
    const dx=rail.w*.5*Math.cos(rail.rot),dz=rail.w*.5*Math.sin(rail.rot);
    g.strokeStyle=small?'#b7a584d9':'#948665ab';g.lineWidth=small?.38:.24;
    line(g,rail.x-dx,rail.z+dz,rail.x+dx,rail.z-dz);
  }
  g.restore();
  for(const f of leaf.steps)steps(g,f,n);
  for(const coil of leaf.coils){
    g.save();
    g.translate(coil.x,coil.z);
    const {outer:a,inner:b,start:t,arc}=coil;
    g.strokeStyle='#786449';g.lineWidth=a-b;
    g.beginPath();g.arc(0,0,(a+b)*.5,t,t+arc);g.stroke();
    g.strokeStyle='#ffe7b6';g.lineWidth=.12;
    for(const r of [a,b]){
      g.beginPath();g.arc(0,0,r,t,t+arc);g.stroke();
    }
    const m=16;
    for(let j=0;j<=m;j++){
      const p=t+arc*j/m,c=Math.cos(p),s=Math.sin(p);
      line(g,b*c,b*s,a*c,a*s);
    }
    g.restore();
  }
  // The chart mustn't leak the shape of rooms beyond its explored edge.
  const boundary=new Path2D();
  for(const f of floor)boundary.rect(f.x-f.w/2-.24,f.z-f.d/2-.24,f.w+.48,f.d+.48);
  g.save();
  g.clip(boundary);
  for(const w of leaf.walls)partition(g,w,leaf);
  jambs(g,leaf.passages,small);
  g.restore();
}
export function path(g,trail,n,unit,p=null){
  g.lineJoin='round';g.lineCap='round';
  g.strokeStyle='#bdebf3c7';g.lineWidth=Math.max(.19,1.44/unit);
  g.setLineDash([.22,.57]);
  g.beginPath();
  let old;
  for(const p of trail){
    if(p.n!==n){old=null;continue;}
    if(!old||Math.hypot(p.x-old.x,p.z-old.z)>3)g.moveTo(p.x,p.z);
    else g.lineTo(p.x,p.z);
    old=p;
  }
  if(p&&old&&Math.hypot(p.x-old.x,p.z-old.z)<=.61)g.lineTo(p.x,p.z);
  g.stroke();g.setLineDash([]);
}
export function needle(g,x,z,yaw,size){
  g.save();g.translate(x,z);g.rotate(yaw);
  g.lineJoin='round';g.lineWidth=size*.19;
  g.strokeStyle='#041119';
  g.fillStyle='#c0f1ff';
  g.beginPath();g.moveTo(0,-1.21*size);g.lineTo(size*.665,.84*size);
  g.lineTo(0,.436*size);g.lineTo(-size*.665,.84*size);
  g.closePath();g.stroke();g.fill();
  g.fillStyle='#7badbe';
  g.beginPath();g.moveTo(0,-1.1*size);g.lineTo(size*.601,.75*size);
  g.lineTo(0,.394*size);g.closePath();g.fill();
  g.restore();
}
export function marker(g,x,z,size){
  g.save();g.translate(x,z);
  for(const i of [0,1]){
    g.lineWidth=size*(i?.21:.36);
    g.strokeStyle=i?'#ffb68b':'#29160d';
    line(g,0,-size,0,size);line(g,-size,0,size,0);
    circle(g,0,0,size*.58);
  }
  g.restore();
}
export function flourish(g,x,y,r){
  g.save();g.translate(x,y);
  g.fillStyle='#0b1116e0';circle(g,0,0,r*1.15,true);
  for(const a of [r*.62,r*.74]){
    g.strokeStyle='#ad9769a1';g.lineWidth=.8;circle(g,0,0,a);
  }
  for(let j=0;j<8;j++){
    const length=r*(j%2?.54:1);
    g.fillStyle=j%2?'#75644c':'#e2c995';
    g.beginPath();g.moveTo(0,-length);g.lineTo(.17*r,0);g.lineTo(-.17*r,0);g.closePath();g.fill();
    g.fillStyle='#0e11146b';
    g.beginPath();g.moveTo(0,-length);g.lineTo(0,0);g.lineTo(-.17*r,0);g.closePath();g.fill();
    g.rotate(tau/8);
  }
  g.fillStyle='#dec495';circle(g,0,0,r*.135,true);
  g.textAlign='center';g.font='12px Georgia,serif';g.fillText('N',0,-r-3);
  g.restore();
}

// A reminder of a failed interaction, not an objective marker. Only drawn
// in the large chart. The brass turns pale when the fitting is in hand.
export function latch(g,q,r){
  const c=q.ready?'#d6eed3':'#ebc282';
  g.save();g.translate(q.x,q.z);g.scale(r,r);
  g.lineJoin='round';g.lineCap='round';
  g.fillStyle='#080b0ef5';circle(g,0,0,1,true);
  g.strokeStyle='#0b1014';g.lineWidth=.22;circle(g,0,0,1);
  g.strokeStyle=c;g.lineWidth=.07;circle(g,0,0,1);
  g.lineWidth=.14;g.beginPath();g.moveTo(-.32,-.09);g.lineTo(-.32,-.35);
  g.arc(0,-.35,.32,Math.PI,2*Math.PI);g.lineTo(.32,-.09);g.stroke();
  g.fillStyle=c;g.fillRect(-.5,-.13,1,.65);
  g.fillStyle='#192329';circle(g,0,.13,.113,true);g.fillRect(-.056,.1,.112,.268);
  g.restore();
}

// Keep a player's own mark legible beyond the 12.5 m radius of the small
// chart. A curved edge appears in the matching bearing on this floor only.
export function guide(g,p,pin,n){
  if(pin?.n!==n)return;
  const dx=pin.x-p.x,dz=pin.z-p.z;
  if(Math.hypot(dx,dz)<10.86)return marker(g,pin.x,pin.z,1.34);
  g.save();g.translate(p.x,p.z);g.rotate(Math.atan2(dx,-dz));
  for(let j=0;j<2;j++){
    g.lineWidth=j?.46:.94;
    g.lineJoin='round';g.lineCap='round';
    g.strokeStyle=j?'#ffba89':'#331100';
    g.beginPath();g.arc(0,0,11.85,Math.PI*1.421,Math.PI*1.579);g.stroke();
    // Inset far enough to avoid the north inscription.
    g.beginPath();g.moveTo(-1.02,-7.26);g.lineTo(0,-8.41);g.lineTo(1.02,-7.26);g.stroke();
  }
  g.restore();
}
