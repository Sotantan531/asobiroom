// The simulation and both renderers use the same centre, radius, arm
// length and phase. The air and magnetic actuators are flush with the
// plate. Raised, solid parts have collision shapes in mechanics.js.
import {h,BR,R,RAMP_RUN,RAMP_RISE} from '../../labs/croon/motion.js';

const brass='#eea648',cream='#fff0b9',dark='#221836',ruby='#e71f4a',ice='#46e6ff';
const tau=2*Math.PI;

// Stylised compression spring behind the ball, clear of the ramp rails.
// The released catch follows the ball only through the first 60 ms.
function launcher({rod,orb},{tray,shot},time){
  const {tx,tz,nx,nz,length,end}=tray.ramp;
  const incline=RAMP_RISE/length,across=RAMP_RUN/length;
  const top=length*shot.shot.u;
  const kick=Math.min(1,Math.max(0,time/.06));
  const pull=Math.min(.3,.057*shot.shot.speed);
  const nose=top-BR-.035+kick*pull;
  const heel=Math.min(top-.331,-.021);
  function at(offset,angle,r=.092){
    const f=offset-length;
    const dx=r*Math.cos(angle),dy=r*Math.sin(angle);
    return [end.x+(f*across+dy*incline)*tx+dx*nx,
      end.y+BR-f*incline+dy*across,
      end.z+(f*across+dy*incline)*tz+dx*nz];
  }
  const axis=t=>at(t,0,0);
  rod(axis(heel-.036),axis(heel),.142,dark);
  rod(axis(heel),axis(nose),.036,dark);
  let p=at(heel,0);
  for(let i=1;i<=36;i++){
    const b=at(heel+(nose-heel)*i/36,i*tau/9);
    rod(p,b,.02,brass);p=b;
  }
  rod(axis(nose-.045),axis(nose),.147,ruby);
  rod(axis(nose),axis(nose+.019),.137,ice,true);
  for(const side of [-1,1]){
    const base=at(heel,0,side*.157);
    orb(base,.053,cream,true);
  }
}
export function sculpt(pen,board,arm,holes,pulse,data,time=0){
  const {u,v,d,r,w,power,angle}=arm;
  const at=(x,z,y)=>[x,h(x,z,holes)+y,z];
  const light=pulse>.1?'#fffbde':ice;
  const {rod,ring,orb}=pen;
  function washer(x,z,radius,height,color,lit=false){
    const lo=at(x,z,height-.03),hi=at(x,z,height);
    rod(lo,hi,radius,color,lit);
  }
  function cog(x,z,radius,height){
    washer(x,z,radius*.87,height,brass);
    for(let j=0;j<10;j++){
      const a=angle+j*tau/10,dx=radius*Math.sin(a),dz=radius*Math.cos(a);
      const y=height+h(x,z,holes)-.016;
      rod([x+.78*dx,y,z+.78*dz],[x+dx,y,z+dz],radius*.117,brass);
    }
    washer(x,z,radius*.71,height+.025,dark);
    ring(at(x,z,height+.026),radius*.74,cream);
    orb(at(x,z,height+.038),radius*.36,light,true);
  }
  function plunger(x,z,radius){
    const start=at(x,z,.003);
    const center=at(x,z,.17);
    rod(start,at(x,z,.23),radius*.8,brass);
    rod(at(x,z,.109),at(x,z,.206),radius,ruby);
    ring(center,radius,light,true);
    rod(at(x,z,.23),at(x,z,.26),radius*.92,cream);
    washer(x,z,radius*.66,.28,dark);
    orb(at(x,z,.28),radius*.43,ruby,true);
    for(let j=0;j<6;j++){
      const a=angle+j*tau/6;
      orb([x+radius*.76*Math.sin(a),center[1]+.095,z+radius*.76*Math.cos(a)],.016,cream,true);
    }
  }
  function blade(a){
    const x=Math.sin(a),z=Math.cos(a);
    const point=(f,height)=>at(x*f,z*f,height);
    const start=point(.114,.167),end=point(d,.167);
    rod(start,end,r,brass);
    rod(point(.12,.183),point(d*.92,.183),.59*r,ruby);
    rod(point(.172,.224),point(d*.86,.224),.019,cream,true);
    orb(end,r,brass);
    orb(point(d,.22),.61*r,light,true);
    if(board.kind===1){
      rod(point(.82,.153),point(.82,.264),.067,brass);
      orb(point(.82,.256),.054,ruby,true);
    }
  }
  function emitter(sign){
    const a=u*sign,b=v*sign;
    const dx=Math.sign(w)*b,dz=-Math.sign(w)*a;
    const x=a*d,z=b*d;
    if(board.kind===3){
      const color=pulse>.26?'#f5fdef':ice;
      washer(x,z,.205,.021,dark);
      ring(at(x,z,.023),.189,brass);
      for(let j=0;j<3;j++){
        const q=angle+tau*j/3;
        const end=at(x+.125*Math.sin(q),z+.125*Math.cos(q),.03);
        rod(at(x,z,.038),end,.036,color,true);
      }
      orb(at(x,z,.045),.043,cream,true);
      for(let j=0;j<3;j++){
        const m=.25+j*.133+.065*power/5.62;
        const vx=.94*dx-.34*a,vz=.94*dz-.34*b;
        const x1=x+vx*m,z1=z+vz*m;
        const head=at(x1,z1,.069);
        for(const side of [-1,1]){
          const back=at(x1-vx*.083+vz*.083*side,z1-vz*.083-vx*.083*side,.065);
          rod(back,head,.012+.012*power/5.62,color,true);
        }
      }
    }else{
      const color=sign>0?'#ff4668':'#2db4ff';
      washer(x,z,.196,.021,dark);
      for(const size of [.205,.16,.115])ring(at(x,z,.04),size,color,true);
      const tip=(dx,dz)=>at(x+dx,z+dz,.048);
      rod(tip(-.076,0),tip(.076,0),.021,cream,true);
      if(sign>0)rod(tip(0,-.076),tip(0,.076),.021,cream,true);
      for(let j=0;j<6;j++){
        const phi=angle+j*tau/6;
        const f=.239+.058*power/4.24;
        const x1=x+f*Math.sin(phi),z1=z+f*Math.cos(phi);
        orb(at(x1,z1,.032),.025,color,true);
      }
    }
  }
  if(data)launcher(pen,data,time);
  // Twelve jewels on the guard trace the real phase of the actuator.
  // The leading arrow follows its instantaneous direction of travel.
  const rim=R+.018,height=h(R,0,holes)+.276;
  const circle=(a,y=0,radius=rim)=>[radius*Math.sin(a),height+y,radius*Math.cos(a)];
  const ahead=Math.atan2(u,v),direction=Math.sign(w)||board.dir;
  for(let j=0;j<12;j++){
    const phi=tau*j/12,hot=Math.cos(phi-ahead)>Math.cos(Math.PI/12);
    orb(circle(phi),hot?.069:.042,hot?light:cream,true);
  }
  const head=circle(ahead+.105*direction,.048);
  for(const offset of [-.096,.096])rod(circle(ahead,.048,rim+offset),head,.032,light,true);
  switch(board.kind){
    case 0:plunger(d*u,d*v,r);break;
    case 1:blade(angle);cog(0,0,.194,.271);break;
    case 2:plunger(d*u,d*v,r);plunger(-d*u,-d*v,r);break;
    case 3:case 4:emitter(1);emitter(-1);break;
    case 5:
      for(let j=0;j<3;j++)blade(angle+tau*j/3);
      cog(0,0,.18,.268);
      break;
  }
}
