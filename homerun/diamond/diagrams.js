import {dimensions} from '../../homerun/park.js?v=stadium1228a';
import {arsenal,path,pitchAt,parks,venue,randomFor} from './mound.js?v=stadium1228a';

// The same polar boundary as the physics, projected to the card in plan.
export function diagram(parent,label,w,h){
  const node=document.createElement('canvas');
  node.setAttribute('role','img');node.setAttribute('aria-label',label);
  node.width=w*2;node.height=h*2;node.className='plateMap';
  parent.append(node);
  const c=node.getContext('2d');c.scale(2,2);
  return c;
}
const fill=(c,color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
function line(c,col,width,points,close=false){
  c.beginPath();
  for(const [x,y] of points)c.lineTo(x,y);
  if(close){c.closePath();c.fillStyle=col;c.fill()}
  else{c.strokeStyle=col;c.lineWidth=width;c.stroke()}
}
function spot(c,color,x,y,r){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
}
export function diamond(c,park,w,h,rows=[]){
  const d=dimensions(parks[park],true);
  const maximum=Math.max(d.center+23,...rows.map(r=>r.distance+3));
  const radius=(h-10)/maximum;
  const pos=(a,r)=>[w/2+Math.sin(a)*r*radius,h-7-Math.cos(a)*r*radius];
  const fence=a=>d.center-(d.center-(a<0?d.left:d.right))*Math.pow(Math.abs(a)*4/Math.PI,1.4);
  const path=Array.from({length:75},(_,i)=>Math.PI*(i/148-.25));
  const arc=n=>path.map(a=>pos(a,fence(a)+n));
  const home=pos(0,0);
  c.save();c.lineJoin='round';
  line(c,'#334969',0,[home,...arc(20)],true);
  for(const n of [5,11,17])line(c,'#8398b2',1,arc(n));
  for(let a=-36;a<=36;a+=6){
    const t=a*Math.PI/148;
    line(c,'#132c4c',2,[pos(t,fence(t)+1),pos(t,fence(t)+21)]);
  }
  line(c,'#268666',0,[home,...arc(0)],true);
  for(let i=0;i<74;i+=10){
    line(c,'#237a61',0,[home,...path.slice(i,i+6).map(a=>pos(a,fence(a)))],true);
  }
  line(c,'#ffc657',2,arc(0));
  const bases=[home,pos(Math.PI/4,27.4),pos(0,38.8),pos(-Math.PI/4,27.4)];
  line(c,'#db9665',0,[home,...path.map(a=>pos(a,47.2))],true);
  line(c,'#368666',0,bases,true);
  line(c,'#fff7d5',.95,[...bases,home]);
  line(c,'#fff7d5',1.1,[pos(-Math.PI/4,d.left),home,pos(Math.PI/4,d.right)]);
  for(const [x,y] of bases)fill(c,'#fff9e9',x-1.4,y-1.4,2.8,2.8);
  spot(c,'#ffdcac',...pos(0,18.44),2.25);
  for(const row of rows){
    if(!row.reel?.count||row.foul)continue;
    const a=row.reel,points=[];
    const stride=Math.max(1,Math.floor(a.count/90));
    for(let j=0;j<a.count;j+=stride){
      const [x,_,z]=a.entry(j);
      points.push([home[0]+x*radius,home[1]+z*radius]);
    }
    const col=row.bases===4?'#ffd158':row.bases?'#8cfbd5':'#dfb1a5';
    line(c,col,1.5,points);
    spot(c,col,...points.at(-1),3.6);
  }
  c.restore();
}
export function parkCard(parent,i){
  const d=dimensions(parks[i],true);
  const c=diagram(parent,venue(i)+' 左翼'+d.left+'、中堅'+d.center+'、右翼'+d.right+'メートル',432,145);
  const rng=randomFor(318,i);
  const dusk=c.createLinearGradient(0,0,0,145);
  dusk.addColorStop(0,['#0b1a36','#171c42','#132847'][i]);dusk.addColorStop(.72,['#244776','#773b5b','#2d667c'][i]);
  c.fillStyle=dusk;c.fillRect(0,0,432,145);
  if(i===2){
    for(let j=-5;j<=5;j++){
      line(c,'#365773',1.4,[[216,-65],[216+j*105,74]]);
    }
    line(c,'#5d759b',3,[[0,25],[432,25]]);
    line(c,'#4bd0c3',2,[[0,31],[432,31]]);
  }else for(let j=0;j<88;j++)spot(c,'#f6e0bd8a',rng()*432,rng()*86,rng()*.7+.1);
  for(let x=0;x<442;x+=13){
    const roof=67+rng()*60;
    fill(c,'#0e2542',x,roof,14,122);
    for(let y=roof+3;y<130;y+=4)
      if(rng()>.64)fill(c,'#f0c26d63',x+2,y,7,1);
  }
  if(i===1){
    for(const x of [74,357]){
      fill(c,'#ef895f',x-3,33,6,77);
      for(let j=0;j<6;j++)
        line(c,'#ffdcac',1,[[x-95+j*9,95],[x,39+3*j],[x+95-j*9,95]]);
    }
  }
  fill(c,'#0b1e36',0,103,432,42);
  for(const x of [30,403]){
    fill(c,'#182437',x-2,24,4,76);
    const light=c.createRadialGradient(x,24,2,x,24,30);
    light.addColorStop(0,'#fff9bbbd');light.addColorStop(1,'#f9fff500');
    c.fillStyle=light;c.fillRect(x-30,-6,60,60);
    for(let j=0;j<18;j++)fill(c,'#fff9ee',x+(j%6)*5-15,19+Math.floor(j/6)*4,3,2.5);
  }
  diamond(c,i,432,145);
  for(const [x,y] of [[216,4],[103,61],[329,61]])fill(c,'#081732ef',x-39,y,78,26);
  c.font='bold 20px sans-serif';c.fillStyle='#ffdc83';c.textAlign='center';
  c.fillText(d.center+' m',216,24);
  c.fillText(d.left+' m',103,81);c.fillText(d.right+' m',329,81);
  c.font='bold 15px sans-serif';c.fillStyle='#e2ffff';
  c.fillText('フェンス '+d.height+' m',75,128);
  c.fillText(['天然芝','海沿い','屋根あり'][i],364,128);
}
export function chartPitch(c,kind,speed,dx,dy,seed){
  const p=pitchAt({kind,speed,x:dx/100,y:dy/100,flutter:seed*.001},0,0);
  c.fillStyle='#102b4d';c.fillRect(0,0,400,119);
  c.save();
  const mark=t=>path(p,t);
  c.setLineDash([2,4]);
  for(let x=28;x<300;x+=50)line(c,'#7297ad',1,[[x,13],[x,91]]);
  c.setLineDash([]);
  line(c,'#85b8a3',1,[[13,91],[289,91]]);
  const track=Array.from({length:96},(_,i)=>mark(i/95));
  line(c,'#f9cb50',2.5,track.map(({y,z})=>[284+z*14,91-y*30]));
  spot(c,'#fff9ed',284,91-p.y*30,5);
  for(let i=0;i<4;i++){
    line(c,'#b4cde5',1,[[309+i*24,21],[309+i*24,93]]);
    line(c,'#b4cde5',1,[[309,21+i*24],[381,21+i*24]]);
  }
  line(c,'#8cdadb',1.7,track.map(({x,y,z})=>[345+80*x,57-(y-1.025)*68.57]));
  spot(c,'#ffe56b',345+p.x*80,57-(p.y-1.025)*68.57,5);
  c.font='bold 13px sans-serif';c.fillStyle='#eff8ff';
  c.fillText(arsenal[kind][0]+'   '+speed+' km/h   '+Math.round(p.duration*1000)+' ms',14,110);
  c.fillText('打者から見た軌道',292,110);
  c.restore();
}
