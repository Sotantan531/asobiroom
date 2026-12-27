import {box,line,orb,vertical} from '../../labs/life-jackpot/paint.js';
import {poly} from './scene-kit.js';

// The trolley beam is slung under a twin-line lifting airship. Draw it
// behind the travelling floor. In the plan view the camera is below it.
export function ship(cam,rail,edge,t){
  const {c,s,at,sy}=cam;
  if(sy>.87)return;
  const mounts=[at(...rail(-edge*.88,.32)),at(...rail(edge*.88,.32))].sort((a,b)=>a[0]-b[0]);
  const u=(mounts[0][0]+mounts[1][0])/2;
  const v=Math.min(mounts[0][1],mounts[1][1])-s*.51;
  const ink='#173460';
  for(const [i,[x,y]] of mounts.entries()){
    const tip=u+(i?1:-1)*s*.72;
    line(c,x,y,tip,v,ink,Math.max(1.4,s*.049));
    line(c,x,y,tip,v,'#ffbf4e',Math.max(.73,s*.026));
    orb(c,x,y,s*.065,'#ffbf4e',ink,.84);
  }
  c.save();
  c.translate(u,v);c.scale(s/100,s/100);
  c.lineJoin='round';
  box(c,-84,-31,168,34,12,vertical(c,-28,29,'#f3fffc','#8bd9ea','#3485b0'),ink,4);
  for(let j=-4;j<=4;j++)box(c,j*16-5,-19,11,12,3,'#123960');
  poly(c,[[-99,-42],[-154,-84],[-134,-90],[-77,-75]],'#ff8650',ink,3);
  poly(c,[[-99,-43],[-148,-4],[-119,-7],[-69,-33]],'#ffbd53',ink,3);
  const hull=vertical(c,-118,97,'#fffdc6','#ffdb54','#ff9847','#dc513c');
  c.beginPath();
  c.moveTo(-134,-55);
  c.bezierCurveTo(-102,-101,-22,-127,75,-112);
  c.bezierCurveTo(168,-98,156,-37,91,-21);
  c.bezierCurveTo(21,-3,-97,-20,-134,-55);
  c.closePath();
  c.fillStyle=hull;c.fill();
  c.strokeStyle=ink;c.lineWidth=4;c.stroke();
  c.beginPath();c.moveTo(-125,-56);c.bezierCurveTo(-39,-35,61,-32,137,-71);
  c.strokeStyle='#fff1ad';c.lineWidth=8;c.stroke();
  c.beginPath();c.moveTo(-87,-85);c.bezierCurveTo(-16,-126,83,-110,100,-99);
  c.strokeStyle='#fff9d4';c.lineWidth=5;c.stroke();
  c.beginPath();c.moveTo(84,-110);c.quadraticCurveTo(129,-67,89,-22);
  c.moveTo(-69,-94);c.quadraticCurveTo(-93,-63,-66,-28);
  c.strokeStyle='#a1373c88';c.lineWidth=2.3;c.stroke();
  c.font='1000 37px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';
  c.fillStyle=ink;c.fillText('SKY',10,-69);
  box(c,-149,-61,25,14,5,ink);
  const rotor=Math.cos(t/51);
  line(c,-149,-55-23*rotor,-149,-55+23*rotor,ink,7);
  line(c,-151,-55-20*rotor,-151,-55+20*rotor,'#ffee9e',2.4);
  orb(c,-149,-55,5,'#f6fdff',ink,1.6);
  c.restore();
}
