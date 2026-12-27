import {scenery} from './scenic.js';
import {meshTools} from '../../asobi-mesh.js?v=20261220';
import {TOP,PITCH} from '../../gravity-crash/assembly.js?v=20261220';
import {D,W,TIER} from './statics.js';
import {trims} from './ledger.js';
import {zones,clamp,random,direction} from './catalog.js';

const dark=0x101c36,blue=0x253453,alloy=0x869ab7,pearl=0xc5e5ee,amber=0xfbb441;
const tau=Math.PI*2;
const flat=[-Math.PI/2,0,0];
const cut=(a,b,r)=>[[-a+r,-b],[a-r,-b],[a,-b+r],[a,b-r],[a-r,b],[-a+r,b],[-a,b-r],[-a,-b+r]];
function finish(T,b,g,light=false,staticSurface=false){
  const paint=light?new T.MeshBasicMaterial({toneMapped:false}):new T.MeshStandardMaterial({metalness:.39,roughness:.43});
  const mesh=b.mesh(g,paint);
  mesh.castShadow=!light;
  mesh.receiveShadow=!light;
  mesh.userData.stageStatic=staticSurface;
  return mesh;
}
// Called while the pilot's existing three batches are still being built.
export function tuning(T,b,metal,emit,id){
  const [,,accent,shade]=trims[id];
  // Brushed service collar on aerial, two bands of enamel and exposed rivets.
  metal.lathe(pearl,[.258,.52,-.137],[[.043,-.056],[.055,-.04],[.056,.023],[.049,.04],[.04,.043]],12,[0,0,-.401]);
  for(const side of [-1,1]){
    b.tube(shade,[[side*.473,.18,.324],[side*.398,.333,.248],[side*.352,.409,.126],[side*.348,.432,-.09]],.022,6,7);
    b.tube(accent,[[side*.47,.184,.341],[side*.396,.348,.251],[side*.347,.429,.124],[side*.337,.443,-.083]],.011,5,8);
    const dir=[0,0,-side*Math.PI/2];
    metal.lathe(alloy,[side*.642,-.008,.014],[[.12,0],[.142,0],[.142,.011],[.121,.011]],16,dir);
    for(let j=0;j<6;j++){
      const a=j*tau/6;
      metal.lathe(dark,[side*.656,-.008+.132*Math.cos(a),.014+.132*Math.sin(a)],
        [[.008,0],[.011,.004],[.009,.009],[0,.009]],6,dir);
    }
    for(let j=0;j<3;j++)emit.box(accent,[side*.241,.137-j*.068,-.481],[.102,.017,.015]);
  }
  // Fine pressure ticks on the lower corners of the display.
  for(const s of [-1,1])for(let i=0;i<3;i++)
    b.box(shade,[s*(.355-i*.026),-.164,.484+i*.008],[.012,.035,.017],[0,s*.28,-s*.31]);
}

function rack(T,Batch,tiers,glow){
  if(!tiers.length)return;
  const b=new Batch(),l=new Batch();
  for(const y of [-1,1]){
    b.plate(blue,[0,y*(TIER-.15)*.5-.063,0],cut(W*.5-.014,D*.5-.014,.146),.126,.012,flat);
  }
  const bolt=new T.CylinderGeometry(.042,.042,.041,6);
  for(const x of [-1,1])for(const z of [-1,1]){
    const sx=x*(W*.5-.25),sz=z*(D*.5-.25);
    b.box(alloy,[sx,0,sz],[.264,TIER-.3,.264]);
    b.box(dark,[sx,0,sz+.133*z],[.119,TIER-.3,.023]);
    for(const y of [-1,1]){
      b.box(0x456287,[sx,.483*y,sz],[.392,.199,.392]);
      b.add(bolt,pearl,[sx,.483*y,sz+z*.202],[Math.PI/2,0,0]);
    }
  }
  for(let j=0;j<4;j++){
    const span=(j%2?D:W)-.53;
    for(const group of [b,l])group.space([0,0,0],[0,j*Math.PI*.5,0]);
    const z=(j%2?W:D)*.5-.21;
    for(let k=0;k<4;k++){
      const dx=span*.25,dy=TIER-.386;
      const p=(k-1.5)*dx,tilt=(k%2?-1:1)*Math.atan2(dy,dx);
      b.box(k%2?amber:0xd57824,[p,0,z],[Math.hypot(dx,dy),.11,.112],[0,0,tilt]);
      b.box(0x704923,[p,0,z+.062],[Math.hypot(dx,dy)*.78,.038,.021],[0,0,tilt]);
    }
    for(const y of [-1,1]){
      l.box(glow,[0,y*(TIER-.15)*.5,z+.212],[span-.3,.029,.018]);
      for(const x of [-1,1])l.box(0xffebc1,[x*span*.468,y*(TIER-.15)*.5,z+.212],[.128,.034,.021]);
    }
  }
  const a=finish(T,b,tiers[0].g),led=finish(T,l,tiers[0].g,true);
  for(const item of tiers.slice(1))item.g.add(a.clone(),led.clone());
}
function carrier(T,Batch,s,machine,glow){
  const b=new Batch(),l=new Batch();
  const car=new T.Group();
  machine.scene.add(car);
  b.plate(s.ice?0x649fbb:0x283a58,[0,.538,0],cut(2.761,2.761,.18),.022,0,flat);
  const slot=new T.RingGeometry(.154,.198,12);
  const panel=new T.PlaneGeometry(.54,.54);
  const rng=random(s.seed,9);
  for(const p of machine.posts){
    const x=p.x,z=p.z;
    b.add(panel,s.ice?0x467da4:dark,[x,.562,z],flat);
    l.add(slot,p.gone?0x314969:p.charge?0xff6b54:glow,[x,.566,z],flat);
    if(s.ice){
      for(let j=0;j<2;j++){
        const a=rng()*tau;
        b.box(pearl,[x+rng()*.18,.568,z+rng()*.18],[.157,.006,.009],[0,a,0]);
      }
    }
  }
  for(let n=0;n<4;n++){
    const a=Math.PI*n*.5;
    b.space([0,0,0],[0,a,0]);l.space([0,0,0],[0,a,0]);
    b.box(alloy,[0,.556,2.683],[4.92,.042,.076]);
    for(const s of [-1,1]){
      l.box(glow,[s*1.59,.58,2.685],[1.46,.012,.043]);
      b.box(dark,[s*2.491,.56,2.67],[.21,.084,.149]);
    }
  }
  const anyMotion=!!(s.quake||s.slide);
  finish(T,b,car,false,!anyMotion);
  finish(T,l,car,true,!anyMotion);
  return car;
}
function charge(T,Batch,p){
  const b=new Batch(),l=new Batch();
  for(let j=0;j<4;j++){
    const a=j*tau/4;
    b.space([0,0,0],[0,a,0]);l.space([0,0,0],[0,a,0]);
    b.box(0x311a30,[0,.15,.309],[.609,.127,.019]);
    for(let i=0;i<5;i++)l.box(0xff6a31,[(i-2)*.113,.15,.322],[.07,.118,.012],[0,0,-.451]);
    l.box(0xffb354,[0,-.128,.317],[.47,.041,.019]);
  }
  l.space();b.space();
  b.box(0x501c35,[0,.485,0],[.534,.013,.537]);
  l.plate(0xffcf62,[0,.499,0],[[-.18,-.046],[-.021,-.043],[-.089,-.208],[.183,.052],[.037,.052],[.132,.213],[-.05,.213]],.013,0,flat);
  finish(T,b,p.g);finish(T,l,p.g,true);
}
function fan(T,Batch,root,accent){
  const b=new Batch(),l=new Batch(),rotor=new Batch();
  b.lathe(blue,[0,0,0],[[1.27,-.31],[1.53,-.31],[1.59,-.19],[1.59,.142],[1.51,.25],[1.25,.25],[1.27,-.31]],36,flat);
  l.add(new T.TorusGeometry(1.426,.039,6,44),accent,[0,0,.273]);
  for(let i=0;i<7;i++){
    const a=i*tau/7;
    rotor.space([0,0,0],[0,0,a]);
    rotor.plate(i%2?0xaac6dc:0x6885a6,[0,0,.029],[[.18,-.09],[1.17,-.408],[1.236,-.052],[.932,.195],[.25,.125]],.056,.02,[.314,0,.07]);
  }
  b.add(new T.CylinderGeometry(.365,.325,.38,16),dark,[0,0,.213],flat);
  l.add(new T.CylinderGeometry(.229,.21,.076,16),accent,[0,0,.432],flat);
  b.box(blue,[0,-2.17,-.1],[.55,1.762,.62]);
  b.box(alloy,[0,-3.158,-.1],[1.63,.18,1.16]);
  for(const s of [-1,1]){
    b.tube(alloy,[[s*.51,-3.11,-.108],[s*.45,-2.52,-.108],[s*1.04,-1.128,-.117]],.085,7,5);
  }
  for(let i=0;i<6;i++){
    const a=i*tau/6;
    b.box(0x3c546e,[0,0,.364],[2.54,.031,.041],[0,0,a*.5]);
  }
  finish(T,b,root);finish(T,l,root,true);
  return finish(T,rotor,root);
}
function bay(T,Batch,stage,s,color){
  const b=new Batch(),l=new Batch(),group=new T.Group();
  stage.scene.add(group);
  const count=28,radius=13.99,span=2*radius*Math.tan(Math.PI/count);
  const y=s.tower?13.6:9.4;
  for(let i=0;i<count;i++){
    const a=i*tau/count;
    for(const m of [b,l])m.space([0,0,0],[0,a,0]);
    b.box(blue,[0,y,-radius],[span+.13,.49,.55]);
    l.box(color,[0,y,-radius+.301],[span-.23,.103,.049]);
    b.box(alloy,[0,y+.72,-radius],[.142,1.12,.18]);
    b.box(0x3d5977,[0,y+1.36,-radius],[span+.11,.27,.45]);
    for(const t of [-1,1])b.box(0x516989,[t*span*.236,y+.773,-radius],[span*.53,.121,.11],[0,0,-t*.5]);
    if(i%2)continue;
    b.box(0x14283d,[0,y-.53,-radius],[2.11,.536,.466],[.36,0,0]);
    for(let j=0;j<4;j++)l.box(0xfff7d9,[(j-1.5)*.462,y-.608,-radius+.262],[.339,.291,.044],[.36,0,0]);
  }
  finish(T,b,group,false,true);finish(T,l,group,true,true);
  return group;
}
function consolePanel(T,scene,s,accent){
  const root=new T.Group();scene.add(root);
  const c=document.createElement('canvas');c.width=768;c.height=216;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#101e36';ctx.fillRect(0,0,768,216);
  ctx.fillStyle=accent;
  ctx.fillRect(0,0,9,216);ctx.fillRect(759,0,9,216);
  ctx.font='900 95px system-ui';ctx.textAlign='center';
  ctx.fillText(zones[s.zone][1],384,157,686);
  ctx.fillStyle='#cedeeb';ctx.font='bold 31px system-ui';
  ctx.fillText('G R A V I T Y   /   T E S T    B A Y',384,55);
  ctx.fillRect(68,179,632,3);
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  const board=new T.Mesh(new T.PlaneGeometry(5.03,1.414),new T.MeshBasicMaterial({map:tex,toneMapped:false}));
  root.add(board);
  const frame=new T.Mesh(new T.BoxGeometry(5.27,1.61,.29),new T.MeshStandardMaterial({color:dark,metalness:.42,roughness:.41}));
  frame.position.z=-.16;root.add(frame);
  root.position.set(-10.48,6.14,-8.6);root.rotation.y=.832;
  return root;
}
export function machinery(T,stage,s){
  const Batch=meshTools(T),tone=zones[s.zone][3],color=Number.parseInt(tone.slice(1),16);
  const deck=carrier(T,Batch,s,stage,color);
  for(const p of stage.posts)if(p.charge)charge(T,Batch,p);
  rack(T,Batch,stage.rack,color);
  const ring=bay(T,Batch,stage,s,color);
  const panel=consolePanel(T,stage.scene,s,tone);
  const adjust=scenery(T,Batch,stage,s,color,finish);
  const rotors=[];
  if(s.wind){
    const d=direction(s.dir);
    for(const side of [-1,1]){
      const g=new T.Group();
      g.position.set(-d.x*7.82-side*d.z*2.03,3.11,-d.z*7.82+side*d.x*2.03);
      g.rotation.y=Math.atan2(d.x,d.z);
      stage.scene.add(g);
      rotors.push([g,fan(T,Batch,g,color)]);
    }
  }
  return (camera,fp,status,clock)=>{
    deck.position.set(status.x,0,status.z);
    for(const {g,b} of stage.rack)if(!status.review){
      g.position.copy(b.position);g.quaternion.copy(b.quaternion);
    }
    const away=object=>object.position.x*camera.position.x+object.position.z*camera.position.z<0;
    for(const [g,blade] of rotors){
      g.visible=fp||away(g);
      blade.rotation.z=clock*(3.4+status.speed*1.3);
    }
    panel.visible=fp||away(panel);
    adjust(camera,fp);
    // A tall stack needs the upper rig on the far side only. The wall is
    // clipped in the same view-relative plane as the original arena.
    for(const m of ring.children){
      const plane=m.material.clippingPlanes?.[0]||new T.Plane();
      plane.normal.set(-camera.position.x,0,-camera.position.z).normalize();
      plane.constant=fp?40:6.85;
      if(!m.material.clippingPlanes)m.material.clippingPlanes=[plane];
    }
  };
}
