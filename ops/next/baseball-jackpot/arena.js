import * as T from '/dev/refresh/billiards/vendor/three.module.min.js';
import {workshop} from './stage-kit.js';
import {venue,skies} from './venue.js';
import {player,outfielder} from './uniform.js';
import {cap,teams} from './clubs.js';
import {location,fielderPose,runnerPose} from './snapshot.js';
import {trophy} from './trophy.js';
import {confetti,trail,grandSlam} from './crowd.js';

const steel='#d8e6f0',rest=[null,null,null];
const ease=p=>{const u=cap(p,0,1);return u*u*(3-2*u);};
export function arena(canvas,context,settings){
  const renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:false});
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.032,556);
  const ambient=new T.HemisphereLight('#d4effc','#c19991');
  const sun=new T.DirectionalLight();
  const rim=new T.DirectionalLight('#fee6cc',1.12);
  rim.position.set(-19,6,-23);
  sun.position.set(9,24,16);
  sun.shadow.normalBias=.028;
  sun.shadow.bias=-.00032;
  Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:1,far:67});
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(ambient,rim,sun,sun.target);
  scene.fog=new T.Fog('#c4daff',70,311);
  const lit=new T.MeshLambertMaterial({vertexColors:true}),raw=new T.MeshBasicMaterial({vertexColors:true});
  const model=workshop(T,scene,lit,raw);
  const park=venue(T,scene,model,settings.quality);
  const batter=player(T,model,scene,false),pitcher=player(T,model,scene,true);
  const defense=Array.from({length:9},(_,i)=>i?outfielder(T,model,scene,i):null);
  const offense=Array.from({length:4},(_,i)=>outfielder(T,model,scene,i+4));
  const prize=trophy(T,scene);
  const party=confetti(T,scene),arc=trail(T,scene),burst=grandSlam(T,scene);
  const ball=model.batch(scene,0,0,0,()=>{
    for(let i=0;i<11;i++){
      const a0=(i/11-.5)*Math.PI,a1=((i+1)/11-.5)*Math.PI;
      model.cone('!#fffef4',0,(Math.sin(a1)+Math.sin(a0))*.5,0,Math.cos(a1),
        Math.max(.004,Math.cos(a0)),Math.sin(a1)-Math.sin(a0),16);
    }
    for(let k=0;k<21;k++){
      const a=k*2*Math.PI/21;
      for(const sign of [-1,1]){
        const y=sign*(.38+.217*Math.sin(a*2)),r=Math.sqrt(1-y*y);
        model.stone('#d74335',Math.sin(a)*r,y,Math.cos(a)*r,.115,.142,.147);
      }
    }
  });
  model.clear();
  const shadow=new T.MeshBasicMaterial({color:'#092039',transparent:true,opacity:.26,depthWrite:false});
  const blob=new T.CircleGeometry(1,14);
  const flatten=(object,r)=>{
    const spot=new T.Mesh(blob,shadow);
    spot.rotation.x=-Math.PI/2;
    scene.add(spot);
    return ()=>{
      spot.visible=object.visible;
      spot.position.set(object.position.x,.021,object.position.z);
      const size=r*object.scale.x;
      spot.scale.set(size,size*.66,1);
    };
  };
  const feet=[flatten(batter.rig,.55),...defense.slice(1).map(v=>flatten(v.figure,.56)),
    ...offense.map(v=>flatten(v.figure,.46))];
  let hour=-1,lastQ=-1,width=0,height=0,ratio=1.5,lastScale=0,gpuTime=0,slow=0;
  function quality(w,h){
    const q=settings.quality;
    if(lastQ!==q){
      lastQ=q;
      const max=[1.66,1,1.42,2,2.37][q];
      ratio=cap(devicePixelRatio||1,1,max);
      sun.castShadow=renderer.shadowMap.enabled=q!==1;
      const res=q<3?512:q===3?1024:2048;
      if(res!==sun.shadow.mapSize.width){
        sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(res,res);
      }
      gpuTime=slow=0;
    }
    const scale=Math.min(ratio,Math.sqrt([1600000,900000,1620000,2480000,3820000][q]/(w*h)));
    if(w!==width||h!==height||lastScale!==scale){
      renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
      width=w;height=h;lastScale=scale;
    }
    camera.aspect=w/h;
  }
  const focus=new T.Vector3();
  function aim(x,y,z,u,v,w,fov){
    camera.position.set(x,y,z);
    camera.lookAt(focus.set(u,v,w));
    camera.fov=Math.min(88,Math.max(fov,Math.atan(Math.tan(fov*Math.PI/360)*1.45/camera.aspect)*360/Math.PI));
    camera.updateProjectionMatrix();
  }
  function lens(data,point){
    const {kind,cam,p=0,event}=data;
    if(kind==='poster'){
      const a=data.angle??0;
      aim(-.66+Math.sin(a)*3.5,1.285+.18*Math.sin(a),3.33*Math.cos(a)+.723,-.06,1.063,-.137,40);
    }else if(cam===1){
      aim(13,79,43,0,0,-44,57);
    }else if(cam===2&&p<1.07){
      aim(4.16,1.13,-1.72,-.22,1.18,-.39,35);
    }else if((cam===3||p>=1.089)&&event?.shot&&point){
      const [x,y,z]=point;
      const high=cam===3;
      const t=ease((p-1)/.7),dist=high?9:19+t*7;
      const sign=x>0?1:-1;
      aim(x+sign*dist*(high?.46:.75),y*(high?.97:.38)+(high?2.6:11+t*6),-z+dist,
        x,y*(high?.94:.72),-z,high?42:54);
    }else{
      const q=cap(p,0,1);
      aim(.35-.2*q,1.54-.23*q,3.83-.36*q,-.14,1.018,-.91,44);
    }
  }
  function draw(data,w,h,animate){
    quality(w,h);
    const {p=0,event=null,ids=[0,1],half=0,light=0,kind='play',pitch=0}=data;
    const poster=kind==='poster',above=data.cam===1;
    const offensive=half%2,who=teams[ids[offensive]][2],other=teams[ids[1-offensive]][2];
    if(hour!==light){
      hour=light;
      const s=skies[hour];
      park.light(hour);
      sun.color.set(s.sun);sun.intensity=s.b;
      ambient.color.set(s.air).lerp(new T.Color(steel),.69);
      ambient.intensity=s.a;
      scene.fog.color.set(s.fog);
    }
    const prior=data.bases||rest;
    park.write(ids,data.score||[0,0],data.inning||'',data.outs||0,prior);
    batter.recolor(who);
    pitcher.recolor(other);
    const calc=poster?.145:p;
    batter.rig.position.set(poster?(data.trophy?-.76:-.43):-.935,0,poster?.23:.082);
    batter.rig.rotation.y=poster?-1.02:0;
    batter.pose(calc,!!event?.shot,poster);
    const pt=fielderPose(p,event,0);
    pitcher.rig.position.set(pt[0],.24+pt[1],-pt[2]);
    const hand=pitcher.pose(calc,!!event?.shot);
    const wide=above||p>1.083&&event?.shot;
    batter.rig.visible=!(p>1.085&&event?.ruling.bases);
    for(let i=1;i<9;i++){
      const {figure,recolor}=defense[i];
      figure.visible=i!==1||above;
      if(!figure.visible)continue;
      recolor(other);
      const [x,y,z]=fielderPose(p,event,i);
      const size=above?2.12:wide?1.43:1;
      figure.position.set(x,y,-z);figure.scale.setScalar(size);
      figure.rotation.y=i===1?Math.PI:Math.atan2(-x,z);
      figure.rotation.z=event?.ruling.fielder===i&&p>1?.113*Math.sin(p*43):0;
    }
    for(let i=0;i<4;i++){
      const {figure,recolor}=offense[i];
      const xyz=runnerPose(p,event,i,prior);
      figure.visible=!!xyz&&(i!==0||p>1.085);
      if(!xyz)continue;
      recolor(who);
      figure.position.set(xyz[0],xyz[1],-xyz[2]);
      figure.scale.setScalar(above?2.04:1);
      figure.rotation.y=i<2?2.62:-.03;
    }
    const point=location(p,event,pitch);
    if(point)ball.position.set(point[0],point[1],-point[2]);
    else ball.position.copy(pitcher.rig.position).add(hand);
    ball.rotation.set(p*13,p*24,p*11);
    const stroke=above?1.06:p<1.088?.059:data.cam===3?.156:.42;
    ball.scale.setScalar(stroke);
    for(const f of feet)f();
    prize.visible=!!data.trophy;
    party(data.cup?(data.celebration??.97):-1);
    arc(!!(wide&&event?.shot&&p>1),k=>location(1+(p-1)*(k*.852+.148),event,pitch));
    const homer=event?.ruling.kind==='hr'&&event.previous.half<8;
    burst(point,homer?(p-1.489)*2.7:-1,homer&&(event.crossed.length===4||event.shot.distance>=140));
    lens(data,point);
    renderer.shadowMap.needsUpdate=true;
    renderer.render(scene,camera);
    if(animate){
      const now=performance.now(),dt=now-gpuTime;
      if(gpuTime&&dt<300&&dt>49)slow++;
      else slow=Math.max(0,slow-1);
      if(slow>=7&&ratio>1){ratio=Math.max(1,ratio*.8);slow=0;}
      gpuTime=now;
    }else gpuTime=0;
  }
  function dispose(){
    const seen=new Set();
    for(const light of [sun])light.shadow.dispose();
    scene.traverse(o=>{
      if(o.geometry)seen.add(o.geometry);
      if(o.material){
        if(o.material.map)seen.add(o.material.map);
        seen.add(o.material);
      }
    });
    for(const item of seen)item.dispose();
    renderer.dispose();
  }
  return {draw,dispose};
}
