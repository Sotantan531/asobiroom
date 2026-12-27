import {draw,zones} from './port.js';
import {line} from './coach.js';

// A single canvas per material, no remote textures or per-frame reflections.
// Repeating lanterns, windows, railings, trusses and containers are batched
// in short sections so that WebGL can cull them beyond the visible harbour.
export function scenery(THREE,world,spec,keep){
  const zone=zones[spec.zone],rng=draw(9236+spec.zone),tint=zone.ink;
  const slow=matchMedia('(prefers-reduced-motion: reduce)');
  const cameraRange=201,fade=169;
  const end=spec.gates.at(-1).z;
  world.fog=new THREE.Fog(zone.haze,36,fade);
  const moon=[0xffefd6,0xffdb9b,0x97b7d9,0xffeee1][spec.zone];
  function texture(w,h,make,repeat=false){
    const page=document.createElement('canvas');
    page.width=w;page.height=h;
    make(page.getContext('2d'),w,h);
    const image=keep(new THREE.CanvasTexture(page));
    image.colorSpace=THREE.SRGBColorSpace;
    if(repeat)image.wrapS=image.wrapT=THREE.RepeatWrapping;
    return image;
  }
  const color=v=>'#'+v.toString(16).padStart(6,'0');
  const sky=texture(1024,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h*.61);
    g.addColorStop(0,'#070e21');g.addColorStop(.55,color(zone.sky));g.addColorStop(.85,color(zone.haze));g.addColorStop(1,color(zone.haze));
    c.fillStyle=g;c.fillRect(0,0,w,h);
    if(spec.zone!==3)for(let i=0;i<220;i++){
      c.fillStyle='rgba(241,247,255,'+(.18+rng(7)*.09)+')';
      c.fillRect(rng(w),rng(236),1.3,1);
    }
    const y=spec.zone===0?164:225;
    const radial=c.createRadialGradient(580,y,1,580,y,130);
    radial.addColorStop(0,color(moon));radial.addColorStop(1,color(moon)+'00');
    c.globalAlpha=.56;c.fillStyle=radial;c.fillRect(440,y-136,280,272);
    c.globalAlpha=1;c.fillStyle=color(moon);c.beginPath();c.arc(580,y,spec.zone===0?19:31,0,7);c.fill();
    for(let n=0;n<62;n++){
      c.fillStyle=rng(2)?'#bfddf01d':'#19264420';
      c.fillRect(rng(w)-50,105+rng(132),20+rng(195),1+rng(5));
    }
  });
  world.background=sky;
  const asphalt=texture(512,512,(c,w,h)=>{
    c.fillStyle=spec.zone===2?'#1e3246':'#364353';
    c.fillRect(0,0,w,h);
    for(let i=0;i<12500;i++){
      c.fillStyle=rng(2)?'#0c162859':'#afc6da37';
      c.fillRect(rng(512),rng(512),.5+rng(3),.6+rng(5));
    }
    c.fillStyle='#171f31bb';c.fillRect(0,0,w,2);
    for(let i=0;i<6;i++)c.fillRect(i*100+11,0,.8,h);
    for(let i=0;i<38;i++){
      c.fillStyle=rng(3)?'#0e13271f':'#8099af23';
      c.fillRect(rng(512),rng(512),4+rng(18),25+rng(108));
    }
  },true);
  asphalt.repeat.set(2.4,(end+104)/26);
  asphalt.anisotropy=2;
  const road=new THREE.Mesh(keep(new THREE.PlaneGeometry(62,end+104)),keep(new THREE.MeshStandardMaterial({
    map:asphalt,roughness:spec.zone===2?.43:.88,metalness:.09
  })));
  road.rotation.x=-Math.PI/2;road.position.z=end/2+7;
  // On dry, nearly matte asphalt the normals and the four incident
  // light directions are constant. Bake their diffuse contributions once
  // on the CPU. Keep the full surface response on wet roads and high detail.
  const detailed=road.material;
  const direct=(hex,intensity)=>new THREE.Color(hex).multiplyScalar(intensity);
  const daylight=direct(0xd8ebff,1.68)
    .add(direct(moon,2.05*35/Math.hypot(18,35,10)))
    .add(direct(zone.ink,.88*8/Math.hypot(6,8,19)))
    .add(direct(0xffeebe,1.44*5/Math.hypot(3,5,6)))
    .multiplyScalar(.91/Math.PI);
  const diffuse=keep(new THREE.MeshBasicMaterial({map:asphalt,color:daylight}));
  world.add(road);
  const ocean=new THREE.Mesh(keep(new THREE.PlaneGeometry(600,end+360)),keep(new THREE.MeshBasicMaterial({color:zone.sea})));
  ocean.rotation.x=-Math.PI/2;ocean.position.set(0,-4,end/2);
  ocean.renderOrder=3;world.add(ocean);
  world.add(new THREE.HemisphereLight(0xd8ebff,0x6c6880,1.68));
  const sun=new THREE.DirectionalLight(moon,spec.zone===2?1.52:2.05);
  sun.position.set(-18,35,-10);world.add(sun);
  const rim=new THREE.DirectionalLight(zone.ink,.88);
  rim.position.set(6,8,19);world.add(rim);

  // Static props share geometry and (lit / emissive) materials.
  const box=keep(new THREE.BoxGeometry()),paint=keep(new THREE.MeshStandardMaterial({roughness:.8})),
    shine=keep(new THREE.MeshBasicMaterial({toneMapped:false}));
  const sections=[];
  const frustum=new THREE.Frustum(),projection=new THREE.Matrix4();
  function cull(camera){
    // The long quayside bounds are much tighter than a sphere spanning
    // both sides of the harbour, particularly for portrait and overhead.
    camera.updateMatrixWorld();
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection);
    for(const group of sections)group.visible=frustum.intersectsBox(group.boundingBox);
  }
  let blocks=[],lit=[];
  const add=(x,y,z,w,h,d,hex,light=false,tilt=0,turn=0)=>(light?lit:blocks).push([x,y,z,w,h,d,hex,tilt,turn]);
  const batch=(section=false)=>{
    for(const entries of [blocks,lit]){
      if(!entries.length)continue;
      const instances=keep(new THREE.InstancedMesh(box,entries===lit?shine:paint,entries.length));
      const transform=new THREE.Object3D();
      for(const [i,[x,y,z,w,h,d,hex,tilt,turn]] of entries.entries()){
        transform.position.set(x,y,z);
        transform.scale.set(w,h,d);
        transform.rotation.set(0,turn,tilt);
        transform.updateMatrix();
        instances.setMatrixAt(i,transform.matrix);
        instances.setColorAt(i,new THREE.Color(hex));
      }
      if(section){
        instances.computeBoundingBox();
        instances.frustumCulled=false;
        sections.push(instances);
      }else instances.computeBoundingSphere();
      world.add(instances);
    }
    blocks=[];lit=[];
  };
  const cube=[0x255c71,0xb54b38,0x375577,0x73888d,0x8b394f,0x257b7d,0xd89157];
  function freight(x,z,level){
    const y=1.57+level*3.25,hex=cube[rng(cube.length)];
    add(x,y,z,5.9,3.15,12,hex);
    const side=x>0?1:-1;
    for(let j=-5;j<=5;j++)add(x-side*2.99,y,z+j,.11,2.9,.14,0x273848);
    for(const dx of [-1.7,1.7])add(x+dx,y,z-6.04,.11,3.06,.08,0x98adbc);
    add(x-side*3.05,y+.3,z-3,.09,1.1,2.4,0xe3dfce);
    add(x-side*3.12,y+.3,z-3,.08,.36,2.2,hex);
  }
  function crane(side,z){
    const x=47*side;
    for(const k of [-1,1]){
      add(x+k*3,11,z,1.4,29,2.6,0xb35234,false,k*.18);
      for(let j=0;j<5;j++)add(x,5+j*4,z+k*1.2,7,.42,.4,0xf5a94b,false,j%2?.53:-.53);
    }
    add(x,26,z,12,4,4,0xb34b32);
    add(x,26,z-2.06,9,1,.2,zone.lamp,true);
    add(x-side*9,29,z,39,1.75,2,0xf69841);
    add(x-side*22,24,z,.08,10,.08,0x121926);
    add(x-side*22,18.5,z,2,.8,1,0xe7b251);
    add(x+side*4,32,z,1,11,1,0xf0702c);
    add(x+side*4,37.8,z,.65,.6,.65,0xff6752,true);
    add(x-side*6,33,z,24,.18,.2,0x253541,false,.34*side);
  }
  function bridge(z){
    for(const a of [-33,33]){
      add(a,14,z,3.5,47,4,0x963e36);
      add(a,38,z,1,.72,1,0xffcc85,true);
      for(let i=0;i<4;i++)add(a,24-i*5,z,3.65,.38,4.05,0xffb159,true);
    }
    for(const y of [19,26,34]){
      add(0,y,z,66,2,3.3,0xb5583b);
      add(0,y-1,z-1.76,66,.13,.15,0xffdc9e,true);
    }
    for(let j=-3;j<=3;j++)add(j*9,29,z,11,.85,2,0x9b4838,false,(j%2?.61:-.61));
    for(let k=0;k<4;k++)for(const a of [-1,1]){
      const dz=8+7*k,h=34-4.4*k;
      add(32*a,h/2,z+dz,.15,h,.28,0xe8b48b);
      add(32*a,h,z+dz,.3,.3,9,0x914a3a);
    }
  }
  function beacon(x,z){
    const geometry=keep(new THREE.CylinderGeometry(3.1,5.5,32,12));
    const tower=new THREE.Mesh(geometry,keep(new THREE.MeshStandardMaterial({color:0xffe9cd})));
    tower.position.set(x,12,z);world.add(tower);
    for(const y of [8,17,27,32])add(x,y,z,y<25?9:7,2.6,y<25?9:7,0xd14f35);
    add(x,30,z,6.3,2.8,6.3,0xffeaae,true);
    add(x,34,z,.48,4,.48,0x1c2e3a);
    add(x,36.4,z,.9,.55,.9,0xff5a38,true);
  }
  for(let z=-24;z<end+99;z+=60){
    for(const side of [-1,1]){
      add(side*30.9,.62,z,1,1.24,60,0x374759);
      add(side*30.9,1.26,z,1.17,.12,60,tint,true);
      add(side*29.8,.02,z,.28,.03,60,0xd6eeec);
      for(let j=-27;j<=27;j+=6){
        add(side*30.3,.74,z+j,.18,.58,2.55,(j+27)%12?0xffffff:0xec9961);
        add(side*27.4,.025,z+j,.33,.02,2,0xfdd77b);
        add(side*(50+rng(27)),-3.91,z+j,3+rng(19),.02,.4,zone.ink,true);
      }
      for(let j=-18;j<22;j+=30){
        add(side*31.25,5,z+j,.35,10,.35,0x546570);
        add(side*29.65,10,z+j,3.45,.28,.37,0x606e7e);
        add(side*28.4,9.85,z+j,1.65,.21,.71,zone.lamp,true);
        add(side*31.24,3.6,z+j,.39,5.1,.39,side>0?0xe37745:0x457999);
      }
      for(let j=-21;j<24;j+=15){
        const x=side*(77+rng(30)),h=9+rng(54);
        add(x,h*.5-4,z+j,9,h,13,0x33435e);
        for(let n=1;n<h-4;n+=4.4){
          if(rng(3))add(x-side*4.55,n,z+j,.11,1.15,8,zone.lamp,true);
          if(rng(3))add(x,n,z+j-6.55,6,.92,.15,tint,true);
        }
        if(rng(4)===0)add(x,h-3.5,z+j,.65,.7,.65,0xff6663,true);
      }
      if(spec.zone===0||spec.zone===2){
        for(let j=-18;j<22;j+=13){
          const high=1+rng(spec.zone===2?4:3);
          for(let n=0;n<high;n++)freight(side*36,z+j,n);
        }
      }
      if(spec.zone===2){
        add(side*50,6,z+7,19,19,34,0x374963);
        for(let h=5;h<16;h+=3)add(side*40.35,h,z+7,.32,.75,31,zone.lamp,true);
      }
      if(side===-1)batch(true);
    }
    if(spec.zone===0||spec.zone===2)crane((z+24)%120===0?-1:1,z+18);
    if(spec.zone===1)bridge(z+15);
    if(spec.zone===3)beacon((z+24)%120===0?-42:42,z+15);
    batch(true);
  }
  // Painted start line and finish chequers.
  for(let i=0;i<28;i++)for(let j=0;j<2;j++)
    add((i-13.5)*.75,.025,end+j*.75,.75,.015,.75,(i+j)%2?0xc4dce1:0x151f28);
  for(const z of [4,10.5])add(0,.026,z,7,.02,.21,0xffda96);
  batch();
  for(let z=0;z<end;z+=2.4){
    const x=line(spec,z),a=Math.atan2(line(spec,z+1)-line(spec,z-1),2);
    add(x,.029,z,.19,.03,1.1,tint,true,0,a);
  }
  const guides=world.children.length;
  batch();
  const ribbon=world.children[guides];
  function makeGate(g,i){
    const finish=i===spec.gates.length-1;
    const unit=new THREE.Group();world.add(unit);unit.position.set(g.x,0,g.z);
    const pigment=keep(new THREE.MeshBasicMaterial({color:finish?0xffd55e:tint,toneMapped:false}));
    const taper=keep(new THREE.CylinderGeometry(.15,.68,2.4,8));
    const posts=keep(new THREE.InstancedMesh(taper,pigment,2));
    const bars=keep(new THREE.InstancedMesh(box,pigment,5));
    unit.add(posts,bars);
    const put=(mesh,idx,x,y,w=1,h=1,d=1)=>{
      const place=new THREE.Matrix4().makeScale(w,h,d);
      place.setPosition(x,y,0);mesh.setMatrixAt(idx,place);
    };
    for(const side of [0,1]){
      const x=(side?1:-1)*g.half;
      put(posts,side,x,1.22);
      put(bars,side,x,4,.16,3.8,.16);
      put(bars,2+side,x,.09,1.1,.12,1.1);
    }
    put(bars,4,0,.05,g.half*2,.02,.24);
    const mat=keep(new THREE.MeshBasicMaterial({map:texture(512,96,(c,w,h)=>{
      c.fillStyle='#0a1727';c.fillRect(0,0,w,h);
      c.fillStyle=color(finish?0xffd55e:tint);
      c.fillRect(0,0,9,h);c.fillRect(w-9,0,9,h);
      c.textBaseline='middle';c.textAlign='center';c.font='italic 900 58px system-ui';
      c.fillText(finish?'FINISH':('GATE　'+String(i+1).padStart(2,'0')),w/2,45);
    }),toneMapped:false}));
    const sign=new THREE.Mesh(keep(new THREE.PlaneGeometry(8,1.5)),mat);sign.rotation.y=Math.PI;
    sign.position.set(0,6.1,0);unit.add(sign);
    return {unit,pigment,code:finish?0xffd55e:tint};
  }
  const gates=spec.gates.map(makeGate);
  const rain=spec.zone===2?dropField(THREE,world,keep,rng):null;
  function setQuality(q){
    road.material=q>=3||spec.zone===2?detailed:diffuse;
  }
  return {cameraRange,setQuality,cull,move(s,show){
    ribbon.visible=show;
    for(const [i,{unit,pigment,code}] of gates.entries()){
      unit.visible=Math.abs(unit.position.z-s.z)<fade&&unit.position.z>s.z-6;
      pigment.color.setHex(s.rows[i]?s.rows[i].clean?0x96ffbb:0xff5836:code);
    }
    if(rain){
      rain.visible=!slow.matches;
      rain.position.set(0,14-((s.tick*.104)%19),s.z+13);
    }
  }};
}

function dropField(THREE,world,keep,rng){
  const data=new Float32Array(360*6);
  for(let i=0;i<data.length;i+=6){
    const x=rng(640)*.1-32,y=rng(38),z=rng(64)-31;
    data.set([x,y,z,x+.045,y+.75,z+.26],i);
  }
  const g=keep(new THREE.BufferGeometry());
  g.setAttribute('position',new THREE.BufferAttribute(data,3));
  const lines=new THREE.LineSegments(g,keep(new THREE.LineBasicMaterial({color:0xaccfff,transparent:true,opacity:.26,depthWrite:false})));
  world.add(lines);
  return lines;
}
