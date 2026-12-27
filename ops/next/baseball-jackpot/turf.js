import {dice,teams} from './clubs.js';
import {corner} from './flight.js';
const cream='#fff5db';
const circle=(c,x,y,r,fill)=>{
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
};
export function mark(c,x,y,k,fill,trim){
  c.save();c.translate(x,y);c.scale(k,k);
  c.fillStyle=trim;
  c.beginPath();c.moveTo(-1,-.8);c.lineTo(1,-.8);c.lineTo(.82,.3);c.lineTo(0,1);
  c.lineTo(-.82,.3);c.fill();
  c.scale(.867,.867);c.fillStyle=fill;c.fill();
  for(let i=0;i<2;i++){
    c.beginPath();c.moveTo(-.7,-.33);
    c.bezierCurveTo(-.24,-.78,.04,-.04,.68,-.5);
    c.bezierCurveTo(.21,.22,-.27,-.59,-.7,-.02);
    c.fillStyle=cream;c.fill();c.translate(0,.415);c.scale(.84,.86);
  }
  c.restore();
}
// Planar texture in metres. World x -128..128 and z -24..136.
export function lawn(width){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=width*5/8;
  const c=canvas.getContext('2d',{alpha:false});
  const rand=dice(221,8);
  c.fillStyle='#208049';c.fillRect(0,0,width,canvas.height);
  c.save();c.scale(width/256,width/256);c.translate(128,136);
  c.save();c.rotate(.6);
  for(let i=-34;i<34;i++){
    c.fillStyle=i%2?'#3b9a4e':'#308b49';c.fillRect(i*6,-224,6,422);
  }
  c.rotate(-1.2);c.fillStyle='#91da7630';
  for(let i=-34;i<34;i+=2)c.fillRect(i*6,-224,6,430);
  c.restore();
  const earth='#d08b55';
  const paint=(fill,w,...xy)=>{
    c.beginPath();
    for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],-xy[i+1]);
    c.strokeStyle=fill;c.lineWidth=w;c.stroke();
  };
  const d=corner;
  c.fillStyle=earth;c.beginPath();
  c.arc(0,-18.44,31.46,Math.PI*.852,Math.PI*2.15);
  c.lineTo(0,5);c.fill();
  c.fillStyle='#469c51';c.beginPath();
  c.moveTo(0,-3.2);c.lineTo(d-3.2,-d);c.lineTo(0,-2*d+3.2);c.lineTo(-d+3.2,-d);c.fill();
  c.lineWidth=4;
  for(const side of [-1,1]){
    paint(earth,4.17,0,0,d*side,d);
    if(side>0)paint(earth,2.28,0,-1.88,25,23.12);
    paint(cream,.167,0,0,92*side,92);
    c.strokeStyle=cream;c.lineWidth=.094;
    c.strokeRect(side*.33,-.86,side*1.25,1.84);
    c.lineWidth=.11;c.beginPath();c.arc(11*side,1.1,1.7,0,2*Math.PI);c.stroke();
    paint(cream,.084,18*side,12,26*side,20,25*side,21);
    mark(c,17*side,1.5,4.35,'#124684','#ffcf56');
  }
  circle(c,0,0,4.04,earth);
  for(const sign of [-1,1]){
    paint(cream,.12,0,0,sign*d,d);
    c.strokeStyle=cream;c.lineWidth=.085;
    c.strokeRect(sign*.32,-.99,sign*1.11,1.86);
  }
  circle(c,0,-18.44,3.06,'#c5824f');
  circle(c,0,-18.44,2.7,'#d99b63');
  c.strokeStyle='#dd9058';c.lineWidth=.24;
  c.beginPath();c.arc(0,-18.44,1.84,-.82,2.98);c.stroke();
  c.save();c.rotate(-.76);
  c.font='italic 900 3.7px Georgia';c.fillStyle='#ebf3ba';c.textAlign='center';
  c.fillText('BLUE WAVE',-37,-.2);c.restore();
  c.restore();
  for(let i=0;i<width*36;i++){
    c.fillStyle=i%2?'#fffca52e':'#2b1d3e23';
    c.fillRect(rand()*width,rand()*canvas.height,1+rand(),1);
  }
  return canvas;
}
export function scoreboard(){
  const board=document.createElement('canvas');
  board.width=1024;board.height=448;
  const c=board.getContext('2d',{alpha:false});
  let key='';
  function update(ids,score,inning,outs,bases){
    const next=[...ids,...score,inning,outs,...bases].join(',');
    if(key===next)return false;
    key=next;
    c.fillStyle='#0c2040';c.fillRect(0,0,1024,448);
    c.fillStyle='#112d50';c.fillRect(12,12,1000,424);
    c.fillStyle='#eeb752';c.fillRect(17,121,990,6);c.fillRect(17,343,990,6);
    c.fillStyle=cream;c.font='italic 900 76px Georgia';c.textAlign='center';c.textBaseline='middle';
    c.fillText('BLUE WAVE PARK',512,77);
    for(let i=0;i<2;i++){
      const team=teams[ids[i]];
      mark(c,123+i*777,227,79,team[2],team[3]);
      c.fillStyle=cream;c.font='900 100px sans-serif';
      c.fillText(team[1],287+i*450,236);
      c.font='900 150px monospace';c.fillStyle='#fbd362';
      c.fillText(String(score[i]),442+i*140,231,104);
    }
    c.fillStyle='#f4d595';c.font='700 56px sans-serif';
    c.fillText(inning||'ASOBIROOM',276,395);
    if(inning){
      c.fillText('OUT',630,395);
      for(let i=0;i<2;i++)circle(c,736+i*62,395,19,i<outs?'#ff6445':'#081528');
    }
    return true;
  }
  return {board,update};
}
export function stands(){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=160;
  const c=canvas.getContext('2d',{alpha:false});
  const rng=dice(541,93);
  c.fillStyle='#28507a';c.fillRect(0,0,1024,160);
  for(let j=0;j<5;j++){
    const y=j*32;
    c.fillStyle='#547392';c.fillRect(0,y,1024,3);
    for(let i=0;i<54;i++){
      const x=i*19+5+(j%2)*5;
      if(i%18===0||i%18===1){c.fillStyle='#9b9b9e';c.fillRect(x-9,y,17,30);continue;}
      c.fillStyle='#183756';c.fillRect(x-8,y+10,17,21);
      if(rng()<.22)continue;
      const color=['#dfcaaa','#941f34','#eda445','#2b8ac5','#1352a1','#428796','#f8efd3'][Math.floor(rng()*7)];
      c.fillStyle=color;c.fillRect(x-6,y+18,13,12);
      circle(c,x,y+12,5,rng()>.5?'#dda77a':'#9b644f');
      c.fillStyle=rng()>.5?color:'#302e3f';c.fillRect(x-5,y+6,10,5);
    }
  }
  return canvas;
}
