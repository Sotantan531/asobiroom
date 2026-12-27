// Distances are in the same space as the rigid bodies. The straight ways
// and the fan cage are screens and guards beyond the ball's flight corridor.
import {tools,target} from './gauge.js';
import {id} from './order.js';
const tau=2*Math.PI;
const brass='#e5a04a',cold='#94f9ff',gold='#ffda87',red='#ff6331';
const steel='#c4d4dc',dark='#1e3546',blue='#136789';
export function engrave(canvas,base,line,archive){
  const c=canvas.getContext('2d');
  c.drawImage(base,0,0);
  c.save();
  c.translate(432,0);
  const Y=z=>(z+.625)*480;
  const start=Y(1.89);
  c.beginPath();c.roundRect(-391,start,782,1944-start-43,36);c.clip();
  const plate=c.createLinearGradient(-374,0,410,0);
  for(const [k,col] of [[0,'#0b2530'],[.5,'#134455'],[1,'#001524']])plate.addColorStop(k,col);
  c.fillStyle=plate;c.fillRect(-410,start,820,860);
  c.fillStyle='#8ff5ff19';
  for(let x=-360;x<=360;x+=24)c.fillRect(x,start,1.4,785);
  for(let z=2;z<3.39;z+=.05)c.fillRect(-390,Y(z),780,1.4);
  for(const sign of [-1,1]){
    c.save();c.scale(sign,1);
    for(let i=0;i<=60;i++){
      const y=Y(2+i*.02);
      c.fillStyle=i%5?'#b3dbd9':'#ffc875';
      c.fillRect(i%5?340:322,y,i%5?26:44,i%5?1.5:3);
    }
    for(let i=0;i<13;i++){
      c.fillStyle=i%2?brass:dark;
      c.beginPath();
      c.moveTo(226+i*11,start);c.lineTo(237+i*11,start);
      c.lineTo(260+i*11,start+26);c.lineTo(249+i*11,start+26);c.fill();
    }
    c.restore();
  }
  c.fillStyle=gold;c.textAlign='center';c.font='900 34px system-ui';
  c.fillText('PRECISION    /    '+id(line),0,Y(2.015));
  c.beginPath();
  const tmp={};
  for(let j=0;j<=216;j++){
    const p=target(line,0,tools[line][4]*j/216,tmp);
    c.lineTo(p.x*480,Y(p.z));
  }
  c.strokeStyle='#042333';c.lineWidth=15;c.stroke();
  c.strokeStyle='#60cedc';c.lineWidth=5;c.stroke();
  for(let i=0;i<24;i++){
    const {x,z}=target(line,i,0,tmp);
    c.beginPath();c.arc(x*480,Y(z),i%3?3:6,0,tau);
    c.fillStyle=i%3?'#76faeb':'#ffca64';c.fill();
  }
  for(let i=0;i<12;i++){
    const x=51*(i-5.5),y=Y(3.199);
    c.fillStyle=i===line?'#e78b30':archive[i]?'#a7e7eb':'#0d263b';
    c.beginPath();c.roundRect(x-21,y-19,42,42,7);c.fill();
    c.strokeStyle='#f6c676';c.lineWidth=1.5;c.stroke();
    c.fillStyle=i===line||archive[i]?'#102534':'#8297a3';
    c.font='900 21px system-ui';c.fillText(id(i),x,y+9);
    for(let j=0;j<archive[i];j++)c.fillRect(x-10+j*8,y+13,5,3);
  }
  c.restore();
}
export function fixtures(pen,line){
  const {box,rod,ring}=pen;
  for(const s of [-1,1]){
    const x=s*.579;
    rod([x,.051,1.951],[x,.051,3.201],.028,steel);
    rod([x+s*.058,.044,1.96],[x+s*.058,.044,3.195],.013,brass);
    for(const z of [1.968,3.18]){
      box(x,.046,z,.182,.092,.123,dark);
      box(x,.097,z,.17,.019,.098,brass);
      for(const k of [-1,1])rod([x+k*.053,.1,z],[x+k*.053,.117,z],.018,steel);
    }
    for(const z of [.67,1.79]){
      const a=s*.59;
      rod([a,0,z],[a,.22,z],.028,brass);
      rod([a,.22,z],[a,.285,z],.035,z<1?gold:cold,true);
    }
    rod([s*.201,.029,-.225],[s*.201,.946,-.225],.024,brass);
  }
  ring(0,.938,-.24,.221,"y",dark);
  ring(0,.94,-.24,.204,'y',red,true);
  const fan=tools[line][6];
  if(!fan)return;
  const s=-Math.sign(fan),x=.69*s;
  box(x,.042,1.83,.227,.086,.31,blue);
  for(const z of [1.76,1.9])rod([x,.07,z],[x,.71,z],.027,brass);
  rod([x-.08,.73,1.83],[x+.08,.73,1.83],.06,steel);
  for(const step of [-1,1])ring(x+step*.051,.73,1.83,.196,'x',brass);
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4,y=.73+.193*Math.cos(a),z=1.83+.193*Math.sin(a);
    rod([x-.051,y,z],[x+.051,y,z],.011,dark);
  }
}
export function moving(pen,at,tick,flash){
  const {rod,ring,box}=pen;
  const {x,z,wind}=at;
  for(const sign of [-1,1]){
    const u=sign*.579,v=z+sign*.136;
    box(u,.083,z,.118,.095,.31,blue);
    box(u,.137,z,.072,.018,.177,flash?gold:cold,true);
    rod([-.58,.07,v],[.58,.07,v],.018,brass);
    const k=x+.318*sign;
    box(k,.066,z,.066,.097,.325,dark);
    for(const d of [-1,1]){
      const h=z+.121*d;
      rod([k,.067,h],[k,.129,h],.038,steel);
      rod([k,.129,h],[k,.146,h],.028,flash?gold:brass,flash);
    }
    // Roller and the witness mark on its rim are tied to position.
    const a=z/.047;
    ring(u,.078,z,.047,'x',brass);
    rod([u,.078,z],[u,.078+Math.cos(a)*.046,z+Math.sin(a)*.046],.009,steel);
  }
  if(flash)ring(x,.378,z,.316,'y',gold,true);
  if(wind){
    const x=-Math.sign(wind)*.69;
    for(let j=0;j<5;j++){
      const phase=j*tau/5-tick*.043*Math.sign(wind);
      rod([x,.73+.056*Math.sin(phase),1.83+.056*Math.cos(phase)],
        [x,.73+.15*Math.sin(phase+.41),1.83+.15*Math.cos(phase+.41)],.025,j===0?gold:cold,true);
    }
  }
}
