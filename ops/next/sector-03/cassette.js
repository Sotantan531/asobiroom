// Hardware for the lost broadcasting floor. All tapes, brasswork, dials,
// badges and type are generated locally. The circular reel slots are open.
import * as T from '/dev/refresh/billiards/vendor/three.module.min.js';
import {foundry} from '../sector-01/foundry.js';

export const pi=Math.PI;
export const tint=color=>new T.Color(color);
export const mount=(x,y,z,angle=0)=>{
  const pose=new T.Object3D();
  pose.position.set(x,y,z);pose.rotation.y=angle;
  pose.updateMatrixWorld();
  return pose;
};
export function paper(w,h,draw,key=303) {
  let seed=key;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  draw(c,w,h,random);
  const img=c.getImageData(0,0,w,h);
  for(let i=0;i<img.data.length;i+=4){
    const v=(random()-.5)*16;
    for(let j=0;j<3;j++)img.data[i+j]+=v;
  }
  c.putImageData(img,0,0);
  const t=new T.CanvasTexture(canvas);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  t.wrapS=t.wrapT=T.RepeatWrapping;
  return t;
}
export function sign(text,sub,bg='#1c3931',fg='#f9e2b7',square=false) {
  const map=paper(square?320:704,square?320:216,(c,w,h)=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    c.strokeStyle=fg;c.lineWidth=3;
    c.strokeRect(10,10,w-20,h-20);
    c.lineWidth=1;c.strokeRect(15,15,w-30,h-30);
    c.fillStyle=fg;
    c.textAlign='center';c.textBaseline='middle';
    c.font=square?'bold 175px Georgia,serif':'700 97px "Yu Mincho",serif';
    c.fillText(text,w/2,h*(sub?.416:.52),w-48);
    if(sub) {
      c.font=square?'bold 35px system-ui':'bold 29px system-ui';
      c.fillText(sub,w/2,h*.799,w-41);
    }
    for(const u of [22,w-22])for(const v of [22,h-22]) {
      c.fillStyle='#eddcab';c.beginPath();c.arc(u,v,4,0,pi*2);c.fill();
      c.fillStyle='#4a2b13';c.fillRect(u-3,v-.8,6,1.6);
    }
  });
  return new T.MeshBasicMaterial({map,side:T.DoubleSide});
}
function meterPlate() {
  const tex=paper(384,196,(c,w,h)=>{
    c.fillStyle='#dbbf86';c.fillRect(0,0,w,h);
    c.translate(192,214);
    for(let i=-15;i<=15;i++){
      c.save();c.rotate(i*.048);
      c.fillStyle=i<8?'#271f15':'#962412';
      c.fillRect(-2,-183,4,i%5===0?28:16);
      if(i%5===0) {
        c.font='bold 17px serif';c.textAlign='center';
        c.fillText(String(i),0,-137);
      }
      c.restore();
    }
    c.fillStyle='#3c301f';c.font='bold 34px serif';c.textAlign='center';c.fillText('VU',0,-67);
  });
  return new T.MeshBasicMaterial({map:tex});
}
function wheel() {
  const disk=new T.Shape();
  const arc=2*pi/3;
  disk.absarc(0,0,.263,0,2*pi,false);
  for(let i=0;i<3;i++){
    const slot=new T.Path();
    const a=arc*i;
    slot.absarc(.137*Math.cos(a),.137*Math.sin(a),.069,0,2*pi,true);
    disk.holes.push(slot);
  }
  return new T.ExtrudeGeometry(disk,{curveSegments:18,steps:1,depth:.012,bevelEnabled:true,bevelSize:.0027,bevelThickness:.0027,bevelSegments:2});
}
export function materials() {
  const enamel=(color,specular=0x857c70,shininess=32)=>new T.MeshPhongMaterial({color,specular,shininess});
  return {
    metal:enamel(0x66706d),bronze:enamel(0xd6924d,0xffdea3,56),reel:enamel(0xe5ddd1,0xc5d7d6,83),
    body:enamel(0x344645,0x526b65),ink:enamel(0x120f11,0x251f1f),brown:enamel(0x4b281b),
    paper:enamel(0xcaa978,0x28201f),rubber:enamel(0x242323,0x201d18),
    green:new T.MeshBasicMaterial({color:0x75f9cf}),red:new T.MeshBasicMaterial({color:0xff5330}),
    ivory:new T.MeshBasicMaterial({color:0xffdfad}),meter:meterPlate(),wheel:wheel(),
  };
}

export function reelDeck(b,dyn,m,t) {
  const rear=mount(t.x,0,t.z,t.angle);
  const part=(which,mat,x,y,z,w,h,d,r,shade)=>b[which](mat,[x,y,z],[w,h,d],r,rear,shade);
  const box=(...args)=>part('box',...args);
  const pin=(mat,x,y,z,r,depth)=>part('tube',mat,x,y,z,r,depth,r,[pi/2,0,0]);
  const print=(mat,x,y,z,w,h)=>part('flat',mat,x,y,z,w,h,1);
  box(m.ink,0,1.166,-.054,1.88,2.33,.714);
  box(m.body,0,1.26,.25,1.67,2.08,.155);
  for(const side of [-1,1]){
    box(m.brown,.892*side,1.182,.02,.13,2.37,.912);
    box(m.bronze,.894*side,1.18,.476,.028,2.33,.018);
    for(const y of [.22,1.044,1.42,2.257])pin(m.reel,side*.781,y,.337,.022,.014);
    for(let i=0;i<12;i++)box(m.ink,.36*side,.26+i*.022,.332,.49,.013,.016);
    box(m.ink,side*.547,.873,.341,.413,.235,.027);
    print(m.meter,side*.547,.873,.361,.374,.2);
    pin(m.ink,side*.619,.627,.355,.131,.058);
    pin(m.reel,side*.619,.627,.389,.1,.035);
    box(m.ink,side*.625,.65,.41,.013,.045,.009,[0,0,-.31]);
  }
  for(const k of [-2,-1,0,1,2]){
    box(m.ink,k*.104,.667,.348,.101,.108,.033);
    box(k===-2?m.bronze:m.reel,k*.104,.671,.381,.081,.091,.04);
  }
  print(sign('録音機 '+t.label,'G I N R E I   /   '+t.label+'   03','#1c302c'),0,2.007,.353,.921,.284);
  part('ball',m.red,.694,2.018,.36,.046,.046,.03);
  const rotors=[],needles=[];
  for(const side of [-1,1]){
    const x=.362*side;
    pin(m.bronze,x,1.52,.356,.527,.061);
    pin(m.ink,x,1.52,.409,side<0?.478:.271,.061);
    const attachment=new T.Object3D();rear.add(attachment);attachment.position.set(x,1.52,.447);
    dyn.add(m.wheel,m.reel,[0,0,0],[1,1,1],undefined,attachment);
    dyn.tube(m.bronze,[0,0,.024],[.132,.031,.132],[pi/2,0,0],attachment);
    dyn.tube(m.ink,[0,0,.045],[.066,.021,.066],[pi/2,0,0],attachment);
    for(const turn of [0,pi/3,2*pi/3])dyn.box(m.rubber,[0,0,.057],[.09,.012,.008],[0,0,turn],attachment);
    dyn.ball(m.ink,[.101,.164,.016],[.021,.021,.01],undefined,attachment);
    rotors.push(attachment);
    const hand=new T.Object3D();
    rear.add(hand);hand.position.set(side*.547,.763,.367);
    dyn.box(m.ink,[0,.091,0],[.004,.177,.004],undefined,hand);
    needles.push(hand);
  }
  // Brown magnetic ribbon passes the guides, erase head and pressure roller.
  for(const [x,y,r] of [[-.71,1.073,.076],[-.344,.947,.053],[.33,.947,.061],[.691,1.079,.076]]) {
    pin(m.rubber,x,y,.402,r,.093);
    pin(m.reel,x,y,.454,r*.56,.021);
  }
  box(m.ink,0,1.067,.388,.526,.211,.094);
  box(m.reel,0,1.074,.438,.471,.162,.015);
  for(let i=-4;i<=4;i++)box(m.ink,.042*i,1.069,.455,.023,.068,.014);
  const ribbon=[[-.579,1.59],[-.749,1.067],[-.365,.918],[.343,.916],[.729,1.066],[.478,1.557]];
  for(let i=1;i<ribbon.length;i++){
    const [x,y]=ribbon[i-1],[u,v]=ribbon[i];
    box(m.brown,(x+u)/2,(y+v)/2,.411,Math.hypot(u-x,v-y),.009,.029,[0,0,Math.atan2(v-y,u-x)]);
  }
  const lamp=new T.Object3D();rear.add(lamp);
  lamp.position.set(-.694,2.018,.36);
  dyn.ball(m.green,[0,0,0],[.073,.073,.056],undefined,lamp);
  rear.updateMatrixWorld(true);
  return (time,on,reduce)=>{
    lamp.scale.setScalar(on?1:.001);
    for(let i=0;i<2;i++){
      const phase=on&&!reduce?time*(i?5.29:3.42):0;
      rotors[i].rotation.z=phase;
      needles[i].rotation.z=phase?.12+.24*Math.sin(phase*4):.51;
    }
    rear.updateMatrixWorld(true);
  };
}

export function tagBoard(scene,badge) {
  const group=new T.Group();scene.add(group);
  const k=foundry(T,group);
  const brass=new T.MeshPhongMaterial({color:0xf8cb89,shininess:55});
  const black=new T.MeshPhongMaterial({color:0x3d251d});
  const rim=new T.MeshBasicMaterial({color:0xeca76d});
  const plate=sign(badge.label,badge.time,'#125450','#f6e9ce',true);
  k.box(black,[0,.051,0],[.441,.102,.313]);
  k.box(brass,[0,.115,0],[.33,.029,.19]);
  k.tube(brass,[0,.245,0],[.032,.247,.032]);
  k.box(rim,[0,.474,0],[.44,.44,.045]);
  for(const side of [-1,1])k.flat(plate,[0,.474,.024*side],[.417,.417,1],[0,side===1?0:pi,0]);
  for(let i=0;i<4;i++){
    k.tube(brass,[.133,.12+i*.015,.119],[.096,.019,.096]);
    k.ball(brass,[-.119,.121+i*.019,.082],[.037,.03,.037]);
  }
  k.fix();
  group.position.set(badge.x,badge.y+.006,badge.z);
  return group;
}

export function disposeTree(scene) {
  const assets=new Set();
  scene.traverse(node=>{
    if(node.geometry)assets.add(node.geometry);
    for(const m of [node.material].flat()){
      if(!m)continue;
      for(const texture of ['map','emissiveMap','normalMap','roughnessMap','bumpMap'])if(m[texture])assets.add(m[texture]);
      assets.add(m);
    }
    if(node.isInstancedMesh)assets.add(node);
    if(node.isLight&&node.shadow)assets.add(node.shadow);
  });
  for(const asset of assets)asset.dispose();
  scene.removeFromParent();
  scene.clear();
}
