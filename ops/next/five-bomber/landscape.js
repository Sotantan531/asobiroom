// Paint once on a change of line or screen size. The transparent rolling
// stock layer can animate without redrawing the skyline or the station.
import {random} from './rail.js';

export const lines=[
  ['始発の丘','暮らし','#141546','#295796','#ff9e74'],
  ['水鏡湖','日本地理','#08294e','#207389','#88dad3'],
  ['球場通り','スポーツ','#321947','#9c4a80','#f7b96b'],
  ['紅葉峠','旅と歴史','#351c40','#974850','#ffc873'],
  ['文庫の森','ことば','#151f51','#2f5171','#a2dfcc'],
  ['風待ち港','世界地理','#152c6e','#1859a0','#ffb9a3'],
  ['劇場前','遊びと音楽','#231952','#623089','#f7a695'],
  ['雪見町','四季と文化','#112b4a','#365681','#b9d8f2'],
  ['砂時計台','数のふしぎ','#262854','#765279','#e5b881'],
  ['銀河観測所','理科と宇宙','#110f37','#373079','#85c8ff']
];
export function polygon(c,pts,color,stroke=false){
  c.beginPath();
  for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  if(stroke){c.strokeStyle=color;c.stroke();}
  else{c.closePath();c.fillStyle=color;c.fill();}
}
export function dot(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
}
export function gradient(c,y,h,...colors){
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((t,i)=>g.addColorStop(i/(colors.length-1),t));
  return g;
}
export function beam(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color+'bb');g.addColorStop(.25,color+'55');g.addColorStop(1,color+'00');
  dot(c,x,y,r,g);
}
export function star(c,x,y,r,color){
  const t=r*.22;
  polygon(c,[x,y-r,x+t,y-t,x+r*.8,y,x+t,y+t,x,y+r,x-t,y+t,x-r*.8,y,x-t,y-t],color);
}
function pine(c,x,y,h,ink,snow=false){
  const w=h*.25;
  c.fillStyle=ink;c.fillRect(x-w*.08,y-h*.4,w*.16,h*.4);
  for(let i=0;i<4;i++){
    const a=y-h+i*h*.18,t=w*(.45+i*.21);
    polygon(c,[x,a,x-t,a+h*.36,x+t,a+h*.36],ink);
    if(snow)polygon(c,[x,a,x-t*.84,a+h*.31,x-t*.18,a+h*.25,x,a+h*.29,x+t*.5,a+h*.27], '#a2cad9');
  }
}
function roofs(c,y,w,h,r,tone,accent){
  let x=-10;
  while(x<w){
    const b=h*(.26+r(40)*.01),t=h*(.25+r(74)*.01),s=y-t;
    c.fillStyle=tone;c.fillRect(x,s,b+.5,t+2);
    if(r(3))polygon(c,[x-1,s,x+b*.5,s-b*.39,x+b+1,s],tone);
    if(!r(4))c.fillRect(x+b*.72,s-b*.3,b*.105,b*.5);
    c.fillStyle=accent;
    for(let k=.17;k<.95;k+=.26)for(let j=.1;j<.88;j+=.29){
      if(!r(3))continue;
      c.fillRect(x+k*b,s+j*t,Math.min(3,b*.123),Math.min(4,t*.12));
    }
    x+=b;
  }
}
function clock(c,x,y,size,kind){
  c.save();c.translate(x,y);c.scale(size,size);
  const face='#ffdf91',ink='#192648',side='#0f1731';
  c.fillStyle=ink;c.fillRect(-11,-56,22,56);
  c.fillStyle=side;c.fillRect(6,-56,6,56);
  if(kind===9){
    dot(c,0,-50,17,'#1d284e');
    polygon(c,[-9,-60,12,-79,19,-71,0,-52],side);
    polygon(c,[10,-79,14,-83,22,-74,19,-71],face);
  }else if(kind===5){
    polygon(c,[-13,0,-5,-67,5,-67,13,0],face);
    polygon(c,[-9,-26,-8,-38,8,-38,9,-26],'#c65643');
    c.fillStyle=ink;c.fillRect(-10,-65,20,13);c.fillStyle=face;c.fillRect(-6,-64,12,8);
    polygon(c,[-9,-65,0,-72,9,-65],side);
    polygon(c,[0,-61,120,-97,120,-75],'#fff8ba2e');
    beam(c,0,-60,18,'#ffda86');
  }else{
    polygon(c,[-15,-56,-9,-61,0,-79,8,-62,15,-56],side);
    polygon(c,[-13,-56,0,-79,3,-61,8,-56],'#31476a');
    dot(c,0,-78,1.8,face);
    for(const l of [-57,-33,-29]){
      c.fillStyle=side;c.fillRect(-13,l,26,2.2);
      c.fillStyle='#e5b47d';c.fillRect(-13,l,24,.7);
    }
    for(let i=-6;i<=6;i+=6){
      c.fillStyle='#e7ae64';c.fillRect(i-1.1,-24,2.2,10);
    }
    dot(c,0,-45,9,side);dot(c,0,-45,7.4,face);
    c.lineWidth=1.25;polygon(c,[-4,-48,0,-45,4,-50],side,true);
  }
  c.restore();
}
function hill(c,w,h,r,top,base,shade,snow,light){
  let dx=0,y=(top+.13)*h;
  while(dx<w){
    const nx=dx+h*(.15+r(37)*.01),ny=(top+r(22)*.01)*h;
    polygon(c,[dx-.5,base,dx-.5,y,nx,ny,nx,base],shade);
    if(snow&&ny<y){
      const x=dx+(nx-dx)*.55;
      polygon(c,[x,ny+(y-ny)*.45,nx,ny,nx+h*.13,ny+h*.085,nx-h*.02,ny+h*.035,nx-h*.07,ny+h*.076],light);
    }
    dx=nx;y=ny;
  }
}
export function landscape(c,w,h,index){
  const [, ,a,b,d]=lines[index];
  const r=random(111+index*599);
  const tall=h>w*.49,water=[1,5].includes(index),snow=index===7;
  c.fillStyle=gradient(c,0,h*.79,a,b,d);
  c.fillRect(0,0,w,h);
  const mx=w*(tall?.828:.795),my=h*(tall?.245:.27),radius=h*(tall?.087:.124);
  beam(c,mx,my,radius*2.92,'#f7d595');
  for(let i=0;i<w*h/620;i++){
    const x=r(Math.floor(w)),y=r(Math.floor(h*.62));
    const alpha=.25+r(75)*.01;
    c.globalAlpha=alpha;
    if(i%13)dot(c,x,y,.43+r(6)*.13,'#f6f1de');
    else star(c,x,y,2+r(5),'#ffe6a5');
  }
  c.globalAlpha=1;
  dot(c,mx,my,radius,gradient(c,my-radius,radius*2,'#fffce5','#ffdc9e'));
  for(let i=0;i<11;i++){
    const theta=r(628)/100,k=radius*r(8)/10;
    dot(c,mx+Math.cos(theta)*k,my+Math.sin(theta)*k,radius*(.02+r(15)*.008),'#d7854924');
  }
  for(let i=0;i<13;i++){
    const x=r(Math.floor(w)),y=h*(.37+r(22)*.01),t=h*(.06+r(27)*.01);
    c.beginPath();c.ellipse(x,y,t,t*.044,0,0,Math.PI*2);c.fillStyle='#fbd6b337';c.fill();
  }
  c.lineWidth=1;
  for(let j=0;j<3;j++){
    const x=w*(.12+j*.32)+r(18),y=h*(.06+r(16)*.01);
    const g=c.createLinearGradient(x,y,x-h*.22,y+h*.12);
    g.addColorStop(0,'#fff6cd00');g.addColorStop(1,'#fff6cdbe');
    polygon(c,[x,y,x-h*.22,y+h*.12],g,true);
    star(c,x-h*.22,y+h*.12,3,'#fff4c5');
  }
  hill(c,w,h,r,.36,.82*h,b+'ac',snow,'#c8ebea81');
  hill(c,w,h,r,.435,.84*h,'#202f55bb',snow,'#c5dbf1c9');
  const base=h*(water?.688:.778);
  roofs(c,base,w,h*.136,r,'#273251','#edb279d4');
  clock(c,w*(tall?.7:.67),base,h*.00396,index);
  if(water){
    c.fillStyle=gradient(c,base,h*.19,'#528399','#173354');c.fillRect(0,base,w,h*.22);
    for(let i=0;i<122;i++){
      const x=r(Math.floor(w));c.fillStyle=Math.abs(x-mx)<radius?'#ffde88b0':'#c3d6de80';
      c.fillRect(x,base+r(Math.ceil(h*.162)),3+r(18),1);
    }
    if(index===5){
      const x=w*.414,y=base;
      polygon(c,[x-h*.09,y-h*.01,x+h*.12,y-h*.01,x+h*.07,y+h*.018,x-h*.056,y+h*.018],'#12152c');
      polygon(c,[x,y-h*.024,x,y-h*.16,x+h*.08,y-h*.03],'#eae6ce');
    }
  }else roofs(c,h*.867,w,h*.144,r,'#141f3b','#fed581');
  for(let i=0;i<26;i++){
    const x=r(Math.floor(w*.354));
    pine(c,i%2?x*.48:w-x*.34,h*.866,h*(.155+r(43)*.01)*Math.pow(1-x/w,.93),'#0b1b36',snow);
  }
  const y=h*.865;
  c.fillStyle='#071328';c.fillRect(0,y,w,h*.135);
  c.fillStyle='#765448';c.fillRect(0,y,w,2);
  for(let x=0;x<w+h*.24;x+=h*.235){
    c.fillStyle=gradient(c,y,h*.18,'#4a3841','#181931');
    c.fillRect(x,y+2,h*.225,h*.145);
    dot(c,x+h*.112,y+h*.143,h*.097,'#c5784f');
    dot(c,x+h*.112,y+h*.147,h*.096,'#0a162a');
    c.fillStyle='#8f5e50';c.fillRect(x,y+5,h*.225,1);
  }
  c.fillStyle='#0f192d';c.fillRect(0,y-1,w,4);
  c.fillStyle='#d99b61';c.fillRect(0,y-1,w,1);
}
