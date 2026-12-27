import {pipes} from './case.js';

export const pi=Math.PI,turn=pi*2,sector=turn/5;
export const swing=value=>(value/8-.5)*pi*1.46;
export const angle=(value,code)=>code?(value/10-.5)*turn:swing(value);
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const shade=i=>'#'+pipes[i][4].toString(16).padStart(6,'0');
const marks=['M-75 19Q-46-14-16 10T32 9T76 10M-70 43Q-45 13-15 36T33 35T72 37M-37-10V-48H37V-10M-56-48H56M-45-60H45',
  'M-59-31Q0-67 59-31L63-8L28 1L18-15H-18L-28 1L-63-8ZM-30 4V15L-56 36V50H56V36L30 15V4M14 25A14 14 0 1 0-14 25A14 14 0 1 0 14 25',
  'M-63-23L-45-52H45L63-23M-62-20Q-46 8-31-20Q-15 8 0-20Q16 8 31-20Q47 8 63-20M-52-4V51H52V-4M-11 51V12H11V51M-33-42V-21M0-42V-21M33-42V-21',
  'M-20 22Q-60-21-27-48Q0-67 27-48Q60-21 20 22ZM-18 34H18M-11 47H11M0 22V-6M-10-17L0-6L10-17M-71-25H-54M54-25H71M-60 13L-48 6M48 6L60 13',
  'M-53 43Q-32 18-32-8A32 32 0 0 1 32-8Q32 18 53 43ZM-11 52Q0 66 11 52M0-42V-61M-10-53H10M-47-37Q-66-17-54 10M47-37Q66-17 54 10'];
export function sheet(w,h=w) {
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c;
}
function seed(start) {
  let n=start;
  return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
}
function circle(c,r,fill,line,width=2){
  c.beginPath();c.arc(0,0,r,0,turn);
  if(fill){c.fillStyle=fill;c.fill();}
  if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke();}
}
function lettering(c,copy,x,y,font,color,align='center') {
  c.textBaseline='middle';c.textAlign=align;c.font=font;c.fillStyle=color;
  c.fillText(copy,x,y);
}
function grit(c,roll,weight) {
  const image=c.getImageData(0,0,c.canvas.width,c.canvas.height);
  const values=image.data;
  for(let i=0;i<values.length;i+=4){
    const d=(roll()-.5)*weight;
    values[i]+=d;values[i+1]+=d;values[i+2]+=d;
  }
  c.putImageData(image,0,0);
}

export function dial(index,code=false) {
  const board=sheet(640),c=board.getContext('2d'),roll=seed(791+index);
  c.translate(320,320);
  const base=c.createRadialGradient(22,-31,0,0,0,317);
  base.addColorStop(0,'#e4d9ad');base.addColorStop(.65,'#decb96');base.addColorStop(1,'#93703d');
  circle(c,319,base,'#20190f',4);
  circle(c,295,null,'#574328',3);circle(c,289,null,'#786137');
  for(let i=0;i<540;i++){
    const a=roll()*turn,r=105+205*Math.pow(roll(),.4);
    c.fillStyle=i%3?'#69371426':'#64481b15';
    c.beginPath();c.arc(r*Math.cos(a),r*Math.sin(a),roll()**3*7,0,turn);c.fill();
  }
  const count=code?10:8;
  for(let i=0;i<=count*5-(code?1:0);i++){
    const a=angle(i/5,code),full=i%5===0;
    c.save();c.rotate(a);
    c.fillStyle=full&&i===20&&!code?'#8b2916':'#322619';
    const w=full?7:3;
    c.fillRect(-w/2,-279,w,full?31:i%5===3?21:13);
    c.restore();
    if(full){
      const value=i/5;
      lettering(c,String(value),Math.sin(a)*217,-Math.cos(a)*217,
        '700 52px Georgia,serif',value===4&&!code?'#8f2e17':'#342517');
    }
  }
  if(!code){
    c.lineWidth=7;c.strokeStyle='#a9371a';
    c.beginPath();c.arc(0,0,285,-pi*.56,-pi*.44);c.stroke();
  }
  c.save();c.translate(0,-119);c.scale(.71,.71);
  c.strokeStyle='#4e3b25';c.lineCap='round';c.lineJoin='round';c.lineWidth=6;c.stroke(new Path2D(marks[index]));
  c.restore();
  lettering(c,'鷺  沢  計  器',0,-47,'700 18px serif','#453522');
  lettering(c,pipes[index][1],0,83,'700 39px "Yu Mincho",serif','#34281c');
  lettering(c,code?'INDEX':'WATER  •  PRESSURE',0,124,'bold 15px Georgia,serif','#55412b');
  if(!code){
    c.fillStyle='#362619';c.fillRect(-64,168,128,56);
    c.fillStyle='#fde4b8';c.fillRect(-1,168,2,56);
    lettering(c,pipes[index][0][0],-32,196,'700 36px monospace','#f2dec1');
    lettering(c,pipes[index][0][1],32,196,'700 36px monospace','#f2dec1');
  }
  for(const dir of [-1,1]){
    c.save();c.translate(dir*114,19);c.rotate(roll()*turn);
    circle(c,9,'#92774e','#3d3020');
    c.fillStyle='#261d13';c.fillRect(-8,-1.5,16,3);c.restore();
  }
  c.resetTransform();grit(c,roll,17);
  return board;
}
export function glass() {
  const board=sheet(384),c=board.getContext('2d');
  const g=c.createLinearGradient(72,7,312,369);
  g.addColorStop(0,'#fffeda8f');g.addColorStop(.06,'#d3fffc39');g.addColorStop(.31,'#e8ffff0a');
  g.addColorStop(.32,'#12090916');g.addColorStop(.83,'#fff4c500');g.addColorStop(1,'#d2c0963c');
  c.fillStyle=g;c.fillRect(0,0,384,384);
  c.save();c.translate(188,186);c.rotate(-.43);
  c.fillStyle='#f0fff51e';
  for(let i=0;i<3;i++)c.fillRect(-132+i*87,-124,79,19);
  c.restore();
  const roll=seed(1383);
  for(let j=0;j<75;j++){
    c.beginPath();c.lineWidth=.56;c.strokeStyle='#fffac53f';
    c.arc(194,197,135+roll()*55,roll()*turn,roll()*.15);c.stroke();
  }
  return board;
}
export function tiles() {
  const board=sheet(768),c=board.getContext('2d'),roll=seed(1907);
  c.fillStyle='#15201d';c.fillRect(0,0,768,768);
  for(let k=0;k<8;k++)for(let j=-1;j<6;j++){
    const x=j*153.6+k%2*76.8,y=k*96;
    const g=c.createLinearGradient(x,y,x,y+96);
    g.addColorStop(0,'#4b6d64');g.addColorStop(.08,'#394f48');
    g.addColorStop(.32,'#34554d');g.addColorStop(.89,'#385451');g.addColorStop(1,'#172f2d');
    c.fillStyle=g;c.fillRect(x+1,y+1,151.6,94);
    c.fillStyle=roll()<.57?'#b1a6790c':'#04191920';c.fillRect(x+1,y+1,151.6,94);
    if(roll()<.32){
      c.strokeStyle='#16211f8b';c.lineWidth=1.3;
      c.beginPath();c.moveTo(x+45,y);
      for(let r=1;r<8;r++)c.lineTo(x+45+r*8+25*roll(),y+r*13);
      c.stroke();
    }
  }
  for(let i=0;i<940;i++){
    const x=roll()*768,y=roll()*735,k=roll();
    const len=40+roll()*218,w=1+roll()**3*16;
    const g=c.createLinearGradient(x,y,x+w,y+len);
    g.addColorStop(0,k<.23?'#a55a295e':'#111f1954');g.addColorStop(1,'#0f151400');
    c.fillStyle=g;c.fillRect(x,y,w,len);
  }
  for(let i=0;i<550;i++){
    const k=roll();
    c.beginPath();c.arc(roll()*768,roll()*768,1+roll()**4*12,0,turn);
    c.fillStyle=k<.2?'#8a4e2169':'#75948025';c.fill();
  }
  const shade=c.createRadialGradient(384,336,132,384,346,475);
  shade.addColorStop(0,'#030e0b12');shade.addColorStop(1,'#010907d6');
  c.fillStyle=shade;c.fillRect(0,0,768,768);
  grit(c,roll,33);return board;
}
export function oxidation(){
  const board=sheet(256),c=board.getContext('2d'),roll=seed(0x761f);
  c.fillStyle='#eee9dd';c.fillRect(0,0,256,256);
  for(let i=0;i<70;i++){
    const x=roll()*256,y=roll()*256;
    const a=roll()*turn;
    for(let b=0;b<60;b++){
      const dx=(b-30)*Math.sin(a),dy=(b-30)*Math.cos(a);
      c.fillStyle=i%5?'#7c3c1417':'#1f76564c';
      c.beginPath();c.arc(x+dx+roll()*15,y+dy+roll()*16,.7+roll()**4*7,0,turn);c.fill();
    }
  }
  for(let i=0;i<390;i++){
    c.fillStyle=i%2?'#271b150c':'#fbf8f027';
    c.fillRect(roll()*256,roll()*256,roll()*136,.8);
  }
  grit(c,roll,30);return board;
}
export function halo(){
  const board=sheet(128),c=board.getContext('2d');
  const g=c.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#fff');g.addColorStop(.13,'#ffc87276');g.addColorStop(.45,'#e48d4036');g.addColorStop(1,'#ef9c3800');
  c.fillStyle=g;c.fillRect(0,0,128,128);
  return board;
}
export function stencil(index){
  const board=sheet(384,100),c=board.getContext('2d');
  c.fillStyle='#132729';c.fillRect(0,0,384,100);c.strokeStyle='#dcbd8c';c.lineWidth=3;c.strokeRect(7,7,370,86);
  lettering(c,pipes[index][0]+'　'+pipes[index][1],192,53,'700 47px "Yu Mincho",serif','#ecd3a6');
  c.fillStyle=shade(index);c.fillRect(19,21,6,58);c.fillRect(359,21,6,58);
  return board;
}
