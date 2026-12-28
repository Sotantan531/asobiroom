// Warehouse coordinates are in metres. Use the same obstacle footprints as
// the scenery, including low crates that block feet but not sightlines.
import {HALF,EXIT,obstacles,distance,slide,sight,blocked} from './floor.js';

export const LEVELS={
  easy:{name:'やさしい',hunters:10,speed:5.6,delay:1.32,interval:2.45},
  normal:{name:'ふつう',hunters:16,speed:6.35,delay:.87,interval:1.8},
  hard:{name:'むずかしい',hunters:23,speed:7.1,delay:.63,interval:1.3},
};
export const DASH=4.92, STEP=1/90;
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const bearing=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
export const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const fov=aspect=>aspect<.83?83:69;
const locks=[{x:0,z:0,name:'中央'},{x:-10,z:-10,name:'北西'},{x:10,z:-10,name:'北東'}];

// Place in small groups along the aisles, leaving the axes through the keys
// clear. Draw pose and orientation separately from the concealed roles.
const marks=[
  [-1.35,10.7],[-2.7,10.9],[2.4,8.9],[-1.36,7.1],[1.46,4.4],[-1.45,2.9],
  [-1.6,-2.2],[1.44,-3.8],[-1.38,-5.6],[1.42,-7.4],[.15,-11.6],[-1.31,-11.4],
];
for(const side of [-1,1]){
  for(const [x,z] of [
    [5.1,9],[6.5,10.95],[8.6,10.68],[12,11.1],[12.83,10.5],
    [11.45,7.34],[9,5.45],[11.38,3.88],[11.8,.2],[12.65,-1.18],
    [9.35,-2.93],[11.05,-5.41],[9.04,-7.33],[12.6,-10.2],[11.4,-11.68],
    [8.4,-11.19],[6.8,-9],[4.75,-10.89],[3.31,-9.37],
    [7.1,1.14],[5.63,-1.07],[3.34,1.05],
  ])marks.push([x*side,z]);
}
export function crowd(random=Math.random) {
  return marks.map(([x,z],i)=>({
    x,z,yaw:angle(bearing({x,z},{x:Math.round(x/10)*10,z:Math.round(z/10)*10})+(random()-.5)*2.7),
    pose:(i+Math.floor(random()*8))%8,stride:0,mode:'still',goal:{x,z},
  }));
}
function populate(level,random) {
  const all=crowd(random);
  // Deal from three shuffled groups, so even a short run crosses ambushes.
  const groups=[all.slice(0,12),all.slice(12,34),all.slice(34)];
  for(let i=0;i<level.hunters;i++){
    const pool=groups[i%3];
    const [e]=pool.splice(Math.floor(random()*pool.length),1);
    Object.assign(e,{mode:'waiting',trigger:Math.floor(random()*3),
      delay:level.delay+random()*.52,seen:false,closest:Infinity,armed:false});
  }
  return all;
}

// Test the head, torso and legs in the renderer's perspective frustum, including
// pitch and portrait screens. Tall racks hide a runner even if it is centred.
export function visible(p,e,aspect) {
  const dx=e.x-p.x,dz=e.z-p.z;
  const x=dx*Math.cos(p.yaw)+dz*Math.sin(p.yaw);
  const forward=dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw);
  const tangent=Math.tan(fov(aspect)*Math.PI/360);
  for(const y of [.04,-.32,-.7,-1.34]){
    const depth=forward*Math.cos(p.pitch)+y*Math.sin(p.pitch);
    const height=y*Math.cos(p.pitch)-forward*Math.sin(p.pitch);
    if(depth>.025&&Math.abs(x)<=depth*tangent*aspect+.12&&Math.abs(height)<=depth*tangent+.08
      &&clearPath(p,e,0,y))return true;
  }
  return false;
}

// A downward view can show only the legs. Clip each sample ray to the
// actual box height; body sweeps use the full footprint at every height.
export function clearPath(a,b,r=.29,eyeOffset=null) {
  const dx=b.x-a.x,dz=b.z-a.z;
  for(const o of obstacles){
    let lo=0,hi=1;
    if(!dx){if(a.x<=o.left-r||a.x>=o.right+r)continue;}
    else{
      const t=(o.left-r-a.x)/dx,u=(o.right+r-a.x)/dx;
      lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
      if(lo>hi)continue;
    }
    if(!dz){if(a.z<=o.near-r||a.z>=o.far+r)continue;}
    else{
      const t=(o.near-r-a.z)/dz,u=(o.far+r-a.z)/dz;
      lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
    }
    if(lo<=hi&&(eyeOffset===null||1.575+eyeOffset*(eyeOffset<0?hi:lo)<=o.h))return false;
  }
  return true;
}

// Sweep the runner's shoulders against all other figures, including those
// stopped in mid-stride. A clear sightline is not necessarily a walking route.
const spacing=.45, reach=.62;
function free(e,target,crowd){
  if(!clearPath(e,target))return false;
  const dx=target.x-e.x,dz=target.z-e.z;
  const len=dx*dx+dz*dz;
  for(const other of crowd){
    if(other===e)continue;
    const x=other.x-e.x,z=other.z-e.z;
    const t=len?clamp((x*dx+z*dz)/len):0;
    if((x-dx*t)**2+(z-dz*t)**2<spacing**2)return false;
  }
  return true;
}

// The old floor grid routes through stopped mannequins. Cache the static
// footprints at 25 cm and overlay the current crowd only when a detour is
// needed. Flood from the runner, stopping within grabbing range. Corners
// are cut only after sweeping the entire intervening segment.
const unit=.25,N=1+HALF*2/unit;
const grid=x=>Math.round((x+HALF)/unit);
const point=i=>({x:i%N*unit-HALF,z:Math.floor(i/N)*unit-HALF});
const walls=Int16Array.from({length:N*N},(_,i)=>{
  const {x,z}=point(i);
  return blocked(x,z)?-1:0;
});
const steps=[1,-1,N,-N];
function navigator(){
  const from=new Int16Array(N*N),queue=new Int16Array(N*N);
  return function detour(e,p,crowd){
    if(e.target&&distance(e.target,p)<.65&&distance(e,e.goal)>.01&&free(e,e.goal,crowd))
      return e.goal;
    e.target=null;
    from.set(walls);
    for(const other of crowd){
      if(other===e)continue;
      const col=grid(other.x),row=grid(other.z);
      for(let i=col-2;i<=col+2;i++)for(let j=row-2;j<=row+2;j++){
        // A quarter-metre edge between two free cells must also be clear.
        if((i*unit-HALF-other.x)**2+(j*unit-HALF-other.z)**2<spacing**2+(unit/2)**2)
          from[j*N+i]=-1;
      }
    }
    let count=0;
    const start=grid(e.z)*N+grid(e.x);
    for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++){
      const i=start+x+N*z;
      if(!from[i]&&free(e,point(i),crowd)){from[i]=-1;queue[count++]=i;}
    }
    for(let j=0;j<count;j++){
      let i=queue[j];
      if((i%N*unit-HALF-p.x)**2+(Math.floor(i/N)*unit-HALF-p.z)**2<=reach**2){
        while(i>0){
          const waypoint=point(i);
          if(free(e,waypoint,crowd)){
            e.target={x:p.x,z:p.z};
            e.goal=waypoint;return waypoint;
          }
          i=from[i];
        }
      }
      for(const delta of steps){
        const k=i+delta;
        if(from[k]===0){from[k]=i;queue[count++]=k;}
      }
    }
  };
}

export function createGame(emit=()=>{},random=Math.random) {
  const detour=navigator(),s={phase:'menu',enemies:[],keys:[],aspect:16/9};
  let level,acc=0,next=0;
  function start(name='normal'){
    const id=Object.hasOwn(LEVELS,name)?name:'normal';
    level=LEVELS[id];acc=0;next=0;
    Object.assign(s,{phase:'play',level:id,time:0,age:0,steps:0,pace:0,run:false,
      player:{x:0,z:14.1,yaw:0,pitch:-.045},keys:locks.map(k=>({...k,taken:false})),
      enemies:populate(level,random),count:0,killer:null,success:false,frozen:0});
    emit('start');return s;
  }
  function observe(e){
    if(e.mode==='chasing'&&e.stride>0&&visible(s.player,e,s.aspect)){
      e.mode='frozen';s.frozen++;
      return true;
    }
    return false;
  }
  function look(dx,dy){
    if(s.phase!=='play'||!Number.isFinite(dx)||!Number.isFinite(dy))return;
    const p=s.player;
    // A quick swipe can traverse the whole horizontal FOV between ticks.
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/.19));
    for(let i=0;i<n;i++){
      p.yaw=angle(p.yaw+dx/n);p.pitch=clamp(p.pitch+dy/n,-.96,.96);
      for(const e of s.enemies)observe(e);
    }
  }
  function move(input){
    const p=s.player;
    if(input.turn)look(input.turn*STEP*4.6,0);
    const x=input.strafe||0,z=input.forward||0;
    const len=Math.hypot(x,z),sin=Math.sin(p.yaw),cos=Math.cos(p.yaw);
    s.run=!!input.run&&len>.1;
    const v=(s.run?DASH:2.62)*STEP/Math.max(1,len);
    const oldX=p.x,oldZ=p.z;
    const dx=(sin*z+cos*x)*v,dz=(sin*x-cos*z)*v;
    if(len){
      slide(p,dx,dz);
      // Let a shoulder slide around a stopped runner instead of snagging
      // on both axes. Never push the player through a crate to do so.
      for(const e of s.enemies){
        if(e.mode==='chasing')continue;
        const ax=p.x-e.x,az=p.z-e.z;
        if(ax*ax+az*az>=.43**2)continue;
        const scale=.43/Math.max(.001,Math.hypot(ax,az));
        p.x=e.x+ax*scale;p.z=e.z+az*scale;
        if(blocked(p.x,p.z)){p.x=oldX;p.z=oldZ;break;}
      }
    }
    const d=Math.hypot(p.x-oldX,p.z-oldZ);
    s.steps+=d;s.pace+=(d/STEP-s.pace)*.16;
  }
  function ambush(e,d){
    if(d>5.8&&!e.armed)return;
    const p=s.player;
    if(!e.armed){
      if(!sight(p,e))return;
      const shown=visible(p,e,s.aspect);
      e.seen ||= shown;
      e.closest=Math.min(d,e.closest);
      const near=d<3.25;
      const passed=e.closest<3.2&&d>e.closest+.38;
      const turned=e.seen&&!shown&&d<5.25;
      // Each figure favours a different trigger. Passing within arm's
      // reach can also wake a figure that was never on screen.
      e.armed=e.trigger===0?near:e.trigger===1?passed:turned||d<1.8;
    }
    if(!e.armed)return;
    e.delay-=STEP;
    if(d>10||visible(p,e,s.aspect)||!sight(p,e)){e.hidden=0;return;}
    // Include travel time in the grace period. A close figure can still
    // attack, but looking away after a long stare never causes instant death.
    e.hidden=(e.hidden||0)+STEP;
    const arrival=e.hidden+Math.max(0,d-reach)/level.speed;
    if(e.delay>0||s.time<next||arrival<Math.min(.8,level.delay))return;
    e.mode='chasing';next=s.time+level.interval;
  }
  function chase(e,d){
    const p=s.player;
    if(observe(e))return;
    if(d<=reach&&clearPath(e,p,0)){
      s.killer=e;s.phase='scare';s.age=0;emit('caught');return;
    }
    const goal=free(e,p,s.enemies)?p:detour(e,p,s.enemies);
    if(!goal)return;
    const speed=Math.min(level.speed*STEP,distance(e,goal));
    e.yaw=bearing(e,goal);
    e.x+=Math.sin(e.yaw)*speed;
    e.z-=Math.cos(e.yaw)*speed;
    e.stride+=speed;
    observe(e);
  }
  function tick(input){
    s.time+=STEP;move(input);
    const p=s.player;
    for(const e of s.enemies){
      if(e.mode==='waiting')ambush(e,distance(e,p));
      if(e.mode==='chasing')chase(e,distance(e,p));
      if(s.phase!=='play')return;
    }
    for(const k of s.keys)if(!k.taken&&distance(p,k)<1.28&&sight(p,k)){
      k.taken=true;s.count++;emit('key',k);
    }
    if(s.count===3&&distance(p,EXIT)<1.48){
      s.phase='escape';s.age=0;s.success=true;emit('door');
    }
  }
  function update(dt,input={}){
    if(!Number.isFinite(dt)||dt<=0)return;
    acc+=Math.min(dt,.5);
    while(acc+1e-10>=STEP){
      acc-=STEP;
      if(s.phase==='play')tick(input);
      else if(s.phase==='scare'||s.phase==='escape'){
        s.age+=STEP;
        if(s.age>=(s.success?2.3:1.32)){s.phase='end';emit('result');}
      }
    }
  }
  return {state:s,start,update,look,home(){s.phase='menu';s.enemies=[];s.keys=[];}};
}
