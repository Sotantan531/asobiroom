import {line,orb,bloom,box,vertical,glint} from '../../labs/life-jackpot/paint.js';
import {clamp,mix} from '../../labs/sky-stack/floors.js';
import {rng} from './cities.js';
import {poly} from './scene-kit.js';

const skies=[
  ['#2178e7','#64cbf6','#fffcde','#4385bf','#def1ff','#178fd4','#55d7e1'],
  ['#6657ad','#fe846d','#ffdc82','#734373','#ffeb99','#58488f','#ffbb75'],
  ['#181847','#363897','#8b7ab2','#282862','#d2f1ff','#151950','#594d9e']
];
function cloud(c,x,y,s,dusk){
  c.save();c.translate(x,y);c.scale(s,s);
  c.beginPath();
  c.moveTo(-55,0);c.bezierCurveTo(-59,-11,-50,-17,-35,-16);
  c.bezierCurveTo(-30,-41,-9,-42,0,-32);
  c.bezierCurveTo(12,-51,42,-41,41,-19);
  c.bezierCurveTo(59,-24,73,-11,71,-3);
  c.quadraticCurveTo(92,0,94,7);
  c.lineTo(-77,7);
  c.quadraticCurveTo(-75,-2,-55,0);
  c.fillStyle=vertical(c,-41,48,'#fffdf2',dusk?'#ffb48a77':'#acedff66');
  c.fill();
  line(c,-64,11,78,11,'#fff9dccc',1.1);
  line(c,-44,14,22,14,'#fff9dc99',1);
  c.restore();
}
function silhouette(c,x,b,w,h,phase,j,r){
  const dark=phase===2;
  const k=skies[phase];
  c.fillStyle=k[3];
  c.fillRect(x,b-h,w,h);
  if(j%3===0){
    c.fillRect(x+w*.23,b-h-w*.15,w*.54,w*.18);
    c.fillRect(x+.47*w,b-h-w*.53,.06*w,w*.5);
  }
  c.fillStyle='#fff9c539';c.fillRect(x,b-h,w*.26,h);
  for(let u=0;u<3;u++)for(let v=0;v<Math.floor(h/w*2.7);v++){
    if(r()<.45)continue;
    c.fillStyle=dark?'#ffde89':'#ffffffaa';
    c.fillRect(x+(u+.33)*w*.31,b-h+(v+.4)*w*.33,w*.16,w*.16);
  }
}
function background(view,zone,phase){
  const {c,w,h}=view;
  const u=Math.min(w,h),y=h*.75;
  const start=skies[phase],r=rng(5753+zone*61);
  const dark=phase===2,dusk=phase===1;
  c.fillStyle=vertical(c,0,y,...start.slice(0,3));
  c.fillRect(0,0,w,h);
  if(dark){
    for(let i=0;i<162;i++){
      const a=w*r(),b=y*r(),size=u*(.0008+.0025*r());
      if(i%13===0)glint(c,a,b,size*3,i%3?'#fffddd':'#dcceff');
      else orb(c,a,b,size,'#ffffffbf');
    }
  }
  const x=w*.8,v=h*(dusk?.39:.21),s=u*.078;
  bloom(c,x,v,s*2.6,dark?'#86caff':'#ffff99',.72);
  orb(c,x,v,s,dark?'#d0f5ff':'#ffffdc','#fff6d986',1);
  if(dark){
    orb(c,x-s*.22,v-s*.42,s*.19,'#7a85da36');
    orb(c,x+s*.32,v+s*.16,s*.29,'#7a85da33');
    orb(c,x-s*.26,v+s*.46,s*.12,'#7a85da33');
  }else{
    orb(c,x,v,s*1.18,null,'#ffeac686',2.3);
    orb(c,x,v,s*1.29,null,'#fff9b762',1.1);
    for(let j=-8;j<=32;j++){
      const a=j*.155,q=(j%3===0?.028:.006);
      const beam=t=>[x+Math.cos(t)*u*2,v+Math.sin(t)*u*2];
      poly(c,[[x,v],beam(a-q),beam(a+q)],'#fff5ae11');
    }
  }
  c.save();c.globalAlpha=dark?.18:dusk?.61:.77;
  for(let i=0;i<12;i++)cloud(c,((i*971)%997/997)*w,h*(.19+r()*.44),(.32+r()*.74)*u/400,dusk);
  c.restore();
  for(let j=0;j<2;j++){
    c.save();c.globalAlpha=.22+.16*j;
    const size=u*(.45-.12*j);
    for(let i=-size;i<w+size;i+=size*.74){
      const m=y-u*((zone===2?.24:.1)+r()*(.35-.146*j));
      const p=[[i,y],[i+size*.51,m],[i+size*1.04,y]];
      poly(c,p,start[3]);
      poly(c,[p[1],[i+size*.79,y],p[2]],'#352e74');
      poly(c,[p[1],[i+size*.644,m+(y-m)*.27],[i+size*.53,m+(y-m)*.18],
        [i+size*.44,m+(y-m)*.35],[i+size*.394,m+(y-m)*.23]],'#fffef8');
    }
    c.restore();
  }
  for(let n=0;n<2;n++){
    c.save();c.globalAlpha=.49+.26*n;
    let j=0;
    for(let i=-u*.08;i<w;){
      const extent=(.032+r()*.062)*u;
      const height=(.048+r()*(zone===2?.10:.29))*u*(n?.69:1);
      silhouette(c,i,y,extent,height,phase,j++,r);
      i+=extent+r()*u*.017;
    }
    c.restore();
  }
  c.fillStyle=vertical(c,y,h-y,start[6],start[5]);c.fillRect(0,y,w,h-y);
  for(let j=0;j<170;j++){
    const dy=r()*(h-y),xx=r()*w,l=.052*u*r();
    line(c,xx,y+dy,xx+l,y+dy,j%6?'#fffcdc53':'#152e562a',r()*1.7+.43);
  }
  for(let j=0;j<30;j++){
    const yy=mix(y,h,j/30),a=x+(r()-.5)*s*1.75,b=x+(r()-.5)*s*1.75;
    line(c,a,yy,b,yy,start[4]+'90',u*.005);
  }
  const post=u*.16,road=y+u*.061;
  for(let m=-u*.27;m<w+post;m+=4.3*post){
    const side=start[3];
    for(const u0 of [m,m+4.3*post]){
      box(c,u0-post*.056,road-post*.92,post*.111,post*1.21,1,side);
      orb(c,u0,road-post*.935,post*.034,'#fff5a3');
    }
    c.beginPath();c.moveTo(m,road-post*.86);c.quadraticCurveTo(m+2.15*post,road+.49*post,m+4.3*post,road-post*.86);
    c.strokeStyle=side;c.lineWidth=post*.031;c.stroke();
    for(let i=1;i<12;i++){
      const f=i/12;
      const at=m+4.3*post*f;
      line(c,at,road+post*(-.86+2.7*f*(1-f)),at,road,side,.8);
    }
  }
  line(c,0,road,w,road,start[3],post*.12);
  line(c,0,road-.03*post,w,road,start[4],.9);
}
function weather(c,w,h,t,zone,phase){
  const u=Math.min(w,h);
  c.save();
  c.globalAlpha=phase===2?.23:.47;
  for(let j=0;j<4;j++){
    const x=(.92*w+j*.37*w+t*u*.000018*(j%2?-1:1)+w*10000)%(w+u*.41)-u*.19;
    cloud(c,x,h*(.14+j*.129),u/(j%2?475:700),phase===1);
  }
  c.restore();
  c.save();
  const slow=((t*.000032+.026)%1)*1.28-.14;
  if(zone===5){
    c.translate(slow*w,h*(.26-.10*slow));c.rotate(-.17);c.scale(u/675,u/675);c.globalAlpha=.81;
    poly(c,[[-42,-6],[-29,-6],[-3,-26],[7,-26],[-4,-6],[19,-6],[31,-2],[34,1],[29,4],
      [-4,5],[4,26],[-7,26],[-26,5],[-47,6]],'#f7fbff','#445695');
    poly(c,[[-42,-6],[-54,-22],[-43,-22],[-31,-6]],'#fe7548');
    for(let j=0;j<6;j++)orb(c,-9+j*5,-2,1.6,'#336aba');
  }else if(zone===2){
    line(c,-w*.15,h*.15,1.15*w,h*.35,'#34516f',1.9);
    c.translate(slow*w,h*(.15+.20*(slow+.15)/1.3));
    c.scale(u/570,u/570);
    line(c,0,0,0,17,'#162f53',3);
    box(c,-16,16,32,31,6,'#fb4449','#8d2239',1.5);
    box(c,-13,19,26,16,3,'#a4e8ff','#3c65a8',1.2);
    line(c,0,17,0,38,'#254060',2.1);
  }else if(zone===3){
    for(let i=0;i<8;i++){
      const x=w*((i*.17)%1),y=h*(.56-((t*.000041+i*.29)%1)*.47),r=u*.011;
      bloom(c,x,y,r*2.8,'#ffbb62',.6);
      box(c,x-r,y-r,r*2,r*2.5,r*.64,'#ffb967','#be2344',1.5);
      line(c,x-r*.59,y+r*.14,x+r*.59,y+r*.14,'#fff3a3',r*.5);
    }
  }else if(zone===0||zone===1){
    c.translate(w*slow,h*(.235+.029*Math.sin(t*.001)));c.scale(u/490,u/490);
    for(const i of [-1,1])line(c,i*11,9,i*4,28,'#924134',1);
    box(c,-4,25,8,7,1,'#aa6f4d','#604838');
    c.beginPath();c.moveTo(-5,20);c.bezierCurveTo(-37,-10,-8,-34,10,-18);
    c.bezierCurveTo(25,-6,14,10,5,20);
    c.fillStyle=vertical(c,-22,42,'#fff184','#ff6a47');c.fill();c.strokeStyle='#fffbda';c.stroke();
    c.beginPath();c.moveTo(-2,19);c.quadraticCurveTo(-14,-8,-3,-21);
    c.lineTo(0,-21);c.quadraticCurveTo(-8,-7,2,19);c.fillStyle='#fff5b3';c.fill();
  }
  c.restore();
  if(zone===2||zone===5){
    for(let i=0;i<(zone===5?2:56);i++){
      if(zone===5){
        const k=(t*.00026+i*.427)%1;
        if(k>.29)continue;
        const x=w*(.47+.47*i-k*1.64),y=h*(.11+k*.47);
        glint(c,x,y,u*.012);line(c,x,y,x+u*.087,y-u*.036,'#b9deff88',1.6);
      }else orb(c,((i*.8713)%1)*w+u*.02*Math.cos(t*.002+i),((t*.000067+i*.7187)%1)*h,u*.003,'#fffefaac');
    }
  }else if(zone===4){
    for(let j=0;j<5;j++){
      const x=w*(1.18-slow-j*.077),y=h*(.21+Math.sin(j+t*.0004)*.037),b=u*.022;
      const a=y+b*.55*Math.sin(j+t*.006);
      line(c,x-b,a,x,y,'#ffe794',u*.004);line(c,x,y,x+b,a,'#ffe794',u*.004);
    }
  }
  const ship=t*.000025+.73;
  c.save();c.translate(((ship%1)*1.2-.1)*w,h*.902);c.scale(u/590,u/590);
  poly(c,[[-34,0],[33,0],[22,13],[-21,13]],'#123b75');
  poly(c,[[-26,8],[26,8],[22,13],[-21,13]],'#ef5851');
  box(c,-22,-12,25,12,1,'#f6fffd');
  for(let i=0;i<4;i++)box(c,-20+i*5,-9,3,5,.7,'#346498');
  box(c,-19,-23,7,11,1,'#f55139');box(c,5,-9,16,9,1,'#ffbf34');
  for(let i=0;i<3;i++)orb(c,-24-i*10,-25-i*5-Math.sin(i+t*.001)*3,6+i*2,'#f3fffe70');
  line(c,-22,14,-58,14,'#fffada',1.8);
  c.restore();
}

// Cache the static atmosphere at the current render resolution only.
export function harbour(){
  let sky,last='';
  return {
    clear(){if(sky)sky.width=1;sky=null;last=''},
    draw(view,zone,phase,t){
      const {c,w,h,d=1}=view;
      const key=[w,h,d,zone,phase].join('/');
      if(last!==key){
        last=key;
        sky??=document.createElement('canvas');
        sky.width=Math.max(1,Math.round(w*d));sky.height=Math.max(1,Math.round(h*d));
        const ctx=sky.getContext('2d');
        ctx.setTransform(sky.width/w,0,0,sky.height/h,0,0);
        background({...view,c:ctx},zone,phase);
      }
      c.drawImage(sky,0,0,w,h);
      weather(c,w,h,t,zone,phase);
    }
  };
}
