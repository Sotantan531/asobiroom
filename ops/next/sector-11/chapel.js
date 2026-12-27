import {meshTools,disposeModel} from '../../../asobi-mesh.js';
import {texture,contact,spill} from './art.js';
import {finishes} from './materials.js';

const pi=Math.PI,iron=0x463432,gilt=0xb58b53,stone=0xa1907c,dust=0x746760;
function carved(T,templates){
  // Every expression and gesture owns its geometry once. Work in model
  // coordinates so the gilding and damp streaks follow both poses.
  for(const group of [...templates.bodies,...templates.heads])group.traverse(part=>{
    if(!part.isMesh)return;
    const g=part.geometry,p=g.attributes.position;
    const colors=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const chip=Math.cos(192*x-133*z)*Math.sin(165*y+39*z);
      const tide=.147*Math.sin(73*x+99*z+Math.sin(y*11));
      const wet=y<.56?Math.max(0,.52-1.1*y+tide):.05;
      const brow=Math.max(0,Math.sin(y*109+x*9)*.85-.58);
      const edge=.992+chip*.14+tide*.56;
      colors.set([edge-wet+.11*brow,edge-.71*wet-.247*brow,edge-.47*wet-.31*brow],3*i);
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    part.material.vertexColors=true;
  });
}
function rib(b,x,y,z,width,height,tint,radius=.102){
  for(const s of [-1,1]){
    const arc=[];
    for(let k=0;k<=12;k++){
      const t=k/12,a=t*pi*.455;
      arc.push([x+s*width*(1-t**1.65),y+height*(Math.sin(a)*.74+.26*t),z]);
    }
    b.tube(tint,arc,radius,7,19);
  }
}
function vault(T,root,lights,map) {
  const Batch=meshTools(T),arches=new Batch(),fixtures=new Batch();
  const wood=new T.MeshPhongMaterial({specular:0x31211c,shininess:19});
  const polished=new T.MeshPhongMaterial({specular:0x775840,shininess:31});
  const ring=new T.TorusGeometry(1,.049,6,40);
  const cylinder=new T.CylinderGeometry(1,1,1,12);
  for(const side of [-1,1])for(let i=0;i<53;i++){
    const z=3.7+(i*3.77)%16.6,y=1.71+(i*1.731)%4.99;
    if(map.free(39+12.1*side,z))continue;
    const outline=[];
    for(let j=0;j<13;j++){
      const a=j*2*pi/13,r=.053+(i%6)*.037+.055*Math.sin(21*i+17*j);
      outline.push([Math.cos(a)*r*1.67,Math.sin(a)*r]);
    }
    arches.plate(i%3?0x696063:0x736964,[39+side*11.912,y,z],outline,.011,0,[0,-side*pi/2,0]);
  }
  for(const z of [7,13,18.5]){
    rib(arches,39,3.86,z,10.17,4.37,dust,.214);
    rib(arches,39,3.74,z+.09,10.21,4.32,gilt,.045);
    rib(arches,39,3.74,z-.09,10.21,4.32,gilt,.045);
    for(const x of [28.8,49.2]){
      for(let i=0;i<3;i++){
        const r=.692-i*.075;
        arches.add(cylinder,i===1?gilt:dust,[x,3.64-.15*i,z],[0,0,0],[r,.126,r]);
        arches.add(cylinder,i===1?gilt:dust,[x,.58-.153*i,z],[0,0,0],[r,.129,r]);
      }
      for(let i=0;i<8;i++){
        const a=i*pi/4;
        arches.add(cylinder,stone,[x+.41*Math.cos(a),2.04,z+.41*Math.sin(a)],[0,0,0],[.067,2.771,.067]);
      }
    }
  }
  for(const x of [31,35,39,43,47]){
    rib(arches,x,5.65,2.152,1.031,1.24,iron,.094);
    rib(arches,x,5.65,2.227,1.084,1.31,gilt,.029);
    for(const s of [-1,1])
      arches.add(cylinder,iron,[x+s*1.037,4.23,2.161],[0,0,0],[.084,2.966,.084]);
    arches.box(dust,[x,2.751,2.25],[2.44,.159,.276]);
    arches.add(ring,gilt,[x,4.869,2.149],[0,0,0],[.84,.84,.54]);
  }
  const glow=new Batch();
  for(const z of [8.7,14.3]){
    const y=z===8.7?4.39:4.77;
    fixtures.add(ring,iron,[39,y,z],[pi*.5,0,0],[1,1,1]);
    fixtures.add(ring,gilt,[39,y+.109,z],[pi*.5,0,0],[.988,.988,.53]);
    fixtures.add(cylinder,iron,[39,6.44,z],[0,0,0],[.025,3.89,.025]);
    for(let k=0;k<10;k++){
      const a=.2*pi*k;
      const x=39+Math.cos(a),d=z+Math.sin(a);
      if(k%2===0)fixtures.tube(gilt,[[x,y,d],[(39+x)/2,y+.65,(d+z)/2],[39,y+1.51,z]],.014,6,8);
      fixtures.add(cylinder,gilt,[x,y+.04,d],[0,0,0],[.098,.059,.098]);
      fixtures.add(cylinder,stone,[x,y+.166,d],[0,0,0],[.03,.213,.03]);
      glow.add(cylinder,0xffe7a6,[x,y+.309,d],[0,0,0],[.019,.059,.019]);
    }
    lights.push({x:39,y:y+.24,z});
  }
  for(const s of [-1,1])for(let i=0;i<3;i++) {
    const x=39+s*(1.211+.368*i),y=1.33+.126*i;
    fixtures.lathe(gilt,[x,.952,5.76],[[.11,0],[.112,.056],[.038,.089],[.026,.291],[.082,.325],[.11,.361]],16);
    fixtures.add(cylinder,0xead9b8,[x,1.402+i*.063,5.76],[0,0,0],[.053,.25+.126*i,.053]);
    glow.add(cylinder,0xffedbb,[x,y+.206,5.76],[0,0,0],[.024,.084,.024]);
  }
  fixtures.mesh(root,polished);
  glow.mesh(root,new T.MeshBasicMaterial({toneMapped:false}));
  arches.mesh(root,wood);
  const light=texture(T,256,256,spill);
  const pools=new T.MeshBasicMaterial({map:light,transparent:true,depthWrite:false,opacity:.31,blending:T.AdditiveBlending});
  for(const [x,z] of [[39,11],[39,18],[34.6,5.6],[43.4,5.6]]){
    const cast=new T.Mesh(new T.PlaneGeometry(4.32,5.94),pools);
    cast.rotation.set(-pi/2,0,.27);
    cast.position.set(x,.041,z);root.add(cast);
  }
}
function stairs(T,root){
  const Batch=meshTools(T),rails=new Batch();
  for(const s of [-1,1]){
    for(const offset of [-1.52,1.52]){
      const x=39+s*6.2+offset;
      const line=[];
      for(let i=0;i<10;i++)line.push([x,(i+1)*.24+1.03,69.5-.4*i]);
      rails.tube(gilt,line,.058,8,16);
      for(let i=0;i<10;i+=3)
        rails.lathe(iron,[x,(i+1)*.24,69.5-i*.4],[[.123,0],[.144,.033],[.093,.084],[.071,.329],
          [.11,.48],[.054,.597],[.063,.869],[.12,.908],[.106,.98]],13);
    }
  }
  rib(rails,39,4.61,79.551,2.51,1.64,gilt);
  for(const s of [-1,1]){
    const x=39+2.342*s;
    rails.box(iron,[x,2.307,79.592],[.314,4.594,.31]);
    rails.box(gilt,[x,2.278,79.414],[.06,4.511,.031]);
    for(let j=0;j<6;j++){
      rails.add(new T.TorusGeometry(.161,.016,6,18),gilt,[39+s*1.187,1.138+j*.575,79.695],[0,0,0],[1,1,1]);
    }
  }
  rails.mesh(root,new T.MeshPhongMaterial({specular:0x604731,shininess:15}));
}
export function chapel(api) {
  const {T,scene,templates,lightPoints}=api;
  if(T.offline)return {update(){},dispose(){}};
  carved(T,templates);
  const high=new T.Group(),entry=new T.Group();
  scene.add(high,entry);vault(T,high,lightPoints,api.map);stairs(T,entry);
  const rooms=finishes(api);
  const image=texture(T,128,128,contact);
  const shader=new T.MeshBasicMaterial({map:image,transparent:true,depthWrite:false});
  const feet=[];
  for(let i=0;i<7;i++){
    const patch=new T.Mesh(new T.PlaneGeometry(2.11,1.47),shader);
    patch.rotation.x=-pi*.5;patch.visible=false;scene.add(patch);feet.push(patch);
  }
  const lamp=new T.SpotLight(0xffdba3,0,17,.56,.73,1.42);
  lamp.shadow.mapSize.set(512,512);
  lamp.shadow.bias=-.00042;lamp.shadow.normalBias=.023;
  lamp.shadow.camera.near=.071;lamp.shadow.camera.far=16;
  scene.add(lamp,lamp.target);
  api.staticRoot.traverse(n=>{if(n.isMesh)n.receiveShadow=true;});
  const direction=new T.Vector3();
  let cast=false;
  function update(run) {
    const cam=api.camera,p=cam.position;
    high.visible=p.z<39;entry.visible=p.z>39;
    const want=!!run&&['high','ultra'].includes(api.prefs.quality);
    if(cast!==want){
      api.renderer.shadowMap.enabled=lamp.castShadow=cast=want;
      api.renderer.shadowMap.type=T.PCFSoftShadowMap;
    }
    const blink=!api.prefs.soft&&run&&run.alarm>api.time ? .73+.27*Math.sin(api.time*31) : 1;
    lamp.intensity=run?31*blink:0;
    rooms.update(lamp.intensity);
    lamp.position.copy(p);
    lamp.target.position.copy(p).add(cam.getWorldDirection(direction));
    for(const t of api.traps){
      if(t.group)t.group.visible=Math.hypot(t.x-p.x,t.z-p.z)<32&&
        !api.cover?.hidden(t.x,t.z,Math.max(t.w,t.d)*.5,t.kind==='grate'?4.1:1);
    }
    for(let i=0;i<7;i++){
      const e=api.enemies[i],s=feet[i];
      if(i===0&&api.state==='menu'){
        s.visible=true;
        s.position.copy(api.titleStatue.position);s.position.y=.059;
        s.rotation.z=.24;
        continue;
      }
      if(e)e.model.visible=!api.cover?.hidden(e.x,e.z,1.08,2.3);
      s.visible=!!e?.model.visible&&api.state==='play'&&Math.hypot(e.x-p.x,e.z-p.z)<24;
      if(!s.visible)continue;
      s.position.set(e.x,.063,e.z);
      s.rotation.z=e.face;
      if(e.casts!==want){
        e.casts=want;
        e.model.traverse(n=>{if(n.isMesh)n.castShadow=n.receiveShadow=want;});
      }
    }
  }
  return {update,dispose(){
    rooms.dispose();
    for(const root of [high,entry,...feet]){
      scene.remove(root);
      if(root===high||root===entry)disposeModel(root);else root.geometry.dispose();
    }
    shader.dispose();image.dispose();
    lamp.shadow.dispose();scene.remove(lamp,lamp.target);
  }};
}
