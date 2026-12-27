// Artistic pool is a different event. Its elevated cue, jumps and native
// angular velocities never enter the regular 8/9-ball or online referee.
// Distances use the host's two world units per metre, angles are radians.
import {BilliardsPhysics,R,TABLE,POCKET_SPEC as mouths,createShotLog} from '../../billiards/physics.js?v=20261220';

const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const g=2*9.81,diam=2*R;
const edgeX=TABLE.halfW-R,edgeZ=TABLE.halfL-R;
const jaws=[-1,1].flatMap(sx=>[-1,1].flatMap(sz=>[
  [sx*TABLE.halfW,sz*mouths.sideHalf],
  [sx*TABLE.halfW,sz*(TABLE.halfL-mouths.cornerReach)],
  [sx*(TABLE.halfW-mouths.cornerReach),sz*TABLE.halfL],
]));
export const radians=n=>n*Math.PI/180;
export const angleTo=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z);
export const speedFor=p=>.12+Math.pow(p,1.55)*5.9+Math.pow(p,8)*2.75;
export const point=(id,x,z)=>({id,x,z});
function ball({id,x,z}) {
  return {id,x,z,y:R,vx:0,vy:0,vz:0,wx:0,wy:0,wz:0,spinX:0,spinY:0,
    pocketed:false,slipTime:0,height:0};
}
function journal() {
  return {...createShotLog(),hits:[],banks:[],landings:[],miss:[],jumped:[],maxY:0,
    cueDistance:0,speed:0,firstAt:null,beforeRail:false,afterRail:false};
}

// Relative velocity of the contact patch on the cloth. For an equal-radius
// solid sphere, the inverse effective mass in velocity units is 1 + 5/2.
// Stop the sliding impulse at no-slip rather than reversing it every tick.
function cloth(b,dt) {
  const sx=b.vx+R*b.wz,sz=b.vz-R*b.wx;
  const slip=Math.hypot(sx,sz);
  let rolling=dt;
  if(slip>1e-8) {
    const t=Math.min(dt,slip/(3.5*.20*g));
    const f=-.20*g*t/slip;
    const dx=sx*f,dz=sz*f;
    b.vx+=dx;b.vz+=dz;
    b.wx-=2.5*dz/R;b.wz+=2.5*dx/R;
    rolling=dt-t;
  }
  b.slipTime=rolling>0?0:dt;
  if(rolling>0) {
    const speed=Math.hypot(b.vx,b.vz);
    const ratio=speed?Math.max(0,1-(b.id ? .022 : .023)*g*rolling/speed):0;
    b.vx*=ratio;b.vz*=ratio;
    b.wx=b.vz/R;b.wz=-b.vx/R;
  }
  const loss=Math.min(Math.abs(b.wy),(.32*Math.abs(b.wy)+4.8)*dt);
  b.wy-=loss*Math.sign(b.wy);
}

function integrate(b,dt,world) {
  if(b.y>R+1e-8 || b.vy>0) {
    const pre=b.y;
    b.y+=b.vy*dt-.5*g*dt*dt;
    b.vy-=g*dt;
    if(b.y<=R){
      b.y=R;
      const speed=-b.vy;
      b.vy=speed>.53?speed*.205:0;
      if(speed>.24 && pre>R) {
        world.events.onLand?.({id:b.id,x:b.x,z:b.z,speed});
        if(world.log.landings.length<12)world.log.landings.push({id:b.id,x:b.x,z:b.z,t:world.clock});
      }
    }
    b.height=Math.max(b.height,b.y-R);
    if(!b.id)world.log.maxY=Math.max(world.log.maxY,b.height);
  } else {
    b.vy=0;
    cloth(b,dt);
  }
  const z=b.z;
  b.x+=b.vx*dt;b.z+=b.vz*dt;
  if(!b.id) world.log.cueDistance+=Math.hypot(b.vx,b.vz)*dt;
  if(z<TABLE.headString&&b.z>=TABLE.headString&&b.id)world.log.crossedHead.add(b.id);
}

// Impulse with restitution in the normal direction, Coulomb-limited throw
// in both tangential axes. Both angular velocities affect that same patch.
function contact(a,b,world) {
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
  const horizontal=dx*dx+dz*dz;
  if(horizontal>diam*diam)return;
  const squared=horizontal+dy*dy;
  if(squared>=diam*diam) {
    const cue=a.id===0?a:b.id===0?b:null;
    const other=cue===a?b:a;
    if(cue && cue.y>other.y+1.8*R && horizontal<R*R && !world.log.jumped.includes(other.id))
      world.log.jumped.push(other.id);
    return;
  }
  const d=Math.sqrt(squared);
  if(d<1e-8) return;
  const nx=dx/d,ny=dy/d,nz=dz/d;
  const depth=(diam-d)*.5;
  a.x-=nx*depth;a.y=Math.max(R,a.y-ny*depth);a.z-=nz*depth;
  b.x+=nx*depth;b.y=Math.max(R,b.y+ny*depth);b.z+=nz*depth;
  const vx=a.vx-b.vx,vy=a.vy-b.vy,vz=a.vz-b.vz;
  const vn=vx*nx+vy*ny+vz*nz;
  if(vn<=0)return;
  const impulse=.5*vn*(1+.962-Math.min(.035,vn*.004));
  const x=a.wx+b.wx,y=a.wy+b.wy,z=a.wz+b.wz;
  const tx=vx-nx*vn+R*(y*nz-z*ny),ty=vy-ny*vn+R*(z*nx-x*nz),tz=vz-nz*vn+R*(x*ny-y*nx);
  const slip=Math.hypot(tx,ty,tz);
  const j=slip>1e-9?Math.min(1/7,impulse*(.035+.038*Math.exp(-slip*1.68))/slip):0;
  const fx=nx*impulse+j*tx,fy=ny*impulse+j*ty,fz=nz*impulse+j*tz;
  a.vx-=fx;a.vy-=fy;a.vz-=fz;
  b.vx+=fx;b.vy+=fy;b.vz+=fz;
  const k=2.5*j/R;
  const wx=(ny*tz-nz*ty)*k,wy=(nz*tx-nx*tz)*k,wz=(nx*ty-ny*tx)*k;
  a.wx-=wx;b.wx-=wx;a.wy-=wy;b.wy-=wy;a.wz-=wz;b.wz-=wz;
  if(a.y<=R+1e-7&&a.vy<.23)a.vy=0;
  if(b.y<=R+1e-7&&b.vy<.23)b.vy=0;
  if(vn<.007)return;
  const log=world.log;
  if((!a.id||!b.id)&&log.firstHit===null){
    log.firstHit=a.id||b.id;
    log.firstAt=world.clock;
  }
  if(log.hits.length<64)log.hits.push({a:a.id,b:b.id,t:world.clock,speed:vn,x:(a.x+b.x)/2,z:(a.z+b.z)/2});
  world.events.onCollide?.({a:a.id,b:b.id,speed:vn,x:(a.x+b.x)/2});
}

function cushion(b,nx,nz,world,side) {
  const speed=-(b.vx*nx+b.vz*nz);
  if(speed<=0)return;
  const normal=speed*(1+(side==='jaw' ? .77 : .87)-Math.min(.10,speed*.014));
  const relative=b.vx*nz-b.vz*nx-R*b.wy;
  const tangent=clamp(-relative/3.5,-normal*.18,normal*.18);
  b.vx+=nx*normal+nz*tangent;
  b.vz+=nz*normal-nx*tangent;
  b.wy-=2.5*tangent/R;
  b.wx*=.88;b.wz*=.88;
  if(speed<.024)return;
  const log=world.log,after=log.firstHit!==null;
  log.railHits++;log.railBalls.add(b.id);
  if(after)log.railAfterContact=true;
  if(!b.id&&!after)log.beforeRail=true;
  if(!b.id&&after)log.afterRail=true;
  if(log.banks.length<48)log.banks.push({id:b.id,t:world.clock,x:b.x,z:b.z,side,after,speed});
  world.events.onRail?.({id:b.id,speed,x:b.x});
}

function bounds(b,w) {
  const x=Math.abs(b.x),z=Math.abs(b.z),h=b.y-R;
  if(x<edgeX-.004 && z<edgeZ-.004)return;
  if(h<.015&&w.capturePocket(b))return;
  if(h<.085){
    if(x>edgeX&&z>mouths.sideHalf&&z<TABLE.halfL-mouths.cornerReach) {
      const sx=Math.sign(b.x);
      b.x=sx*edgeX;
      cushion(b,-sx,0,w,sx>0?'right':'left');
    }
    if(z>edgeZ&&x<TABLE.halfW-mouths.cornerReach){
      const sz=Math.sign(b.z);
      b.z=sz*edgeZ;
      cushion(b,0,-sz,w,sz>0?'head':'foot');
    }
    for(const [jx,jz] of jaws) {
      const dx=b.x-jx,dz=b.z-jz,d2=dx*dx+dz*dz;
      if(d2>=(R+.003)**2 || d2<1e-12)continue;
      const d=Math.sqrt(d2),nx=dx/d,nz=dz/d;
      b.x=jx+nx*(R+.003);b.z=jz+nz*(R+.003);
      cushion(b,nx,nz,w,'jaw');
    }
  }
  if(x>TABLE.halfW+.07||z>TABLE.halfL+.07){
    w.log.miss.push(b.id);
    b.pocketed=true;b.vy=b.vx=b.vz=0;
  }
}

export class TrickPhysics {
  constructor(balls,events={}) {
    this.events=events;
    this.balls=balls.map(ball);
    this.log=journal();
    this.lift=0;this.clock=0;this.inShot=false;
  }
  get active(){return this.balls.filter(b=>!b.pocketed);}
  get cue(){return this.balls[0];}
  find(id){return this.balls.find(b=>b.id===id);}
  capturePocket(b){return BilliardsPhysics.prototype.capturePocket.call(this,b);}
  shoot(angle,power,spinX=0,spinY=0) {
    if(this.inShot || this.cue.pocketed || ![angle,power,spinX,spinY,this.lift].every(Number.isFinite))return false;
    const b=this.cue;
    const velocity=speedFor(clamp(power,.09,1));
    const e=radians(clamp(this.lift,0,60)),cos=Math.cos(e),sin=Math.sin(e);
    const dx=-Math.sin(angle),dz=-Math.cos(angle);
    const sx=Math.cos(angle),sz=-Math.sin(angle);
    const limit=Math.max(1,Math.hypot(spinX,spinY)/.92);
    const side=spinX*.53/limit,vertical=spinY*.53/limit;
    // Transform the player's offsets into the plane normal to the elevated
    // cue. The spin impulse is r cross J / I. At steep angles the bed
    // returns part of the downward speed as a playable jump.
    const rx=side*sx+vertical*sin*dx,ry=vertical*cos,rz=side*sz+vertical*sin*dz;
    const ax=dx*cos,ay=-sin,az=dz*cos;
    const k=velocity*2.5/R;
    b.wx=(ry*az-rz*ay)*k;b.wy=(rz*ax-rx*az)*k;b.wz=(rx*ay-ry*ax)*k;
    b.vx=ax*velocity;b.vz=az*velocity;
    b.vy=velocity*sin*.54*clamp((this.lift-33)/10,0,1)*clamp((velocity-3.4)/1.55,0,1);
    this.log=journal();this.log.speed=velocity;
    this.inShot=true;this.clock=0;this.quiet=0;
    this.events.onStrike?.({speed:velocity,x:b.x});
    return true;
  }
  // The host ShotFilm advances precisely 1/180 s per call. A second
  // substep keeps a full-power darting cue under 1/4 diameter per tick.
  update(dt){
    if(!this.inShot)return false;
    const n=Math.ceil(dt*360-1e-8);
    if(n<=0)return false;
    const sub=dt/n;
    let moving=false;
    const balls=this.balls;
    for(let i=0;i<n;i++){
      this.clock+=sub;
      for(const b of balls) {
        if(b.pocketed)continue;
        integrate(b,sub,this);bounds(b,this);
      }
      for(let j=0;j<balls.length;j++){
        const a=balls[j];if(a.pocketed)continue;
        for(let k=j+1;k<balls.length;k++){
          const b=balls[k];if(!b.pocketed)contact(a,b,this);
        }
      }
      moving=false;
      for(const b of balls){
        if(b.pocketed) continue;
        bounds(b,this);
        if(b.pocketed)continue;
        if(b.y>R+.001||Math.abs(b.vy)>.03||Math.hypot(b.vx,b.vz)>.012 ||
           Math.hypot(b.wx,b.wz)*R>.021)moving=true;
      }
    }
    this.quiet=moving?0:this.quiet+dt;
    if(this.quiet<.25 && this.clock<21.8)return false;
    this.inShot=false;
    for(const b of balls) b.vx=b.vy=b.vz=b.wx=b.wy=b.wz=0;
    this.log.duration=this.clock;
    this.log.timeout=this.clock>=21.8;
    this.events.onSettle?.(this.log);
    return true;
  }
}

export function launch(world,shot) {
  world.lift=shot.lift;
  return world.shoot(radians(shot.aim),shot.power/100,shot.x/100,shot.y/100);
}

export function simulate(layout,shot,record=false,guide=false) {
  const world=new TrickPhysics(layout.balls);
  launch(world,shot);
  const traces=record?world.balls.map(b=>({id:b.id,points:[[b.x,b.y,b.z,0]]})):null;
  let step=0;
  while(world.inShot && (!guide || (!world.log.firstHit && !world.log.banks.length && world.clock<2.7))) {
    world.update(1/180);
    if(traces && ((++step%4===0)||!world.inShot)) for(let i=0;i<traces.length;i++) {
      const b=world.balls[i];
      const p=traces[i].points,last=p[p.length-1];
      if((b.x-last[0])**2+(b.z-last[2])**2+(b.y-last[1])**2>.0001)p.push([b.x,b.y,b.z,world.clock]);
    }
  }
  return {log:world.log,cue:world.cue,balls:world.balls,traces};
}
