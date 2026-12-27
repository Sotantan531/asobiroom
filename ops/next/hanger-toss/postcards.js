import {venues} from './catalog.js';

const circle=(c,x,y,r,color)=>{
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
};
function line(c,x0,y0,x1,y1,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();
}
function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
const cream='#fff3cf';
function hook(c,X,Y,angle,scale,ink=cream){
  c.save();c.translate(X,Y);c.rotate(angle);c.scale(scale,scale);
  c.lineWidth=4.3;c.lineJoin=c.lineCap='round';c.strokeStyle=ink;
  c.beginPath();c.arc(0,-19,10,.05,-Math.PI*1.5,true);c.lineTo(0,-5);
  c.lineTo(30,16);c.lineTo(-30,16);c.lineTo(0,-5);c.stroke();
  c.restore();
}
// Small silk-screen illustrations keep all nine destinations legible
// without instantiating nine WebGL renderers in the selection dialog.
export function card(canvas,i){
  const c=canvas.getContext('2d'),[,name,ink,gold]=venues[i];
  canvas.width=520;canvas.height=180;c.scale(2,2);
  c.lineCap='round';
  rect(c,0,0,260,90,ink);
  const muted=gold+'50';
  circle(c,57,19,79,muted);
  if([1,4,6].includes(i)){
    circle(c,75,35,25,gold);
    for(let j=0;j<14;j++){
      const x=j*13,h=14+((j*37)%38);
      rect(c,x,90-h,11,h,ink);
      for(let k=0;k<(h-4)/8;k++)rect(c,x+2,95-h+k*8,6,2,(j+k)%3?muted:gold);
    }
    if(i===4){
      for(let k=0;k<17;k++)line(c,k*10,5,k*10-7,22,cream,1);
      c.fillStyle=cream;c.beginPath();c.moveTo(38,7);c.lineTo(14,40);c.lineTo(27,40);c.lineTo(19,65);c.lineTo(49,29);c.lineTo(33,29);c.closePath();c.fill();
    }else if(i===1){
      line(c,0,30,141,16,cream,2);
      for(let j=0;j<4;j++)rect(c,14+j*24,29-j*2,15,16+j%2*11,j%2?cream:gold);
    }else{
      rect(c,0,44,41,46,cream);rect(c,0,44,49,5,gold);rect(c,14,28,2,16,cream);
      c.fillStyle=gold;c.beginPath();c.moveTo(16,28);c.lineTo(42,35);c.lineTo(16,38);c.fill();
    }
  }else if(i===0||i===2){
    for(let j=0;j<(i===0?1:3);j++){
      const x=8+j*49;
      rect(c,x,26,47,64,j%2?gold:cream);rect(c,x+6,32,16,3,ink);
      circle(c,x+36,34,3,ink);circle(c,x+23,61,18,ink);circle(c,x+23,61,13,gold);circle(c,x+25,59,10,ink);
      circle(c,x+20,55,2,cream);
    }
    if(i===0){
      for(let j=0;j<9;j++)circle(c,54+j*7,10+((j*71)%70),3+(j%3)*2,j%2?gold:cream);
      rect(c,15,12,9,14,gold);rect(c,31,7,10,19,cream);
    }
  }else if(i===3){
    rect(c,25,46,86,42,gold);rect(c,57,35,24,12,ink);
    for(let x of [39,92])rect(c,x,46,7,42,ink);
    for(let x of [20,119]){rect(c,x,19,2,38,cream);circle(c,x+1,16,8,gold)}
  }else if(i===8){
    for(let j=0;j<32;j++)circle(c,j*19%180,j*31%90,j%5===1?1.8:.8,cream);
    circle(c,61,45,25,gold);c.strokeStyle=cream;c.lineWidth=4;c.beginPath();c.ellipse(61,45,52,8,-.41,0,6.284);c.stroke();
    circle(c,52,36,9,muted);circle(c,70,35,4,ink);
  }else{
    for(let j=0;j<10;j++)circle(c,3+j*15,82,6,cream);
    rect(c,0,70,151,6,ink);
    if(i===5){
      for(let x of [31,94])rect(c,x,13,4,57,cream);
      rect(c,25,14,80,4,gold);hook(c,65,36,0,.62);
      for(let i=0;i<3;i++)line(c,5,31+9*i,21,31+9*i,cream,2);
    }else {
      for(let i=0;i<3;i++){
        rect(c,10+i*44,24+i*5,39,44-i*5,i%2?gold:cream);
        rect(c,22+i*44,24+i*5,8,21,ink);
      }
    }
  }
  hook(c,214,50,-.32,1.15,gold);
  c.fillStyle=ink;c.fillRect(0,0,102,18);
  c.font='900 10px system-ui';c.fillStyle=cream;c.fillText(String(i+1).padStart(2,'0')+'   /   '+name,6,13,92);
}
export function diagram(canvas,r,shot){
  const c=canvas.getContext('2d');
  canvas.width=640;canvas.height=500;c.scale(2,2);
  const W=320,origin=279,m=47;
  rect(c,0,0,W,250,'#144742');
  for(let i=0;i<12;i++){
    const guide='#91ccc52a';
    line(c,i*23.5-4.5,0,i*23.5-4.5,190,guide,1);
    line(c,0,origin*.5-i*23.5,W,origin*.5-i*23.5,guide,1);
  }
  // Top view, then elevation. Same integer model as the preview and game.
  const X=160+r.side*m/100,Y=171-r.distance*.285;
  const rod=1.18*m,d=m*r.span*.01;
  line(c,160,171,X,Y,'#e8d7a9aa',1);
  line(c,X-d,Y,X+d,Y,'#85d4cb',3);
  line(c,X-rod/2,Y,X+rod/2,Y,'#ffbc62',6);
  for(const fraction of [-1,1])circle(c,X+rod*fraction/2,Y,4,cream);
  circle(c,X,Y,7,'#ff8751');circle(c,X,Y,3,cream);
  const coat=[[],[-.36],[.36],[-.38,.38],[-.38,.38],[0]][r.clothes];
  for(let p of coat)rect(c,X-p*m-2,Y-6,4,12,'#47d6c2');
  if(r.trunk)rect(c,160+r.boxX*m*.01-.33*m,(Y+171)*.5-7,m*.66,14,'#cd7554');
  hook(c,160,171,0,.52);
  c.fillStyle=cream;c.font='bold 11px system-ui';
  c.fillText('上面',9,17);
  const x0=48,x1=x0+r.distance*.486;
  line(c,8,194,312,194,'#e8d7a954',1);
  c.fillText('側面',9,214);
  const lower=244;
  const place=r.venue===6?11:20;
  line(c,x0,lower,x1+15,lower,cream,1);
  line(c,x1,lower,x1,lower-(1.52+r.rise*.01)*place,'#ffbc62',3);
  const height=lower-(r.venue===6?3.85:1.12)*place;
  if(r.trunk)rect(c,(x0+x1)*.5-10,lower-r.trunk*.01*place,20,r.trunk*.01*place,'#cd7554');
  hook(c,x0,height,0,.26);
  if(shot?.length){
    for(const p of shot){
      const t=(p.z+1.4)/(r.distance*.01);
      if(t<-.2||t>1.25)continue;
      circle(c,160-p.x*m,171-(p.z+1.4)*28.5,1.6,'#fff4bc');
      circle(c,x0+(x1-x0)*t,lower-p.y*place,1.6,'#fff4bc');
    }
  }
}
