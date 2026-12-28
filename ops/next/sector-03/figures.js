import * as T from '/dev/refresh/billiards/vendor/three.module.min.js';

const {sin,cos,PI,abs,max,min}=Math;
const tau=PI*2;
const ivory=0xf2e8d8, seam=0x998d79, knit=0x93928a, wool=0x575755, trim=0x363531;
const V=T.Vector3;

// Printed features on a neutral, closed-mouth display head. Coordinates in
// mm relative to the eye line, also used for sculpting the face below.
function enamel(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=768;
  const c=canvas.getContext('2d');
  c.fillStyle='#fff';c.fillRect(0,0,768,768);
  c.setTransform(3,0,0,-3,384,384);
  function brush(color,path,width=0){
    const p=new Path2D(path);
    if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke(p);}
    else{c.fillStyle=color;c.fill(p);}
    return p;
  }
  function wash(x,y,w,h,color){
    c.save();c.translate(x,y);c.scale(w,h);
    const grad=c.createRadialGradient(0,0,0,0,0,1);
    grad.addColorStop(0,color);grad.addColorStop(1,'#ffffff00');
    c.fillStyle=grad;c.fillRect(-1,-1,2,2);c.restore();
  }
  function disk(x,y,r,col){
    c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  }
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    wash(44,-24,28,23,'#cd756744');
    wash(30,5,26,17,'#79594377');
    wash(15,-26,7,11,'#7959434f');
    wash(9,-34,5,2.3,'#5d3e2fcc');
    brush('#665145','M12 16 Q13 21 23 22 Q39 28 54 15 C36 26 27 18 12 16');
    brush('#99765c','M16 6 Q29 17 46 5',.6);
    const outline='M15 -1 Q28 11 46 2 Q32 -9 15 -1';
    const eye=brush('#fffdfb',outline);
    c.save();c.clip(eye);
    disk(30.5,1,6.7,'#2f2b29');disk(30.5,1,5.8,'#735645');
    for(let i=0;i<36;i++){
      const t=tau*i/36;
      disk(30.5+4.6*sin(t),1+4.6*cos(t),.58,i%2?'#ab825b':'#443228');
    }
    disk(30.5,1,3.9,'#181515');disk(30.5+side*2,3,1.18,'#fff');
    disk(30.5-side*2,-2,.48,'#ecd9b6');c.restore();
    brush('#795d54',outline,.52);
    brush('#342722','M15 -1 Q27 11 46 2 L51 4 Q48 0 43 1 Q29 8 15 -1');
    for(let i=0;i<6;i++)brush('#342722','M'+(34+2*i)+' '+(5-.43*i)+'l2 2',.43);
    c.restore();
  }
  wash(0,-68,21,7,'#77524a5a');
  brush('#a45f59','M-23 -54 C-7 -52 -9 -48 0 -51 C9 -48 7 -52 23 -54 Q0 -62 -23 -54');
  brush('#be807a','M-23 -54 Q0 -60 23 -54 Q0 -70 -23 -54');
  brush('#653b3a','M-23 -54 Q0 -58 23 -54',.8);
  wash(0,-59,10,1.6,'#fff9');
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

// A single indexed mesh per pose. Bake rigid transforms once, then instance
// the poses, including the exact stride at which an approaching figure froze.
function sculpt(pose,phase){
  const vertices=[],colors=[],uv=[],indices=[];
  function joint(parent,x,y,z,pitch=0,yaw=0,roll=0){
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
    m.setPosition(x,y,z);
    return parent?m.premultiply(parent):m;
  }
  // Rings from bottom to top: height, half width/depth, centre z/x.
  function loft(m,rings,tint,n=12,detail=null){
    const color=new T.Color(tint),p=new V();
    const start=vertices.length/3;
    for(let i=0;i<rings.length;i++){
      const [y,w,d,z=0,x=0]=rings[i];
      for(let j=0;j<n;j++){
        let a=tau*j/n;
        if(detail)a-=.55*sin(a);
        p.set(x+sin(a)*w,y,z+cos(a)*d);
        const paint=detail&&cos(a)>.1;
        const shade=paint?detail(p):1;
        if(paint)uv.push(.5+p.x/256,.5+p.y/256);
        else uv.push(.01,.01);
        p.applyMatrix4(m).multiplyScalar(.001);
        vertices.push(p.x,p.y,p.z);
        colors.push(color.r*shade,color.g*shade,color.b*shade);
        const b=start+i*n+j,k=start+i*n+(j+1)%n;
        if(i)indices.push(b-n,k-n,k,b-n,k,b);
      }
    }
    // Split cap normals at each seam to avoid a diagonal crease across
    // the curved shell where an elbow, knee or cuff ends.
    for(const end of [false,true]){
      const origin=end?start+(rings.length-1)*n:start;
      const cap=vertices.length/3;
      for(let j=origin;j<origin+n;j++){
        vertices.push(vertices[3*j],vertices[3*j+1],vertices[3*j+2]);
        colors.push(colors[3*j],colors[3*j+1],colors[3*j+2]);
        uv.push(uv[2*j],uv[2*j+1]);
      }
      for(let j=1;j<n-1;j++){
        if(end)indices.push(cap,cap+j,cap+j+1);
        else indices.push(cap,cap+j+1,cap+j);
      }
    }
  }
  function oval(m,x,y,z,w,h,d,color,n=10){
    loft(m,[-1.45,-.86,-.37,.37,.86,1.45].map(a=>[y+sin(a)*h,w*cos(a),d*cos(a),z,x]),color,n);
  }
  const run=phase!==null;
  const beat=run?sin(phase*tau):0;
  const stance=[0,42,-28,18,-39,40,-21,16][pose];
  const hipY=run?884+24*sin(phase*tau*2-PI/6):935;
  const hip=joint(null,run?0:stance,hipY,0);
  const torso=joint(hip,0,0,0,run?.18:0,run?-.14*beat:-stance*.002,run?0:stance*.0014);
  const head=joint(torso,0,705,12,run?-.17:[0,.03,.1,-.06,.12,.02,-.08,0][pose],
    run?.12*beat:[0,.63,-.33,.08,-.67,-.09,.39,-.43][pose],run?0:[0,.03,-.1,.16,0,-.2,.14,-.08][pose]);
  loft(head,[
    [-109,12,16,54],[-105,28,28,43],[-98,41,38,35],[-87,51,51,26],
    [-77,58,62,18],[-68,63,69,12],[-62,66,73,9],[-58,67,74,8],
    [-54,69,75,7],[-50,70,76,6],[-45,72,78,5],[-39,73,80,4],
    [-35,74,82,3],[-31,75,84,2],[-27,76,86,1],[-22,77,87,1],
    [-16,78,88,1],[-10,78,89,0],[-5,78,90,0],[0,78,90,0],
    [5,78,91,0],[11,79,92,0],[18,79,94,-1],[26,80,96,-2],
    [38,81,98,-4],[53,81,98,-6],[69,78,93,-8],[84,72,85,-10],
    [99,61,71,-11],[110,47,55,-12],[117,29,35,-13],[121,10,13,-13]
  ],ivory,48,p=>{
    const x=abs(p.x),y=p.y;
    const g=(u,v,w,h)=>Math.exp(-(((x-u)/w)**2+((y-v)/h)**2));
    const orbit=g(32,1,20,11);
    p.z+=15*g(0,-11,9,26)+12*g(0,-28,9,8)+8*g(10,-31,6,5)
      +5*g(46,-23,22,14)+5*g(34,17,24,10)-8*orbit+4*g(31,0,14,6)
      +6*g(0,-56,23,7)+8*g(0,-91,30,12)-3*g(54,-51,12,22);
    return 1-.11*orbit-.17*g(8,-35,12,4)-.09*g(0,-68,20,6);
  });
  for(const s of [-1,1]){
    oval(head,78*s,-15,-4,10,27,14,ivory);
    oval(head,83*s,-15,0,6,17,9,0xd7c9b7);
  }
  loft(torso,[[487,62,51],[530,48,44],[575,42,42],[615,41,43,3],[667,49,51]],ivory,16);
  loft(torso,[[533,48,45],[536,48,45]],seam,16);
  loft(torso,[[31,157,112],[79,138,101],[140,119,94],[190,125,96],[274,146,111,6],
    [330,162,123,13],[374,167,117,10],[430,174,101,4],[463,184,91],[485,163,76],
    [502,113,62],[511,66,54]],knit,22);
  loft(torso,[[506,70,57],[520,54,49],[527,52,47]],wool,16);
  loft(hip,[[-73,128,95,-7],[-34,168,122,-5],[14,171,121],[68,149,111],[90,139,105]],wool,20);
  loft(hip,[[78,145,109],[104,135,102]],trim,20);

  for(const s of [-1,1]){
    // Two-bone solve keeps the shoe soles planted; swing lifts the free foot.
    const q=run?(phase+(s<0?.5:0))%1:0;
    const swing=max(0,(q-.33)/.67);
    const forward=run?(swing? -297*cos(PI*swing):297-1800*q):s*(45+abs(stance));
    const height=hipY-75-(run?158*sin(PI*swing):0);
    const dx=(run?0:s*(pose===3?64:14)-stance);
    const d=Math.hypot(dx,height);
    const knee=Math.acos(min(1,(d*d+forward*forward-440**2-430**2)/(2*440*430)));
    const hipAngle=-Math.atan2(forward,d)-Math.atan2(430*sin(knee),440+430*cos(knee));
    const leg=joint(hip,s*82,0,0);
    const thigh=joint(joint(leg,0,0,0,0,0,Math.atan2(dx,height)),0,0,0,hipAngle);
    const shin=joint(thigh,0,-440,0,knee);
    const shoe=joint(shin,0,-430,0,-hipAngle-knee,0,-Math.atan2(dx,height));
    loft(thigh,[[-452,54,57],[-407,56,62],[-374,59,59],[-294,65,69],[-161,77,85],[-76,82,95],[-23,83,94],[21,76,82]],wool);
    loft(shin,[[-402,43,46],[-389,48,48],[-359,45,47],[-238,51,57,-4],[-133,58,63,-7],[-61,52,56],[-8,56,61],[31,49,51]],wool);
    loft(shoe,[[-75,49,122,68],[-62,51,124,68],[-42,49,119,65],[-30,43,96,46],[-14,38,64,14],[24,37,45],[65,37,42]],trim,14);

    // Shoulder pitch / outspread / elbow flexion / inward turn. Each side
    // articulates independently and the upper body counter-rotates in motion.
    const rest=[.08,.13,-.22,0],hipHand=[.14,.54,-1.08,-1.05],present=[-.22,.23,-1.24,.19];
    const poses=[[rest,rest],[hipHand,rest],[rest,present],[present,present],
      [[-.88,.59,-1.55,.3],rest],[rest,hipHand],[[-.42,.16,-2.1,-.42],rest],
      [rest,[-1.25,.26,-.16,.1]]];
    const [pitch,spread,flex,turn]=run?[.67*cos(tau*q)+.27,.22,-1.37,-.22]:poses[pose][+(s>0)];
    const arm=joint(torso,s*181,454,0,pitch,0,s*spread);
    const forearm=joint(joint(arm,0,-299,0,0,turn*s),0,0,0,flex);
    const hand=joint(forearm,0,-268,0,.12,.12*s,-.05*s);
    loft(arm,[[-296,32,32],[-234,35,38],[-145,44,49],[-65,49,55],[0,47,51]],ivory);
    loft(arm,[[-142,51,56],[-129,50,57],[-55,60,67],[-1,60,64],[32,39,44],[40,23,25]],knit);
    loft(arm,[[-144,52,57],[-135,52,57]],wool);
    oval(forearm,0,0,0,33,33,33,0xdbcbb6);
    loft(forearm,[[-266,21,24],[-209,24,26],[-148,30,33],[-82,36,41],[-50,37,40],[-14,32,33]],ivory);
    loft(forearm,[[-269,21,24],[-265,21,24]],seam);
    loft(hand,[[-84,15,34],[-65,20,36],[-39,18,33],[-23,16,24],[3,20,22]],ivory,10);
    const thumb=joint(hand,0,-34,22,-.51,0,-.36*s);
    loft(thumb,[[-63,5,6],[-57,8,9],[-36,10,10],[3,13,14]],ivory,7);
    for(let j=0;j<4;j++){
      const length=[77,87,82,66][j];
      const finger=joint(hand,0,-78,25-17*j,(j-1.5)*.04,0,-.1*s);
      loft(finger,[[-length,4,4,0,-13*s],[5-length,6,6,0,-12*s],[-length*.62,7,7,0,-4*s],[1,8,8]],ivory,7);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  // A captured stride can be held indefinitely. Lower the flight frames
  // until the closest sole rests on the floor.
  if(run){
    g.computeBoundingBox();
    g.translate(0,-g.boundingBox.min.y,0);
  }
  g.computeVertexNormals();
  return g;
}

function contact(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const c=canvas.getContext('2d');
  const gradient=c.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'#000e');gradient.addColorStop(.45,'#0006');gradient.addColorStop(1,'#0000');
  c.fillStyle=gradient;c.fillRect(0,0,64,64);
  return new T.CanvasTexture(canvas);
}
export function figures(scene){
  const material=new T.MeshStandardMaterial({map:enamel(),vertexColors:true,roughness:.45});
  const shade=new T.MeshBasicMaterial({map:contact(),transparent:true,depthWrite:false});
  const batches=new Map();
  const root=new T.Object3D();
  const batch=(geometry,mat)=>{
    const m=new T.InstancedMesh(geometry,mat,64);
    m.count=0;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(m);
    return m;
  };
  const shadow=batch(new T.PlaneGeometry(1,1.2).rotateX(-PI/2).translate(0,.008,.045),shade);
  function draw(actors){
    for(const m of batches.values())m.count=0;
    shadow.count=0;
    for(const {x,z,yaw,pose,stride} of actors){
      const frame=stride>0?Math.floor(stride/1.8*16)%16:-1;
      const id=frame<0?pose:8+frame;
      if(!batches.has(id))batches.set(id,batch(sculpt(frame<0?pose:0,frame<0?null:frame/16),material));
      const m=batches.get(id);
      root.position.set(x,0,z);
      root.rotation.y=PI-yaw;
      root.updateMatrix();
      m.setMatrixAt(m.count++,root.matrix);
      shadow.setMatrixAt(shadow.count++,root.matrix);
    }
    for(const m of [shadow,...batches.values()]){
      m.visible=!!m.count;
      if(m.visible){
        m.instanceMatrix.needsUpdate=true;
        m.computeBoundingSphere();
      }
    }
  }
  function dispose(){
    for(const m of [shadow,...batches.values()]){
      scene.remove(m);m.geometry.dispose();m.dispose();
    }
    for(const m of [shade,material]){m.map.dispose();m.dispose();}
    batches.clear();
  }
  return {draw,dispose};
}
