// Reuse the DEV cabinet's incline, trough, pocket and ramp geometry.
// One adjustable ball at a time in the clockwork table. The 60-ball
// original continues to run its own random queue and collisions.
import {dt,R,BR,HR,K,ROLL_G,HOLE_R,ENTRY,RAMP_R,RAMP_RUN,RAMP_RISE,holesFor} from '../../labs/croon/motion.js';

const pi=Math.PI,g=ROLL_G,edge=R-BR,maxSpeed2=1.8**2,catch2=(HR-BR*.85)**2;
const drag=Math.exp(-.383*dt);
const pockets=[0,1,2].map(holesFor);
const pickupX=RAMP_R*Math.sin(ENTRY),pickupZ=RAMP_R*Math.cos(ENTRY);
const tangentX=Math.cos(ENTRY+.154),tangentZ=-Math.sin(ENTRY+.154);
const startSpeed=Math.SQRT1_2,run=Math.hypot(RAMP_RUN,RAMP_RISE);
const pull=g*RAMP_RISE/run;
const {sin,cos,sqrt,fround:fixed}=Math;
export const timeout=12,step=dt,limit=Math.round(timeout/dt);
export const integer=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
export const valid=t=>integer(t,0,647);
export function encode(power,tilt,phase){
  if(!integer(power,1,6)||!integer(tilt,-4,4)||!integer(phase,0,11))throw RangeError('Clock command');
  return power-1+6*(tilt+4+9*phase);
}
export function decode(t){
  if(!valid(t))throw RangeError('Clock command');
  return {power:t%6+1,tilt:Math.floor(t/6)%9-4,phase:Math.floor(t/54)};
}

export function spring(power){
  const u=1-(.235+(power-1)*.146);
  const end=Math.sqrt(startSpeed*startSpeed+2*g*RAMP_RISE*(1-u));
  return {u,arrival:(end-startSpeed)/pull,speed:end*.94};
}
export function ramp(s,t){
  const at=Math.max(0,Math.min(t,s.arrival));
  return Math.min(1,s.u+(startSpeed*at+.5*pull*at*at)/run);
}

export const rates=[.64,.836,1.07];
export function teeth(board,phase){
  const {kind,s,speed,dir}=board;
  const rate=-rates[speed]*dir;
  // Twelve teeth per turn. Opposed plungers and the three-blade rotor
  // have 2:1 and 3:1 gearing, so all teeth have distinct release phases.
  const gear=kind===5?1/3:kind===2||kind===3?.5:1;
  return {kind,s,start:pi-phase*pi/6*gear,rate:rate*(kind===5?.67:kind===2?.7:1)};
}

// Local x,z and velocities of the motor are shared by 3D and flat drawing,
// and the normal relative-velocity contact solution. No random sampling.
export function mechanism(plan,seconds,out={}){
  const {kind,s,start,rate}=plan;
  const theta=start+seconds*rate;
  let a=theta,w=rate,d=0,dr=0,r=0,power=0;
  switch(kind){
    case 0:
      d=1.245+.112*cos(2*theta);dr=-.224*rate*sin(2*theta);r=.194;
      break;
    case 1:
      a=(s===2?pi:0)+1.235*sin(theta);w=1.235*rate*cos(theta);
      d=1.106;r=.078;
      break;
    case 2:
      d=1.112+.325*sin(4*theta);dr=1.3*rate*cos(4*theta);r=.14;
      break;
    case 3:
      d=1.509;r=.91;power=5.62*(.26+.74*cos(2*theta)**2);
      break;
    case 4:
      d=1.187;r=.905;power=4.24*(.63+.37*cos(2*theta));
      break;
    case 5:
      d=.645;r=.062;
      break;
  }
  out.angle=a;out.u=sin(a);out.v=cos(a);out.w=w;
  out.d=d;out.dr=dr;out.r=r;out.power=power;
  return out;
}

function bump(ball,px,pz,ux,uz,r){
  const dx=ball.x-px,dz=ball.z-pz,dist=dx*dx+dz*dz;
  if(dist>=(r+BR)**2)return 0;
  const inv=dist>1e-20?1/sqrt(dist):0;
  const nx=inv?dx*inv:1,nz=dz*inv;
  ball.x=px+nx*(r+BR);ball.z=pz+nz*(r+BR);
  const toward=-(ball.vx-ux)*nx-(ball.vz-uz)*nz;
  if(toward<=0)return 0;
  ball.vx+=1.68*toward*nx;
  ball.vz+=1.68*toward*nz;
  return toward;
}
function blade(ball,u,v,arm){
  const along=Math.max(.114,Math.min(arm.d,ball.x*u+ball.z*v));
  return bump(ball,u*along,v*along,arm.w*v*along,-arm.w*u*along,arm.r);
}
function contact(ball,arm,kind){
  const {u,v,w,d,dr,r}=arm;
  if(kind===1)return blade(ball,u,v,arm);
  if(kind===5){
    const k=.8660254037844386;
    let a=blade(ball,u,v,arm);
    a=Math.max(a,blade(ball,-.5*u+k*v,-.5*v-k*u,arm));
    return Math.max(a,blade(ball,-.5*u-k*v,-.5*v+k*u,arm));
  }
  const vx=w*v*d+dr*u,vz=-w*u*d+dr*v;
  let a=bump(ball,u*d,v*d,vx,vz,r);
  if(kind===2)a=Math.max(a,bump(ball,-u*d,-v*d,-vx,-vz,r));
  return a;
}

function field(ball,arm,kind){
  const {u,v,w,d,r,power}=arm;
  let influence=0;
  for(let sign=1;sign>=-1;sign-=2){
    const dx=u*d*sign-ball.x,dz=v*d*sign-ball.z,l2=dx*dx+dz*dz;
    if(l2>=r*r)continue;
    const f=power*(1-l2/(r*r));
    if(kind===3){
      // The jets point tangentially into the rotating track.
      const a=f*sign*Math.sign(w);
      ball.ax+=a*(.94*v-.34*u*Math.sign(w));
      ball.az-=a*(.94*u+.34*v*Math.sign(w));
    }else{
      const k=f*sign/sqrt(l2+.066);
      ball.ax+=k*dx;
      ball.az+=k*dz;
    }
    influence=f;
  }
  return influence;
}

function move(ball,arm,holes,tilt,kind){
  const {x,z}=ball;
  const dist=sqrt(x*x+z*z+.0025),f=-g*2*K*(dist-HOLE_R)/dist;
  let ax=f*x,az=f*z+tilt;
  for(let i=0;i<holes.length;i++){
    const dx=x-holes[i].x,dz=z-holes[i].z;
    const k=-g*.08/.11*Math.exp(-(dx*dx+dz*dz)/.11);
    ax+=k*dx;az+=k*dz;
  }
  ball.ax=ax;ball.az=az;
  const fluid=kind===3||kind===4;
  let force=fluid?field(ball,arm,kind):0;
  ball.vx=(ball.vx+ball.ax*dt)*drag;ball.vz=(ball.vz+ball.az*dt)*drag;
  ball.x+=ball.vx*dt;ball.z+=ball.vz*dt;
  if(!fluid)force=contact(ball,arm,kind);
  const length=ball.x*ball.x+ball.z*ball.z;
  if(length>edge*edge){
    const inv=1/sqrt(length),nx=ball.x*inv,nz=ball.z*inv;
    ball.x=nx*edge;ball.z=nz*edge;
    const dot=ball.vx*nx+ball.vz*nz;
    if(dot>0){
      ball.vx-=1.08*dot*nx;
      ball.vz-=1.08*dot*nz;
    }
  }
  // Quantise once per tick so tiny libm differences don't accumulate in
  // browser/Worker replays. Presentation interpolation never feeds back.
  ball.x=fixed(ball.x);ball.z=fixed(ball.z);
  ball.vx=fixed(ball.vx);ball.vz=fixed(ball.vz);
  return force;
}
function write(path,i,b){
  const k=i*4;
  path[k]=b.x;path[k+1]=b.z;path[k+2]=b.vx;path[k+3]=b.vz;
}

export function solve(board,command,trace=false,through=limit){
  const {phase,power,tilt}=decode(command);
  const shot=spring(power),plan=teeth(board,phase),arm={};
  const {kind,s}=board,holes=pockets[s],slope=g*sin(tilt*pi/180);
  const ball={x:fixed(pickupX),z:fixed(pickupZ),vx:fixed(shot.speed*tangentX),vz:fixed(shot.speed*tangentZ),ax:0,az:0};
  const path=trace?new Float32Array((through+1)*4):null;
  const marks=trace?[]:null;
  if(path)write(path,0,ball);
  let index=0,pocket=-1,forceAt=-72,contacts=0,nearest=10,nearAt=0,nearSpeed2=0,guide=0;
  const target=holes[0];
  for(let tick=1;tick<=through;tick++){
    mechanism(plan,tick*dt,arm);
    const effect=move(ball,arm,holes,slope,kind);
    if(effect>.26){
      if(tick-forceAt>=30){
        contacts++;
        if(marks)marks.push({tick,effect});
      }
      forceAt=tick;
    }
    if(path)write(path,tick,ball);
    const {x,z,vx,vz}=ball;
    const d2=(x-target.x)**2+(z-target.z)**2;
    const speed2=vx*vx+vz*vz;
    if(d2<nearest){nearest=d2;nearAt=tick;nearSpeed2=speed2}
    if(guide<2&&d2<.31**2){
      const cost=sqrt(d2)+.26*Math.max(0,sqrt(speed2)-1.8);
      if(cost<.16)guide=2;
      else if(cost<.31)guide=1;
    }
    index=tick;
    if(speed2<maxSpeed2){
      for(let i=0;i<holes.length;i++){
        const dx=x-holes[i].x,dz=z-holes[i].z;
        if(dx*dx+dz*dz<catch2){pocket=i;break}
      }
      if(pocket>=0)break;
    }
  }
  const won=pocket===0;
  return {command,pocket,won,index,contacts,nearAt,nearest:sqrt(nearest),nearSpeed:sqrt(nearSpeed2),guide,path,marks,shot,plan};
}
