import {dot,beam,star,polygon,gradient} from './landscape.js';

const steel='#152539',brass='#ffbc59',black='#09132b',bone='#ffedc1';
function box(c,x,y,w,h,r,ink,stroke=null){
  c.beginPath();
  if(r&&c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);
  c.fillStyle=ink;c.fill();
  if(stroke){c.strokeStyle=stroke;c.stroke();}
}
function wheel(c,x,y,r,theta){
  dot(c,x,y,r,black);dot(c,x,y,r*.87,'#c49161');dot(c,x,y,r*.77,steel);
  c.save();c.translate(x,y);c.rotate(theta);
  c.lineWidth=2.1;
  for(let i=0;i<8;i++){
    c.rotate(Math.PI/4);
    polygon(c,[0,0,0,r*.76],'#8092a5',true);
  }
  dot(c,0,0,r*.338,black);dot(c,0,0,r*.195,brass);c.restore();
}
function coach(c,index,on,tone,light,wheelAngle){
  const shadow=gradient(c,-65,54,light,tone,steel);
  box(c,-4,-20,130,4,1,black);
  for(const x of [7,28,80,101])wheel(c,x,-10,10,wheelAngle*1.7);
  box(c,1,-25,112,9,2,black);
  for(const x of [4,78])box(c,x,-16,28,3,1,'#9b5a48');
  box(c,0,-68,115,49,3,shadow,black);
  box(c,1,-34,113,2,0,brass);box(c,1,-23,113,1.6,0,brass);
  box(c,0,-65,115,30,0,'#0b1930');
  for(let j=0;j<7;j++){
    const x=j*16+4;
    box(c,x,-62,12,22,2,on?gradient(c,-62,22,'#ffce70','#fff4cf','#ffac3a'):gradient(c,-62,22,'#275475','#4e87a7'),'#654b40');
    box(c,x,-57,12,1.6,0,'#755547');
    if(on&&j%2){
      dot(c,x+5,-48,3.3,'#b4582f');
      box(c,x+2,-45,7,5,1,'#8c442d');
    }
    if(on)beam(c,x+6,-50,16,'#ffe284');
  }
  box(c,-3,-72,121,8,4,gradient(c,-73,10,'#60829d','#0a1529'),black);
  box(c,13,-76,89,4,2,'#20354c',black);
  for(const x of [7,105])dot(c,x,-29,2,bone);
  dot(c,56,-30,11,black);dot(c,56,-30,9.5,on?brass:'#445976');
  if(on)star(c,56,-30,8,bone);
  else{
    c.fillStyle=bone;c.font='bold 15px system-ui';c.textAlign='center';
    c.fillText(index+1,56,-25);
  }
}
function power(c,paint,t){
  const [, ,tone,light]=paint;
  const shell=gradient(c,-95,68,'#4b708a',tone,black,tone,'#2a394b');
  const metal=gradient(c,-94,59,'#ddb06e','#835029','#ffcf79');
  box(c,1,-35,198,9,1,'#a04d2a',brass);
  box(c,1,-107,58,71,3,shell,brass);
  box(c,-8,-112,75,9,4,gradient(c,-113,9,light,'#16416c'),black);
  for(const x of [8,30]){
    box(c,x,-97,18,32,5,gradient(c,-97,31,'#ffc468','#fff5d0'),brass);
    box(c,x,-86,18,1,0,'#6a482c');
  }
  box(c,9,-58,31,16,3,'#aa391f',brass);
  c.textAlign='center';c.font='900 13px system-ui';c.fillStyle=bone;c.fillText('05',24,-45);
  for(const x of [77,107]){
    dot(c,x,-87,9,brass);
    box(c,x-9,-89,18,11,1,metal,black);
  }
  polygon(c,[137,-80,135,-102,129,-111,131,-118,165,-118,166,-111,160,-102,160,-78],steel);
  box(c,128,-118,39,6,3,brass);box(c,132,-109,31,3,1,light);
  box(c,49,-82,132,47,9,shell,black);
  for(const x of [57,91,128,161])box(c,x,-82,4,46,1,metal);
  box(c,51,-55,111,2,0,brass);
  box(c,170,-83,16,48,7,metal,black);
  box(c,179,-78,10,37,7,steel);box(c,172,-90,15,11,3,steel,brass);
  dot(c,187,-85,5,'#fff29a');beam(c,188,-84,35,'#ffdc89');
  const cone=c.createLinearGradient(185,0,305,0);
  cone.addColorStop(0,'#fffbbb9e');cone.addColorStop(1,'#fff8bb00');
  polygon(c,[188,-87,305,-121,305,-48,188,-82],cone);
  polygon(c,[174,-31,198,-31,222,-5,184,-5],steel);
  for(let i=0;i<4;i++){
    c.lineWidth=2;polygon(c,[176+6*i,-30,186+9*i,-6],brass,true);
  }
  wheel(c,12,-12,12,t*2);
  for(const x of [51,98,145])wheel(c,x,-22,22,t);
  wheel(c,178,-12,12,t*2);
  const dx=Math.cos(t)*10,dy=Math.sin(t)*10;
  box(c,46+dx,-25+dy,103,6,3,'#dbd6c5',black);
  for(const x of [51,98,145])dot(c,x+dx,-22+dy,2.7,'#9e4d2e');
  c.lineWidth=3;polygon(c,[145+dx,-22+dy,166,-38,178,-38],brass,true);
}
export function cars(c,w,h,paint,lit,seconds,glint=0,car=0){
  const scale=Math.min(w/910,h/194),theta=seconds*3.06;
  c.save();
  c.translate((w-scale*856)*.5,h*.865);
  c.scale(scale,scale);
  c.lineWidth=1.4;
  for(let i=0;i<5;i++){
    c.save();
    c.translate((4-i)*125,Math.sin(theta*.91-i*.75)*.62);
    coach(c,i,lit[i],paint[2],paint[3],theta);
    c.restore();
  }
  c.translate(620,0);
  box(c,-14,-28,25,5,1,steel);
  power(c,paint,theta);
  for(let j=0;j<14;j++){
    const age=(seconds*.37+j/14)%1;
    c.globalAlpha=.54*(1-age);
    dot(c,145-age*192+3*Math.sin(age*9),-124-96*Math.sqrt(age)+5*Math.cos(age*20),5+age*29,'#eee8ec');
  }
  c.globalAlpha=1;
  if(glint>0){
    for(let i=0;i<8;i++){
      const theta=i*.785,dist=18+(1-glint)*54;
      star(c,-64-car*125+Math.cos(theta)*dist,-80+Math.sin(theta)*dist,3+glint*7,brass);
    }
  }
  c.restore();
}
