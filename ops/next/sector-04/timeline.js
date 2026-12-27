import {node,button,heading} from './panels.js';
import {timeText} from '../sector-common/records.js';
import {subjects} from './pursuit.js';
import {number} from './circuits.js';

// 5 Hz for the last four minutes. This trace is a read-only reconstruction
// of actual sampled positions, not a fresh run of the pursuit simulation.
const capacity=1200,stride=20;
const cut=1,blink=2,visitor=4;
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const status=flags=>flags&blink?'偽復電':flags&cut?'消灯':'点灯';
export function track() {
  const values=new Float32Array(capacity*stride);
  let position=0,size=0,next=0;
  function put(g,force=false){
    if(!force&&g.time<next)return;
    const i=position*stride;
    position=(position+1)%capacity;
    size=Math.min(size+1,capacity);next=g.time+.2;
    const f=g.power;
    values[i]=g.time;values[i+1]=g.player.x;values[i+2]=g.player.z;values[i+3]=g.yaw;
    values[i+4]=(f.dark?cut:0)|(f.fake?blink:0)|(g.room?visitor:0);
    values[i+5]=g.room?.index||0;
    values[i+6]=f.dark?g.enemies.length:0;
    values[i+7]=g.danger;
    if(f.dark)g.enemies.forEach((e,j)=>{
      values[i+8+j*3]=e.x;values[i+9+j*3]=e.z;
      values[i+10+j*3]=e.heading??Math.atan2(g.player.x-e.x,g.player.z-e.z);
    });
  }
  function read(i){
    const index=((position-size+i+capacity)%capacity)*stride;
    return values.subarray(index,index+stride);
  }
  return {put,read,get size(){return size;}};
}
function paint(c,frame,history,index) {
  const w=c.canvas.width,h=c.canvas.height,flags=frame[4];
  const size=h/16;
  const x0=clamp(frame[2]-w/size*.48,.6,112.2-w/size);
  const along=z=>(z-x0)*size;
  const across=x=>(x+.5)*size;
  function area(a,b,z,d,color){
    c.fillStyle=color;c.fillRect(along(z),across(a),d*size,b*size);
  }
  c.fillStyle='#0b181c';c.fillRect(0,0,w,h);
  area(5,5,1,111,flags&cut?'#14222b':'#445958');
  c.textAlign='center';c.textBaseline='middle';
  c.lineWidth=2;
  for(let i=0;i<10;i++){
    const z=4+11*i,x=i%2?10:1;
    area(x,4,z,4,frame[5]===i+1?'#3f8876':'#20524c');
    area(i%2?9.96:4.96,.08,z,4,'#7dffd8');
    if(i%2)area(1,4,z,4,'#0b181c');
    c.fillStyle='#deefe6';c.font='bold 24px monospace';c.fillText(number(i+1),along(z+2),across(x+2));
  }
  area(7,1,110,1,'#adffe7');
  c.strokeStyle='#e4ad59';c.lineWidth=3.5;c.beginPath();
  for(let i=Math.max(0,index-62);i<=index;i++){
    const a=history.read(i);c.lineTo(along(a[2]),across(a[1]));
  }
  c.stroke();
  for(let i=0;i<frame[6];i++){
    const k=8+3*i,x=along(frame[k+1]),y=across(frame[k]);
    c.fillStyle='#ff795f';c.beginPath();c.arc(x,y,11,0,2*Math.PI);c.fill();
    c.strokeStyle='#ffc7a3';c.beginPath();c.moveTo(x,y);
    c.lineTo(x+Math.cos(frame[k+2])*23,y+Math.sin(frame[k+2])*23);c.stroke();
  }
  c.save();c.translate(along(frame[2]),across(frame[1]));c.rotate(frame[3]+Math.PI);
  c.beginPath();c.moveTo(20,0);c.lineTo(-13,12);c.lineTo(-7,0);c.lineTo(-13,-12);c.closePath();
  c.fillStyle='#fffce8';c.strokeStyle='#090e11';c.stroke();c.fill();c.restore();
  c.fillStyle='#c3d8d6';c.font='19px monospace';
  for(let i=5;i<=110;i+=5){
    const x=along(i);
    if(x<30||x>w-30)continue;
    c.fillText(i+'m',x,16);
  }
}
export function timeline(view,g,history,done){
  heading(view,'04 / TRACE　　通路の再現','脱出の記録');
  const info=node(view,'p','','tr-small');
  info.textContent=(g.shift?'逆送試験　':'消灯区画　')+
    (g.end==='caught'?(g.shift?subjects[g.attacker]+'に捕獲':'追手に捕獲'):'非常出口に到達')+
    '　／　'+timeText(g.time);
  const canvas=node(view,'canvas','','tr-map');
  canvas.width=946;canvas.height=386;
  const c=canvas.getContext('2d');
  const line=node(view,'p','','tr-read');
  const slider=node(view,'input','','tr-slider');
  slider.type='range';slider.min='0';slider.max=String(history.size-1);slider.step='1';
  slider.setAttribute('aria-label','時刻を移動');
  const controls=node(view,'div','','tr-tools');
  const start=history.read(0)[0],end=history.read(history.size-1)[0];
  let t=Math.max(start,end-15),last=0,frame=0,index=0;
  function draw() {
    while(index<history.size-1&&history.read(index+1)[0]<=t)index++;
    while(index>0&&history.read(index)[0]>t)index--;
    const sample=history.read(index);
    slider.value=String(index);
    slider.setAttribute('aria-valuetext',timeText(sample[0]));
    paint(c,sample,history,index);
    line.textContent=timeText(sample[0])+'　'+status(sample[4])+'　'+
      (sample[4]&visitor?number(sample[5])+'安全室':'廊下')+
      (Number.isFinite(sample[7])?'　追手 '+sample[7].toFixed(1)+'m':'');
    canvas.setAttribute('aria-label',line.textContent);
  }
  function stop(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;play.textContent='再生';
  }
  function tick(now) {
    if(!view.isConnected||document.hidden){stop();return;}
    t=Math.min(end,t+(now-last)*.002);
    last=now;draw();
    if(t<end)frame=requestAnimationFrame(tick);else stop();
  }
  const play=button(controls,'再生',()=>{
    if(frame)return stop();
    if(t>=end)t=start;
    last=performance.now();play.textContent='停止';
    frame=requestAnimationFrame(tick);
  });
  button(controls,'先頭',()=>{stop();t=start;draw();});
  button(controls,'次の消灯',()=>{
    stop();
    for(let i=index+1;i<history.size;i++)if((history.read(i)[4]&cut)&&!(history.read(i-1)[4]&cut)){
      t=history.read(i)[0];draw();return;
    }
    t=end;draw();
  });
  slider.oninput=()=>{stop();t=history.read(Number(slider.value))[0];draw();};
  node(view,'p','白い矢印が自分、赤が追手。直近約4分を倍速で再現。','tr-small');
  button(view,'結果に戻る',()=>{stop();done();},'tr-cancel');
  draw();
  return stop;
}
