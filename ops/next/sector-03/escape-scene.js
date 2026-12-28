import * as T from '/dev/refresh/billiards/vendor/three.module.min.js';
import {warehouse} from './warehouse.js';
import {figures} from './figures.js';
import {clamp,crowd,fov,angle,DASH} from './pursuit.js';

function keyring(){
  const item=new T.Group();
  const brass=new T.MeshStandardMaterial({color:0xffbd48,metalness:.48,roughness:.32,
    emissive:0xb76211,emissiveIntensity:1.4});
  const add=(g,x,y)=>{
    const m=new T.Mesh(g,brass);m.position.set(x,y,0);item.add(m);
  };
  add(new T.TorusGeometry(.108,.026,10,28),0,.13);
  add(new T.CylinderGeometry(.024,.024,.36,12),0,-.148);
  for(const [y,w] of [[-.3,.104],[-.22,.066]])add(new T.BoxGeometry(w,.045,.04),w/2,y);
  const c=document.createElement('canvas');c.width=c.height=96;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48);
  g.addColorStop(0,'#ffbf56a0');g.addColorStop(.45,'#ffac4430');g.addColorStop(1,'#ef940000');
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
  const glow=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,
    depthWrite:false,blending:T.AdditiveBlending}));
  glow.scale.setScalar(1.55);item.add(glow);
  return item;
}
export function createScene(canvas,quality){
  const renderer=new T.WebGLRenderer({canvas,antialias:quality!=='low',powerPreference:'high-performance'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(69,1,.025,58);
  scene.background=new T.Color(0x0b1518);
  scene.fog=new T.FogExp2(0x102026,.064);
  camera.rotation.order='YXZ';
  const hall=warehouse(scene),models=figures(scene);
  const keys=[keyring(),keyring(),keyring()];
  const fill=new T.HemisphereLight(0xd3edfa,0x957662,.5);
  const sun=new T.DirectionalLight(0xffe4c5),rim=new T.DirectionalLight(0x94d8ff);
  sun.position.set(-4,5,3);rim.position.set(2,1,-4);
  const portrait=new T.PointLight(0xffd29d,0,3,1.6);
  const pool=[0,1,2].map(()=>new T.PointLight(0,0,8,1.65));
  const fixtures=[];
  for(let x=-10;x<=10;x+=10)for(let z=-10;z<=10;z+=10)
    fixtures.push({x,z,color:(!z&&!x||z===-10&&x)?0xffd194:0xb9e5ff});
  scene.add(fill,sun,rim,portrait,...pool,...keys);
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),1.23);
  const cast=crowd(()=>.45);
  const close={x:0,z:0,yaw:Math.PI,pose:0,stride:0};
  cast.push(close);
  let scale=1,frames=0,elapsed=0;
  function draw(s,t,prefs,dt=0){
    const menu=s.phase==='menu',scare=s.phase==='scare',escape=s.phase==='escape';
    close.awake=scare;
    const w=canvas.clientWidth||1,h=canvas.clientHeight||1,aspect=w/h,phone=aspect<=1;
    if(prefs.quality!=='auto'||menu){scale=1;elapsed=frames=0;}
    else if(dt>0){
      elapsed+=dt;
      if(++frames===24){
        scale=clamp(scale+(elapsed>24/28?-.15:elapsed<24/55?.08:0),.69,1);
        frames=elapsed=0;
      }
    }
    const pixels={low:680000,auto:1850000,high:3100000}[prefs.quality];
    const ratio=scale*Math.min(devicePixelRatio,prefs.quality==='low'?1:2,Math.sqrt(pixels/(w*h)));
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
    camera.clearViewOffset();camera.aspect=aspect;
    const p=s.player,b=prefs.brightness,motion=prefs.reduce?0:prefs.bob;
    const c=camera.position;
    if(menu){
      camera.fov=phone?62:47;
      c.set(0,1.51,13.61);
      camera.rotation.set(0,0,0);
      camera.setViewOffset(w,h,-w*(phone?.1:.215),h*(phone?.238:0),w,h);
      Object.assign(close,{x:0,z:c.z-(phone?.69:.655),yaw:Math.PI+.24});
    }else if(scare){
      const impulse=prefs.reduce?0:(1-clamp(s.age/.55))**2;
      const d=prefs.reduce?.55:.254+.82*(1-clamp(s.age/.21))**3;
      camera.fov=phone?83:61;
      // Isolate the close-up from any rack behind the player.
      c.set(0,1.632+.014*Math.sin(t*59)*impulse,1);
      camera.rotation.set(0,0,.079*Math.cos(t*51)*impulse);
      Object.assign(close,{x:0,z:1-d,yaw:Math.PI});
    }else{
      const pace=clamp(s.pace/DASH)*motion;
      camera.fov=fov(aspect);
      c.set(p.x,1.575+Math.sin(s.steps*9.16)*pace*.024,p.z);
      camera.rotation.set(p.pitch,-p.yaw,.011*Math.sin(s.steps*4.58)*pace);
      if(escape){
        const a=clamp(s.age/.82);
        c.x*=1-a;c.z+=(19-p.z)*clamp((s.age-.55)/1.75);
        camera.rotation.set(p.pitch*(1-a),-p.yaw-angle(Math.PI-p.yaw)*a,0);
      }
    }
    camera.updateProjectionMatrix();
    hall.brightness.value=b;
    hall.shutter.position.y=escape?3*clamp(s.age/.69):0;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    // Instanced batches otherwise submit every pose in the building, even
    // behind the viewer. Keep a generous margin for hands and running feet.
    const actors=menu?cast:scare?[close]:s.enemies;
    models.draw(actors.filter(e=>{
      bounds.center.set(e.x,.94,e.z);
      return frustum.intersectsSphere(bounds);
    }));
    keys.forEach((k,i)=>{
      const target=s.keys[i];
      k.visible=!!target&&!target.taken&&!scare&&!menu;
      if(k.visible){
        k.position.set(target.x,1.28+motion*.065*Math.sin(t*2),target.z);
        k.rotation.set(0,Math.atan2(c.x-target.x,c.z-target.z),.38);
      }
    });
    fill.intensity=b*(menu?.29:.56);sun.intensity=b*(scare?1.2:menu?.64:.5);
    rim.intensity=b*(menu?2.2:.87);
    portrait.position.set(-.26,scare?1.39:1.87,c.z-.19);
    portrait.color.setHex(scare?0xff8052:0xe8f4ff);
    portrait.intensity=b*(scare?.43:menu?.62:0);
    for(const f of fixtures)f.d=(f.x-c.x)**2+(f.z-c.z)**2;
    fixtures.sort((a,b)=>a.d-b.d);
    pool.forEach((l,i)=>{
      const f=fixtures[i];l.position.set(f.x,3.5,f.z);l.color.setHex(f.color);
      l.intensity=menu||scare?0:11*b*clamp((64-f.d)/24);
    });
    renderer.render(scene,camera);
  }
  function dispose(){
    models.dispose();hall.dispose();
    const freed=new Set();
    function once(obj){if(obj&&!freed.has(obj)){obj.dispose();freed.add(obj);}}
    scene.traverse(o=>{once(o.geometry);once(o.material?.map);once(o.material);});
    renderer.dispose();
  }
  return {draw,dispose,renderer};
}
