import {H,clamp} from '../../labs/sky-stack/floors.js';
import {linear,orb,line,glint,bloom} from '../../labs/life-jackpot/paint.js';

// Orthographic camera in the original x,y,z coordinates. Always project
// the full cut prism, even in the overhead and side-on measuring views.
export function camera(c,u,v,s,angle=.7854,elevation=.52,origin=[0,0,0]){
  const cx=Math.cos(angle),sx=Math.sin(angle),cy=Math.cos(elevation),sy=Math.sin(elevation);
  const [ox,oy,oz]=origin;
  const at=(x,y,z)=>[u+s*((x-ox)*cx-(z-oz)*sx),v+s*(((x-ox)*sx+(z-oz)*cx)*sy-(y-oy)*cy)];
  const depth=(x,y,z)=>((x-ox)*sx+(z-oz)*cx)*cy+(y-oy)*sy;
  return {at,c,s,sx,cx,sy,cy,depth};
}
export function poly(c,p,fill,stroke,w=1){
  c.beginPath();
  c.moveTo(...p[0]);
  for(let i=1;i<p.length;i++)c.lineTo(...p[i]);
  c.closePath();
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
export function tile(cam,p){
  return [cam.at(p.x,p.y,p.z),cam.at(p.x+p.a,p.y,p.z),
    cam.at(p.x+p.a,p.y,p.z+p.b),cam.at(p.x,p.y,p.z+p.b)];
}
export function plate(cam,p,color,rim,w){
  poly(cam.c,tile(cam,p),color,rim,w);
}
export const center=p=>[p.x+p.a/2,p.y,p.z+p.b/2];
export const inset=(p,ratio,dy=0)=>({...p,x:p.x+p.a*ratio,z:p.z+p.b*ratio,a:p.a*(1-2*ratio),b:p.b*(1-2*ratio),y:p.y+dy});
export function strut(cam,a,b,color,w=.04){
  line(cam.c,...cam.at(...a),...cam.at(...b),color,Math.max(.65,w*cam.s));
}
export function prism(cam,p,height,colors,rim,paint,angle=0){
  const {c,s,at,sx,cx}=cam;
  const [x,y,z]=center(p);
  const axis=p.axis==='x'?'x':'z';
  const cos=Math.cos(angle),sin=Math.sin(angle);
  function point(i,j,k){
    let dx=(i-.5)*p.a,dz=(k-.5)*p.b,dy=(j-.5)*height;
    if(angle){
      if(axis==='x')[dx,dy]=[dx*cos+dy*sin,dy*cos-dx*sin];
      else [dz,dy]=[dz*cos+dy*sin,dy*cos-dz*sin];
    }
    return at(x+dx,y-height/2+dy,z+dz);
  }
  const corners=[point(0,1,0),point(1,1,0),point(1,1,1),point(0,1,1),
    point(0,0,0),point(1,0,0),point(1,0,1),point(0,0,1)];
  const width=clamp(s*.012,.45,1.5);
  const face=(a,b,d,e,i)=>{
    const pts=[corners[a],corners[b],corners[d],corners[e]];
    const [[u,v],[m,n],,[r,t]]=pts;
    if((m-u)*(t-v)-(n-v)*(r-u)<.001)return;
    poly(c,pts,colors[i],rim,width);
    if(!paint||!i||i===3)return;
    const w=(a%2?p.b:p.a)*s,h=height*s;
    if(w<3||h<2)return;
    c.save();c.transform((m-u)/w,(n-v)/w,(r-u)/h,(t-v)/h,u,v);
    paint(c,w,h,i);
    c.restore();
  };
  if(angle||cx<0)face(1,0,4,5,1);
  if(angle||sx<0)face(0,3,7,4,2);
  if(angle||cx>=0)face(3,2,6,7,1);
  if(angle||sx>=0)face(2,1,5,6,2);
  face(0,1,2,3,0);
  if(angle)face(7,6,5,4,3);
}

const paints=[
  ['#86f5f9','#1e9acb','#11689b','#a9f9ff','#fffde5','#135386'],
  ['#ffb277','#da654b','#a63b3a','#6e3c41','#fff5ac','#783236'],
  ['#f8fcff','#94604c','#643d46','#70d7ef','#ffe499','#4f507e'],
  ['#ffba65','#ae364a','#632c57','#ffc372','#fff095','#34295d'],
  ['#b4fbae','#ffe89f','#70b8a1','#27a6b5','#f0ffff','#006772'],
  ['#b3afff','#555ac2','#343784','#53c7ff','#f9f3ff','#202569']
];
function facade(c,w,h,side,zone,palette,n,dark){
  const count=clamp(Math.round(w/(1.14*h)),1,12);
  const dw=w/count;
  c.fillStyle=side===1?'#ffffff4a':'#0d1c3c42';
  c.fillRect(0,0,w,h*.1);
  c.fillStyle='#06193859';
  c.fillRect(0,h*.78,w,h*.22);
  if(zone===1&&h>9){
    c.fillStyle='#ffbd7665';
    c.fillRect(0,h*.4,w,h*.044);
    for(let i=1;i<count;i++)c.fillRect(dw*i-.4,h*.08,.7,h*.68);
  }
  if(zone===2||zone===3){
    c.fillStyle=zone===2?'#fbfbff':'#2b284e';
    c.fillRect(0,0,w,h*.18);
    if(zone===3)c.fillRect(0,h*.85,w,h*.15);
  }
  if(zone===5||zone===4){
    c.fillStyle=zone===4?'#eafffe':'#7ad7ef';
    c.fillRect(0,h*.77,w,h*.07);
  }
  const pad=zone===1?.25:zone===2?.2:zone===3?.22:.08;
  const dy=zone===1?.23:.21;
  for(let i=0;i<count;i++){
    const k=(i*41+n*13+side*7)%17;
    c.fillStyle=k<(dark?8:3)?palette[4]:dark?k<10?palette[3]:'#10224b':palette[3];
    c.fillRect(dw*(i+pad),dy*h,dw*(1-2*pad),h*.47);
    if(h>=8&&k%4===0){
      c.fillStyle='#ffffffe0';
      c.fillRect(dw*(i+pad+.03),.24*h,.08*dw,h*.39);
    }
    if(zone===3&&h>8){
      c.fillStyle='#83212dc0';
      c.fillRect(dw*(i+.48),h*.21,dw*.06,h*.48);
    }
  }
}
export function floor(cam,p,zone,dark=false,active=false,angle=0){
  const palette=paints[zone],n=p.number;
  const colors=[active?'#ffdc64':palette[0],palette[1],palette[2],palette[5]];
  const {c,s}=cam;
  const paint=n===0?null:(...args)=>facade(...args,zone,palette,n,dark);
  prism(cam,p,n?H:.52,colors,active?'#8b4618':palette[5],paint,angle);
  if(angle)return;
  if(zone===4&&n&&!(n%3)){
    const garden={...inset(p,-.039),y:p.y-.36};
    prism(cam,garden,.074,['#73d964','#338754','#1b6045']);
  }
  if(active||!n){
    plate(cam,inset(p,.04),null,active?'#fff8bf':'#eaffff',Math.max(.7,s*.025));
    plate(cam,inset(p,.39),null,active?'#ffffed':'#eaffff',Math.max(.6,s*.019));
    if(active&&p.a>.5&&p.b>.5){
      for(const [x,y] of tile(cam,inset(p,.115)))orb(c,x,y,clamp(s*.046,1,3.4),'#663d35');
    }
  }
}

export function tree(cam,x,y,z,sz,zone){
  const {c,at,s}=cam;
  strut(cam,[x,y,z],[x,y+sz*.64,z],'#62353d',sz*.11);
  const [u,v]=at(x,y+sz*.69,z);
  const r=sz*s*.35;
  if(zone===2){
    for(let i=0;i<3;i++){
      const k=r*(1-.2*i),w=v+r*(.67-i*.73);
      poly(c,[[u-k,w],[u+k,w],[u,w-1.6*k]],'#397491');
      poly(c,[[u-.64*k,w-.58*k],[u+.64*k,w-.58*k],[u,w-1.65*k]],'#f4faff');
    }
    return;
  }
  orb(c,u,v,r,zone===3?'#bf4775':zone===5?'#3a4199':'#158272');
  orb(c,u-r*.18,v-r*.21,r*.8,zone===3?'#ff94ad':zone===5?'#8168d8':'#61c466');
  orb(c,u-r*.29,v-r*.48,r*.45,zone===3?'#ffe1df':zone===5?'#80c7f3':'#bcf483');
}

export function roof(cam,p,zone,crown,t,plot=0){
  const [x,y,z]=center(p),{c,at,s}=cam;
  const base=inset(p,-.045,.065);
  const finish=paints[zone];
  prism(cam,base,.065,['#e2fbff',finish[1],finish[2]],finish[5]);
  const [u,v]=at(x,y,z);
  const radius=clamp(Math.min(p.a,p.b)*.28,.12,.86);
  let top=y+.08;
  if(crown===1||(!crown&&zone===4)){
    const lawn=inset(base,.046,.054);
    prism(cam,lawn,.05,['#88ce46','#287556','#255579']);
    for(const [ix,iz,d] of [[.26,.26,1.3],[-.25,.26,1],[.18,-.24,1.6],[-.24,-.22,.91]])
      tree(cam,x+ix*p.a,top,z+iz*p.b,radius*d,zone);
    top+=radius*1.22;
  }else if(!crown&&(zone===2||zone===3)){
    let deck=inset(base,.11,.15);
    for(let j=0;j<1+(zone===3?plot:0);j++){
      prism(cam,deck,.17,[finish[1],finish[1],finish[2]],finish[5]);
      const span=inset(deck,-.24,.055);
      const corners=tile(cam,span);
      const tip=at(x,span.y+radius*.92,z);
      for(let i=0;i<4;i++){
        const a=corners[i],b=corners[(i+1)%4];
        if(a[0]<b[0])continue;
        poly(c,[a,b,tip],zone===3?(a[1]>b[1]?'#363674':'#222b51'):(a[1]>b[1]?'#badbff':'#ffffff'),finish[5],.7);
      }
      top=span.y+radius*.92;
      deck={...inset(deck,.09),y:top-.03};
    }
  }else if(crown===3){
    for(const [a,b] of [[1,.32],[.7,.52],[.39,.78]]){
      const cap={x:x-radius*a,y:top+b,z:z-radius*a,a:2*a*radius,b:2*a*radius};
      prism(cam,cap,b,['#fffad3','#ffca41','#eb712d'],'#804327');
      top+=b;
    }
    const [gx,gy]=at(x,top+.22,z);
    bloom(c,gx,gy,s*.86,'#ffe762',.8);
    glint(c,gx,gy,s*.48,'#fffde8');
  }else if(!crown&&zone===5){
    const [gx,gy]=at(x,top,z);
    const r=s*radius;
    c.beginPath();c.arc(gx,gy-.09*r,r,Math.PI,Math.PI*2);
    c.fillStyle=linear(c,gx-r,gy-r,gx+r,gy,'#fff','#44d3f4','#5752a1');
    c.fill();c.strokeStyle=finish[5];c.lineWidth=.8;c.stroke();
    line(c,gx-r*.36,gy-r,gx+r*.3,gy,'#13296d',r*.13);
    top+=radius;
  }else if(!crown){
    for(let k=0;k<2;k++){
      const deck=inset(base,.15+k*.085,.05+(k+1)*.26);
      prism(cam,deck,.25,['#e6fbff',finish[1],finish[2]],finish[5]);
    }
    top+=.53;
  }
  const mast=top+(crown===2?1.1:.62),origin=at(x,mast,z);
  strut(cam,[x,top,z],[x,mast,z],'#132f55',.05);
  if(crown===2){
    const [u,v]=origin;
    const a=t/330;
    for(let i=0;i<3;i++){
      const b=a+i*Math.PI*2/3;
      poly(c,[[u,v],[u+Math.cos(b)*s*.59,v+Math.sin(b)*s*.59],
        [u+Math.cos(b+.29)*s*.46,v+Math.sin(b+.29)*s*.46]],'#fefff5','#33699b',.8);
    }
  }else{
    const [u,v]=origin;
    poly(c,[[u,v],[u+s*.42,v+Math.sin(t/280)*s*.057],[u+s*.35,v+s*.24],[u,v+s*.19]],'#ff5244','#902647',.5);
  }
  orb(c,...origin,clamp(s*.054,1,3.1),'#ffe081');
}
