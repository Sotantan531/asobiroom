import {measure,score} from './gates.js';
import {place} from '/dev/refresh/labs/trick-shot-room/plot.js';

export const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
export const presets=['フック','追尾','全景','真横'];
// Derive speed and total angular travel directly from recorded poses.
// Measure quaternion arcs including reversals in a swinging hook.
export function inspect(film,gate){
  const {count,data:d,duration}=film;
  let peak=0;
  const turn=new Float32Array(count);
  for(let i=9;i<count*9;i+=9){
    if(d[i+2]>d[peak+2])peak=i;
    let dot=0,len=0,prev=0;
    for(let k=4;k<=7;k++){
      dot+=d[i+k]*d[i+k-9];len+=d[i+k]**2;prev+=d[i+k-9]**2;
    }
    turn[i/9]=turn[i/9-1]+Math.acos(Math.min(1,Math.abs(dot)/Math.sqrt(len*prev)))/Math.PI;
  }
  function metrics(t,pose){
    const j=Math.min(Math.floor(t*120),count-2),from=j*9;
    const step=d[from+9]-d[from];
    const ds=Math.hypot(d[from+10]-d[from+1],d[from+11]-d[from+2],d[from+12]-d[from+3]);
    const rate=step>0?clamp((t-d[from])/step,0,1):0;
    const [x,y,z]=place(pose,[0,.19,0]);
    const dx=Math.max(0,Math.abs(x-pose[8])-.59);
    return [Math.hypot(dx,y-film.rod.y,z-film.rod.z)*100,turn[j]+(turn[j+1]-turn[j])*rate,step>0?ds/step:0];
  }
  const marks=[['投げ始め',0],['頂点',d[peak]],['最接近',film.time],['最後',duration]];
  if(film.catchAt!=null)marks.push(['接触',film.catchAt]);
  const result=gate&&measure(film,gate,0);
  result?.at.forEach((t,i)=>{if(t!=null)marks.push(['第'+(i+1)+'環',t]);});
  marks.sort((a,b)=>a[1]-b[1]);
  return {marks,metrics,points:result?score(gate.id,result.move):null};
}
const $=id=>document.getElementById(id);
export function measureSpot(focus){
  const area=$('tsSpot').getBoundingClientRect();
  const screen=$('scene').getBoundingClientRect();
  const width=focus.width,height=focus.height;
  const x=area.left-screen.left,y=area.top-screen.top;
  return {width,height,x,y,w:Math.max(1,area.width),h:Math.max(1,area.height)};
}
export function position({camera,hangers,racks},film,pose,lens,focus,orbit){
  if(!film||!pose||!lens)return;
  hangers.forEach(h=>{h.visible=false;});
  hangers[0].visible=true;
  hangers[0].position.fromArray(pose,1);
  hangers[0].quaternion.fromArray(pose,4);
  racks[film.target].position.x=pose[8];
  const {view,yaw,elev,zoom}=orbit;
  if(view===2){
    focus.review({top:lens.y+6,bottom:lens.height-lens.y-lens.h+6});
    // Refit the projection to the unobscured viewport.
    const off=camera.view;
    const factor=Math.min(1,lens.w/(lens.width*.93));
    camera.zoom*=factor;
    camera.setViewOffset(lens.width,lens.height,off.offsetX*factor+
      (lens.width-lens.w)*.5-lens.x,off.offsetY,lens.width,lens.height);
    return;
  }
  const p=hangers[0].position;
  const hook=place(pose,[0,.19,0]);
  let x=p.x,y=p.y+.055,z=p.z,rad=.312;
  const arc=view===3?Math.PI/2:film.level===3?1.98:.88;
  const pitch=film.level===7?.02:.25;
  if(view===0){
    const target=[clamp(hook[0],pose[8]-.59,pose[8]+.59),film.rod.y,film.rod.z];
    const dx=p.x-target[0],dy=p.y-target[1],dz=p.z-target[2];
    const range=Math.hypot(dx,dy,dz);
    rad=.122+Math.hypot(.179,.51*range);
    const s=.5+.085/Math.hypot(.28,range);
    x=target[0]+s*dx;y=target[1]+s*dy+.034;z=target[2]+s*dz;
  }else if(view===3)rad=.53;
  const {width,height,x:left,y:top,w,h}=lens;
  const angle=arc+yaw,vertical=clamp(pitch+elev,-1.28,1.3);
  const scale=Math.min(.88*w,.84*h)/height;
  const distance=rad*Math.hypot(1,1/(Math.tan(.34)*scale))/zoom;
  const r=distance*Math.cos(vertical);
  camera.fov=.68*180/Math.PI;camera.zoom=1;
  camera.position.set(x-r*Math.sin(angle),y+distance*Math.sin(vertical),z-r*Math.cos(angle));
  camera.lookAt(x,y,z);
  camera.setViewOffset(width,height,(width-w)*.5-left,(height-h)*.5-top,width,height);
  camera.updateMatrixWorld(true);
}
export function orbitCamera(draw,signal){
  const spot=$('tsSpot'),poses=$('tsPose');
  const points=new Map();
  const orbit={view:0,yaw:0,elev:0,zoom:1};
  let previous;
  const spread=()=>{
    const [a,b]=points.values();
    return b?Math.max(6,Math.hypot(a.x-b.x,a.y-b.y)):null;
  };
  const label=title=>{
    poses.textContent=title;
    poses.setAttribute('aria-label','視点を変更。現在 '+title);
  };
  const reset=index=>{
    points.clear();
    Object.assign(orbit,{view:index,yaw:0,elev:0,zoom:1});
    label(presets[index]);
    $('tsDragTip').hidden=false;
  };
  const changed=()=>{
    if(orbit.view===2)orbit.view=1;
    $('tsDragTip').hidden=true;label('手動');
    orbit.zoom=clamp(orbit.zoom,.48,2.25);
    draw();
  };
  spot.onpointerdown=e=>{
    if(e.button!==0)return;
    e.preventDefault();
    spot.setPointerCapture(e.pointerId);
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    previous=spread();
  };
  spot.onpointermove=e=>{
    const p=points.get(e.pointerId);
    if(!p)return;
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const width=spread();
    if(width&&previous)orbit.zoom*=width/previous;
    else if(points.size===1){
      orbit.yaw+=(e.clientX-p.x)*.013;
      orbit.elev=clamp(orbit.elev+(e.clientY-p.y)*.009,-1.35,1.25);
    }
    previous=width;changed();
  };
  for(const k of ['pointerup','pointercancel','lostpointercapture'])spot.addEventListener(k,e=>{
    points.delete(e.pointerId);previous=spread();
  },{signal});
  spot.addEventListener('wheel',e=>{
    e.preventDefault();
    orbit.zoom*=Math.exp(-clamp(e.deltaY,-200,200)*.0016);changed();
  },{signal,passive:false});
  document.addEventListener('asobi:pause',()=>points.clear(),{signal});
  poses.onclick=()=>{reset((orbit.view+1)%presets.length);draw();};
  return {orbit,reset};
}
