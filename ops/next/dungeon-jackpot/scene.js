import * as T from '/dev/refresh/billiards/vendor/three.module.min.js';
import {workshop} from './stage-kit.js';
import {keeper} from './keeper.js';
import {phantom} from './phantoms.js';
import {ruin,chest,door,disposeGroup} from './ruins.js';
import {lanterns} from './sparks.js';
import {orders} from './relics.js';

const pi=Math.PI,clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const u=clamp(x);return u*u*(3-2*u);};
const wave=(x,a,b,c)=>ease((x-a)/(b-a))*(1-ease((x-b)/(c-b)));
const dragon={shape:'dragon',boss:true};
export function scene3D(canvas,context,settings){
  const renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:false});
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(44,1,.06,90);
  scene.fog=new T.FogExp2('#534770',.047);
  const sunset=document.createElement('canvas');
  sunset.width=32;sunset.height=512;
  const skyTexture=new T.CanvasTexture(sunset);
  skyTexture.colorSpace=T.SRGBColorSpace;
  scene.background=skyTexture;
  function skies(c,i){
    const ctx=sunset.getContext('2d');
    const grad=ctx.createLinearGradient(0,0,0,sunset.height);
    grad.addColorStop(0,c.sky);grad.addColorStop(.44,c.mist);
    grad.addColorStop(.84,['#bd8b94','#f29971','#659ecb'][i]);
    grad.addColorStop(1,c.dark);ctx.fillStyle=grad;ctx.fillRect(0,0,sunset.width,sunset.height);
    skyTexture.needsUpdate=true;
  }
  const air=new T.HemisphereLight('#e2ebff','#e2b597',1.235);
  const sun=new T.DirectionalLight('#fff0e2',2.39);
  const rim=new T.DirectionalLight('#9bf5ff',1.62);
  const key=new T.PointLight('#ffa56c',3.2,7,1.75);
  sun.position.set(-4,8,5.6);rim.position.set(2.5,5.1,-4.78);
  sun.shadow.bias=-.00049;sun.shadow.normalBias=.031;
  Object.assign(sun.shadow.camera,{left:-5,right:5,bottom:-4,top:5,near:1,far:24});
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(air,sun,rim,key);
  const lit=new T.MeshLambertMaterial({vertexColors:true});
  const raw=new T.MeshBasicMaterial({vertexColors:true});
  const m=workshop(T,scene,lit,raw);
  const fire=lanterns(m,scene),box=chest(m,scene);
  const shadow=new T.MeshBasicMaterial({transparent:true,color:'#081020',opacity:.53,depthWrite:false});
  const circle=new T.CircleGeometry(1,20);
  function underfoot(){
    const spot=new T.Mesh(circle,shadow);
    spot.rotation.x=-pi/2;scene.add(spot);
    return (node,rad)=>{
      spot.visible=!!node;
      if(!node)return;
      spot.position.set(node.position.x,.031,node.position.z);
      const r=rad*node.scale.x;
      spot.scale.set(r,r*.68,1);
    };
  }
  const feet=underfoot(),paws=underfoot();
  let me=null,foe=null,area=null,current=-1,lastHero='',lastEnemy='',lastGates='',doors=[];
  let width=0,height=0,pixels=0,dpr=1,quality=-1,at=0,slow=0,tier=0,quick=0,shadowAt=0;
  function resolution(w,h,photo){
    const q=settings.quality;
    if(q!==quality){
      quality=q;slow=tier=at=quick=shadowAt=0;
      renderer.shadowMap.enabled=sun.castShadow=q!==1;
    }
    const load=q===0&&!photo?tier:0;
    dpr=Math.min((devicePixelRatio||1)*[1,.88,.79,.71][load],[1.62,1,1.5,2,2.44][q],[3,1.24,1,.86][load]);
    const r=[ [512,384,256,256][load],256,512,1024,2048 ][q];
    if(sun.shadow.mapSize.width!==r){
      sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(r,r);
      shadowAt=0;
    }
    const scale=Math.min(dpr,Math.sqrt([1430000,870000,1600000,2500000,3600000][q]/(w*h)));
    if(width!==w||height!==h||pixels!==scale){
      width=w;height=h;pixels=scale;
      renderer.setSize(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)),false);
      camera.aspect=w/h;
    }
  }
  const focus=new T.Vector3();
  function lens(data,time,attack,retaliate){
    const {kind}=data,cam=settings.cam;
    const fight=kind==='duel'||kind==='poster',doors=kind==='gates';
    const wave=settings.calm?0:Math.sin(time*.31);
    let x=doors?0:fight?.427*wave:1.843+.493*wave;
    let y=doors?2.984:fight?2.321:1.935;
    let z=doors?7.78:fight?7.187:5.08;
    let u=0,v=doors?1.031:fight?1.093:1.061,w=doors?-.696:0;
    let breadth=doors?7.641:fight?6.947:4.13;
    if(kind==='wisps'||kind==='loot'){breadth=5.31;x=.18;z=5.729;}
    if(kind==='poster'){y=1.741;v=1.434;x=-.677+wave*.624;w=-.169;breadth=7.291;}
    if(kind==='hero'){x=1.438*wave;breadth=3.635;z=4.11;}
    if(!doors&&cam===1){x=-.15;y=6.564;z=5.432;v=.528;}
    if(!doors&&cam===2){x=-3.467+wave*.781;y=1.69;z=5.361;u=.011;}
    if(fight&&data.move&&cam===0&&!settings.calm){
      u+=attack*.419-retaliate*.544;
      x+=attack*.681-retaliate*.528;
      breadth-=attack*1.04+retaliate*.81;
    }
    camera.position.set(x,y,z);camera.lookAt(focus.set(u,v,w));
    const dist=focus.distanceTo(camera.position);
    const minHeight=doors?4.87:fight?4.683:3.764;
    const frame=Math.max(minHeight,breadth/camera.aspect);
    camera.fov=Math.min(88,2*Math.atan(frame/(dist*2))*180/pi);
    camera.updateProjectionMatrix();
  }
  function stage(data){
    const index=data.area??0;
    if(index!==current){
      current=index;disposeGroup(area?.floor);area=ruin(m,scene,current);
      rim.color.set(area.c.shine);skies(area.c,index);scene.fog.color.set(area.c.mist);
    }
    const job=data.order??0,kit=data.gear||orders[job][4],look=job+'-'+kit.join('.');
    if(look!==lastHero){
      lastHero=look;disposeGroup(me?.figure);me=keeper(m,scene,job,kit);
    }
    const enemy=data.kind==='poster'?dragon:data.enemy;
    const type=enemy?[enemy.shape,enemy.boss,enemy.elite].join('.'):'';
    if(type&&type!==lastEnemy){
      lastEnemy=type;disposeGroup(foe?.figure);foe=phantom(m,scene,enemy);
    }
    if(foe)foe.figure.visible=!!enemy;
    const refs=data.doors||[];
    const hash=refs.map(d=>[d.kind,d.spirit,data.open?.includes(d.lane)].join(',')).join('/');
    if(hash&&hash!==lastGates){
      lastGates=hash;
      for(const d of doors)disposeGroup(d.figure);
      doors=refs.map((r,i)=>{
        const open=data.open?.includes(r.lane);
        return {...door(m,scene,r,open,(i-(refs.length-1)*.5)*2.372),open};
      });
    }
    doors.forEach((d,i)=>{
      d.figure.visible=!!hash;
      d.figure.position.z=data.selected===i?-1.38:-1.73;
    });
    box.body.visible=data.kind==='loot';
    return enemy;
  }
  function draw(data,w,h,live,photo=false){
    resolution(w,h,photo);
    const e=stage(data),enemy=e?foe:null;
    const {kind,move,p=0}=data;
    const t=settings.calm?0:data.time||0;
    const poster=kind==='poster',gates=kind==='gates',treasure=kind==='loot'||kind==='wisps';
    const win=kind==='victory',fallen=kind==='fallen';
    const cast=move?.a===1||move?.a===3||move?.a===4;
    const guard=move?.a===2;
    const action=move?wave(p,.041,.341,.589):0;
    const attack=!move||cast||guard?0:action;
    const hit=move?.dealt?wave(p,.332,.413,.583):0;
    const defeat=move&&!move.enemy?ease((p-.429)/.517):0;
    const retaliation=move?.enemy&&!move.broke?wave(p,.561,.762,.967):0;
    const injured=move?.received?wave(p,.706,.771,.954):0;
    const pose=me.figure;
    pose.position.set(enemy?-1.694+attack*1.926-(move?.dodge?.428:0)*retaliation:gates?0:treasure?-.981:0,
      attack*.187,gates?1.09:enemy?.431:.041);
    pose.scale.setScalar(gates?.762:1);
    pose.rotation.set(0,gates?pi:enemy?poster?1.99:1.057:treasure?.624:-.41,fallen?1.213:0);
    me.pose(t,attack,guard?wave(p,0,.41,1):0,cast?action:0,injured,win?1:0);
    feet(pose,.671);
    if(enemy){
      const node=enemy.figure,fly=e.shape==='dragon';
      const base=fly?poster?1.165:1.479:1.643;
      const distance=fly?1.195:1.811;
      node.position.set(base-retaliation*distance+hit*.152,.02,poster?-.911:-.27);
      node.rotation.y=poster?-.846:fly?-.886:-1.013;
      const scale=fly?(poster?.971:.893):e.boss?1.266:e.elite?1.14:1;
      node.scale.setScalar(scale*(1-.66*defeat));
      enemy.pose(t,retaliation,hit,defeat,!!data.rage);
    }
    paws(enemy?.figure,e?.shape==='dragon'?1.2:1.023);
    box.lid.rotation.x=-1.519+.076*Math.cos(t*1.6);
    area.step(t);
    key.color.set(data.rage?'#ff483e':area.c.spark);
    key.position.set(pose.position.x+.591,1.951,1.547);key.intensity=2.86+1.76*action;
    fire.step(data,t,area.c,pose.position,enemy?.figure.position,doors,hit,injured);
    lens(data,t,action,retaliation);
    const stamp=performance.now(),actionFrame=data.p!==undefined;
    if(!live||!shadowAt||quality||!tier||actionFrame||stamp-shadowAt>175){
      renderer.shadowMap.needsUpdate=true;shadowAt=stamp;
    }
    renderer.render(scene,camera);
    if(live&&quality===0){
      const delta=stamp-at;at=stamp;
      const lag=actionFrame?48:74;
      if(delta>lag&&delta<600){slow++;quick=0;}
      else if(delta<lag*.82){quick++;slow=Math.max(0,slow-1);}
      if(slow>=4&&tier<3){tier++;slow=quick=0;}
      if(quick>=50&&tier>0){tier--;slow=quick=0;}
    }
  }
  const cursor=new T.Vector2(),ray=new T.Raycaster(),touch=new T.Vector3();
  function pick(x,y){
    cursor.set(2*x-1,1-2*y);
    ray.setFromCamera(cursor,camera);
    for(const [i,g] of doors.entries())if(g.figure.visible&&g.open){
      const location=g.figure.position;
      const t=(location.z+.114-ray.ray.origin.z)/ray.ray.direction.z;
      ray.ray.at(t,touch);
      if(Math.abs(touch.x-location.x)<1.099&&touch.y>=-.163&&touch.y<=3.122)return i;
    }
    return -1;
  }
  function dispose(){
    fire.dispose();
    const geometries=new Set();
    scene.traverse(n=>{if(n.geometry)geometries.add(n.geometry);});
    for(const g of geometries)g.dispose();
    shadow.dispose();lit.dispose();raw.dispose();m.clear();sun.shadow.dispose();skyTexture.dispose();
    renderer.dispose();
  }
  return {draw,dispose,pick};
}
