import {surface as art,disk,glow} from '../../labs/medal-pusher/art.js';
import {R,T,BALL} from '../../labs/medal-pusher/layout.js';
import {engraved} from './engraving.js';
import {train} from './attractions.js';
import {vantage} from './lens.js';

const frame=[[0,4.24,-4.55],[0,-1.3,3.8],[0,1.97,2.53]];
for(const s of [-1,1])frame.push([s*2.93,3.67,-4.57],[s*3.29,1.42,-4.48],
  [s*3.29,1.42,3.5],[s*3.43,.64,3.8],[s*3.42,-1.29,3.8],[s*3.37,2.1,2.57],[s*3.37,-1.29,-4.4]);
const skyline=frame.concat([[-2.96,5.21,-4.6],[2.96,5.21,-4.6]]);
const looks=[[0,.787],[0,.767],[.535,.664],[0,1.245]];

// Keep the same perspective, rail handles and camera fitting as the Three.js
// display, without asking for WebGL or a network fallback on Canvas2D hosts.
export function camera(){
  let ca=1,sa=0,ce=1,se=0,r=0,cx=0,cy=0,x0=0,y0=0,z0=0,d=0;
  function project(x,y,z){
    x-=x0;y-=y0;z-=z0;
    const ax=x*ca-z*sa,b=x*sa+z*ca,ay=y*ce-b*se;
    const depth=d-y*se-b*ce,k=r/depth;
    return {x:cx+ax*k,y:cy-ay*k,k,depth};
  }
  function set(view,width,height,shake,tier,inspect,t){
    let [yaw,elev]=looks[view+1];
    let span=0;
    if(inspect){
      const a=vantage(inspect,width/height,train(t));
      ({x:x0,y:y0,z:z0,d,span,yaw,elev}=a);
    }else{x0=0;y0=.77;z0=-.28;d=13.8}
    sa=Math.sin(yaw);ca=Math.cos(yaw);se=Math.sin(elev);ce=Math.cos(elev);
    if(!inspect){
      cx=cy=0;r=1;
      let l=Infinity,u=Infinity,h=-Infinity,b=-Infinity;
      for(const a of tier>=3?skyline:frame){
        const pt=project(...a);l=Math.min(l,pt.x);u=Math.min(u,pt.y);h=Math.max(h,pt.x);b=Math.max(b,pt.y);
      }
      span=Math.max((h-l)*height/width,b-u)*.508;
      r=height/(2*span);cx=width/2-(h+l)*.5*r;cy=height/2-(b+u)*.5*r+shake*height*.5;
    }else{r=height/(2*span);cx=width/2;cy=height/2}
  }
  return {set,project};
}

export function tools(c,p){
  function path(fill,points,edge,d=.01){
    c.beginPath();let pt;
    for(const a of points){pt=p(...a);if(pt.depth<=0)return;c.lineTo(pt.x,pt.y)}
    if(fill){
      c.closePath();c.fillStyle=fill;c.fill();
    }
    if(edge){c.strokeStyle=edge;c.lineWidth=Math.max(.6,d*pt.k);c.stroke()}
  }
  function bar(col,a,b,w=.021){path(null,[a,b],col,w)}
  function dot(col,x,y,z,r,shine=false){
    const a=p(x,y,z);
    if(a.depth<=0)return;
    disk(c,a.x,a.y,r*a.k,col);
    if(shine){
      glow(c,a.x,a.y,3*r*a.k,col);
      disk(c,a.x-r*.22*a.k,a.y-r*.24*a.k,r*.48*a.k,'#ffffef');
    }
  }
  function box(x,y,z,w,h,d,main,top='#ffddb7',side='#661938'){
    const x1=x-w*.5,x2=x+w*.5,y1=y-h*.5,y2=y+h*.5,z1=z-d*.5,z2=z+d*.5;
    const a=[x1,y1,z2],b=[x2,y1,z2],f=[x1,y2,z2],g=[x2,y2,z2];
    const m=[x1,y2,z1],n=[x2,y2,z1];
    if(p(...f).x>p(...m).x)path(side,[a,f,m,[x1,y1,z1]]);
    if(p(...g).x<p(...n).x)path(side,[b,g,n,[x2,y1,z1]]);
    path(main,[a,b,g,f]);path(top,[f,g,n,m]);
  }
  function disc(col,x,y,z,r,line,w=.016,points=24){
    const nodes=[];
    for(let i=0;i<points;i++){
      const a=i*Math.PI*2/points;
      nodes.push([x+r*Math.cos(a),y,z+r*Math.sin(a)]);
    }
    path(col,nodes,line,w);
  }
  function star(x,y,z,r){
    const nodes=[];
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,h=i%2?r*.44:r;
      nodes.push([x+h*Math.sin(a),y+h*Math.cos(a),z]);
    }
    path('#ffdc67',nodes,'#fff2ac',r*.065);
  }
  function stamp(image,o,u,v){
    c.save();
    c.transform((u.x-o.x)/image.width,(u.y-o.y)/image.width,
      (v.x-o.x)/image.height,(v.y-o.y)/image.height,o.x,o.y);
    c.drawImage(image,0,0);c.restore();
  }
  return {p,c,path,bar,box,disc,dot,star,stamp};
}

function face(id,gold){
  const ctx=art(180);
  ctx.beginPath();ctx.arc(90,90,90,0,2*Math.PI);ctx.clip();
  ctx.drawImage(engraved(id,gold),5,5,246,214,0,0,180,180);
  const maps=[ctx.canvas];
  for(const r of [90,45,23]){
    const low=art(r);
    low.imageSmoothingEnabled=true;low.imageSmoothingQuality='high';
    low.drawImage(maps.at(-1),0,0,r,r);maps.push(low.canvas);
  }
  return maps;
}
function ball(i){
  const c=art(160);
  const g=c.createRadialGradient(53,46,3,80,80,81);
  const col=['#ff5b51','#67e1fa','#f5ba38'][i];
  for(const [stop,color] of [[0,'#fffef0'],[.37,col],[.89,['#a40d39','#1a4396','#7c2913'][i]],[1,col]])
    g.addColorStop(stop,color);
  disk(c,80,80,80,g,'#fff0c0',3);
  return c.canvas;
}

export function counter({c,p}){
  const balls=[0,1,2].map(ball);
  let id,skins,ratio=1;
  function strike(next){
    if(id!==next){skins=[face(next,false),face(next,true)];id=next}
  }
  // A projected cylinder can be nearly edge on. Its two circular faces
  // then collapse but its thickness must stay visible.
  function coin(x,y,z,gold=false,qx=0,qy=0,qz=0,qw=1){
    let nx=2*(qx*qy-qw*qz),ny=1-2*(qx*qx+qz*qz),nz=2*(qy*qz+qw*qx);
    const m=p(x,y,z);
    if(m.depth<=0)return;
    const t=T*.48;
    let a=p(x+t*nx,y+t*ny,z+t*nz);
    const s=a.depth<m.depth?1:-1;
    if(s<0)a=p(x-t*nx,y-t*ny,z-t*nz);
    const dx=a.x-m.x,dy=a.y-m.y,len=Math.hypot(dx,dy);
    const u=p(x+R*(1-2*qy*qy-2*qz*qz),y+R*2*(qx*qy+qw*qz),z+R*2*(qx*qz-qw*qy));
    const v=p(x+R*2*(qx*qz+qw*qy),y+R*2*(qy*qz-qw*qx),z+R*(1-2*qx*qx-2*qy*qy));
    if(len>.1){
      const w=R*m.k/len;
      c.beginPath();c.moveTo(m.x+dy*w,m.y-dx*w);c.lineTo(m.x-dy*w,m.y+dx*w);
      c.lineWidth=Math.max(1,len*1.95);c.strokeStyle=gold?'#995419':'#64789b';c.stroke();
    }
    const ux=u.x-m.x,uy=u.y-m.y,vx=v.x-m.x,vy=v.y-m.y;
    if(Math.abs(ux*vy-uy*vx)<.012)return;
    c.save();
    c.transform(ux,uy,vx*s,vy*s,a.x-2*dx,a.y-2*dy);
    disk(c,0,0,.998,gold?'#a95b11':'#50678e');
    c.restore();
    c.save();c.transform(ux,uy,vx*s,vy*s,a.x,a.y);
    const d=R*m.k*2*ratio;
    c.drawImage(skins[+gold][d<25?3:d<49?2:d<96?1:0],-1,-1,2,2);c.restore();
  }
  const order=[];
  function bodies(frame,alpha){
    const a=frame.body;
    let n=0;
    for(let o=0;o<frame.count*15;o+=15){
      const k=1-alpha;
      const x=k*a[o+1]+alpha*a[o+8],y=k*a[o+2]+alpha*a[o+9],z=k*a[o+3]+alpha*a[o+10];
      const pt=p(x,y,z);
      const obj=order[n]||(order[n]={});
      obj.x=x;obj.y=y;obj.z=z;obj.depth=pt.depth;obj.o=o;n++;
      if(y<0||z>2.67)continue;
      const r=(a[o]>=2?BALL:R)*pt.k;
      c.beginPath();c.ellipse(pt.x,pt.y+r*.25,1.028*r,r*.59,0,0,Math.PI*2);
      c.fillStyle='#18152e70';c.fill();
    }
    order.length=n;order.sort((a,b)=>b.depth-a.depth);
    for(const {o,x,y,z} of order){
      const k=a[o];
      if(k>=2){
        const pt=p(x,y,z),r=pt.k*BALL;
        c.drawImage(balls[k-2],pt.x-r,pt.y-r,2*r,2*r);
        c.save();c.translate(pt.x,pt.y);c.rotate(a[o+13]*Math.PI);
        c.beginPath();c.ellipse(0,0,r*.36,r*.97,0,0,Math.PI*2);
        c.strokeStyle='#feffdc';c.lineWidth=Math.max(1,r*.094);c.stroke();c.restore();continue;
      }
      let dot=0;for(let j=o+4;j<o+8;j++)dot+=a[j]*a[j+7];
      const w=dot<0?-alpha:alpha,u=1-alpha;
      const qx=u*a[o+4]+w*a[o+11],qy=u*a[o+5]+w*a[o+12],
        qz=u*a[o+6]+w*a[o+13],qw=u*a[o+7]+w*a[o+14];
      const norm=1/(Math.hypot(qx,qy,qz,qw)||1);
      coin(x,y,z,!!k,qx*norm,qy*norm,qz*norm,qw*norm);
    }
  }
  return {strike,coin,bodies,resize:n=>ratio=n};
}
