import {$,put,reveal} from '../../labs/arcade/hall.js';
import {target,tools} from './gauge.js';
import {mate} from './coupling.js';
import {stations} from './order.js';
import {Press} from './press.js';
import {ghostOf,forecast} from './gauges.js';
import {text} from './shop.js';

const letters=['A','B'];
const ink=['#ffbf6a','#7df5f7'];
const start=q=>q.cmd[3]+1;
const point=(x,z)=>[272+x*167,94+(z-2.58)*161];
function circle(c,x,y,r,stroke,fill,size=3){
  c.beginPath();c.arc(x,y,r,0,2*Math.PI);
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=size;c.stroke()}
}
function meter(c,record,slot,chosen){
  const {tick:t,line:k}=record,pose=record.read(t);
  c.save();
  c.translate(slot*400,0);
  const color=ink[slot];
  c.beginPath();c.roundRect(3,3,394,182,20);c.clip();
  c.fillStyle=chosen?'#133c4c':'#051623';c.fill();
  c.strokeStyle=chosen?color:'#20485a';c.lineWidth=6;c.stroke();
  c.font='900 31px system-ui';c.textBaseline='middle';c.fillStyle=color;
  c.fillText(letters[slot]+' ・ '+start(record),19,40,129);
  c.fillStyle='#f7f8ff';
  const word=record.complete?record.result?.win?'完成':'回収':
    record.rim?'金型内':record.drop?'着地':pose[2]>1.78?'接近':record.ascent?'通過':'上昇';
  c.fillText(word,19,93,126);
  c.font='800 25px system-ui';c.fillStyle='#c0e4e8';
  c.fillText(record.complete&&record.result?record.result.score+'点':t+'刻',19,145,119);
  for(let j=0;j<=10;j++){
    c.beginPath();c.moveTo(155+23*j,5);c.lineTo(155+23*j,183);
    c.strokeStyle=j===5?'#547783':'#24505e';c.lineWidth=1.7;c.stroke();
  }
  c.beginPath();
  const tmp={};
  for(let j=0;j<=56;j++){
    target(k,0,j*tools[k][4]/56,tmp);
    c.lineTo(...point(tmp.x,tmp.z));
  }
  c.strokeStyle='#88a6ad';c.lineWidth=4;c.stroke();
  const p=target(k,record.cmd[3],t,tmp);
  circle(c,...point(p.x,p.z),42,color,'#173642aa',5);
  if(pose[2]>1.91){
    const [x,y]=point(pose[0],pose[2]);
    const r=Math.max(11,17+pose[1]*3);
    circle(c,x,y,r,'#091b2b','#fff2d6');
    circle(c,x-4.5,y-4.5,r*.45,null,'white');
  }else{
    const x=272+pose[0]*165;
    c.beginPath();c.moveTo(x,26);c.lineTo(x-11,11);c.lineTo(x+11,11);c.fillStyle='#ffdfb0';c.fill();
  }
  c.restore();
}

// In linked mode only, instantiate a second independent Cannon world.
// A and B advance together on one clock, even when one has settled. The
// camera can show either machine, without touching the state of either.
export class Linkage{
  constructor(app){
    this.app=app;
    this.slot=0;
    $('smSwap').onclick=()=>{
      if(!this.active)return;
      this.slot=1-this.slot;
      this.focus();
      this.app.panel.hint();
      this.app.host.wake();
    };
  }
  get active(){return this.app.run?.spec.type==='pair'}
  get focusShot(){return this.slot&&this.active?this.second:this.app.press}
  get done(){return this.app.press.complete&&(!this.active||this.second.complete)}
  get shot(){return [this.app.press,this.second]}
  get currentGhost(){return this.traces?.[this.slot]}
  visibility(name){
    const linked=this.active&&(name==='Ready'||name==='Flying');
    reveal('smSwap',linked);
    reveal('smMode',!linked);reveal('smGears',linked);
    if(linked)reveal('smType',false);else reveal('smType');
    $('smPlot').setAttribute('aria-label',linked?'AとBの金型と鉄球の俯瞰図':'レールと球の位置');
  }
  focus(){
    const q=this.focusShot;
    this.app.view.prepare(q.line);
    put('smSwap',letters[1-this.slot]+'を見る');
    $('smSwap').setAttribute('aria-label',letters[1-this.slot]+'の台を表示');
    put('smHeading',letters[this.slot]+'　'+stations[q.line][0]);
  }
  prepare(ghosts){
    this.traces=this.active?ghosts:null;
    this.slot=0;
    if(!this.active)return;
    const {T,C}=this.app.host;
    this.second??=new Press(T,C);
  }
  collect(run){
    const {T,C}=this.app.host;
    this.second??=new Press(T,C);
    return run.items.map((item,i)=>{
      const q=this.shot[i];
      if(q.line!==item.k||!q.row||!item.row.every((v,n)=>v===q.row[n]))q.load(item.k,item.row).run();
      return ghostOf(q);
    });
  }
  load(cmd){
    const {spec}=this.app.run;
    this.second.load(spec.ids[1],mate(spec,cmd));
    this.focus();
  }
  hint(){
    const {spec}=this.app.run,[a,b]=this.shot;
    this.focus();
    put('smBadge','連動 '+(spec.pair+1));
    put('smNorth','A '+start(a));put('smSouth','B '+start(b));
    $('smGears').querySelector('i').style.transform='rotate('+(start(a)*15)+'deg)';
    put('smRun','2台同時に投入');
    put('smMark','A '+start(a)+' ・ B '+start(b));
    const label=spec.gear<0?'逆方向':'同方向';
    put('smClock',label+' ×'+Math.abs(spec.gear));
    const ghosts=this.app.panel.ghost&&this.traces;
    const plots=ghosts&&this.shot.map((record,i)=>forecast(ghosts[i],record.cmd));
    const tip=plots?.every(Boolean)?
      '前の着地点と金型の予想差　A '+plots[0].mm+' mm　B '+plots[1].mm+' mm':
      spec.note;
    put('smTip',tip);
  }
  running(){
    const [a,b]=this.shot;
    const lever=$('smAct');lever.disabled=false;lever.dataset.hit='no';
    text('smAct','最後まで送る');
    text('smStep','2台連動');
    const n=Math.max(a.tick,b.tick);
    text('smExtent',n+'刻 ・ '+(n/180).toFixed(3)+'秒');
    text('smClock',letters[this.slot]+'を追跡');
    text('smCall','A '+stations[a.line][0]+'　＋　B '+stations[b.line][0]);
    const c=$('smPlot').getContext('2d');
    c.clearRect(0,0,800,188);c.lineCap='round';
    meter(c,a,0,this.slot===0);
    meter(c,b,1,this.slot===1);
  }
  clear(){
    this.slot=0;this.traces=null;this.second=null;
  }
}
