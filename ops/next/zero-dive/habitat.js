import * as T from '../vendor/three-0.160.1.js';
import {sequence} from '../core/vault.js';
import {kit,group} from './mesh.js';
import {catalog} from './creatures.js';
import {life} from './wildlife.js';
import {reef} from './reef.js';
import {submersible} from './sub.js';

const sea=[
  [0x139ee0,0x1fb7c1,0x004461],[0x2fc0d0,0x1c9baf,0x03435c],
  [0x078ca0,0x1387a7,0x0e325d],[0x167770,0x168580,0x062f47],
  [0x0479b1,0x2b689c,0x102b4a],[0x10586a,0x155a78,0x0c2d50],
  [0x323669,0x193b7c,0x131438],[0x0b3659,0x0b284b,0x090c21],
  [0x3c3146,0x312547,0x410f24],[0x164762,0x1c5073,0x0b1b3a],
  [0x05677a,0x1a6992,0x0d2357]
];

function backdrop(scene,k,zone){
  const [,high,low]=sea[zone],hue=c=>new T.Color(c).convertLinearToSRGB();
  const uniforms={time:{value:0},deep:{value:zone/10},horizon:{value:hue(high)},floorTint:{value:hue(low)}};
  const material=k.keep(new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:`
      varying vec2 v;
      uniform vec3 horizon;
      uniform vec3 floorTint;
      uniform float time;
      uniform float deep;
      float bands(float a){return .5+.5*cos(a+1.9*sin(a*.285));}
      void main(){
        vec2 p=v;
        float shaft=p.x+p.y*.31+sin(p.y*5.+time*.32)*.006+.012*cos(time*.173);
        float curtain=pow(bands(shaft*42.+time*.13),3.)*.72+bands(shaft*232.-time*.61)*.15;
        float distance=mix(1.,.09,smoothstep(.0,.86,deep));
        vec3 base=mix(floorTint,horizon,smoothstep(.08,1.18,v.y));
        float glow=1./(1.+7.*(v.x-.34)*(v.x-.34)+6.*pow(1.-v.y,2.));
        float wave=.93+.04*bands(shaft*51.+time*.5)+.047*bands(52.*p.x-time);
        float coast=smoothstep(wave-.008,wave+.013,v.y);
        base+=distance*vec3(.6,.9,1.)*(curtain*v.y*v.y*.254+.273*glow+.136*coast);
        base*=1.-.26*dot(p-.5,p-.5);
        gl_FragColor=vec4(base,1.);
      }`
  }));
  const plane=new T.Mesh(k.keep(new T.PlaneGeometry(2,2)),material);
  plane.renderOrder=-999;plane.frustumCulled=false;scene.add(plane);
  return uniforms;
}
function flotilla(parent,k,zone,rng){
  const geometry=k.keep(new T.BufferGeometry()),n=k.low?55:133;
  const dots=new Float32Array(n*3),radii=new Float32Array(n);
  for(let i=0;i<n;i++){
    dots.set([rng()*17-8.5,rng()*8.3-3.5,3-rng()*13],i*3);
    radii[i]=.5+rng()*1.3;
  }
  geometry.setAttribute('position',new T.BufferAttribute(dots,3));
  geometry.setAttribute('size',new T.BufferAttribute(radii,1));
  const uniforms={time:{value:0},tint:{value:new T.Color(zone===8?0xffb363:zone>4?0x6cfff5:0xdfffff).convertLinearToSRGB()}};
  const material=k.keep(new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms,
    vertexShader:`
      attribute float size;
      uniform float time;
      void main(){
        vec3 p=position;
        p.y=mod(p.y+3.5+time*.21*size,8.3)-3.5;
        p.x+=sin(time*.7+p.y)*.23;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(31.*size/(-mv.z),1.,8.);
      }`,
    fragmentShader:`
      uniform vec3 tint;
      void main(){
        float r=length(gl_PointCoord-.5);
        if(r>.49)discard;
        gl_FragColor=vec4(tint,(1.-smoothstep(.03,.496,r))*.68);
      }`}));
  const sparks=new T.Points(geometry,material);
  parent.add(sparks);
  return uniforms;
}
function shoal(parent,k,zone,rng){
  if([5,8,9].includes(zone))return;
  const fish=group(parent),bodies=[],tails=[];
  for(let i=0;i<(k.low?10:23);i++){
    const x=rng()*4-2,y=rng()*1.78-.89,z=rng()*1.17-.6;
    const tone=[0xa3fafb,0x649ac5,0x306499,0x8ecacc][i%4];
    bodies.push([tone,x,y,z,.239,.062,.059]);
    tails.push([tone,x-.23,y,z,.081,.118,.024,0,0,-Math.PI/2]);
  }
  k.crowd(fish,k.keep(new T.SphereGeometry(1,7,4)),bodies,'skin');
  k.crowd(fish,k.cone,tails,'skin');
  return fish;
}
export function habitat(renderer,view,mini){
  const zone=view.zone,scene=new T.Scene(),k=kit(mini),camera=new T.PerspectiveCamera(39,1,.18,64);
  const rng=sequence(34873+zone);
  const fg=group(scene),background=group(scene);
  scene.background=new T.Color(sea[zone][2]);
  scene.fog=new T.FogExp2(sea[zone][0],zone<5?.048:zone===10?.041:.051);
  const atmosphere=backdrop(scene,k,zone);
  const debris=flotilla(background,k,zone,rng);
  const school=shoal(background,k,zone,rng);
  const bottom=reef(background,k,zone,rng);
  scene.add(new T.HemisphereLight(zone===8?0xf0c5ff:0xd5feff,zone===8?0xff8850:0x5181b2,1.43));
  const key=new T.DirectionalLight(0xfff7df,2.36);
  key.position.set(2.64,6.3,4.21);scene.add(key);
  const rim=new T.DirectionalLight(zone===10?0xffdd91:zone>=6?0x9ba6ff:0x54faff,3.6);
  rim.position.set(-4,4.21,-5.33);scene.add(rim);
  const ship=submersible(fg,k,view.ship);
  const fauna=catalog.filter(s=>s.zone===zone).map(species=>{
    const pivot=group(fg);
    const model=life(pivot,k,species);
    return {...model,pivot,species};
  });
  let lastWidth=-1,lastHeight=-1;
  const p=new T.Vector3();
  const visuals=[{x:0,y:0},{x:0,y:0}];
  const frame=(v,time,size)=>{
    const {width,height}=size;
    const aspect=width/height;
    if(width!==lastWidth||height!==lastHeight){
      renderer.setSize(width,height,false);
      camera.aspect=aspect;
      camera.fov=Math.atan(Math.max(.278,.498/aspect))*360/Math.PI;
      camera.updateProjectionMatrix();
      lastWidth=width;lastHeight=height;
    }
    const inspect=v.kind==='inspect',hangar=v.kind==='dock',photo=v.kind==='photo',home=v.kind==='menu';
    const close=v.kind==='inspect'||hangar;
    const depth=Math.sin(Math.PI*v.transition);
    const scale=Math.min(1.27,Math.max(.74,2.4/aspect));
    camera.position.set((close?0:.23*Math.sin(time*.283))+.42*v.pan,.66+.11*Math.sin(time*.43),9.5);
    camera.lookAt(0,.17-depth*.63,-2);
    camera.updateMatrixWorld();
    atmosphere.time.value=debris.time.value=time;
    background.position.set(.36*v.pan,depth*1.84,0);
    bottom.rotation.y=-.043+v.pan*.017;
    if(school)school.position.set(((time*.87+zone*2.28+6.1)%23)-11.5,.987+.62*Math.sin(time*.32),-6.44);
    ship.swim(time,depth);
    ship.craft.visible=!inspect&&!photo;
    const vesselScale=hangar?1.13*scale:home?.884*scale:.627*scale;
    ship.craft.scale.setScalar(vesselScale);
    ship.craft.position.set(hangar?.32:home?-1.545:-2.235,hangar?-.117:home?-.431:-.59+.128*Math.sin(time*1.034)-depth*.38,1.085);
    if(hangar)ship.craft.rotation.y=v.angle;
    for(const [i,f] of fauna.entries()){
      const model=f.pivot;
      const head=i===v.focus;
      model.visible=inspect?head:!hangar;
      if(!model.visible)continue;
      const phase=time*(.485+.098*i)+i*2.723+zone*.38;
      const x=inspect?0:photo?(i===0?-2.04:2.04)+Math.sin(phase)*.66:
        i===0?.515+Math.sin(phase)*1.09:2.591+Math.sin(phase)*.55;
      const y=inspect?.16:photo?(i===0?.826:.125)+.266*Math.sin(phase*1.42):
        (i===0?1.08:-.12)+.389*Math.sin(phase*1.417)+.145*Math.cos(time*.672+i);
      const z=inspect?.82:photo?.388+.435*Math.sin(phase):i===0?-1.61:.479;
      model.position.set(x,y,z);
      model.rotation.y=(inspect?v.angle:i===0?-.42:Math.PI+.269)+Math.sin(phase)*.247;
      model.rotation.x=f.species.kind==='manta'?.518:.095*Math.cos(phase*1.3);
      model.rotation.z=.093*Math.sin(phase*1.12);
      model.scale.setScalar((inspect?1.288:photo?.733:i===0?.607:.733)*
        (['whale','dragon','manta','ribbon','shark','squid','star'].includes(f.species.kind)?.84:1)*scale);
      f.swim(time);
      p.copy(model.position).project(camera);
      visuals[i].x=(p.x+1)*.5;visuals[i].y=(1-p.y)*.5;
    }
    renderer.render(scene,camera);
    return visuals;
  };
  return {frame,release:k.release};
}
