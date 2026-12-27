import {dial,pi,turn,shade} from './art.js';
import {next} from './case.js';

function disk(ctx,x,y,r,paint,edge,w=1) {
  ctx.beginPath();ctx.arc(x,y,r,0,turn);
  if(paint){ctx.fillStyle=paint;ctx.fill();}
  if(edge){ctx.lineWidth=w;ctx.strokeStyle=edge;ctx.stroke();}
}
function shine(c,x,w,color='bronze'){
  const g=c.createLinearGradient(x,0,x+w,0);
  const fills=color==='bronze'?['#482e21','#dda663','#835231','#281712']:['#0f3b44','#68cbba','#2c6a69','#0e292d'];
  for(let i=0;i<fills.length;i++)g.addColorStop([0,.24,.71,1][i],fills[i]);
  return g;
}
function passage(c,p,blue) {
  c.save();c.beginPath();c.arc(0,0,149,0,turn);c.clip();
  c.fillStyle='#091a1b';c.fillRect(-150,-150,300,300);
  const glow=c.createRadialGradient(0,0,8,0,0,150);
  glow.addColorStop(0,blue?'#c8f8f7':'#ffdf9c');glow.addColorStop(.46,'#28605e');glow.addColorStop(1,'#091d1e');
  disk(c,0,0,150,glow);
  for(let i=0;i<9;i++){
    const a=(i+p.final*3)%9;
    disk(c,0,0,16+a*a*2.1,null,'#2c3735',1+.91*a);
  }
  c.fillStyle='#192d2b';c.beginPath();c.moveTo(-6,8);c.lineTo(6,8);c.lineTo(140,150);c.lineTo(-140,150);c.fill();
  for(let k=0;k<10;k++)for(let j=0;j<=(blue?1:0);j++){
    if(p.final<.26+k*.04+j*.13)continue;
    const u=1-k/10;
    c.save();c.translate((j?33:-33)*u+(k%2?-9:9)*u,u*u*128+16);
    c.scale(u*(j?.74:1),u*(j?.74:1));
    c.fillStyle=j?'#9de5d5':'#cca36c';
    c.beginPath();c.ellipse(0,0,3.71,6.26,0,0,turn);c.fill();
    disk(c,0,8,2.92,c.fillStyle);c.restore();
  }
  if(p.final<.42){
    c.fillStyle='#62432a';c.fillRect(-150,0-p.final*780,300,300);
  }
  c.restore();
}

export function illustration(canvas) {
  const c=canvas.getContext('2d');
  const keypoints={x:.5,y:.76,r:.15};
  let w,h,key,face;
  function resize() {
    const dpr=Math.min(1.8,devicePixelRatio||1);
    w=canvas.width=Math.max(1,canvas.clientWidth*dpr);
    h=canvas.height=Math.max(1,canvas.clientHeight*dpr);
  }
  function draw(run,p) {
    const i=run.slot;
    const id=i+'-'+(run.phase>=2);
    if(id!==key){key=id;face=dial(i,run.phase>=2);}
    const zoom=Math.min(w/585,h/633)*(1+.43*p.final);
    c.setTransform(1,0,0,1,0,0);
    const wall=c.createRadialGradient(w*.5,h*.37,0,w*.5,h*.44,Math.max(w,h)*.68);
    wall.addColorStop(0,'#295658');wall.addColorStop(1,'#061015');
    c.fillStyle=wall;c.fillRect(0,0,w,h);
    c.translate(w/2,h*(.348+.09*p.final));c.scale(zoom,zoom);
    for(let n=-4;n<=4;n++){
      c.fillStyle='#09242a88';c.fillRect(-800,n*114,1600,2);
      for(let j=-6;j<=6;j++)c.fillRect(j*163+(n%2)*81,n*114,2,114);
    }
    for(const side of [-1,1]){
      const x=230*side;
      c.fillStyle=shine(c,x-16,32);c.fillRect(x-16,-500,32,1300);
      c.fillStyle='#102425';c.fillRect(x-18,-136,36,302);
      const value=p.levels[side===1?next(i):i];
      c.fillStyle=shine(c,x-13,26,'glass');c.fillRect(x-13,160-value*36,26,36*value);
      c.fillStyle='#e1cdab';
      for(let k=0;k<=16;k++)c.fillRect(x-13,159-k*18,k%2?7:15,2);
      for(const y of [-141,168]){c.fillStyle=shine(c,x-26,52);c.fillRect(x-26,y-8,52,21);}
      c.fillStyle=shine(c,side*372-57,114);c.fillRect(side*372-57,-480,114,1110);
      c.strokeStyle='#957044';c.lineWidth=18;
      c.beginPath();c.moveTo(0,248);c.lineTo(side*116,248);
      c.quadraticCurveTo(x,248,x,155);c.stroke();
    }
    disk(c,0,0,188,'#263635','#181c19',8);
    for(let k=0;k<16;k++){
      const a=k*turn/16;
      disk(c,Math.sin(a)*176,Math.cos(a)*176,5,'#b58954','#322319');
    }
    disk(c,0,0,163,shine(c,-163,326),'#e3bd80',4);
    if(run.phase>=3)passage(c,p,run.phase===4);
    else{
      c.drawImage(face,-151,-151,302,302);
      c.save();c.rotate(p.pointers[i]-.16*p.pulse);
      c.fillStyle='#462520';c.beginPath();c.moveTo(-6,42);c.lineTo(0,-87);c.lineTo(6,42);c.fill();
      c.fillStyle='#932015';c.beginPath();c.moveTo(-7,-68);c.lineTo(0,-88);c.lineTo(7,-68);c.fill();
      c.fillRect(-3,-129,6,13);
      c.restore();
      disk(c,0,0,9,'#946239','#2b1e1b',3);
    }
    c.translate(0,284);c.rotate(p.wheels[i]);
    disk(c,0,0,92,null,'#3a1917',29);disk(c,0,0,92,null,'#963e27',22);
    for(let k=0;k<6;k++){
      c.rotate(pi/3);
      c.fillStyle='#a84f36';c.fillRect(-7,-94,14,94);
      disk(c,0,-92,5,'#efb480');
    }
    disk(c,0,0,20,'#583222',shade(i),5);
    keypoints.x=.5;keypoints.y=.348+284*zoom/h;keypoints.r=110*zoom/w;
  }
  return {draw,resize,engine:'ink',keypoints,dispose(){face=null;}};
}
