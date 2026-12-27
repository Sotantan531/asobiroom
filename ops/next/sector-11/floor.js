import {action,element,heading,canvas,text} from './controls.js';
import {clamp} from './mission.js';
import {timeText} from '../sector-common/records.js';

function pin(c,x,y,tint,r){
  c.beginPath();c.fillStyle=tint;c.strokeStyle='#100f1a';c.lineWidth=2;
  c.arc(x*5,y*5,r,0,2*Math.PI);c.fill();c.stroke();
}
function pointer(c,x,y,yaw){
  c.save();
  c.translate(5*x,5*y);c.rotate(-yaw);
  c.beginPath();c.moveTo(0,-13);c.lineTo(8,8);c.lineTo(0,4);c.lineTo(-8,8);c.closePath();
  c.fillStyle='#ecfff9';c.strokeStyle='#191a20';c.lineWidth=2;c.fill();c.stroke();
  c.restore();
}
export function drawPlan(view,map,sample,sites=[],trail=null) {
  const c=view.getContext('2d');
  c.fillStyle='#12101a';c.fillRect(0,0,view.width,view.height);
  c.save();
  c.scale(view.width/map.width,view.height/map.height);
  c.drawImage(map,0,0);
  if(trail){
    c.strokeStyle='#8ce2cb';c.lineWidth=2.2;
    c.beginPath();
    for(const p of trail)c.lineTo(5*p.x,5*p.z);
    c.stroke();
  }
  for(const site of sites)pin(c,site.x,site.z,site.index<sample.done?'#8ce0c7':site.index===sample.done?'#ffd47d':'#886748',5);
  for(const e of sample.enemies)pin(c,e.x,e.z,'#ec685d',4.4);
  pointer(c,sample.x,sample.z,sample.yaw);
  c.restore();
}
export function routeGuide(c,api,run) {
  if(!run?.route)return;
  c.save();c.beginPath();c.arc(128,128,107,0,2*Math.PI);c.clip();
  c.beginPath();c.moveTo(128,128);
  c.strokeStyle='#a9ffdc';c.lineWidth=3.3;
  c.setLineDash([6,6]);
  const d=112/13;
  if(run.route.bypass){
    const q=api.relative(run.route.target);
    c.lineTo(128+q.x*d,128+q.y*d);
  }
  for(const step of run.route.trace.slice(0,17)){
    if(run.route.bypass&&Math.hypot(step.x-api.player.x,step.z-api.player.z)<3)continue;
    const q=api.relative(step);
    c.lineTo(128+q.x*d,128+q.y*d);
  }
  c.stroke();c.restore();
}
const capacity=2400,stride=20;
export function journey(){
  const history=new Float32Array(capacity*stride);
  let cursor=0,len=0,time=0;
  function put(api,force=false){
    const t=api.time;
    if(!force&&t<time)return;
    time=t+.42;
    const i=cursor*stride;
    cursor=(cursor+1)%capacity;len=Math.min(capacity,len+1);
    history[i]=t;history[i+1]=api.player.x;history[i+2]=api.player.z;history[i+3]=api.yaw;
    history[i+4]=api.sites.reduce((n,o,j)=>n+(o.on?1<<j:0),0);
    history[i+5]=api.enemies.length;
    api.enemies.forEach((e,j)=>{history[i+6+2*j]=e.x;history[i+7+2*j]=e.z;});
  }
  function read(index,all=true){
    const i=((cursor-len+index+capacity)%capacity)*stride;
    const sample={time:history[i],x:history[i+1],z:history[i+2],yaw:history[i+3],mask:history[i+4],enemies:[]};
    if(all)for(let j=0;j<history[i+5];j++)
      sample.enemies.push({x:history[i+6+j*2],z:history[i+7+j*2]});
    return sample;
  }
  return {put,read,get size(){return len;}};
}
export function playback(ui,api,run,history){
  let cursor=history.size-1,frame=0,previous=0,t=0;
  function stop(){if(frame)cancelAnimationFrame(frame);frame=0;play.textContent='再生';}
  const outer=ui.show('playback',()=>ui.hide());
  heading(outer,'XI　／　巡回記録','館内の足取り');
  const board=element(outer,'div','','xi-map-row');
  const view=canvas(board,864,752,'経路の再現','xi-plan');
  const detail=element(board,'div');
  const at=element(detail,'b');
  const description=element(detail,'p','','xi-story');
  const slider=element(detail,'input','','xi-time');
  slider.type='range';slider.min='0';slider.max=String(cursor);slider.step='1';
  slider.setAttribute('aria-label','再生位置');
  function draw(){
    const sample=history.read(cursor);
    const trail=[];
    for(let j=Math.max(0,cursor-540);j<=cursor;j++)trail.push(history.read(j,false));
    const sites=api.sites.map((q,j)=>({...q,index:sample.mask&1<<j?0:1}));
    sample.done=1;
    drawPlan(view,api.mapCanvas,sample,sites,trail);
    slider.value=String(cursor);
    slider.setAttribute('aria-valuetext',timeText(sample.time));
    const room=api.map.roomAt(sample.x,sample.z)?.name||'回廊・屋外';
    text(at,timeText(sample.time)+'　'+room);
    text(description,(run?'採取した試料 ':'起動したスイッチ ')+sites.filter(v=>!v.index).length+' / '+sites.length);
  }
  function tick(stamp) {
    if(document.hidden||!view.isConnected){stop();return;}
    t+=clamp(stamp-previous,0,400)*.006;previous=stamp;
    const before=cursor;
    while(cursor<history.size-1&&history.read(cursor+1,false).time<=t)cursor++;
    if(before!==cursor)draw();
    if(cursor<history.size-1)frame=requestAnimationFrame(tick);
    else stop();
  }
  slider.oninput=()=>{stop();cursor=Number(slider.value);draw();};
  const row=element(detail,'div','','xi-row');
  const play=action(row,'再生',()=>{
    if(frame)return stop();
    if(cursor===history.size-1)cursor=0;
    previous=performance.now();t=history.read(cursor,false).time;draw();
    play.textContent='停止';frame=requestAnimationFrame(tick);
  });
  action(row,'次の記録',()=>{
    stop();
    const mask=history.read(cursor,false).mask;
    do{cursor=(cursor+1)%history.size;}while(cursor>0&&history.read(cursor,false).mask===mask);
    draw();
  });
  element(detail,'p','白い矢印が自分、赤が石像。測点とスイッチは金、完了すると緑。直近約16分の記録を6倍速で再生します。','xi-help');
  action(detail,'結果に戻る',()=>ui.hide(),'primary');
  ui.dispose(stop);
  draw();
}
