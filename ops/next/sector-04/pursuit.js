/** The blackout cast shares the classic safe threshold and hit radius.
 * Rays stay inside the unobstructed hall. Doors block hearing and vision
 * once the player has crossed the blue threshold. Z increases toward exit. */
export const subjects=['監視体','拾音体','先回り','巡回体'];
export const halfCone=.48;
export const range=12;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const angle=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const audible=(g,d)=>g.moving&&d<(g.shift.quiet?1.25:14.6);
const direct=(e,goal,max)=>e.heading+=clamp(wrap(angle(e,goal)-e.heading),-max,max);
const amber=(g,e,d)=>!g.room&&d<range&&Math.abs(wrap(angle(e,g.player)-e.heading))<halfCone;
const safeExit=(r,z)=>({x:r.left?5.34:9.66,z:clamp(z,r.z+.46,r.z+3.54)});

export function spawn(g,random) {
  const p=g.player;
  g.enemies.length=0;
  for(let i=0;i<g.cfg.enemies;i++){
    let x=0,z=0;
    for(let tries=0;tries<14;tries++){
      const direction=(i%2===0)!==!!(g.cuts%2)?1:-1;
      const away=8.1+random()*(i===3?14.2:10.3);
      x=5.49+4.02*random();z=p.z+direction*away;
      if(z<1.71||z>111.21)z=p.z-direction*away;
      if(g.enemies.every(e=>distance(e,{x,z})>2.07))break;
    }
    const heading=z<p.z?0:Math.PI;
    g.enemies.push({
      role:i,x,z,heading,home:{x,z},last:{x,z},facing:heading,phase:random()*6.283,
      mood:'scan',memory:0,notice:0,charge:0,stride:0,pace:0,foot:0,seen:false,
    });
  }
  g.shift.lure=null;
  g.shift.charge=1;
}
function remember(e,p,seconds) {
  e.memory=seconds;
  e.last.x=p.x;e.last.z=p.z;
}
export function call(g) {
  const q=g.shift;
  if(!q.charge||!g.power.dark||g.room||g.end)return false;
  q.lure={...q.beacon,left:3.65};
  q.charge=0;q.calls++;
  return true;
}
function advance(e,p,velocity,dt) {
  const dx=p.x-e.x,dz=p.z-e.z,d=Math.hypot(dx,dz);
  if(d<.003){e.pace=0;return;}
  const stride=Math.min(d,velocity*dt);
  const x=e.x,z=e.z;
  e.x=clamp(e.x+dx*stride/d,5.29,9.71);
  e.z=clamp(e.z+dz*stride/d,1.27,111.68);
  e.pace=Math.hypot(e.x-x,e.z-z)/dt;
  e.stride+=e.pace*dt;
}
function guard(g,e,dt,d,rooms) {
  const p=g.player,q=g.shift,w=g.cfg.speed;
  const before=e.mood;
  const lure=q.lure;
  e.memory=Math.max(0,e.memory-dt);
  e.charge=Math.max(0,e.charge-dt);
  const heard=audible(g,d);
  let aim=null,speed=0;
  e.seen=false;
  const fixed=(goal,rate,label)=>{
    aim=goal;speed=rate;e.mood=label;
  };
  if(g.room){
    // Search the long axis. A room is never entered or used as a path.
    e.memory=0;e.notice=0;
    fixed(e.home,1.3,'scan');
  }else if(lure && (e.role===1 || d>2.3) && e.role!==3){
    remember(e,lure,.79);
    fixed(lure,w*.93,'lure');
    e.notice=0;
  }else if(e.role===0) {
    // The lamp must illuminate the same target for 0.33 s. A noisy sprint
    // turns the lamp slowly but cannot itself trigger the charge.
    const seen=e.seen=amber(g,e,d)||d<1.16;
    e.notice=clamp(e.notice+(seen?dt:-dt*1.9),0,.33);
    if(e.notice>=.33)remember(e,p,1.31);
    if(e.memory)fixed(e.last,w,'hunt');
    else if(e.notice>0||heard) {
      e.mood='watch';
      direct(e,p,dt*(seen?3.2:.79));
    }else e.mood='scan';
  }else if(e.role===1){
    if(heard||d<.92)remember(e,p,2.38);
    if(e.memory)fixed(e.last,w*.92,'hunt');
    else fixed(e.home,1.16,'listen');
  }else if(e.role===2){
    // Block the route used last time unless the operator has doubled
    // back. A committed interceptor takes time to change direction.
    if(d<3.1)remember(e,p,.7);
    if(e.memory)fixed(e.last,w*.91,'hunt');
    else {
      if(e.charge<=0){
        const room=rooms[clamp(g.lastRoom-1+(p.z<q.beacon.z-1.24?-1:1),0,9)];
        e.block=room.index===g.lastRoom?{x:7.5,z:110.12}:safeExit(room,p.z);
        e.charge=1.48;
      }
      fixed(e.block,w*.61,'cut');
    }
  }else{
    if(d<8.24||heard)remember(e,p,1.65);
    if(e.memory)fixed(e.last,w*.82,'hunt');
    else fixed(lure||e.home,w*.59,lure?'lure':'scan');
  }
  if(aim&&distance(e,aim)>.054){
    direct(e,aim,dt*(e.mood==='lure'?5.81:4.6));
    advance(e,aim,speed,dt);
  }else{
    e.pace=0;
    if(e.mood==='scan'||e.mood==='listen')
      e.heading=e.facing+.79*Math.sin(g.time*1.73+e.phase);
  }
  if(before!=='hunt'&&e.mood==='hunt')return 'lock';
  if(e.stride-e.foot>1.13){
    e.foot=e.stride;return 'step';
  }
}
export function chase(g,dt,rooms,emit) {
  const p=g.player,q=g.shift;
  g.danger=Infinity;
  if(!g.power.dark){q.lure=null;return;}
  if(q.lure&&(q.lure.left-=dt)<=0)q.lure=null;
  for(const [i,e] of g.enemies.entries()){
    const tone=guard(g,e,dt,distance(p,e),rooms);
    const d=distance(e,p);
    if(tone&&d<16)emit(tone,g,e);
    if(d<g.danger){g.danger=d;g.nearest=i;}
    if(!g.room&&d<.48){g.attacker=i;g.end='caught';break;}
  }
}
