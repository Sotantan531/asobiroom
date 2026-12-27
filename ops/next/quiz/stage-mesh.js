import * as T from '../vendor/three-0.160.1.js';

const TAU=2*Math.PI,red=0xff435e,aqua=0x39fff2,lemon=0xffd655;
const palette=[0x11bbfe,red,0xf9a01c,0x7d5dff,0x21df98,0xf16eb3,0x3b5eff,0xc5e530];
function casing(x,y,z,bevel){
  const g=new T.BoxGeometry(x,y,z,6,6,6),p=g.attributes.position,n=g.attributes.normal;
  const corner=new T.Vector3(x/2-bevel,y/2-bevel,z/2-bevel);
  const low=corner.clone().negate();
  for(let i=0;i<p.count;i++){
    const v=new T.Vector3().fromBufferAttribute(p,i),q=v.clone().clamp(low,corner);
    const normal=v.sub(q).normalize();
    q.addScaledVector(normal,bevel);
    p.setXYZ(i,q.x,q.y,q.z);n.setXYZ(i,normal.x,normal.y,normal.z);
  }
  return g;
}
export function buildStage(surface,context,rush){
  const renderer=new T.WebGLRenderer({canvas:surface,context,antialias:true});
  renderer.outputColorSpace=T.SRGBColorSpace;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(37,1,.15,100);
  scene.background=new T.Color(rush?0x080938:0x090d27);
  scene.fog=new T.FogExp2(rush?0x30216d:0x293465,rush?.037:.023);
  const materialCache=new Map(),resources=new Set(),draws=new Set(),batches=new Map();
  const unit=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,20,16);
  const disk=new T.CylinderGeometry(1,1,1,48);
  const ring=new T.TorusGeometry(1,.014,6,80);
  const point=new T.CylinderGeometry(.008,1,1,20,1,true);
  function basic(c,flat){
    const key=(flat?'flat':'coat')+c;
    if(!materialCache.has(key)){
      const material=flat?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,roughness:.32,metalness:.25});
      materialCache.set(key,material);
    }
    return materialCache.get(key);
  }
  function add(group,o,x=0,y=0,z=0){
    o.position.set(x,y,z);
    group.add(o);return o;
  }
  const group=(p,x,y,z)=>add(p,new T.Group(),x,y,z);
  function mesh(parent,geo,c,x,y,z,sx=1,sy=1,sz=1,flat=false){
    resources.add(geo);
    const obj=add(parent,new T.Mesh(geo,basic(c,flat)),x,y,z);
    obj.scale.set(sx,sy,sz);
    return obj;
  }
  function block(parent,c,x,y,z,sx,sy,sz,flat=false){return mesh(parent,unit,c,x,y,z,sx,sy,sz,flat);}
  function circle(p,c,r,y){
    const o=mesh(p,ring,c,0,y,0,r,r,r,true);o.rotation.x=-Math.PI/2;return o;
  }
  const at=new T.Object3D();
  function instance(parent,geo,c,x,y,z,w,h,d,flat=false,rx=0,ry=0,rz=0){
    const key=parent.uuid+geo.uuid+String(flat);
    if(!batches.has(key))batches.set(key,{parent,geo,flat,rows:[]});
    at.position.set(x,y,z);at.scale.set(w,h,d);at.rotation.set(rx,ry,rz);at.updateMatrix();
    batches.get(key).rows.push([at.matrix.clone(),new T.Color(c)]);
  }
  function complete(){
    for(const {parent,geo,flat,rows} of batches.values()){
      const o=new T.InstancedMesh(geo,basic(0xffffff,flat),rows.length);
      for(let i=0;i<rows.length;i++){
        o.setMatrixAt(i,rows[i][0]);o.setColorAt(i,rows[i][1]);
      }
      o.computeBoundingSphere();
      resources.add(geo);draws.add(o);parent.add(o);
    }
    batches.clear();
  }
  scene.add(new T.HemisphereLight(0xdffaff,0x604090,1.8));
  add(scene,new T.DirectionalLight(0xfff4d2,2.9),-2,6,5);
  add(scene,new T.DirectionalLight(0x639bff,3.2),4,3,-3);
  const flash=add(scene,new T.PointLight(aqua,7,7),0,2.8,3);
  const rig=group(scene),lanes=[],cones=[],planks=[];
  const solid=0x171a44,steel=0x57688b,white=0xe7f5ff;
  // Original two-legged mascot with separate shoulders, forearms and feet.
  const figure=group(scene),body=group(figure,0,.89,0),head=group(body,0,.91,0);
  const shell=mesh(head,casing(1.48,1.15,1.08,.29),palette[0]);
  const visor=mesh(head,casing(1.34,.77,.58,.2),0x08102a,0,-.02,.35);
  const antenna=group(head,0,.54,0);
  mesh(antenna,disk,0xeaf5ff,0,.13,0,.029,.33,.029);
  const orb=mesh(antenna,sphere,lemon,0,.33,0,.11,.11,.11,true);
  const chest=mesh(body,casing(.95,.88,.7,.172),palette[0],0,.02,0);
  const badge=mesh(body,casing(.43,.36,.08,.04),white,0,.07,.358);
  const bolt=block(badge,0x1b2053,0,0,.052,.19,.054,.04);
  bolt.rotation.z=Math.PI/4;
  const hands=[],eyes=[],feet=[];
  for(const side of [-1,1]){
    const eye=mesh(visor,sphere,aqua,side*.27,.04,.294,.085,.164,.045,true);
    eyes.push(eye);
    mesh(head,disk,white,.754*side,.014,-.04,.23,.14,.23).rotation.z=Math.PI/2;
    mesh(head,disk,solid,.833*side,.014,-.04,.14,.03,.14).rotation.z=Math.PI/2;
    const arm=group(body,side*.53,.28,0);
    mesh(arm,sphere,white,0,-.06,0,.17,.21,.18);
    mesh(arm,disk,solid,0,-.32,0,.105,.42,.105);
    mesh(arm,casing(.356,.42,.37,.109),lemon,0,-.58,.03);
    mesh(arm,sphere,white,-side*.137,-.52,.149,.087,.12,.1);
    hands.push(arm);
    const shin=group(body,side*.247,-.37,0);
    mesh(shin,disk,solid,0,-.15,0,.126,.37,.12);
    mesh(shin,casing(.423,.291,.57,.087),white,0,-.37,.064);
    block(shin,solid,0,-.503,.07,.398,.06,.532);
    feet.push(shin);
  }
  const mouth=block(visor,aqua,0,-.192,.293,.22,.029,.025,true);
  const hover=group(figure);
  if(rush){
    mesh(hover,casing(1.76,.16,1.08,.08),steel,0,-.055,0);
    mesh(hover,casing(1.7,.072,.92,.034),aqua,0,-.147,0,1,1,1,true);
    for(const side of [-1,1]){
      const engine=mesh(hover,disk,lemon,side*.64,-.02,.52,.126,.49,.126);
      engine.rotation.x=Math.PI/2;
      mesh(hover,sphere,aqua,side*.64,-.02,.781,.094,.096,.043,true);
    }
    // Parallax towers and windows are collapsed into instanced draws.
    for(let i=0;i<54;i++){
      const side=i%2===0?1:-1;
      const x=side*(6.8+Math.sin(i*13)*1.2+(i%4)*1.4),z=6-i*.98,h=4+(i*49%13);
      instance(scene,unit,0x151541,x,h*.5-2,z,3,h,1.4);
      for(let k=0;k<9;k++){
        const lit=(i+k)%3===1;
        instance(scene,unit,lit?(side<0?0x47dff7:0xff6699):0x5439a8,x,k*1.02-1,z+.73,2.55,.1,.05,true);
      }
    }
    // The vanishing point stays stable while the road and gates wrap by distance.
    block(scene,0x101630,0,-.36,-21,11,.52,60);
    for(const x of [-4.93,-4.72,0,4.72,4.93]){
      instance(scene,unit,x===0?0x9569ff:x<0?aqua:red,x,-.06,-21,.063,.054,60,true);
    }
    for(let i=0;i<12;i++){
      const lane=group(rig,0,0,-i*4);
      lanes.push(lane);
      for(let j=0;j<4;j++)instance(lane,unit,0x5043b7,0,-.055,-j,9.74,.035,.016,true);
      for(const side of [-1,1]){
        instance(lane,unit,solid,side*5,.69,0,.44,1.57,.54);
        instance(lane,unit,side<0?aqua:red,side*4.74,.74,0,.1,1.45,.13,true);
        if(i%2===0){
          const color=side<0?0x2ae9ff:0xff447b;
          instance(lane,unit,steel,side*4.59,2.99,-1,.22,7,.25,false,0,0,side*-.28);
          instance(lane,unit,color,side*4.51,2.99,-.86,.07,7,.07,true,0,0,side*-.28);
          instance(lane,unit,color,side*2.79,6.1,-1,5.34,.068,.12,true);
        }
      }
    }
  }else{
    mesh(rig,disk,0x171b48,0,-.69,0,6.12,1.03,5.8);
    for(const [r,y,c] of [[6.13,-.3,aqua],[5.55,-.14,0x7358ff],[3.62,-.148,lemon],[2.46,-.136,0x7088ef]])circle(rig,c,r,y);
    const center=group(rig);
    mesh(center,disk,0x294e8f,0,-.09,0,1.86,.17,1.86);
    circle(center,white,1.8,.01);
    planks.push(center);
    // Suspended numbered lamps circle the challenger, one per answer.
    for(let i=0;i<11;i++){
      const a=i/11*TAU;
      const tile=group(rig,Math.sin(a)*4.58,0,-Math.cos(a)*4.58);
      const light=mesh(tile,disk,i%2?0x23c7ec:0x927ae8,0,.055,0,.86,.33,.86);
      circle(tile,white,.84,.215);
      tile.userData={light};planks.push(tile);
    }
    for(let i=0;i<47;i++){
      const a=(i-23)*.073;
      const x=Math.sin(a),z=-Math.cos(a);
      instance(rig,unit,i%3===0?0x444ea6:0x162b5e,x*9.8,.5,z*9.8,.68,4.9,.32,false,0,-a);
      for(let row=0;row<5;row++){
        const r=8.8+.54*row,y=row*.79+.61;
        instance(rig,unit,i%2?0x224583:0x161f55,x*r,y,z*r,.64,.5,.56,false,0,-a);
        instance(rig,sphere,palette[(i+row*3)%8],x*r,y+.37,z*r,.186,.192,.179);
        instance(rig,unit,white,x*(r-.16),y+.406,z*(r-.16),.19,.044,.04,true,0,-a);
      }
      instance(rig,unit,i%2?lemon:0x39e8ff,x*8.2,.16,z*8.2,.41,.124,.14,true,0,-a);
      instance(rig,unit,i%2?aqua:0xf585ff,x*9.6,5.44,z*9.6,.51,.35,.28,true,0,-a);
    }
    circle(rig,steel,9.7,5.15);
    circle(rig,lemon,9.81,5.86);
    for(let i=0;i<5;i++){
      const light=mesh(rig,point,white,(i-2)*3.2,2.8,-3,1.34,7,1.34);
      const mat=new T.MeshBasicMaterial({color:i%2?0xffbb66:0x82b8ff,transparent:true,opacity:.095,depthWrite:false,blending:T.AdditiveBlending});
      materialCache.set('cone'+i,mat);light.material=mat;
      cones.push(light);
    }
  }
  const shard=new T.OctahedronGeometry(.1);
  resources.add(shard);
  const confetti=new T.InstancedMesh(shard,basic(0xffffff,true),56);
  for(let i=0;i<56;i++)confetti.setColorAt(i,new T.Color(palette[i%8]));
  scene.add(confetti);confetti.frustumCulled=false;draws.add(confetti);
  complete();
  function draw(s,{width,height},time,t){
    if(surface.width!==width||surface.height!==height){
      renderer.setSize(width,height,false);
      camera.aspect=width/height;
      camera.fov=2*Math.atan(Math.max(.29,.57/camera.aspect))*180/Math.PI;
      camera.updateProjectionMatrix();
    }
    const hit=s.signal,win=hit?.ok,motion=hit?Math.sin(Math.PI*t):0;
    const drop=hit&&!win&&t>.18?Math.min(1,(t-.18)*1.46):0;
    const ease=t*t*(3-2*t);
    const laneIndex=hit?(hit.before-.5)*(1-ease)+(hit.side-.5)*ease:s.side-.5;
    const onTrack=rush&&s.mode!=='lobby';
    const bob=Math.sin(3.6*time);
    const pace=s.fever?1.6:1;
    const tint=palette[s.seat%8];
    shell.material=chest.material=basic(tint,false);
    const glow=hit?win?lemon:red:s.fever?lemon:aqua;
    flash.color.set(glow);
    flash.intensity=6+motion*13;
    orb.material=mouth.material=basic(glow,true);
    for(let i=0;i<2;i++){
      const q=i?1:-1;
      eyes[i].scale.y=hit&&!win?.035:Math.sin(time*1.93)>.979?.019:.161;
      hands[i].rotation.z=q*(.33+.17*Math.sin(time*3)+motion*(win?2.29:1.31));
      hands[i].rotation.x=(rush?-.47:-.08)+q*.14*Math.sin(3*time);
      feet[i].rotation.x=q*((rush?.22:.06)+motion*.37);
    }
    figure.rotation.y=.16*Math.sin(time*.91)+(onTrack?laneIndex*.34:0);
    figure.rotation.z=motion*(win?.16:-.25)+(onTrack?-laneIndex*.17:0);
    figure.position.x=onTrack?laneIndex*3.9:0;
    figure.position.y=rush?.53+.09*bob+motion*.58:.025+(win?motion*.78:0)-drop*drop*4.6;
    body.scale.y=1+.027*bob;
    head.rotation.z=.083*Math.sin(time*2.9);
    antenna.rotation.z=.22*Math.sin(time*3.3);
    if(rush){
      lanes.forEach((l,i)=>{l.position.z=((time*7*pace+(12-i)*4)%48)-41;});
      rig.rotation.z=laneIndex*.055;
    }else{
      cones.forEach((c,i)=>c.rotation.z=.45*Math.sin(time*.93+i));
      planks[0].position.y=-drop*drop*5;
      for(let i=1;i<planks.length;i++){
        const panel=planks[i],active=s.filled.includes(i-1);
        panel.position.y=active?.2:0;
        panel.userData.light.material=basic(active?0x2dffb4:i%2?0x23c7ec:0x927ae8,false);
      }
    }
    confetti.visible=!!(win&&t<1);
    if(confetti.visible){
      for(let i=0;i<56;i++){
        const a=i*2.3999,r=t*(1+i%5);
        at.position.set(figure.position.x+Math.sin(a)*r,1.6+(4+i%7)*t-8*t*t,Math.cos(a)*r);
        at.rotation.set(i+t*9,i-t*8,t*i);at.scale.setScalar(1.4-t);
        at.updateMatrix();confetti.setMatrixAt(i,at.matrix);
      }
      confetti.instanceMatrix.needsUpdate=true;
    }
    camera.position.set(Math.sin(time*.58)*.58,rush?2.62:3.73,7.4-motion*.5);
    camera.lookAt(figure.position.x*.43,(rush?1.71:1.1)+(s.mode==='lobby'?.31:0),0);
    renderer.render(scene,camera);
  }
  return {surface,draw,dispose(){
    for(const obj of draws)obj.dispose();
    for(const geo of resources)geo.dispose();
    for(const mat of materialCache.values())mat.dispose();
    renderer.dispose();surface.remove();renderer.forceContextLoss();
  }};
}
