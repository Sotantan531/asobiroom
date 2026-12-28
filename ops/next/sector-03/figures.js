import * as T from '/dev/refresh/billiards/vendor/three.module.min.js';

const {sin,cos,PI,abs,max,min}=Math;
const tau=PI*2;
const ivory=0xffffff, seam=0x998d79, knit=0x93928a, wool=0x575755, trim=0x363531;
const V=T.Vector3;

// Only a moving figure ever samples the centre of this map. All dimensions
// are millimetres relative to the eye line, including the relief below.
function enamel(eyesOnly=false){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=768;
  const c=canvas.getContext('2d');
  c.fillStyle=eyesOnly?'#000':'#fff';c.fillRect(0,0,768,768);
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
    grad.addColorStop(0,color);grad.addColorStop(1,eyesOnly?'#0000':'#ffffff00');
    c.fillStyle=grad;c.fillRect(-1,-1,2,2);c.restore();
  }
  function disk(x,y,r,col){
    c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  }
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    if(eyesOnly){
      disk(31,2,2.7,'#fff');
      wash(31,2,6.5,6.5,'#dfffffc0');
    }else{
      wash(33,3,35,32,'#242633');
      wash(34,3,30,26,'#14151a');
      wash(39,-7,22,23,'#222330c0');
      brush('#352e30','M10 1 C12 25 48 29 56 6 C58 -17 18 -26 10 1');
      brush('#050609','M11 2 C15 24 50 26 55 6 C56 -16 19 -24 11 2');
      brush('#000105','M14 3 C17 23 48 23 53 6 C52 -15 20 -20 14 3');
      brush('#4e4947','M10 0 Q8 17 27 22 M43 -11 L51 -10 L55 -6',.52);
      // Tiny hairline fractures run out from the sockets into the glaze.
      brush('#504c50',side>0?'M41 18 l4 9 -1 8 5 6 -1 3 7 12 M51 48 l9 3 3 6':
        'M48 16 l6 11 4 2 3 7 M14 8 l-3 7 1 9 -5 9',.57);
      brush('#585052',side>0?'M23 -12 l-1 -7 3 -5 -2 -4':'M38 -13 l-5 -7 1 -8 -3 -2',.37);
      brush('#7f6d6c','M55 -24 Q44 -41 27 -44',1.2);
      wash(49,-35,13,19,'#302c32be');
      wash(18,-63,39,32,'#312c33be');
    }
    c.restore();
  }
  if(!eyesOnly){
    const grin='M-59 -22 C-43 -50 34 -61 59 -19 C48 -49 32 -81 -1 -81 C-30 -81 -49 -50 -59 -22';
    const split=brush('#08070a',grin);
    brush('#44363b',grin,.74);
    brush('#58484b','M-52 -39 l-8 9 -1 6 -5 5 M50 -39 l5 4 1 4 7 6',.58);
    c.save();c.clip(split);
    // Uneven porcelain teeth follow both lips into the dark cavity.
    for(let i=-8;i<=8;i++){
      const x=6*i, top=-47+.007*x*x, low=-81+.014*x*x;
      const depth=10+1.8*sin(9*i);
      const paint=c.createLinearGradient(0,top,0,top-depth);
      paint.addColorStop(0,'#2e2426');paint.addColorStop(.55,'#d3c9ba');paint.addColorStop(1,'#f6edda');
      brush(paint,'M'+(x-2.8)+' '+(top+3)+' l5.6 0 -.3 '+(-depth)+' q-2 -3 -4.4 -2 Z');
      brush('#948884','M'+(x-2.7)+' '+(low-3)+' l5.2 0 -.5 -1 -1 '+(10+sin(i))+' q-2 1 -3 -1 Z');
    }
    c.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

// A smooth cubic spline traces the entire unbroken shell from the chin
// to the crown. No separate jaw, eye sockets, lips or ears at rest.
const profile=[];
const shell=[
  [-111,0,0,57],[-108,23,19,50],[-90,53,55,25],[-58,69,79,5],
  [-20,78,88,0],[12,79,96,-2],[56,85,101,-6],
  [95,69,82,-11],[117,40,47,-13],[122,0,0,-13]
];
for(let i=0;i<shell.length-1;i++){
  const a=shell[max(i-1,0)],b=shell[i],c=shell[i+1],d=shell[min(i+2,shell.length-1)];
  for(let j=0;j<5;j++){
    const t=j/5;
    profile.push(b.map((v,k)=>
      ((1-t)**3*a[k]+(4-6*t*t+3*t**3)*v+(1+3*t+3*t*t-3*t**3)*c[k]+t**3*d[k])/6));
  }
}
profile.push([122,3,4,-13]);

// A single indexed mesh per pose. Bake rigid transforms once, then instance
// the poses, including the exact stride at which an approaching figure froze.
function sculpt(pose,phase,awake){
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
        const shade=detail&&cos(a)>.1?detail(p):1;
        // Route UVs around the edge of the portrait before switching to
        // the unpainted patch. No eyes can bleed onto the rear of the head.
        if(!detail||cos(a)<-.56)uv.push(.01,.01);
        else if(cos(a)<-.32)uv.push(sin(a)>0?.99:.01,.01);
        else if(cos(a)<.1)uv.push(sin(a)>0?.99:.01,.5+p.y/256);
        else uv.push(.5+p.x/256,.5+p.y/256);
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
  loft(head,profile,ivory,awake?64:48,awake?p=>{
    const x=abs(p.x),y=p.y;
    const g=(u,v,w,h)=>Math.exp(-(((x-u)/w)**2+((y-v)/h)**2));
    const orbit=g(33,3,21,17);
    const mouth=g(0,-61+.011*x*x,51,12);
    p.z+=-22*orbit-18*mouth+4*g(34,22,24,8)+5*g(41,-23,24,13)
      +3*g(0,-83,29,7)-4*g(54,-39,10,17);
    return 1-.55*orbit-.64*mouth;
  }:null);
  loft(torso,[[487,62,51],[530,48,44],[575,42,42],[615,41,43,3],[667,49,51]],ivory,16);
  loft(torso,[[533,48,45],[536,48,45]],seam,16);
  // Tuck into the waistband in pelvis space even when the chest pitches.
  loft(torso,[[84,123,83,run?-17:0],[109,125,90,run?-15:0],[140,119,94],[190,125,96],[274,146,111,6],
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
  const material=new T.MeshStandardMaterial({map:enamel(),vertexColors:true,roughness:.45,
    emissive:0xffffff,emissiveMap:enamel(true)});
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
    for(const {x,z,yaw,pose,stride,awake} of actors){
      const frame=stride>0?Math.floor(stride/1.8*16)%16:-1;
      const changed=frame>=0||awake===true;
      const id=frame<0?pose+(changed?24:0):8+frame;
      if(!batches.has(id)){
        const mesh=sculpt(frame<0?pose:0,frame<0?null:frame/16,changed);
        batches.set(id,batch(mesh,material));
      }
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
    material.emissiveMap.dispose();
    for(const m of [shade,material]){m.map.dispose();m.dispose();}
    batches.clear();
  }
  return {draw,dispose};
}
