import {meshTools} from '/dev/refresh/asobi-mesh.js';

const pi=Math.PI;
const around=pi*2;
const colors=[0xffb466,0xa5e9fd,0x69efb0,0xff6540];

function beacon(T,radius) {
  const c=document.createElement('canvas');c.width=c.height=96;
  const g=c.getContext('2d');g.translate(48,48);
  const lens=g.createRadialGradient(-5,-3,0,0,0,48);
  lens.addColorStop(0,'#fff');lens.addColorStop(.34,'#f1f1f1');lens.addColorStop(.74,'#8d8d8d');
  lens.addColorStop(.92,'#494949');lens.addColorStop(1,'#050505');
  g.fillStyle=lens;g.fillRect(-48,-48,96,96);
  for(let i=0;i<9;i++){
    g.lineWidth=i%3?1:1.75;
    g.strokeStyle=i%3?'#06060633':'#fff7';
    g.beginPath();g.arc(0,0,8+i*4.35,0,around);g.stroke();
  }
  g.fillStyle='#fffc';g.beginPath();g.ellipse(-17,-19,13,4,-.54,0,around);g.fill();
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  const shell=new T.SphereGeometry(1,20,13,0,pi);
  const p=shell.getAttribute('position'),uv=shell.getAttribute('uv');
  for(let j=0;j<p.count;j++)uv.setXY(j,.5+p.getX(j)*.5,.5+p.getY(j)*.5);
  const lamp=new T.Mesh(shell,new T.MeshBasicMaterial({map,fog:false}));
  lamp.position.set(0,.32,-.369);
  lamp.rotation.y=pi;
  lamp.scale.set(radius*.8,radius*.8,radius*.29);
  return lamp;
}

// The original iris, pupil, sclera and highlights are now one convex
// surface with radial fibres, moisture and an asymmetrical slit. All
// eight eyes use a single geometry and texture.
export function optic(T,eye){
  const c=document.createElement('canvas');c.width=c.height=384;
  const ctx=c.getContext('2d');ctx.translate(192,192);
  let salt=712;
  const rand=()=>((salt=Math.imul(salt,1664525)+1013904223>>>0)/4294967296);
  const color=ctx.createRadialGradient(18,6,15,0,0,190);
  for(const [x,ink] of [[0,'#a28e6b'],[.26,'#79a59a'],[.44,'#3b5455'],[.53,'#1b2c2e'],[.56,'#d2dad0'],
    [.68,'#cad6d2'],[.89,'#95b1ac'],[1,'#537475']])color.addColorStop(x,ink);
  ctx.fillStyle=color;ctx.fillRect(-192,-192,384,384);
  for(let i=0;i<317;i++){
    ctx.save();ctx.rotate(around*i/317);
    ctx.lineWidth=.45+rand()*2.48;
    ctx.strokeStyle=i%3?'#01161468':'#f0db9186';
    ctx.beginPath();ctx.moveTo(0,-17-rand()*31);ctx.quadraticCurveTo(rand()*17-7,-64,0,-81-rand()*21);ctx.stroke();
    ctx.restore();
  }
  for(let i=0;i<39;i++){
    ctx.save();ctx.rotate(around*rand());
    ctx.strokeStyle=i%2?'#804a484f':'#5337393b';ctx.lineWidth=rand()*2.5+.5;
    ctx.beginPath();ctx.moveTo(0,-192);
    for(let j=1;j<7;j++)ctx.lineTo(rand()*22-8,-192+j*(5+rand()*8));
    ctx.stroke();ctx.restore();
  }
  ctx.fillStyle='#041014';ctx.beginPath();
  ctx.moveTo(-6,-72);ctx.bezierCurveTo(-49,-48,-43,52,-4,71);ctx.bezierCurveTo(39,57,36,-58,-6,-72);ctx.fill();
  for(const [x,y,r,t] of [[32,-50,18,'#fffff6db'],[4,-36,7,'#e7faf8be'],[-71,58,16,'#f7ecd878']]){
    ctx.fillStyle=t;ctx.beginPath();ctx.arc(x,y,r,0,around);ctx.fill();
  }
  ctx.strokeStyle='#fffcdba5';ctx.lineWidth=4;
  ctx.beginPath();ctx.arc(0,0,128,3.7,4.85);ctx.stroke();
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=3;
  const lens=new T.SphereGeometry(1,26,18);
  const p=lens.getAttribute('position'),uv=lens.getAttribute('uv');
  for(let n=0;n<p.count;n++){
    const x=p.getX(n),y=p.getY(n),z=p.getZ(n);
    p.setXYZ(n,x*1.023,y*1.154,z*(z<0?.675:.46));
    const f=z<=0?.5:.5/Math.max(.01,Math.hypot(x,y));
    uv.setXY(n,.5-x*f,.5+y*f);
  }
  lens.computeVertexNormals();
  eye.geometry.dispose();eye.material.dispose();
  eye.geometry=lens;
  eye.material=new T.MeshBasicMaterial({map,fog:false});
  return beacon(T,1);
}
export function rig(T,skull,eyes,index,template){
  const b=new (meshTools(T))();
  const hoop=new T.TorusGeometry(1,.079,5,22);
  const bolt=new T.CylinderGeometry(.5,.5,1,8);
  const copper=0xab7243,bronze=0x63432d,iron=0x263139,dark=0x10171e,bone=0x6b5f52;
  const screw=(x,y,z,tint=bronze,r=.021)=>b.add(bolt,tint,[x,y,z],[pi/2,0,0],[r,.019,r]);
  for(const eye of eyes){
    const {x,y}=eye.position,r=eye.scale.x;
    b.add(hoop,bronze,[x,y,-.331],[0,0,0],[r*1.21,r*1.32,r*1.34]);
    for(const s of [-1,1]){
      screw(x+s*r*1.24,y,-.338,copper,.015);
      const pts=[];
      for(let i=0;i<=5;i++){
        const row=i/5;
        pts.push([x+s*(r*1.11+row*.044),y+.05*row-.022,
          -.332+.017*row+.015*Math.sin(row*pi)]);
      }
      b.tube(iron,pts,.007,5,6);
    }
  }
  // Hinged jaw and riveted leather on the outer shell of the mask.
  for(const s of [-1,1]){
    const pts=[];
    for(let i=0;i<=10;i++){
      const u=i/10;
      pts.push([s*(.017+.396*u),.349-.068*u*u,-.283+.127*u*u-.034*Math.cos(4*u)]);
    }
    b.tube(iron,pts,.035,8,13);
    for(let i=2;i<=9;i+=2){
      const [x,y,z]=pts[i];screw(x,y,z-.034,bone,.019);
    }
    for(let i=0;i<2;i++){
      const x=s*(.361+.066*i);
      b.tube(i?dark:bronze,[[x,.319,-.154],[x+.084*s,.227,-.127],
        [x+.074*s,.066,-.189],[x+.046*s,-.025,-.253],[x+.051*s,-.071,-.237]],.014,7,12);
    }
    const x=.418*s;
    screw(x,-.041,-.343,copper,.053);
    b.add(hoop,dark,[x,-.041,-.352],[0,0,0],[.029,.029,.029]);
    screw(x,-.041,-.359,iron,.026);
  }
  if(index===1){
    // Twin listening funnels on the broad skull.
    for(const s of [-1,1]){
      b.lathe(iron,[.509*s,.091,-.041],[[.018,-.051],[.112,-.022],[.166,.034],[.165,.067],[.063,.012],[.012,.01]],20,[0,0,-s*pi/2]);
      b.add(hoop,copper,[.579*s,.091,-.041],[0,pi/2,0],[.17,.17,.17]);
      b.tube(iron,[[.53*s,.032,-.099],[.555*s,-.158,-.186],[.47*s,-.25,.051],[.307*s,-.131,.182]],.014,8);
    }
  }else if(index===2){
    // Three battered direction vanes behind the face.
    for(let j=0;j<3;j++)for(const s of [-1,1]){
      b.box(j===1?copper:iron,[.491*s,.125-j*.115,.042],[.262,.051,.13],[.22,.01,s*(.4-j*.088)]);
    }
  }else if(index===3){
    for(const s of [-1,1])for(let i=0;i<6;i++){
      const d=i/5;
      b.tube(i%2?bronze:iron,[[.204*s,.367,-.146],[.27*s,.444,-.037],
        [(d*.272+.059)*s,.495+d*.018,.071],[.187*s,.363,.19]],.014,6,12);
    }
  }
  const radius=index===0?.092:.063;
  b.add(bolt,iron,[0,.32,-.237],[pi/2,0,0],[radius*2,.254,radius*2]);
  b.add(hoop,copper,[0,.32,-.368],[0,0,0],[radius,radius,radius]);
  for(let j=0;j<8;j++)screw(Math.cos(j*pi/4)*radius,.32+Math.sin(j*pi/4)*radius,-.372,bone,.012);
  const shell=b.mesh(skull,new T.MeshPhongMaterial({shininess:33,specular:0x5d4e3a,fog:false}));
  const lamp=template.clone();
  lamp.material=template.material.clone();
  lamp.scale.multiplyScalar(radius);
  skull.add(lamp);
  return (time,state,still,detailed)=>{
    const near=state?state.mood==='hunt':false;
    const heard=state?.mood==='lure';
    // The face, limbs and pursuit bearings are unchanged at distance.
    shell.visible=lamp.visible=detailed;
    lamp.material.color.set(near?0xff4735:heard?0xdefff1:colors[index]);
    if(!near&&!heard)lamp.material.color.multiplyScalar(state?.seen ? .98 : .52);
    for(const eye of eyes){
      eye.rotation.y=still?0:.214*Math.sin(5*time+index)+.061*Math.sin(22*time);
      eye.rotation.x=still?0:.059*Math.sin(7*time);
    }
    if(state&&!still){
      skull.rotation.z+=heard?.27:near?-.128:0;
      skull.rotation.x+=near?.149:0;
    }
  };
}
