import { software } from './software.js';
import * as T from '../billiards/vendor/three.module.min.js';

// Coordinates in metres. The roof of the host building is street level +72 m.
// Both cameras look into the same city. None of the scenery is screen-space.
const step = (a,b,x) => T.MathUtils.smoothstep(x,a,b);
const clamp = T.MathUtils.clamp;
const V = (...p) => new T.Vector3(...p);
const rgb = hex => new T.Color().setHex(hex,T.LinearSRGBColorSpace);
const TAU = Math.PI * 2;
const u = value => ({value});
function rng(seed) {
  return () => (seed = Math.imul(1664525,seed) + 1013904223 >>> 0) / 4294967296;
}
function group(parent) {
  const g = new T.Group();
  parent.add(g);
  return g;
}
function mesh(parent,g,m,x=0,y=0,z=0) {
  const o = new T.Mesh(g,m);
  parent.add(o);
  o.position.set(x,y,z);
  return o;
}
function texture(w,h,draw) {
  const c = document.createElement('canvas');
  c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const t = new T.CanvasTexture(c);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  return t;
}
function batch(parent,geo,mat) {
  const items = [];
  return {
    put(x,y,z,w,h,d,color=0xffffff,roll=0,yaw=0,pitch=0) {
      const q = new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll));
      items.push([new T.Matrix4().compose(V(x,y,z),q,V(w,h,d)),color]);
    },
    build() {
      const o = new T.InstancedMesh(geo,mat,items.length);
      items.forEach(([m,c],i) => {o.setMatrixAt(i,m);o.setColorAt(i,rgb(c));});
      parent.add(o);
      return o;
    }
  };
}

// The sky follows the camera. Streets, towers, ridges and service decks remain
// fixed in world space to give the cabin motion real parallax.
function sky(scene,clock) {
  const rand=rng(2083),identity=new T.Quaternion();
  const stars=texture(2048,1024,(c,w,h)=>{
    for(let i=0;i<2700;i++) {
      const x=rand()*w,y=rand()*h,r=rand()**6*.88+.17;
      c.fillStyle='rgba(209,233,255,'+(.18+rand()*.74)+')';
      c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
      if(r>1.015) {
        c.fillStyle='#a3dcff44';
        c.fillRect(x-4,y-.18,8,.36);c.fillRect(x-.18,y-4,.36,8);
      }
    }
  });
  const noise=texture(256,256,(c,w,h)=>{
    const data=c.createImageData(w,h);
    for(let i=0;i<data.data.length;i+=4){data.data[i]=rand()*255;data.data[i+3]=255;}
    c.putImageData(data,0,0);
  });
  const uniform={time:clock,noiseTex:u(noise),stars:u(stars),moon:u(V())};
  const o=mesh(scene,new T.SphereGeometry(1260,36,20),new T.ShaderMaterial({
    uniforms:uniform, side:T.BackSide, depthWrite:false,
    vertexShader:`varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec3 ray;
      uniform vec3 moon;
      uniform sampler2D stars,noiseTex;
      uniform float time;
      float noise(vec2 p){return texture2D(noiseTex,p).r;}
      void main(){
        vec3 d=normalize(ray);
        vec2 uv=vec2(atan(d.x,-d.z),asin(d.y));
        float h=max(d.y,0.);
        vec3 sky=mix(vec3(.22,.32,.69),vec3(.055,.098,.31),smoothstep(-.1,.36,d.y));
        sky=mix(sky,vec3(.015,.023,.106),smoothstep(.24,.84,h));
        sky+=vec3(.47,.058,.20)*exp(-abs(d.y-.045)*8.)*(.6+d.x*.42);
        sky+=texture2D(stars,uv*vec2(.47,1.)).aaa*smoothstep(.01,.4,h);
        float m=length(d-moon);
        sky+=vec3(.21,.47,.7)*(.72*exp(-m*6.)+.75*exp(-m*26.));
        vec2 n=uv*vec2(.054,.26)+vec2(time*.00048,.1);
        float cloud=noise(n)*.55+noise(n*2.2)*.27+noise(n*4.9)*.12+noise(n*10.4)*.06;
        float craters=noise(uv*.45)*.4+noise(uv*.91)*.36+noise(uv*1.93)*.24;
        sky=mix(sky,vec3(.98,1.12,1.22)-.25*craters,1.-smoothstep(.034,.035,m));
        sky=mix(sky,vec3(.31,.43,.78)+.49*exp(-m*6.),smoothstep(.56,.86,cloud)*.52);
        gl_FragColor=vec4(sky,1.);
      }`
  }));
  o.renderOrder=100;
  // Layered, jagged ridges beyond the business district
  for (let j=0;j<3;j++) {
    const points=[];
    for(let i=-120;i<=120;i++) {
      const x=i/88,y=.06+.026*Math.sin(x*20+j)+.011*Math.sin(x*87)+rand()*.012-.035*j;
      const z=880-j*85;
      points.push(Math.sin(x)*z,y*z,-Math.cos(x)*z,Math.sin(x)*z,-200,-Math.cos(x)*z);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    const indices=[];
    for(let i=0;i<480;i+=2)indices.push(i,i+1,i+2,i+1,i+3,i+2);
    g.setIndex(indices);
    mesh(scene,g,new T.MeshBasicMaterial({color:[0x5f68b5,0x475698,0x344680][j]})).renderOrder=24-j;
  }
  return (camera,title,aspect) => {
    o.position.copy(camera.position);
    uniform.moon.value.set(title?Math.min(.48,aspect*.385):Math.min(.205,aspect*.2),title?.325:.255,-1)
      .applyQuaternion(title?camera.quaternion:identity).normalize();
  };
}

function city(scene,clock,box) {
  const rand=rng(479);
  // Pre-bake lit interior variations. The atlas has mullions, blinds and the
  // occasional row of meeting rooms lit in a different colour.
  const windows=texture(1024,1024,(c,w,h)=>{
    c.fillStyle='#080f24';c.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=16){
      const fill=rand()*.54+.16;
      for(let x=0;x<w;x+=16){
        const lit=rand()<fill;
        c.fillStyle=lit?['#ffe691','#b3ecff','#addeff','#58cfff','#ffe5c2','#9da4ed'][Math.floor(rand()*6)]:'#193365';
        c.globalAlpha=lit?.32+rand()*.68:.25+rand()*.52;
        c.fillRect(x+1,y+3,14,10);
        c.globalAlpha*=.56;c.fillRect(x+1,y+2,14,3);
        c.fillStyle='#071124';c.fillRect(x+6,y+4,1,10);
        for(let j=0;j<3;j++)c.fillRect(x+2+rand()*7,y+10,1+rand()*5,3);
      }
    }
  });
  const envelope=new T.ShaderMaterial({
    uniforms:{windows:u(windows)},
    vertexShader:`varying vec3 world,accent,n;
      varying vec2 coord,local;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        vec3 size=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
        local=uv;
        coord=uv*vec2(abs(normal.x)>.5?size.z:size.x,size.y);
        coord.x+=floor(instanceMatrix[3].x);
        world=p.xyz;n=normal;accent=instanceColor;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`uniform sampler2D windows;
      varying vec3 world,accent,n; varying vec2 coord,local;
      void main(){
        float dist=distance(world,cameraPosition);
        vec3 light=texture2D(windows,coord/vec2(81.,125.)).rgb;
        float fac=.55+.4*n.z;
        vec3 base=fac*light*(.81+.39*accent);
        float inner=.5+.5*cos(world.x*.2+world.z*.46+.12*world.y);
        base+=.075*inner*vec3(.29,.72,1.);
        base+=accent*.18*pow(local.y,7.);
        float line=min(local.x,1.-local.x);
        float strip=1.-smoothstep(.001,.006,line);
        float rim=smoothstep(.977,.983,local.y)-smoothstep(.986,.992,local.y);
        base+=accent*(strip*.75+rim*(1.58+accent.r));
        base+=accent*(.35*exp(-abs(.984-local.y)*61.)+.16*exp(-line*43.));
        if(n.y>.5)base=vec3(.046,.07,.146)+accent*(.098+.72*strip);
        float fog=smoothstep(30.,700.,dist);
        gl_FragColor=vec4(mix(base,vec3(.24,.32,.59),fog*.94),1.);
      }`
  });
  const blocks=batch(scene,box,envelope);
  const points=[],cPalette=[0x209efa,0xff6258,0xffcf7b,0x4feaff,0x9874ff,0x1679aa];
  function highrise(x,z,w,h,d,color) {
    const y=-72+h;
    blocks.put(x,y-h*.5,z,w,h,d,color);
    if(h>50){
      blocks.put(x,y+1.5,z,w*.68,3,d*.7,color);
      if(h>85){
        points.push(x,y+7,z);
        blocks.put(x,y+4,z,.24,6,.24,0x13182b);
      }
    }
  }
  for(let iz=-1;iz<19;iz++){
    for(let ix=-16;ix<=16;ix++){
      const x=ix*34+rand()*4,z=-iz*34-22;
      if(Math.abs(x)<40&&z>-70||z>0&&Math.abs(x)<85)continue;
      const near=iz<4&&Math.abs(ix)<5;
      const h=(near?23:13)+rand()**2*(near?82:132);
      highrise(x,z,11+rand()*14,h,10+rand()*15,cPalette[Math.floor(rand()*6)]);
    }
  }
  for(const dir of [-1,1]){
    highrise(dir*27,-37,14,dir<0?84:94,19,dir<0?0x376cff:0xb651fa);
    highrise(dir*36,-102,12,dir<0?143:136,19,dir<0?0x9f60ec:0x27aeff);
    highrise(dir*105,-128,22,dir<0?177:145,23,0x38b2ed);
    highrise(dir*61,-8,15,dir<0?98:107,14,0x115bda);
  }
  blocks.build().renderOrder=16;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const blink=new T.PointsMaterial({size:2.55,color:0xff4d68,transparent:true,sizeAttenuation:false});
  scene.add(new T.Points(g,blink));
  const road=mesh(scene,new T.PlaneGeometry(1400,1400),new T.ShaderMaterial({
    uniforms:{time:clock},
    vertexShader:`varying vec2 grid; void main(){grid=position.xy;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 grid; uniform float time;
      void main(){
        vec2 p=grid-vec2(17.,5.);
        vec2 lane=mod(p+vec2(17.),34.)-17.;
        bool vertical=abs(lane.x)<abs(lane.y);
        float l=vertical?lane.x:lane.y;
        float s=vertical?p.y:p.x;
        float glow=exp(-abs(l)*.62);
        vec3 c=vec3(.032,.053,.13)+vec3(.81,.4,.14)*glow;
        float car=mod(s+time*sign(l)*8.+floor(p.x/34.)*6.,9.);
        c+=(1.-smoothstep(.2,2.5,abs(abs(l)-.85)))*(1.-smoothstep(.55,2.4,abs(car-4.5)))*(l<0.?vec3(.68,.88,1.):vec3(1.,.21,.075));
        gl_FragColor=vec4(c,1.);
      }`
  }),0,-71.96,0);
  road.rotation.x=-Math.PI/2;road.renderOrder=19;
  return {envelope,update(t){blink.opacity=.58+.39*Math.sin(t*5);}};
}

// Fixed studio/strip-light environment, sampled on the reflected ray. Brush
// texture slightly broadens the longitudinal lobe on machined surfaces.
function metal(uniform,base,metallic=.78,roughness=.32) {
  return new T.ShaderMaterial({
    uniforms:{...uniform,tint:u(rgb(base)),metallic:u(metallic),rough:u(roughness)},
    vertexShader:`varying vec3 p,n,albedo;
      uniform vec3 tint;
      void main(){
        vec4 v=vec4(position,1.);
        vec3 norm=normal;
        albedo=tint;
        #ifdef USE_INSTANCING
          mat3 m=mat3(instanceMatrix);
          norm=m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
          v=instanceMatrix*v;
          albedo=instanceColor;
        #endif
        n=normalize(normalMatrix*norm);
        vec4 point=modelViewMatrix*v;
        p=point.xyz;
        gl_Position=projectionMatrix*point;
      }`,
    fragmentShader:`varying vec3 p,n,albedo;
      uniform vec3 theme;
      uniform float rough,metallic,rise,alarm;
      void main(){
        vec3 N=normalize(n),V=normalize(-p),r=reflect(-V,N);
        float f=pow(1.-max(dot(N,V),0.),5.);
        float brush=fract(sin(dot(floor(gl_FragCoord.xy*vec2(.11,1.)),vec2(17.,45.)))*1123.);
        float k=rough*(1.+.23*brush);
        float ceiling=pow(max(0.,r.y),4.);
        float line=abs(abs(r.x)-.73);
        float tube=1.-smoothstep(.015,.03+k*.14,line);
        float rim=pow(max(0.,1.-abs(r.y+.1)*.88),12.);
        vec3 reflected=vec3(.04,.09,.19)+ceiling*vec3(.35,.51,.69)
          +theme*(rim*.64+tube*.89)+vec3(.6,.89,1.)*pow(max(0.,-r.z),24.);
        float diffuse=.40+.28*N.y+.25*N.z;
        vec3 spec=mix(vec3(.16),albedo,metallic);
        vec3 c=albedo*diffuse*(1.-metallic*.5)+reflected*mix(spec,vec3(.94),f)*(1.-.53*k);
        float moving=1.-smoothstep(.0,.47,abs(p.y-rise));
        float wash=exp(-5.*abs(abs(p.x)-2.13))*smoothstep(-5.,-2.,p.z);
        c+=theme*(moving*.69+wash*.25)*(1.-f)*metallic;
        c*=.81+.19*brush;
        c*=1.-alarm*.33;
        c+=vec3(.36,.012,.0)*alarm*rim;
        gl_FragColor=vec4(c,1.);
      }`
  });
}

function flareKit(){
  const tex=texture(128,128,(c,w,h)=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [p,a] of [[0,1],[.05,.8],[.15,.42],[.42,.16],[1,0]])
      g.addColorStop(p,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,w,h);
  });
  const cache=new Map();
  return (parent,x,y,z,w,h,color)=>{
    if(!cache.has(color))cache.set(color,new T.SpriteMaterial({map:tex,color,blending:T.AdditiveBlending,depthWrite:false}));
    const s=new T.Sprite(cache.get(color));
    s.position.set(x,y,z);
    s.scale.set(w,h,1);
    parent.add(s);
    return s;
  };
}

function spire(scene,box,metalMat,flare,envelope) {
  const title=group(scene);
  const cast=batch(title,box,metalMat);
  const lights=batch(title,box,new T.MeshBasicMaterial());
  const cylinder=(r,base,h,color,top=r,lit=false)=>{
    const geom=new T.CylinderGeometry(top,r,h,8);
    const m=mesh(title,geom,lit?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.24,metalness:.64}),0,base+h*.5,0);
    m.rotation.y=Math.PI/8;
  };
  // A ring of eight independent buttresses framing ten glass observation decks.
  cylinder(7.15,-72,117,0x162047);
  cylinder(9,-72,69,0x182d5e);
  cylinder(9,-3,3,0x8296b1,7.9);
  cylinder(8.5,45,2,0x6376ac,7.4);
  cylinder(7.6,47,1,0x27bafe,7.6,true);
  cylinder(7.6,48,3.3,0x6f8199,4.2);
  cylinder(4,51.3,.5,0xa5f7ff,4,true);
  cylinder(3.8,51.8,2.1,0x3662b8,1.45);
  cylinder(.61,53.9,5.5,0x87dfff,.18,true);
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4,s=Math.sin(a),c=Math.cos(a);
    function beam(t,x,y,r,w,h,d,col,angle=0){
      t.put(s*r+c*x,y,c*r-s*x,w,h,d,col,angle,a);
    }
    for(let i=-8;i<=10;i++){
      const y=i*4.5;
      beam(cast,0,y,7,6,.6,1.37,0x405675);
      beam(lights,0,y+.25,7.72,5.86,.122,.16,i===10?0xffdb80:0x29c8ff);
      beam(lights,0,y-.15,7.72,5.86,.068,.16,0x2379ed);
      if(i===10)continue;
      for(let k=-3;k<=3;k++){
        beam(cast,k*.72,y+2.25,6.78,.096,3.96,.38,0x3c557d);
        beam(lights,k*.72+.29,y+2.25,6.79,.43,3.83,.07,[0x114898,0x17306b,0x243581,0x146cbf][(j*8+i+10+k)%4]);
      }
      for(const dir of [-1,1]){
        beam(cast,dir*1.17,y+2.25,7.27,.39,4.68,.38,0x7796b4,-dir*.56*(i%2?1:-1));
        beam(lights,dir*1.17,y+2.25,7.47,.08,4.68,.04,0x499cda,-dir*.56*(i%2?1:-1));
      }
    }
    for(const dir of [-1,1]){
      const x=2.89*dir;
      beam(cast,x,5,7.69,1.17,85,1.24,0x17284e);
      beam(cast,x,8,8.15,.85,82,.71,0x83a6c2);
      beam(lights,x,8,8.54,.27,82,.17,0xb0f8ff);
      beam(lights,x-dir*.44,8,8.54,.14,82,.07,0x1abfff);
      beam(cast,x,48,8.13,.43,6,.58,0x3c5678);
      beam(lights,x,50.5,8.15,.195,2,.24,0xacf9ff);
    }
  }
  const towers=batch(title,box,envelope);
  // Silhouetted neighbouring towers frame the central landmark.
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const x=side*[32,48,64,90,113][i],z=[-10,1,-42,-28,-92][i];
      const h=(side<0?[18,35,52,37,96]:[24,44,20,67,84])[i];
      const tone=[0x4194f3,0x9657f2,0x17cbf9,0xff688b,0x978afb][i];
      towers.put(x,h-52,z,13,104,13,tone);
      cast.put(x,h+1.5,z,9,3,9,0x35456a);
      lights.put(x,h-.37,z,13.08,.49,13.08,i%2?0x8952eb:0x36dbff);
      for(let j=0;j<12;j++){
        lights.put(x,h-j*4.95-2.81,z+6.56,12,.086,.05,j%4?0x163169:tone);
        lights.put(x-side*6.56,h-j*4.95-2.81,z,.05,.086,12,j%4?0x124182:tone);
      }
      for(const dir of [-1,1])lights.put(x+dir*6.53,h-30,z+6.55,.09,60,.09,i%2?0x42baff:0x8679ef);
      cast.put(x+1,h+5,z,.2,6,.2,0x9aa8bd);
      lights.put(x+1,h+8,z,.25,.32,.25,0xffaba1);
      flare(title,x+1,h+8,z,3,3,0xff3729);
      flare(title,x-side*4,h,z+6.8,25,6,tone);
      flare(title,x-side*5,h-31,z+7.2,19,42,i%2?0x5715bb:0x193cb2);
    }
  }
  cast.build();lights.build();towers.build();
  flare(title,0,59.34,.1,11,11,0x89dfff);
  flare(title,0,59.34,.1,31,.93,0x8bbaff);
  flare(title,0,47,9,33,7,0x139aff);
  for(const x of [-4.5,4.5]){
    flare(title,x,19,10,6,108,0x1286fc);
    flare(title,x,1,12,38,31,0x283bab);
  }
  flare(title,2,43,11,18,16,0x174ce6);
  return title;
}

// Deliberately limited reader for model.py's uncompressed GLB (one mesh,
// identity node, float3 positions & normals, unsigned-short indices).
async function cabin(parent,shared,light) {
  const file=await fetch(new URL('art/cabin.glb',import.meta.url));
  if(!file.ok)throw Error('Cabin '+file.status);
  const bytes=await file.arrayBuffer(),dv=new DataView(bytes);
  const length=dv.getUint32(12,true),offset=28+length;
  const data=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,length)));
  const attribute=(id,width=3)=>{
    const a=data.accessors[id],view=data.bufferViews[a.bufferView];
    if(a.componentType!==(width===3?5126:5123)||view.byteStride)throw Error('Cabin layout');
    const Type=width===3?Float32Array:Uint16Array;
    return new T.BufferAttribute(new Type(bytes,offset+(view.byteOffset||0)+(a.byteOffset||0),a.count*width),width);
  };
  const mats={
    gunmetal:metal(shared,0x1d2e45,.61,.48),
    steel:metal(shared,0xb4c8dc,.9,.23),
    rubber:metal(shared,0x081124,.04,.89),
    alloy:metal(shared,0x556886,.76,.39),
    brass:metal(shared,0xd49b60,.67,.28),
    silk:new T.MeshBasicMaterial({color:0xe8fbff}), light
  };
  const half=group(parent);
  half.renderOrder=-1;
  for(const part of data.meshes[0].primitives) {
    const geo=new T.BufferGeometry()
      .setAttribute('position',attribute(part.attributes.POSITION))
      .setAttribute('normal',attribute(part.attributes.NORMAL))
      .setIndex(attribute(part.indices,1));
    mesh(half,geo,mats[data.materials[part.material].name]);
  }
  const mirror=half.clone();
  mirror.scale.x=-1;
  parent.add(mirror);
}

// Cast concrete with formwork seams, anchor holes, runs of oxide and
// baked pools of light around the inspection lamps.
function serviceWall(){
  const rand=rng(5031);
  const slab=texture(1024,1024,(ctx,w,h)=>{
    const pixels=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=4*(y*w+x),grain=rand()*.55+rand()*.45;
      pixels.data[i]=43+48*grain;
      pixels.data[i+1]=53+48*grain;
      pixels.data[i+2]=68+50*grain;
      pixels.data[i+3]=255;
    }
    ctx.putImageData(pixels,0,0);
    for(let i=0;i<1850;i++){
      ctx.fillStyle='rgba(7,12,26,'+rand()*.18+')';
      ctx.fillRect(rand()*w,rand()*h,1+rand()*6,rand()*140);
    }
    for(let i=0;i<4;i++)for(let j=0;j<3;j++){
      const x=i*256,y=j*341;
      ctx.fillStyle='#070c1a';ctx.fillRect(x,y,1,341);ctx.fillRect(x,y+339,256,2);
      ctx.fillStyle='#bddeed84';ctx.fillRect(x+1,y,1,339);ctx.fillRect(x,y,256,2);
      for(let a of [19,237])for(let b of [17,320]){
        ctx.beginPath();ctx.arc(x+a,y+b,4,0,TAU);
        ctx.strokeStyle='#bddeed84';ctx.stroke();ctx.fillStyle='#101a2a';ctx.fill();
      }
      const gradient=ctx.createRadialGradient(x+128,y,0,x+128,y,238);
      gradient.addColorStop(0,'#51bbff8c');
      gradient.addColorStop(.5,'#1b64ae48');
      gradient.addColorStop(1,'#0c1a3a90');
      ctx.fillStyle=gradient;ctx.fillRect(x,y,256,338);
    }
  });
  slab.repeat.set(2,1);
  slab.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map:slab,roughness:.87});
}

// A small per-deck label avoids a ceiling on the endless floor number.
// Its canvas and GPU texture are both reused when the deck changes level.
function plate(){
  const t=texture(192,192,()=>{});
  t.colorSpace=T.SRGBColorSpace;
  const c=t.image.getContext('2d');
  return {map:t,update(index){
    c.fillStyle='#080f21';c.fillRect(0,0,192,192);
    c.fillStyle='#314968';c.fillRect(4,5,184,2);
    c.fillStyle='#bbd6eb';c.font='bold 19px sans-serif';c.textAlign='center';
    c.fillText('F  L  O  O  R',96,31);
    c.fillStyle='#eaffff';c.font='900 122px sans-serif';
    c.fillText(String(index).padStart(2,'0'),96,148,168);
    for(let j=0;j<16;j++){
      c.fillStyle='#648eac';
      c.fillRect(10+j*10.9,166,5,j%4?8:14);
    }
    t.needsUpdate=true;
  }};
}

// Only the decks close enough to enter the frustum are resident. Each recycled
// deck is snapped to a fixed WORLD elevation before it could become visible.
function shaft(parent,box,alloy,light,flare,chamber) {
  const deck=new T.Group(), signage=group(deck);
  deck.renderOrder=2;signage.renderOrder=1;
  signage.name='service-signs';
  const signs=batch(signage,box,alloy), borders=batch(signage,box,light);
  const stripes=batch(signage,box,new T.MeshBasicMaterial());
  const steel=batch(deck,box,alloy), lamps=batch(deck,box,light);
  const signal=batch(deck,box,new T.MeshBasicMaterial());
  const pipe=batch(deck,new T.CylinderGeometry(1,1,1,12),alloy);
  const wall=serviceWall();
  const lower=group(parent);
  lower.renderOrder=3;
  const turbine=[],motors=[];
  const duct=batch(lower,box,alloy);
  const ribs=batch(lower,box,light);
  const lens=batch(lower,box,new T.MeshBasicMaterial());
  const fanBlades=new T.Shape();
  fanBlades.moveTo(.26,.01);
  fanBlades.bezierCurveTo(.7,.02,1.13,.18,1.49,.35);
  fanBlades.lineTo(1.54,-.085);
  fanBlades.bezierCurveTo(1.13,-.33,.6,-.32,.22,-.19);
  fanBlades.closePath();
  const blade=new T.ExtrudeGeometry(fanBlades,{depth:.045,bevelSegments:1,bevelSize:.012,bevelThickness:.01,curveSegments:5});
  const hoop=new T.TorusGeometry(1.64,.12,7,36);
  const innerRing=new T.TorusGeometry(1.48,.032,6,36);
  const hub=new T.CylinderGeometry(.27,.39,.32,20);
  const support=new T.TorusGeometry(.294,.024,6,24);
  const rotorMat=metal(alloy.uniforms,0x51617b);
  const turbineGlow=new T.MeshBasicMaterial({color:0x68dfff});
  const gearMat=metal(alloy.uniforms,0x8993ac);
  mesh(lower,new T.BoxGeometry(21,11,.38),wall,0,3.3,-8.3).renderOrder=10;
  for(const s of [-1,1]){
    // The large bays and heavy machinery end at the start of 3F.
    mesh(lower,new T.BoxGeometry(.34,11,11),wall,s*6,3.3,-3.2).renderOrder=10;
    for(const y of [1.46,5.97]){
      const x=s*3.12;
      const drum=group(lower);
      drum.position.set(x,y,0);
      motors.push(drum);
      for(let j=0;j<4;j++){
        duct.put(s*(.73+j*.139),y,-7.66,.11,4.5,.15,j%2?0x577287:0xc69465);
        duct.put(s*(.73+j*.139),y+.95,-7.61,.135,.155,.19,0x18273a);
      }
      for(let j=0;j<12;j++){
        const a=j*TAU/12;
        duct.put(x+Math.sin(a)*1.74,y+Math.cos(a)*1.74,-7.08,.158,.35,.23,0x26374a,-a);
      }
      for(let i=0;i<4;i++){
        duct.put(x,y-1.93+i*1.26,-7.89,6.8,.11,.28,0x183047);
        duct.put(x+s*(i-1)*.84,y,-7.88,.067,4.45,.21,0x102239);
      }
      for(let j=-3;j<=3;j++)ribs.put(x+j*.44,y,-7.73,.056,2.63,.05);
      mesh(drum,hoop,gearMat,0,0,-6.96);
      mesh(drum,innerRing,turbineGlow,0,0,-6.80);
      mesh(drum,hub,gearMat,0,0,-6.61).rotation.x=Math.PI/2;
      mesh(drum,support,turbineGlow,0,0,-6.49);
      const rotor=group(drum);
      const blades=batch(rotor,blade,rotorMat);
      for(let i=0;i<11;i++)blades.put(0,0,0,1,1,1,0x566d85,TAU*i/11);
      blades.build();
      rotor.position.z=-7.12;
      turbine.push(rotor);
      flare(lower,x,y,-6.14,5,4,0x164c9c);
      flare(lower,x,y+1.54,-6.37,2.74,.88,0x29b8fe);
      flare(lower,x,y-1.54,-6.37,2.4,.65,0x29b8fe);
      for(const dir of [-1,1]){
        duct.put(x,y+dir*1.95,-7.16,6.2,.27,.43,0x25395a);
        ribs.put(x,y+dir*1.99,-6.89,4.2,.06,.14);
        for(let j=0;j<8;j++)lens.put(x+j*.19*dir,y+dir*1.86,-6.88,.12,.11,.04,0xffb12e,-.42);
      }
    }
    // Lift guides, wiring looms, service conduits and a slotted catwalk.
    for(const [x,z,r] of [[2.33,-3.68,.056],[2.48,-3.68,.045],[2.64,-3.68,.035],[1.05,-4.21,.025],[1.14,-4.21,.025],[2.87,-2.84,.128]]){
      pipe.put(s*x,2.25,z,r,4.51,r,r>.07?0xc67b3e:0x7488a1);
      pipe.put(s*x,.27,z,r+.018,.14,r+.018,0xcbd8e2);
    }
    steel.put(s*1.995,2.25,-3.68,.147,4.51,.088,0x273850);
    steel.put(s*2.12,2.25,-3.63,.16,4.51,.29,0x394356);
    steel.put(s*2.12,2.25,-3.45,.24,4.51,.082,0x9badb9);
    steel.put(s*3.23,2.25,-3.08,.31,4.51,.52,0x32405b);
    steel.put(s*3.28,2.25,-2.15,.28,4.51,.28,0x54667a);
    steel.put(s*3.28,2.25,-2.62,.15,4.57,.23,0x8b9eb0,0,0,.198);
    steel.put(s*2.84,-.12,-4.38,2.58,.32,1.16,0x203855);
    for(let i=0;i<8;i++)steel.put(s*(1.69+i*.27),.078,-4.38,.18,.079,1.12,0x8599aa);
    for(let i=0;i<3;i++){
      steel.put(s*(1.66+i*1.09),.56,-4.92,.045,.97,.054,0xc4a965);
      steel.put(s*2.71,.47+i*.28,-4.92,2.15,.035,.045,0xc4a965);
    }
    steel.put(s*2.78,2.23,-4.54,.18,4.72,.19,0x546d88,-s*.46);
    lamps.put(s*2.18,2.25,-3.40,.038,4.48,.021);
    lamps.put(s*2.34,.26,-3.73,1.43,.049,.045);
    for(let j=0;j<8;j++){
      signal.put(s*2.105,2.55+j*.135,-3.392,.087,.073,.03,0x87d9ff);
    }
    signs.put(s*1.79,1.94,-3.61,.56,1.16,.19,0x324666);
    borders.put(s*1.79,2.511,-3.48,.53,.04,.045);
    borders.put(s*1.79,1.371,-3.48,.53,.04,.045);
    for(let i=0;i<8;i++){
      stripes.put(s*1.787+(i-3.5)*.063,1.49,-3.498,.036,.11,.034,0xf8af2f,-.46);
    }
    stripes.put(s*1.79,2.37,-3.493,.24,.046,.043,0xff4932);
    for(const y of [.30,3.73]) {
      signal.put(s*2.04,y,-3.315,.24,.078,.064,0xff7438);
      flare(deck,s*2.04,y,-3.24,.85,.53,0xe94a25);
    }
    flare(deck,s*2.13,2,-3.32,.71,4.85,0x168dff);
    flare(signage,s*1.79,2.37,-3.44,1.06,.39,0xff3324);
    for(const dx of [-.206,.206])for(const y of [1.618,2.349]){
      signs.put(s*1.79+dx,y,-3.502,.047,.047,.034,0x0a1420,.785);
      signs.put(s*1.79+dx,y,-3.485,.031,.031,.019,0x9eabba,.785);
    }
    for(const dir of [-1,1]) {
      signs.put(s*1.79+dir*.272,1.94,-3.498,.029,1.12,.04,0x8696a8);
      for(let j=0;j<11;j++) {
        steel.put(s*(1.986+dir*.017),.15+j*.38,-3.71,.067,.12,.047,0x667683,-.6);
      }
    }
  }
  for(const y of [1.55,6.05]){
    // Pulley cradles mounted between the two centrifugal blowers.
    duct.put(0,y,-7.62,1.34,2.55,.38,0x2d3947);
    for(const side of [-1,1]){
      duct.put(side*.63,y,-7.37,.15,2.83,.29,0x95aaba);
      lens.put(side*.54,y,-7.32,.048,2.49,.07,0xf09125);
      flare(lower,side*.54,y,-7.18,.7,3.28,0xb74e05);
      for(let j=0;j<6;j++) {
        duct.put(side*.64,y+j*.46-1.12,-7.21,.065,.065,.07,0x162032,.78);
      }
    }
    for(let j=0;j<16;j++)duct.put(0,y+j*.14-1.12,-7.35,1.05,.073,.142,0x536d87,0,0,-.48);
    for(const sign of [-1,1]) {
      ribs.put(0,y+sign*1.42,-7.23,1.41,.066,.043);
      flare(lower,0,y+sign*1.42,-6.47,2.71,.66,0x33c1fe);
    }
  }
  steel.put(0,-.215,-4,8.6,.47,.45,0x2d425b);
  steel.put(0,-.047,-3.74,8.6,.105,.13,0x7f8ea4);
  lamps.put(0,-.22,-3.74,5.6,.086,.13);
  steel.put(0,3.36,-4.17,7.9,.27,.43,0x364b65);
  lamps.put(0,3.27,-3.926,6,.053,.042);
  for(let i=0;i<20;i++)signal.put((i-9.5)*.18,-.38,-3.706,.107,.12,.045,0xffaf22,-.48);
  duct.build();ribs.build();lens.build();
  steel.build();pipe.build();lamps.build();signal.build();
  stripes.build();signs.build();borders.build();
  const plane=new T.PlaneGeometry(.485,.61);
  const decks=Array.from({length:4},()=>{
    const section=deck.clone();
    const label=plate(),material=new T.MeshBasicMaterial({map:label.map});
    const tag=section.getObjectByName('service-signs');
    for(const sign of [-1,1])mesh(tag,plane,material,sign*1.79,1.935,-3.495);
    parent.add(section);
    return {section,label,tag};
  });
  const doors=[];
  for(const s of [-1,1]){
    const door=group(chamber);
    const doorFrame=batch(door,box,alloy),strip=batch(door,box,new T.MeshBasicMaterial({color:0xffd771}));
    doorFrame.put(s*1.73,1.64,-3.74,3.46,3.65,.16,0x98abb8);
    for(let j=1;j<8;j++)doorFrame.put(s*j*.49,1.64,-3.62,.036,3.65,.09,0x263c54);
    strip.put(s*.07,1.64,-3.615,.037,3.55,.021);
    strip.put(s*1.73,.34,-3.608,3.46,.058,.037);
    doorFrame.build();strip.build();
    doors.push([door,s]);
  }
  return (f,aspect)=>{
    const n=Math.floor(f.floor);
    chamber.scale.x=parent.scale.x;
    chamber.visible=!f.endless&&f.floor>9.5&&f.roofTime<1.4;
    chamber.position.y=45;
    for(const [o,s] of doors)o.position.x=s*step(.1,1.25,f.roofTime)*3.78;
    if(f.day)return;
    lower.visible=f.floor<3.8;
    for(const g of motors)g.scale.y=clamp(aspect/1.666,.28,1);
    turbine.forEach((g,i)=>{g.rotation.z=f.time*(i%2?-2.6:1.9);});
    decks.forEach(({section,label,tag},i)=>{
      // Maintain circular slot ownership; crossing a deck only repaints one plaque.
      const level=n-1+T.MathUtils.euclideanModulo(i-n+1,4);
      section.visible=level>=1&&(f.endless||level<=10);
      section.position.y=(level-1)*4.5;
      if(section.userData.floor!==level){
        section.userData.floor=level;
        label.update(level);
      }
      // Compact units mount their plaques on the overhead transom.
      const k=clamp(aspect/1.666,.218,1);
      tag.scale.y=k;
      tag.position.y=1.94*(1-k)+(1-step(.8,1.38,aspect))*.68;
    });
  };
}

function fittings(car,box,alloy,light,flare){
  const bolted=batch(car,new T.CylinderGeometry(1,1,1,6),alloy);
  const trims=batch(car,box,alloy), lamps=batch(car,box,light);
  const black=batch(car,box,new T.MeshBasicMaterial({color:0x040b1a}));
  const warm=batch(car,box,new T.MeshBasicMaterial({color:0xffb243}));
  for(const s of [-1,1]){
    // An inset inspection vent and the panel's fasteners.
    for(const h of [.6,1.48,2.36]){
      black.put(s*2.47,h,-2.737,.105,.32,.021);
      for(let i=0;i<7;i++)trims.put(s*2.47,h+i*.04-.12,-2.714,.09,.017,.013,0x52667d);
      trims.put(s*2.47,h+.238,-2.727,.082,.027,.02,0x33465d);
      lamps.put(s*2.464,h+.238,-2.706,.05,.008,.021);
    }
    for(const y of [.413,1.12,1.80,2.54]){
      for(const k of [-1,1]) {
        bolted.put(s*2.216,y+k*.046,-2.893,.023,.041,.023,0x131f2d,0,-s*.78,Math.PI/2);
        bolted.put(s*2.205,y+k*.046,-2.884,.015,.041,.015,0x99afc7,0,-s*.78,Math.PI/2);
      }
    }
    for(let i=0;i<16;i++) {
      black.put(s*(1.73+i*.027),.715,-3.109,.013,.055,.021);
      black.put(s*(.66+i*.043),3.07,-3.009,.021,.076,.022);
    }
    for(const h of [.184,2.96]){
      trims.put(s*1.04,h,-3.03,2.09,.12,.082,0x283749);
      lamps.put(s*1.04,h,-2.985,1.95,.027,.03);
      flare(car,s*1.68,h,-2.951,1.1,.17,0x1696fc);
    }
    trims.put(s*2.043,.524,-2.715,.148,.09,.119,0x3d5474);
    warm.put(s*2.043,.524,-2.642,.113,.036,.028);
    flare(car,s*2.043,.524,-2.625,.72,.35,0xff6d22);
    for(const x of [.412,1.194,1.936]) {
      trims.put(s*x,.001,-1.255,.064,.007,3.95,0x101a2a);
      trims.put(s*x,.008,-1.255,.043,.012,3.92,0x658092);
      for(let j=0;j<8;j++)bolted.put(s*x,.016,-.32*j-.27,.019,.012,.019,0x172335);
    }
    for(let i=0;i<6;i++)lamps.put(s*1.834,.016,-.44*i-.22,.042,.016,.33);
  }
  bolted.build();trims.build();lamps.build();black.build();warm.build();
}

function glass(car) {
  const pane = new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{speed:u(0),time:u(0),accent:u(rgb(0x19b9ff))},
    vertexShader:`varying vec2 v; void main(){v=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float time,speed;uniform vec3 accent;
      void main(){
        float x=abs(v.x-.5)*2., y=abs(v.y-.5)*2.;
        float edge=smoothstep(.49,.91,x);
        float reflection=exp(-23.*abs(x-.76+v.y*.34))+.48*exp(-36.*abs(x-.72+v.y*.34));
        float glint=fract(sin(floor(v.x*320.)*17.)*325.);
        float streak=pow(abs(cos(v.y*2.+glint*17.+time*8.)),7.);
        float rush=streak*step(.76,glint)*speed*edge;
        gl_FragColor=vec4(accent+.19, .034+.08*edge+.13*reflection+.48*rush+.05*y);
      }`
  });
  mesh(car,new T.PlaneGeometry(5.1,3.21),pane,0,1.6,-3.12);
  const side=new T.PlaneGeometry(3.7,3.24);
  for(const s of [-1,1])mesh(car,side,pane,s*2.46,1.6,-1.39).rotation.y=-s*Math.PI/2;
  mesh(car,new T.PlaneGeometry(5,3.25),pane,0,1.62,.55).rotation.y=Math.PI;
  return pane.uniforms;
}

// Shared ballistic point pool for brakes and firework shells. Particle phase
// follows the game clock so pausing cannot cause the effect to finish offscreen.
function sparks(parent,roof=false) {
  const count=roof?1020:136;
  const rand=rng(623);
  const positions=[],seeds=[];
  for(let i=0;i<count;i++){
    const a=TAU*rand(),v=(.37+rand()*.63)*(roof?15:2.6);
    const depth=rand()*(roof?7:1.48),delay=rand();
    for(let n=0;n<(roof?6:3);n++){
      positions.push(Math.sin(a)*v,Math.cos(a)*v,depth);
      seeds.push(delay,(i%2===0?1:-1)*(1+n*.025),i%6);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,3));
  const time=u(0);
  const particles=new T.Points(geo,new T.ShaderMaterial({
    uniforms:{time,roof:u(roof)},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`varying vec3 color;attribute vec3 seed;uniform float time;uniform bool roof;
      void main(){
        vec3 p;
        float tail=abs(seed.y)-1.;
        if(roof){
          float t=mod(time+seed.z*.43-tail,2.63);
          float side=sign(seed.y)*(8.+seed.z*4.25);
          p=vec3(side,49.+6.8*cos(seed.z*2.49),-51.-seed.z*4.);
          p+=position*(1.-exp(-t*2.3));
          p.y-=t*t*3.;
          color=mix(vec3(.23,.68,1.),vec3(1.,.35,.2),.5+.5*sin(seed.z*4.));
          if(seed.z<1.5)color=vec3(1.,.81,.35);
          color*=1.6*(1.-smoothstep(.3,1.26+seed.x,t));
          gl_PointSize=(2.+seed.x*3.)*(1.-smoothstep(1.2,2.5,t));
        }else{
          float t=mod(time+seed.x*.45-tail*.56,.45);
          p=vec3(sign(seed.y)*2.02,1.15,-3.22)+position*t;
          p.y+=t*4.-t*t*8.;
          color=vec3(1.5,1.-t,.24)*(1.-smoothstep(.24,.46,t));
          gl_PointSize=2.+seed.x*3.;
        }
        color*=exp(-tail*19.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec3 color;
      void main(){gl_FragColor=vec4(color,1.-smoothstep(.16,.51,length(gl_PointCoord-.5)));}`
  }));
  particles.frustumCulled=false;
  parent.add(particles);
  return (show,t)=>{particles.visible=show;time.value=t;};
}

function roofKit(scene,box,alloy,flare) {
  const roof=group(scene),deck=batch(roof,box,alloy);
  const lights=batch(roof,box,new T.MeshBasicMaterial());
  deck.put(0,44.78,-8,23,.42,10,0x384357);
  for(let i=-6;i<=6;i++){
    deck.put(i*1.76,44.973,-8,1.74,.052,9.94,0x617693);
    lights.put(i*1.76,45.42,-12.8,.034,.86,.053,0xffbd52);
  }
  deck.put(0,45.92,-12.8,22.8,.098,.077,0xbdc9dc);
  lights.put(0,45.84,-12.73,22.8,.028,.044,0xffb227);
  const beams=[];
  const cone=new T.CylinderGeometry(7,.15,90,20,1,true);
  cone.translate(0,45,0);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying float h;varying vec3 N,V;void main(){
      vec4 view=modelViewMatrix*vec4(position,1.);
      h=uv.y;N=normalMatrix*normal;V=-view.xyz;
      gl_Position=projectionMatrix*view;}`,
    fragmentShader:`varying float h;varying vec3 N,V;void main(){
      float facing=max(dot(normalize(N),normalize(V)),.0);
      gl_FragColor=vec4(.65,.79,1.,.32*facing*facing*(1.-h));}`
  });
  for(const s of [-1,1]){
    for(const z of [-19,-35,-58]){
      const x=-z*.42*s;
      beams.push(mesh(roof,cone,mat,x,41,z));
      flare(roof,x,41,z,8,8,0x73c7ff);
    }
    for(let i=0;i<12;i++)lights.put(s*2.44,45.006,-3.6-i*.8,.067,.01,.55,0xffcc59);
  }
  deck.build();lights.build();
  const shells=sparks(roof,true);
  const sweep=flare(roof,0,49,-6,16,9,0xffe9b4);
  return f=>{
    roof.visible=f.roofTime>=0||f.motion==='roof';
    sweep.visible=!f.reduced&&f.motion==='roof'&&f.floor>10.02;
    sweep.position.y=48.9+(1-f.progress)*1.7;
    beams.forEach((o,i)=>{o.rotation.z=Math.sin(f.time*1.86+i*2.2)*.91;});
    shells(f.roofTime>.52,f.roofTime);
  };
}

// Street-level glass express lift. Daylight facades share four repeating
// window modules, their reflection and haze depend on world and eye position.
function daylight(scene,box) {
  const root=group(scene),town=group(root),cage=group(root),shaft=group(root);
  const alarm=u(0),speed=u(0),clock=u(0),evening=u(0),random=rng(197);
  const uniforms={alarm,speed,clock,evening};
  const finish=`
    c*=mix(vec3(1.),vec3(.44,.53,.75),evening);
    c=mix(c,c*vec3(1.,.54,.47)+vec3(.21,.012,.015),alarm);
    gl_FragColor=vec4(c,1.);`;
  function daylightMaterial(windows) {
    return new T.ShaderMaterial({
      uniforms:{...uniforms,windows:u(windows)},
      vertexShader:`
        varying vec3 color,P,N;
        varying vec2 st;
        void main(){
          vec4 pos=instanceMatrix*vec4(position,1.);
          vec3 scale=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
          st=uv*vec2(abs(normal.x)>.5?scale.z:scale.x,scale.y)/vec2(14.4,14.4);
          N=normalize(mat3(instanceMatrix)*(normal/scale));
          P=(modelMatrix*pos).xyz;
          color=instanceColor;
          gl_Position=projectionMatrix*modelViewMatrix*pos;
        }`,
      fragmentShader:`
        varying vec3 color,P,N;
        varying vec2 st;
        uniform sampler2D windows;
        uniform float alarm,evening;
        void main(){
          vec3 V=normalize(cameraPosition-P);
          vec3 n=normalize(N);
          float sun=dot(n,vec3(-.48,.65,.59));
          vec3 c=color;
          ${windows?`
            vec4 pane=texture2D(windows,st);
            vec3 refl=reflect(-V,n);
            float sky=smoothstep(-.28,.35,refl.y+.09*sin(23.*refl.x+P.x*.17));
            c*=pane.rgb*vec3(.94,.94,.96)+(.01+.16*sky)*pane.a;
            float shadow=smoothstep(-.2,.2,(P.y-P.x*.19-12.)*.12);
            c*=mix(vec3(.79,.8,.82),vec3(1.),shadow);
            c*=.89+.24*sun;
            c*=.88+.13*smoothstep(-5.,27.,P.y);
          `:`
            float band=reflect(-V,n).y;
            float gloss=smoothstep(.14,.18,abs(band))*(1.-smoothstep(.19,.48,abs(band)));
            gloss*=1.-step(.0,color.g-color.r-.07);
            c*=.8+.235*sun+.15*gloss;
            if(P.y<-.15)c*=.72+.23*smoothstep(-3.,0.,P.y);
            if(P.z<-5.)c*=.94;
            if(P.y<-2.84)c*=.76+.24*smoothstep(-3.,4.,P.x-P.z*.1);
            if(P.y>0.&&P.z<-6.&&n.y>.9)c*=.94;
            c+=.071*gloss*gloss;
          `}
          float d=length(cameraPosition-P);
          float mist=1.-exp(-.0048*max(0.,d-5.));
          c=mix(c,vec3(.954,.959,.965),mist);
          ${finish}
        }`
    });
  }
  const metal=daylightMaterial(null);
  const blocks=batch(town,box,metal);
  const facades=[0,1,2,3].map(style=>{
    const tex=texture(512,512,(ctx,w,h)=>{
      const columns=[8,10,5,8][style],dx=w/columns;
      ctx.fillStyle=['#6e6860','#777e88','#f8efdd','#e2dfd0'][style];
      ctx.fillRect(0,0,w,h);
      for(let j=0;j<4;j++)for(let i=0;i<columns;i++){
        const inset=[3,4,18,6][style],pad=[21,5,20,27][style];
        const x=i*dx+inset,y=j*128+pad,b=dx-inset*2,a=128-pad*2;
        ctx.fillStyle='#fffefa';ctx.fillRect(x-2,y-2,b+5,a+6);
        ctx.fillStyle='#31363f';ctx.fillRect(x-1,y-1,b+3,a+3);
        const tone=Math.floor(([176,164,44,175][style])+random()*38);
        const grad=ctx.createLinearGradient(x,y,x+b,y+a);
        grad.addColorStop(0,`rgb(${tone-35},${tone-21},${tone-13})`);
        grad.addColorStop(1,`rgb(${tone},${tone+13},${tone+29})`);
        ctx.fillStyle=grad;ctx.fillRect(x+2,y+3,b-4,a-5);
        if(style!==2&&random()<.48){
          ctx.fillStyle='rgba(242,238,223,.28)';
          const depth=10+random()*a*.64;
          ctx.fillRect(x+2,y+3,b-4,depth);
          for(let k=3;k<depth;k+=5)ctx.fillRect(x+2,y+k,b-4,1);
        }
        if(style===0||style===1){
          ctx.fillStyle=style?'#878d93':'#625d5a';
          ctx.fillRect(x,y+a*.43,b,6);
        }
        ctx.fillStyle='rgba(35,32,31,.3)';ctx.fillRect(x+2,y+2,b-4,5);
        ctx.fillRect(i*dx,j*128,dx,1);
        ctx.fillRect(i*dx,j*128,1,128);
      }
    });
    return batch(town,box,daylightMaterial(tex));
  });
  function office(x,z,w,d,n,style,tone=0xffffff){
    const y0=-2.9,h=n*3.6,top=y0+h;
    facades[style].put(x,y0+h/2,z,w,h,d,tone);
    blocks.put(x,top+.2,z,w+.18,.41,d+.22,0xc0bdb8);
    blocks.put(x-.4,top+1.1,z,w*.52,2.2,d*.52,0xafada9);
    for(let i=0;i<3;i++)blocks.put(x+w*.25,top+1.04,z+(i-1)*2.4,1.8,1.65,1.9,0x9198a0);
    if(z>-80){
      blocks.put(x,y0+3.66,z,w+.92,.27,d+.92,0xb7b5b0);
      for(const s of [-1,1])blocks.put(x+s*(w/2-.12),y0+h/2,z+d/2,.28,h,.2,style===0?0x827d74:0xd3d0c8);
    }
  }
  office(-13,-27,16,14,10,0);
  office(13,-19,13,18,5,2);
  office(16,-44,17,15,8,3);
  office(-1,-62,16,18,13,1);
  office(-26,-54,17,15,15,2);
  office(35,-45,12,15,17,1);
  for(let row=0;row<5;row++)for(let i=-9;i<=9;i++){
    const n=Math.floor(7+random()*13);
    office(i*22+random()*6,-89-row*27-random()*4,15+random()*6,17,n,(random()*4)|0,[0xdbe1e8,0xf3f1eb,0xece3d9,0xaebfcf][i+9&3]);
  }
  facades.forEach(b=>b.build());
  blocks.put(0,-3.21,-115,470,.52,256,0x6d6a69);
  for(const s of [-1,1]){
    blocks.put(13.8*s,-3.01,-23,20,.22,50,0xd0cbc2);
    for(let j=0;j<15;j++){
      blocks.put(3.79*s,-2.94,-2-j*3,.19,.21,2.94,0xe6e3df);
      blocks.put(3.28*s,-2.937,-2-j*3,.09,.03,2.96,0xf0e7d4);
    }
    for(let j=0;j<3;j++){
      const z=-11-j*14;
      blocks.put(4.26*s,.02,z,.11,5.9,.11,0x86898b);
      blocks.put(3.7*s,2.96,z,1.2,.09,.11,0x939597);
      blocks.put(3.13*s,2.9,z,.81,.15,.32,0xe7ded4);
    }
  }
  for(let j=0;j<12;j++)blocks.put(0,-2.936,-j*4,.11,.02,2,0xfffcf5);
  for(let j=-5;j<=5;j++)blocks.put(j*.62,-2.928,-26,.36,.03,2.4,0xfaf9f7);
  // Low planters, recessed ground floor awnings and small street vehicles
  // provide a clear sense of scale in the first two stops.
  const leaves=batch(town,new T.IcosahedronGeometry(.5,1),metal);
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const x=s*4.48,z=-12.4-i*7.66;
      blocks.put(x,-2.77,z,.84,.4,2.66,0x969690);
      blocks.put(x-.28,-2.891,z,1.52,.012,2.85,0x999a90);
      for(let n=0;n<4;n++)leaves.put(x,-2.45,z-.91+n*.62,.85,.72,1.03,n%2?0x698a49:0x7c964f);
      if(i%2===0){
        blocks.put(x,-1.58,z,.135,2.6,.135,0x594d40);
        leaves.put(x,.11,z,1.81,2.47,1.76,0x64834a);
        leaves.put(x-.22,.56,z,1.65,1.96,1.56,0x7ea355);
        for(let j=0;j<6;j++){
          const phi=j*2.399;
          leaves.put(x+.54*Math.cos(phi),.39+.64*Math.sin(phi),z+.33*Math.cos(2*phi),1.01,1.27,1.24,j%2?0x6a8d48:0x789d51);
        }
      }
    }
    for(let i=0;i<3;i++){
      const z=-7.9-i*2.44;
      blocks.put(s*5.51,-1.41,z,.19,3.2,.32,0xaca9a2);
      blocks.put(s*5.51,.24,z,1.81,.22,2.44,0x9d9382);
    }
    const x=s*2.12,z=s===1?-18:-33;
    const paint=s===1?0xb7c1cd:0xd59d69;
    blocks.put(x-.19,-2.92,z,2.24,.02,4.29,0x434038);
    blocks.put(x,-2.329,z,1.76,.68,3.83,paint);
    blocks.put(x,-2.405,z+1.92,.91,.19,.045,0x30363d);
    blocks.put(x,-2.46,z+1.954,.39,.16,.046,0xf2efa7);
    blocks.put(x,-2.57,z+1.92,1.61,.059,.102,0x44474b);
    blocks.put(x,-1.78,z+1.28,1.48,.083,.057,0x626e7e);
    for(const k of [-1,1]){
      blocks.put(x+k*.91,-1.947,z+.798,.23,.117,.158,paint);
      blocks.put(x+k*.772,-1.828,z+1.278,.054,.52,.055,paint,0,0,.11);
      blocks.put(x+k*.811,-1.82,z,.051,.58,.073,paint);
    }
    blocks.put(x,-1.879,z,1.62,.6,2.51,0x455461);
    blocks.put(x,-1.56,z,1.63,.077,2.54,paint);
    for(const k of [-1,1]){
      blocks.put(x+k*.563,-2.209,z+1.92,.46,.144,.067,s<0?0xbe4139:0xfffdf1);
      for(const side of [-1,1])blocks.put(x+k*.755,-2.623,z+1.25*side,.287,.565,.61,0x25272a);
    }
  }
  leaves.build();
  blocks.build();
  const sky=mesh(town,new T.PlaneGeometry(2000,1200),new T.ShaderMaterial({uniforms,
    vertexShader:`varying vec3 P;void main(){P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 P;uniform float alarm,evening;
      void main(){
        vec3 c=mix(vec3(.985,.977,.949),vec3(.285,.67,.96),smoothstep(0.,220.,P.y));
        c+=.044*sin(P.x*.023+sin(P.y*.063))*sin(P.y*.068);
        ${finish}
      }`
  }),0,0,-370);
  // The truss, front glass and light soffit move with the cabin. The steel
  // cross-heads below keep their world positions and are recycled out of view.
  const front=group(cage),rail=group(cage);
  const posts=batch(front,box,metal),bars=batch(rail,box,metal);
  const bolts=batch(rail,new T.CylinderGeometry(.5,.5,1,12),metal);
  for(const s of [-1,1]){
    const x=1.72*s;
    posts.put(x,1.45,-2.48,.158,4.8,.16,0xb7b9b9);
    posts.put(x-.065*s,1.45,-2.383,.025,4.8,.039,0xfffefa);
    posts.put(x+.081*s,1.45,-2.38,.016,4.8,.037,0x71777c);
    posts.put(x,1.45,-2.384,.085,4.8,.028,0xd7d9d7);
  }
  posts.put(0,2.89,-1.13,5.4,.14,3.28,0xaaaaa8);
  for(let i=-7;i<=7;i++){
    posts.put(i*.315,2.81,-2.48,.26,.051,.43,0x818182);
    posts.put(i*.315,2.774,-2.48,.217,.052,.35,0xffffff);
  }
  posts.build();
  const gold=0xffa609;
  bars.put(0,-.036,-2.3,3.13,.077,.093,gold);
  bars.put(0,-.004,-2.284,3.14,.012,.079,0xffc43b);
  bars.put(0,-.081,-2.29,3.115,.015,.074,0xc78113);
  const span=3.06/6;
  for(let i=-3;i<=3;i++){
    const x=i*span;
    bars.put(x,-.388,-2.30,.039,.636,.054,gold);
    if(i===3)continue;
    const center=x+span/2;
    for(const s of [-1,1])bars.put(center,-.355,-2.301+s*.012,.033,.756,.026,gold,s*.706);
    bars.put(center,-.355,-2.265,.111,.111,.032,0xffb313,Math.PI/4);
    for(const s of [-1,1]){
      bolts.put(center+s*.04,-.355,-2.242,.022,.016,.022,0xffda6d,0,0,Math.PI/2);
    }
  }
  bars.put(0,-.663,-2.3,3.14,.062,.079,gold);
  bars.put(0,-.696,-2.3,3.14,.016,.082,0xbc7608);
  for(const s of [-1,1]){
    const x=1.53*s;
    bars.put(x,-.68,-1.61,.072,.074,1.44,gold);
    bars.put(x,-1.5,-2.30,.082,1.6,.089,gold);
    bars.put(x,-1.21,-1.694,.077,1.194,.05,gold,0,0,s*-.81);
    bars.put(x,-.025,-1.61,.084,.076,1.44,gold);
    bars.put(x,-.364,-2.295,.082,.736,.09,0xffb11b);
    for(const r of [-1,1])bars.put(x,-.348,-1.982,.051,.802,.04,gold,0,0,r*.8);
    bars.put(x*1.007,-.03,-2.235,.115,.12,.02,0xffc322);
    bolts.put(x,-.027,-2.22,.028,.015,.028,0xb7750e,0,0,Math.PI/2);
  }
  bars.build();bolts.build();
  const base=batch(cage,box,metal);
  base.put(0,-.07,-1.18,7.1,.19,2.66,0x888c90);
  base.put(0,.034,-2.454,7.12,.09,.16,0x575f65);
  base.build();
  const frame=batch(shaft,box,metal);
  for(const s of [-1,1]){
    frame.put(s*2.38,0,-3.26,.139,32,.18,0x96999c);
    frame.put(s*2.389,0,-3.14,.063,32,.07,0xfbfaf8);
  }
  for(let j=-3;j<=3;j++){
    const y=j*4.5-.5;
    frame.put(0,y,-3.33,6.95,.199,.232,0x9e9fa0);
    frame.put(0,y+.115,-3.31,7,.051,.278,0xf7f5ef);
    frame.put(0,y-.103,-3.32,7,.047,.27,0x797b7e);
    for(const s of [-1,1]){
      frame.put(2.68*s,y+1.54,-3.59,.176,4.13,.128,0xbebfc1,-s*.697);
      frame.put(2.75*s,y+1.48,-3.5,.05,4.13,.062,0xf9f9f6,-s*.697);
      frame.put(2.51*s,y,-3.138,.59,.35,.07,0xc9c8c6);
    }
  }
  frame.build();
  mesh(cage,new T.PlaneGeometry(16,7),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`varying vec3 projected;
      void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); projected=gl_Position.xyw;}`,
    fragmentShader:`varying vec3 projected;uniform float speed,alarm,clock;
      void main(){
        vec2 st=projected.xy/projected.z;
        float edge=smoothstep(.58,1.,abs(st.x));
        float streak=pow(.5+.5*sin(82.*st.x+sin(70.*st.x)+st.y*.85-clock),8.);
        float shine=pow(.5+.5*cos(5.*st.x-3.*st.y+.9),12.);
        float glow=smoothstep(.76,1.,st.y);
        vec3 c=mix(vec3(.98,.99,1.),vec3(1.,.18,.04),alarm);
        float alpha=.056+.103*shine+.23*edge+.36*glow+speed*edge*(.12+.51*streak);
        gl_FragColor=vec4(c,alpha);
      }`
  }),0,1.61,-2.39);
  const jets=group(cage),burst=sparks(jets);
  return {root,update(f,a,y,move,warning,v){
    const fit=clamp(a/1.7778,.18,1.55);
    sky.position.y=y;shaft.position.y=Math.floor(f.floor)*4.5;
    cage.position.y=y;
    cage.visible=move<.17;shaft.visible=move<.15;
    shaft.scale.x=front.scale.x=jets.scale.x=fit;
    rail.scale.x=fit;
    rail.position.y=1.61-(a<.9?.19:.32)*2.445-1.32*step(.29,1.08,f.roofTime);
    rail.scale.y=clamp(fit,.51,.98);
    alarm.value=warning;speed.value=f.reduced?0:v;
    evening.value=step(.05,1.2,f.roofTime);clock.value=f.time*13;
    burst(f.motion==='fall'&&f.duration>.5&&!f.reduced&&f.progress>.73&&f.progress<.99,f.elapsed);
  }};
}

const colors=[0x40d6ff,0x2bbaff,0x45efff,0x7da4ff,0xc178ff,0x9a64ff,0x47ccff,0x60e0ff,0xff818d,0xffc759];
export async function createScene(canvas) {
  const context = canvas.getContext('webgl2', { antialias:true, alpha:true, powerPreference:'high-performance' });
  if(!context){

    canvas.dataset.backend='canvas';
    return software(canvas);
  }
  canvas.dataset.backend='webgl2';
  const renderer=new T.WebGLRenderer({canvas,context,antialias:true,powerPreference:'high-performance'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.066,1480);
  scene.background=new T.Color(0x0c1c3a);
  const top=new T.DirectionalLight(0xc1e4ff,2.25);
  top.position.set(-9,18,7);
  const side=new T.DirectionalLight(0x6978ff,2.7);
  side.position.set(10,6,-2);
  scene.add(top,side,new T.HemisphereLight(0x99c7ff,0xffabda,1.23));
  const box=new T.BoxGeometry(1,1,1);
  const flare=flareKit(),clock=u(0);
  const shared={theme:u(rgb(0x26bdff)),rise:u(-5),alarm:u(0)};
  const alloy=metal(shared,0x66748d);
  const light=new T.MeshBasicMaterial({color:0x61dfff});
  const stage=group(scene),car=group(stage);
  car.renderOrder=-1;
  const loading=cabin(car,shared,light);
  const bottom=batch(car,box,alloy);
  for(let i=-3;i<=3;i++)bottom.put(i*.777,-.07,-1.3,.767,.14,4,0x47597b);
  bottom.build();
  fittings(car,box,alloy,light,flare);
  const carGlass=glass(car);
  const rush=sparks(car);
  const cityGroup=group(scene);
  cityGroup.renderOrder=5;
  const updateSky=sky(cityGroup,clock);
  const metropolis=city(cityGroup,clock,box);
  const title=spire(scene,box,alloy,flare,metropolis.envelope);
  const chamber=group(scene);
  const updateShaft=shaft(stage,box,alloy,light,flare,chamber);
  const updateRoof=roofKit(scene,box,alloy,flare);
  const day=daylight(scene,box);
  let lastDay;
  const internal=[];
  for(const s of [-1,1]){
    internal.push(flare(car,s*2.119,1.6,-2.928,.37,3.9,0x1688ff));
    flare(car,s*2.16,2.88,-2.77,1.19,.35,0x4eabff);
  }
  const tint=rgb(0), red=rgb(0xff3830), palette=colors.map(rgb);
  let w=0,h=0,ratio=0,scale=1,last=0,total=0,samples=0;
  let lastStage=null,lastFloor=null,slow=0,dirty=true,skipped=false;
  function restore(){ dirty=true; }
  canvas.addEventListener('webglcontextrestored',restore);
  function resize(low=false) {
    const width=canvas.clientWidth||1,height=canvas.clientHeight||1;
    const density=scale*Math.min(devicePixelRatio||1,low?1:2,Math.sqrt((low?700000:1950000)/(width*height)));
    if(width===w&&height===h&&ratio===density)return;
    w=width;h=height;ratio=density;
    renderer.setDrawingBufferSize(w,h,ratio);
    camera.aspect=w/h;
    dirty=true;
  }
  // Keep the quiz DOM at full resolution. A lightweight perspective renderer
  // can be toggled at a pause without destroying or recompiling the GL scene.
  let spare,lightweight;
  function draw(f) {
    if (f.low) {
      if (!spare) {
        spare=document.createElement('canvas');
        spare.className='spare';
        spare.setAttribute('aria-hidden','true');
        canvas.after(spare);
        lightweight=software(spare);
      }
      if (!canvas.hidden) {
        canvas.hidden=true;
        spare.hidden=false;
      }
      lightweight.draw(f);
      return;
    }
    if (spare && !spare.hidden) {
      spare.hidden=true;
      canvas.hidden=false;
      dirty=true;
    }
    const intro=f.state==='TITLE'||f.state==='READY';
    const stationary=intro||(f.motion==='idle'&&f.roofTime<0);
    const now=performance.now(),dt=now-last;
    // Sampling uses real submission intervals, never the scoring clock.
    if(last&&!skipped&&dt>0&&dt<1600){
      slow=clamp(slow+(dt>105?1:dt<48?-.125:0),0,6);
      total+=dt;
      if(++samples===30){
        scale=clamp(scale+(total>1250?-.1:total<575?.05:0),.78,1);
        samples=total=0;
      }
    }
    last=now;
    resize(f.low);
    // On overloaded devices, omit only idle ambient animation. The full
    // resolution remains available for the quiz and all travel uses real time.
    if(lastDay!==f.day)dirty=true;
    lastDay=f.day;
    if((f.day||f.reduced||slow>=2)&&stationary&&!dirty&&lastStage===intro&&lastFloor===f.floor){
      skipped=true;
      return;
    }
    skipped=dirty=false;
    lastStage=stationary?intro:null;
    lastFloor=f.floor;
    const a=camera.aspect;
    title.visible=intro&&!f.day;
    day.root.visible=!!f.day;
    stage.visible=!intro&&!f.day;
    clock.value=f.time;
    cityGroup.visible=!f.day&&(intro||f.floor>1.6);
    metropolis.update(f.time);
    updateRoof(f);
    if(intro&&!f.day) {
      chamber.visible=false;
      const orbit=f.reduced?0:Math.sin(f.time*.13);
      camera.fov=57;
      const z=58+Math.max(0,.78-a)*25;
      camera.position.set(13+orbit*4,5+orbit*.67,z);
      camera.lookAt(0,24.2,0);
      shared.rise.value=-5;shared.alarm.value=0;
      shared.theme.value.setHex(0x2696ff,T.LinearSRGBColorSpace);
    } else {
      const motion=f.motion,fall=motion==='fall',roof=motion==='roof';
      const t=f.elapsed,s=clamp(Math.abs(f.speed)/(fall?29:12),0,1);
      const amount=f.reduced?.12:1;
      const alarm=fall?1-step(.8,1,f.progress):0;
      const y=(f.floor-1)*4.5;
      const landed=motion==='idle'?0:Math.max(0,t-f.stop);
      const punch=Math.sin(landed*28)*Math.exp(-14*landed);
      const drive=t-(f.depart||.076);
      const lift=step(-.051,.034,drive)*(1-step(.084,.314,drive));
      const floating=step(.13,.34,t)*(1-step(.48,.85,t));
      const move=step(.62,2.55,f.roofTime);
      const dip=fall&&f.duration<.5;
      const impulse=dip?-.09*Math.sin(f.progress*Math.PI)-.14*punch
        :fall?.157*floating-.32*punch:.13*punch-.095*lift;
      const vibration=fall?s*.012+Math.abs(punch)*.025:s*.003;
      const fov=fall?72:roof?65:61;
      camera.fov=56+amount*((fov-56)*s+(fall?floating*3:0));
      camera.position.set(amount*vibration*Math.cos(t*115),
        y+1.61+amount*(impulse+vibration*Math.sin(t*88))+.91*move,
        -move*11.1);
      camera.rotation.set(amount*(fall?-.087*s:.03*s)-.135*move,0,amount*vibration*Math.cos(t*47)*.57);
      if(f.day)day.update(f,a,y,move,alarm,s);
      car.position.y=y;
      stage.scale.x=clamp(a/1.666,.218,1.42);
      car.visible=move<.53;
      const level=clamp(f.floor,1,10);
      tint.copy(palette[Math.floor(level)-1]).lerp(palette[Math.ceil(level)-1],level%1);
      if(f.endless&&f.floor>10)tint.setHSL((.095+f.floor*.017)%1,.9,.68);
      tint.lerp(red,alarm);
      shared.rise.value=motion==='rise'||roof ? -2.1+clamp(drive/(f.stop-f.depart),0,1)*6.2 : -5;
      shared.alarm.value=alarm;
      shared.theme.value.copy(tint);
      light.color.copy(tint).convertSRGBToLinear();
      internal[0].material.color.copy(light.color);
      carGlass.accent.value.copy(tint);
      carGlass.speed.value=s;
      carGlass.time.value=f.time;
      rush(fall&&!dip&&!f.reduced&&f.progress>.73&&f.progress<.99,t);
      updateShaft(f,a);
    }
    updateSky(camera,intro,a);
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  }
  function dispose(){
    canvas.removeEventListener('webglcontextrestored',restore);
    const resources=new Set();
    scene.traverse(o=>{
      if(o.geometry)resources.add(o.geometry);
      if(o.material) {
        resources.add(o.material);
        if(o.material.map)resources.add(o.material.map);
        for(const slot of Object.values(o.material.uniforms||{}))if(slot.value?.isTexture)resources.add(slot.value);
      }
      if(o.isInstancedMesh||o.isSprite)o.dispose?.();
    });
    for(const r of resources)r.dispose();
    lightweight?.dispose();
    spare?.remove();
    renderer.dispose();
  }
  try {
    await loading;
    resize();
    if(renderer.extensions.has('KHR_parallel_shader_compile'))await renderer.compileAsync(scene,camera);
    else renderer.compile(scene,camera);
    return {draw,resize,dispose};
  } catch(error){
    dispose();
    throw error;
  }
}
