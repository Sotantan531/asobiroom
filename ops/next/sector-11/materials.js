import {texture} from './art.js';
import {meshTools,disposeModel} from '../../../asobi-mesh.js';

const tau=Math.PI*2;
const dice=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function cracks(c,x,y,rnd) {
  for(let arm=0;arm<3;arm++){
    let p=x,q=y;
    for(let i=0;i<9;i++){
      const nx=p+(rnd()-.51)*18,ny=q+(arm-1)*rnd()*14;
      c.beginPath();c.moveTo(p,q);c.lineTo(nx,ny);
      c.strokeStyle='#1e192435';c.lineWidth=1.5-i*.13;c.stroke();
      p=nx;q=ny;
    }
  }
}
function wallpaper(c,n,rnd) {
  c.fillStyle='#36323d';c.fillRect(0,0,n,n);
  for(let j=0;j<9;j++)for(let i=-1;i<4;i++){
    const x=(i+(j%2)*.5)*n/4,y=j*n/8;
    const tint=Math.floor(rnd()*16);
    const brick=c.createLinearGradient(x,y,x+11,y+64);
    brick.addColorStop(0,'#847777');brick.addColorStop(.09,'#696371');
    brick.addColorStop(.93,'#4d4755');brick.addColorStop(1,'#393341');
    c.fillStyle=brick;c.fillRect(x+1,y+1,n/4-2,n/8-2);
    c.fillStyle='rgba(40,32,36,'+(tint*.015)+')';
    c.fillRect(x+1,y+1,n/4-2,n/8-2);
    if(rnd()<.22)cracks(c,x+32+rnd()*72,y+41,rnd);
    for(let k=0;k<6;k++){
      c.fillStyle='#1a182538';
      c.fillRect(x+rnd()*119,y+(k%2)*60,rnd()*7,rnd()*4);
    }
  }
  for(let i=0;i<28;i++){
    const x=rnd()*n,y=rnd()*n;
    const moss=c.createRadialGradient(x,y,3,x,y,68);
    moss.addColorStop(0,i%2?'#24211b4b':'#ada69036');moss.addColorStop(1,'#452f1e00');
    c.fillStyle=moss;c.fillRect(x-68,y-68,136,136);
  }
}
function boards(c,n,rnd) {
  c.fillStyle='#693f30';c.fillRect(0,0,n,n);
  for(let j=0;j<8;j++){
    const x=j*64;
    const g=c.createLinearGradient(x,0,x+64,0);
    for(const [v,color] of [[0,'#21191f'],[.043,'#81523b'],[.091,'#473229'],[.17,'#593b2f'],
      [.92,'#4e3128'],[.97,'#2e2121'],[1,'#20151b']])g.addColorStop(v,color);
    c.fillStyle=g;c.fillRect(x,0,64,n);
    for(let i=0;i<26;i++){
      const a=x+7+rnd()*50;
      c.strokeStyle=i%3?'#1e151d2f':'#d9985a38';c.lineWidth=.7+rnd();
      c.beginPath();c.moveTo(a,0);
      c.bezierCurveTo(a+rnd()*10-5,136,a+rnd()*17-9,423,a,n);
      c.stroke();
    }
  }
}
function sol(c,n,rnd){
  for(let i=0;i<6;i++)for(let j=0;j<6;j++){
    const a=n/6,x=i*a,y=j*a;
    const g=c.createLinearGradient(x,y,x+a,y+a);
    g.addColorStop(0,'#82756e');g.addColorStop(.34,(i+j)%2?'#66606a':'#494653');
    g.addColorStop(.84,(i+j)%2?'#5e565c':'#4c4753');g.addColorStop(1,'#3e3541');
    c.fillStyle=g;c.fillRect(x,y,a+.5,a+.5);
    c.strokeStyle='#261e2785';c.lineWidth=1.8;c.strokeRect(x,y,a,a);
    c.strokeStyle='#d3b39151';c.lineWidth=.9;c.strokeRect(x+4,y+4,a-8,a-8);
    if(i&&j&&rnd()<.09)cracks(c,x+12,y+2,rnd);
  }
}
function tapestry(c,n) {
  c.fillStyle='#792e44';c.fillRect(0,0,n,n);
  c.save();c.translate(n*.5,n*.5);
  for(let i=0;i<12;i++){
    c.rotate(tau/12);
    c.strokeStyle='#9f6857';c.lineWidth=3;
    c.beginPath();c.moveTo(0,-36);c.bezierCurveTo(50,-92,61,-145,0,-213);
    c.bezierCurveTo(-54,-146,-62,-113,0,-36);c.fillStyle=i%2?'#592338':'#72253e';c.fill();c.stroke();
    c.beginPath();c.moveTo(0,-63);c.lineTo(0,-147);c.stroke();
    c.beginPath();c.arc(0,-164,14,0,tau);c.fillStyle='#c59b72';c.fill();
  }
  c.restore();
  c.strokeStyle='#a37356';c.lineWidth=2.3;
  for(let i=0;i<2;i++){
    c.beginPath();c.arc(n/2,n/2,227+i*8,0,tau);c.stroke();
  }
  for(let x=0;x<=n;x+=n/2)for(let y=0;y<=n;y+=n/2){
    if(x===n/2&&y===n/2)continue;
    c.beginPath();c.arc(x,y,13,0,tau);c.fillStyle='#cd986c';c.fill();
  }
}
function limestone(c,n,rnd){
  c.fillStyle='#897f7a';c.fillRect(0,0,n,n);
  for(let i=0;i<53;i++){
    c.beginPath();
    const x=rnd()*n;
    c.moveTo(x,-20);
    c.bezierCurveTo(x+73,118,x-161,314,x,n+21);
    c.strokeStyle=i%2?'#897c6d51':'#3735452a';
    c.lineWidth=1+rnd()*4;c.stroke();
  }
}
function weave(T,draw,seed) {
  const map=texture(T,512,512,(c,w)=>{
    const rnd=dice(seed);
    draw(c,w,rnd);
    const pixels=c.getImageData(0,0,w,w);
    for(let i=0;i<pixels.data.length;i+=4){
      const v=(rnd()+rnd()-1)*19;
      for(let k=0;k<3;k++)pixels.data[i+k]+=v;
    }
    c.putImageData(pixels,0,0);
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=2;
  return map;
}

// One small irradiance/occlusion lookup shared across the static batches.
// Contact under a pew or next to a wall is baked once in plan coordinates.
// Green is the contribution of distant lanterns. Six physical point lights
// remain active near the eye for highlights, plus the optional torch shadow.
function floorLight(api) {
  const {T,map,lightPoints}=api;
  const w=map.grid[0].length*6,h=map.grid.length*6,n=w*h;
  const pixels=new Uint8Array(n*4);
  const dark=new Float32Array(n),warm=new Float32Array(n);
  function shadow(x,z,width,depth,spread,depthScale){
    const dx=width*3+.28,dz=depth*3+.28;
    x*=6;z*=6;
    const r=spread*6;
    const endX=Math.min(w,Math.ceil(x+dx+r)),endZ=Math.min(h,Math.ceil(z+dz+r));
    for(let j=Math.max(0,Math.floor(z-dz-r));j<endZ;j++)for(let i=Math.max(0,Math.floor(x-dx-r));i<endX;i++){
      const u=Math.max(0,Math.abs(x-i-.5)-dx),v=Math.max(0,Math.abs(z-j-.5)-dz);
      const f=Math.max(0,1-(u*u+v*v)/(r*r));
      dark[i+j*w]=Math.max(dark[i+j*w],depthScale*f*f);
    }
  }
  for(const wall of map.walls)shadow(wall.x,wall.z,wall.w,wall.d,1.56,.54);
  for(const item of map.colliders)shadow(item.x,item.z,item.w,item.d,.72,.69);
  for(const lamp of lightPoints){
    const x=6*lamp.x,z=6*lamp.z,r=32;
    const endX=Math.min(w,Math.ceil(x+r)),endZ=Math.min(h,Math.ceil(z+r));
    for(let j=Math.max(0,Math.floor(z-r));j<endZ;j++)for(let i=Math.max(0,Math.floor(x-r));i<endX;i++){
      const u=x-i-.5,v=z-j-.5;
      const f=Math.max(0,1-(u*u+v*v)/(r*r));
      warm[i+j*w]+=.92*f*f*f;
    }
  }
  for(let i=0;i<n;i++){
    pixels[4*i]=255*(1-dark[i]);
    pixels[4*i+1]=Math.min(255,warm[i]*228);
    pixels[4*i+3]=255;
  }
  const map2D=new T.DataTexture(pixels,w,h);
  map2D.magFilter=map2D.minFilter=T.LinearFilter;
  map2D.needsUpdate=true;
  return map2D;
}
function projected(T,tile,irradiance,scale,tint,torch){
  const surface=torch ? new T.MeshBasicMaterial({map:tile,color:tint}) :
    new T.MeshPhongMaterial({map:tile,color:tint,specular:0x25212a,shininess:18});
  const pitch=new T.Vector2(1/(irradiance.image.width/6),1/(irradiance.image.height/6));
  surface.customProgramCacheKey=()=>torch?'xi-baked':'xi-plate';
  surface.onBeforeCompile=program=>{
    program.uniforms.xiScale={value:1/scale};
    program.uniforms.xiLamp={value:irradiance};
    program.uniforms.xiStep={value:pitch};
    const lightVaryings=torch?'varying vec3 xiView,xiNormal,xiBase;':'';
    if(torch)program.uniforms.xiTorch=torch;
    program.vertexShader=lightVaryings+'uniform float xiScale; uniform vec2 xiStep; varying vec3 xiPlan;\n'+
      program.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec3 xiPosition=(modelMatrix*instanceMatrix*vec4(transformed,1.0)).xyz;
        vec3 xiFace=abs(normalize(mat3(instanceMatrix)*normal));
        vec2 xiPanel=xiFace.y>0.71?xiPosition.xz:(xiFace.z>0.71?xiPosition.xy:xiPosition.zy);
        vMapUv=xiPanel*xiScale;
        xiPlan=vec3(xiPosition.xz*xiStep,xiPosition.y);
        ${torch?`
          vec3 axis=normalize(mat3(instanceMatrix)*normal);
          xiBase=vec3(.315,.315,.42)+axis.y*vec3(.097,.076,.078)
             +vec3(.095,.077,.052)*max(0.0,dot(axis,vec3(.523,.769,.331)));
          xiView=mvPosition.xyz; xiNormal=normalMatrix*axis;
        `:''}
      `);
    program.fragmentShader=lightVaryings+'uniform float xiTorch;uniform sampler2D xiLamp; varying vec3 xiPlan;\n'+
      program.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 xiGlow=texture2D(xiLamp,xiPlan.xy).rg;
        float xiNear=1.0-smoothstep(0.0,1.15,xiPlan.z);
        float xiShade=mix(1.0,xiGlow.x,0.28+0.72*xiNear);
        ${torch?`
          float altitude=abs(xiPlan.z-2.67);
          float wall=xiGlow.y*(.21+1.44/(1.+altitude*altitude*.52));
          vec3 facing=normalize(-xiView);
          float beam=smoothstep(.844,.989,facing.z)*max(dot(xiNormal,facing),.0);
          float range2=dot(xiView,xiView);
          float falloff=beam*xiTorch/(1.48+sqrt(range2)*sqrt(sqrt(range2)));
          outgoingLight=diffuseColor.rgb*(xiBase+vec3(1.,.56,.28)*wall+vec3(1.,.745,.41)*falloff);
        `:''}
        outgoingLight+=diffuseColor.rgb * xiGlow.y * vec3(0.46,0.255,0.106);
        outgoingLight*=xiShade*(0.75+0.25*xiGlow.y);
        #include <opaque_fragment>
      `);
  };
  return surface;
}
function fixtures(api){
  const {T,scene,map,lightPoints}=api;
  const root=new T.Group(),Batch=meshTools(T);
  const brass=new Batch();
  const ring=new T.CylinderGeometry(1,1,1,8);
  const nut=new T.CylinderGeometry(.73,1,1,8);
  const dark=0x413334,lip=0xa78551;
  const lanterns=[],canopies=[],rods=[];
  for(const {x,y,z} of lightPoints){
    if(y>=4)continue;
    const height=map.heightAt(x,z);
    if(height<y+.32)continue;
    lanterns.push([x,y,z,1,1,1]);
    canopies.push([x,height-.041,z,.18,.081,.18]);
    rods.push([x,y+(height-y)/2,z,.013,height-y,.013]);
  }
  brass.add(nut,dark,[0,.233,0],[0,Math.PI/8,0],[.204,.156,.204]);
  brass.add(ring,dark,[0,-.151,0],[0,0,0],[.111,.041,.111]);
  for(let j=0;j<4;j++){
    const a=tau*j/4;
    brass.box(lip,[.102*Math.cos(a),0,.102*Math.sin(a)],[.014,.305,.014]);
  }
  const shade=new T.MeshPhongMaterial({vertexColors:true,specular:0x4a2b16,shininess:19});
  const shaft=new T.MeshPhongMaterial({color:dark});
  const roof=new T.MeshPhongMaterial({color:lip});
  const m=new T.Matrix4();
  for(const [geometry,material,rows] of [[brass.geometry(),shade,lanterns],[ring,shaft,rods],[ring,roof,canopies]]){
    const batch=new T.InstancedMesh(geometry,material,rows.length);
    rows.forEach(([x,y,z,w,h,d],i)=>batch.setMatrixAt(i,m.makeScale(w,h,d).setPosition(x,y,z)));
    batch.computeBoundingSphere();api.cover?.collect(batch,rows);root.add(batch);
  }
  scene.add(root);
  return root;
}
export function finishes(api){
  const {T,renderer,scene,staticRoot,materials:M}=api;
  const paints=[wallpaper,sol,boards,tapestry,limestone].map((f,i)=>weave(T,f,1523+3*i));
  const surfaces=[
    [M.wall,0,2.94,0xbab3bf],[M.floor,1,2.67,0xb5aaa3],
    [M.carpet,3,1.48,0xbbaa95],[M.wood,2,1.96,0xd4c2b3],
    [M.stone,4,2.12,0xccc1b2],[M.ceiling,2,4.11,0x998c91],
    [M.outwall,0,2.17,0x98826e],[M.crypt,1,3.03,0x847c78],
    [M.paving,1,3.19,0xc2ae98],[M.chapelWood,2,1.32,0xac8f79],
    [M.chapelCloth,3,1.27,0x715959],
  ];
  for(const light of scene.children){
    if(light.isHemisphereLight){
      light.intensity=1.4;light.color.setHex(0xd7dbea);light.groundColor.setHex(0x7d747e);
    }else if(light.isPointLight)light.color.setHex(0xffcd95);
  }
  renderer.toneMappingExposure=1.32;
  const grid=floorLight(api),coated=[];
  // Floors and ceilings touch the walls continuously. The hidden faces
  // of the old box instances are unreachable from the walkable spaces.
  const floor=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2).translate(0,.5,0);
  const ceiling=new T.PlaneGeometry(1,1).rotateX(Math.PI/2).translate(0,-.5,0);
  const old=new Set(),choices=[];
  const torch={value:0};
  staticRoot.traverse(mesh=>{
    if(!mesh.isInstancedMesh||!mesh.material)return;
    const row=surfaces.find(o=>o[0]===mesh.material);
    if(!row)return;
    if(mesh.material===M.floor)mesh.geometry=floor;
    if(mesh.material===M.ceiling)mesh.geometry=ceiling;
    if(mesh.material.map)old.add(mesh.material.map);
    const live=projected(T,paints[row[1]],grid,row[2],row[3],null);
    const baked=projected(T,paints[row[1]],grid,row[2],row[3],torch);
    choices.push({mesh,live,baked,stone:row[0]===M.stone});coated.push(live,baked);
  });
  const lamps=fixtures(api);
  let cached=null;
  return {
    update(intensity){
      // The portable path bakes the stationary lanterns on walls. The
      // beam still responds to the current camera in both paths.
      torch.value=intensity/Math.PI;
      const mode=api.prefs.quality;
      if(mode===cached)return;
      cached=mode;
      const useBake=mode==='auto'||mode==='low';
      for(const {mesh,live,baked,stone} of choices)mesh.material=useBake&&!stone?baked:live;
    },
    dispose(){
      scene.remove(lamps);disposeModel(lamps);
      for(const item of [...paints,grid,floor,ceiling,...coated,...old])item.dispose();
    }
  };
}
