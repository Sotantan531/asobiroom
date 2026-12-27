// Canvas mode draws the same silhouette and field marks as the 3D model.
// No bitmap snapshots are loaded and the shutter still uses projected points.
import {catalog,vessels} from './creatures.js';

const cyan='#adffff',paper='#fffede',navy='#092841';
const hex=n=>'#'+n.toString(16).padStart(6,'0');
const {cos,sin,PI}=Math;
function pen(c){
  function oval(x,y,w,h,fill,tilt=0){
    c.beginPath();c.ellipse(x,y,w,h,tilt,0,2*PI);c.fillStyle=fill;c.fill();
  }
  function path(shape,tone,w=0){
    const p=new Path2D(shape);
    if(!w){c.fillStyle=tone;c.fill(p);}
    else {c.lineCap=c.lineJoin='round';c.strokeStyle=tone;c.lineWidth=w;c.stroke(p);}
  }
  function shade(a,b,h=54){
    const g=c.createLinearGradient(0,-h,0,h);
    g.addColorStop(0,a);g.addColorStop(.43,b);g.addColorStop(1,navy);
    return g;
  }
  const eye=(x,y,r=9)=>{
    oval(x,y,r,r,paper);oval(x+1,y,r*.81,r*.86,navy);oval(x+2,y-r*.39,r*.31,r*.31,'#fff');
  };
  return {oval,path,eye,shade};
}
function animal(c,s,t){
  const {oval,path,shade,eye}=pen(c);
  const k=s.kind,b=hex(s.color),a=hex(s.accent),skin=shade(a,b);
  if(k==='star'){
    c.rotate(t*.26);
    for(let i=0;i<5;i++){
      c.rotate(PI*.4);path('M-24 -16L0 -86L24 -16Z',skin);
      path('M-5 -70L0 -86L5 -70Z',a);
    }
    oval(0,0,31,31,shade(cyan,'#48bce8',34));
    path('M0 -24L21 0L0 24L-21 0Z','#fff9');
    return;
  }
  if(['jelly','squid','octo','flap'].includes(k)){
    const jelly=k==='jelly',squid=k==='squid';
    const count=squid?10:jelly?16:8;
    for(let i=0;i<count;i++){
      const x=(i/(count-1)-.5)*(jelly?95:65),a1=12*cos(t*3+i),y=53+16*sin(i);
      path('M'+x+' 4q'+a1+' 22 '+x*.31+' 31 T'+(x*(jelly?1.02:1.66)+a1)+' '+y,jelly?cyan+'92':b,jelly?2:7);
      if(squid)oval(x*1.66+a1,y,3,3,a);
    }
    if(jelly){
      c.globalAlpha=.8;oval(0,-12,61+sin(t*2)*5,35,shade(cyan,b+'80',39));
      for(let i=-1;i<=2;i++){
        c.beginPath();c.ellipse(i*14-7,-18,10,7,i*.5,0,2*PI);c.strokeStyle=a;c.lineWidth=3;c.stroke();
      }
      c.globalAlpha=1;return;
    }
    if(squid)path('M0 -89L-49 -27L49 -27Z',b);
    if(k==='flap')for(const i of [-1,1])oval(i*41,-31,16,32,skin,-.84*i);
    oval(0,-16,squid?30:46,squid?57:44,skin);
    for(const i of [-1,1])eye(i*17,0,10);
    return;
  }
  if(k==='horse'){
    path('M3 18C56 77 -29 96 -20 53Q-14 37 2 54',b,12);
    oval(0,0,23,39,skin,-.21);
    oval(1,-39,30,22,skin,.21);
    path('M10 -39L57 -19',b,14);
    eye(12,-44);return;
  }
  if(k==='turtle'||k==='manta'){
    const ray=k==='manta',pulse=sin(t*3);
    path('M-38 0L-110 '+(pulse*18),b,ray?3:10);
    for(const i of [-1,1])oval(-7,25*i,ray?62:40,ray?28:12,skin,(.93+.32*pulse)*i);
    oval(48,0,21,15,skin);eye(54,-5,6);
    oval(0,0,50,36,skin);
    if(ray){
      for(const i of [-1,1])oval(56,i*16,21,6,a,i*.22);
    }else{
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)oval(23*i,17*j,10,7,'#167563');
    }
    return;
  }
  if(k==='ribbon'||k==='dragon'){
    for(let j=20;j>=0;j--){
      const x=66-7*j,y=20*sin(j*.29-t*2);
      oval(x,y-9,6,9,a,.35);
      oval(x,y,17-j*.59,19-j*.78,skin);
      if(j===0){
        eye(x+5,y-5,7);
        if(k==='dragon')path('M80 '+y+'q26 45 -41 31',a,3);
      }
    }
    return;
  }
  const round=['angler','puffer','sunfish'].includes(k),dolphin=k==='cetacean';
  const h=round?48:({whale:37,tang:38,banner:46,clown:36})[k]||27;
  c.save();c.translate(-55,0);c.rotate(.134*sin(t*4));
  const fin=dolphin||k==='whale'?'M9 0L-46 -12L-39 0L-46 11Z':
    k==='sunfish'?'M0 0Q-13 -58 -13 -49C-52 -14 -52 14 -13 49Z':'M10 0L-40 -31L-31 0L-40 32Z';
  path(fin,['clown','shark','whale'].includes(k)?b:a);c.restore();
  if(k==='banner')path('M31 -31Q10 -101 -71 -59',paper,5);
  if(k==='sunfish')for(let j of [-1,1])oval(-24,j*34,12,51,b,j*.25);
  if(['cetacean','shark','chimera'].includes(k))path('M-36 -16L-44 -52L0 -20Z',b);
  if(k==='whale')oval(48,-6,39,31,b);
  if(dolphin)oval(64,4,33,8,b);
  if(k==='puffer')for(let i=0;i<22;i++)oval(59*cos(i*.286),47*sin(i*.286),12,4,b,i*.286);
  oval(0,0,68,h,skin);
  c.save();c.clip();
  if(['tang','banner','clown'].includes(k)){
    for(const i of (k==='tang'?[-.65]:[-.7,-.1,.48])){
      const x=i*65;
      path('M'+x+' -44q-12 49 3 95',navy,17);
      if(k==='clown')path('M'+x+' -44q-12 49 3 95',paper,11);
    }
    if(k==='tang')oval(-8,-11,44,9,navy,-.2);
  }
  if(k==='shark')for(let i=0;i<16;i++)oval(i*53%97-52,20*sin(i*9),3,3,navy);
  if(k==='barrel'){
    oval(42,-9,27,31,'#89ffffaa');oval(41,-10,8,14,a);
  }
  c.restore();
  if(k==='angler'){
    path('M-15 -39C5 -98 86 -88 79 -36',b,7);
    oval(79,-36,13,13,a);oval(59,10,12,24,navy);
    for(let i=0;i<4;i++)path('M'+(49+i*5)+' -8l5 1l-3 11Z',paper);
  }
  const wing=k==='wings';oval(-16,6,wing?61:23,wing?18:8,wing?a:b,-.42+.11*sin(t*3));
  if(k!=='barrel')eye(39,-8,k==='chimera'?15:9);
}
function vessel(c,n,t){
  const {oval,path,shade}=pen(c);
  const b=hex(vessels[n].tone),a=hex(vessels[n].trim);
  path('M-43 32L-52 60H39Q49 61 55 55M27 34L34 58','#749dab',6);
  oval(-87,0,9,5+36*Math.abs(sin(t*6.4)),a);
  path('M-54 -18L-79 -62L-54 -59L-36 -13Z',b);
  path('M-75 0H0V-49H14V-63',navy,13);
  oval(14,-63,9,9,a);
  oval(0,0,79,46,shade(paper,b,58));
  oval(50,0,39,44,navy);oval(59,0,29,34,shade('#fff','#27adce',36));
  oval(-2,0,28,28,navy);oval(-2,0,21,21,shade(cyan,'#078aa2',19));
  oval(0,-7,12,5,cyan,-.5);
  if(n===1)for(const i of [-1,1])oval(-58,24*i,32,11,navy);
  if(n===2)path('M-33 -6H23L-80 35L-108 32Z',b);
}

export function illustrate(canvas,v,t,size){
  if(canvas.width!==size.width||canvas.height!==size.height)Object.assign(canvas,size);
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,{zone,kind}=v,{oval,path}=pen(c);
  const g=c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,zone===8?'#563752':zone>4?'#19467e':'#21bfd7');
  g.addColorStop(1,zone===8?'#361125':zone>4?'#050e25':'#024361');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  c.save();c.scale(w/1080,h/600);
  for(let i=0;i<10;i++){
    const x=90+i*103+28*sin(t*.3+i);
    path('M'+x+' 0l90 0l-290 550l-20 0Z','#d6ffff09');
  }
  const rise=Math.sin(v.transition*PI);
  c.translate(0,180*rise);
  if(zone===5){
    c.save();c.translate(590,370);c.rotate(-.11);
    path('M-230 0L200 0L154 96H-153Z',navy);
    path('M-32 0V-225M-118 -160H38',navy,9);
    path('M-32 -209L-126 -19L-33 -23Z','#497187');
    c.restore();
  }else if(zone===10||zone===9){
    for(let i=0;i<(zone===9?1:3);i++){
      const x=345+40*i,y=473-86*i;
      c.save();c.translate(x,y);c.scale(1-.2*i,1);
      path('M20 0V-84H353V0H310V-54H66V0Z',zone===10?'#b64b44':'#1e556c');
      path('M-10 -64L77 -110H305L398 -64Z',zone===10?'#dfa952':'#426e7b');
      c.restore();
    }
  }
  for(let i=-1;i<23;i++){
    const x=i*53+18*sin(i*7);
    oval(x,557+48*cos(i*3),117,86,zone===8?'#83342f':zone>4?'#123254':'#136979');
    if(x>260&&x<810)continue;
    c.save();c.translate(x,550+24*cos(i));c.rotate(.3*sin(t*.9+i));
    path('M0 0q-12 -73 9 -142M1 -64q49 -10 43 -54M0 -27q-36 0 -38 -38',
      ['#26a898','#3287a3','#9170bb','#dd7760'][i+1&3],10);
    c.restore();
  }
  c.restore();
  for(let i=0;i<55;i++)oval((Math.abs(sin(i*7.2))*.99+.01)*w,(4+cos(i*6.6)-t*.039*(i%3+1)%1)%1*h,1+(i%2),1+(i%2),cyan+'9c');
  const close=kind==='inspect'||kind==='dock',photo=kind==='photo',dock=kind==='dock';
  const a=Math.min(w/780,h/458);
  const rotate=()=>{
    c.scale((cos(v.angle)<0?-1:1)*(.4+.6*Math.abs(cos(v.angle))),1);
    c.rotate(.17*sin(v.angle));
  };
  if(kind!=='inspect'&&!photo){
    c.save();c.translate(w*(dock?.5:.27),h*(dock?.5:.59+.037*sin(t)+rise*.05));
    const scale=a*(dock?2.39:1.78);
    c.scale(scale,scale);
    if(dock)rotate();else c.rotate(.025*sin(t*.87)+.14*rise);
    vessel(c,v.ship,t);c.restore();
  }
  const points=[];
  for(let i=0;i<2;i++){
    const phase=t*(.5+i*.11)+i*2.91+zone*.46;
    const x=close?.5:(photo?(i?.73:.27):i?.79:.6)+.061*sin(phase);
    const y=close?.51:(photo?(i?.58:.365):i?.635:.296)+.073*cos(phase);
    points.push({x,y});
    if(dock||close&&v.focus!==i)continue;
    c.save();c.translate(w*x,h*y);
    const ratio=close?2.1:photo?1.13:i?1:.83;
    c.scale(a*ratio*(close||i===0?1:-1),a*ratio);
    if(close)rotate();else c.rotate(.13*cos(phase*2));
    animal(c,catalog[zone*2+i],t);c.restore();
  }
  return points;
}
