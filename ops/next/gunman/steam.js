import * as T from '../vendor/three-0.160.1.js';
import {group,TAU} from '../core/mesh.js';
import {stations} from './line.js';

const gold=0xe8a448,light=0xffe397,dark=0x232036,steel=0x414052;
const red=0xb03724,wood=0x8a3922,black=0x191927,glass=0xffd18c;
const side=c=>{c.rotation.z=Math.PI/2;return c;};
const face=c=>{c.rotation.x=Math.PI/2;return c;};
export function star(n,r,split=.5,offset=Math.PI/2){
  return Array.from({length:2*n},(_,i)=>{
    const a=offset+i*Math.PI/n,t=i%2?split*r:r;
    return [t*Math.cos(a),t*Math.sin(a)];
  });
}
function wheel(k,p,x,y,z,r){
  const g=group(p,x,y,z);
  face(k.cyl(g,dark,0,0,0,r,.22,r));
  for(const [c,a,d,t] of [[red,.90,.06,.12],[gold,.75,.049,.165],[black,.71,.027,.20],[steel,.30,.06,.15],[gold,.19,.048,.22]]){
    face(k.cyl(g,c,0,0,t,r*a,d,r*a));
  }
  for(let j=0;j<8;j++){
    const a=j*TAU/8;
    const bar=k.box(g,red,Math.cos(a)*.46*r,Math.sin(a)*.46*r,.205,r*.59,r*.087,.052);
    bar.rotation.z=a;
  }
  face(k.cyl(g,light,r*.4,0,.28,r*.105,.12,r*.105));
  k.freeze(g);return g;
}
function lamp(k,g,x,y,z,r,c=light){
  k.box(g,black,x,y+.06,z,r*2.07,r*2.32,.17);
  face(k.cyl(g,gold,x,y,z+.12,r,.16,r));
  face(k.cyl(g,c,x,y,z+.215,r*.72,.09,r*.72,'glow'));
  k.box(g,gold,x,y+r*1.29,z,r*2.4,r*.28,.32);
}
function engine(k,parent,col){
  const p=group(parent);
  k.box(p,dark,-7,.99,0,6.18,.51,2.24);
  k.box(p,red,-7,1.29,0,6.26,.18,2.37);
  k.box(p,gold,-7,1.43,0,6.11,.08,2.28);
  // Riveted locomotive boiler with a cut brass star on the smokebox door.
  side(k.cyl(p,0x153942,-7.6,2.29,0,1.005,4.57,1.005));
  for(const [x,c,r] of [[-5.67,gold,1.04],[-6.88,steel,1.03],[-8.49,gold,1.04],[-9.7,steel,1.04],[-9.91,gold,1.035],[-10.01,dark,.92],[-10.1,steel,.72]]){
    side(k.cyl(p,c,x,2.29,0,r,.16,r));
  }
  side(k.cyl(p,red,-10.19,2.29,0,.55,.12,.55));
  side(k.cyl(p,gold,-10.26,2.29,0,.50,.06,.50));
  side(k.cyl(p,black,-10.3,2.29,0,.45,.06,.45));
  const insignia=group(p,-10.36,2.29,0);insignia.rotation.y=-Math.PI/2;
  k.fin(insignia,light,star(5,.39),.09);
  for(let j=0;j<10;j++){
    const a=j*TAU/10;
    side(k.cyl(p,gold,-10.145,2.29+Math.cos(a)*.82,Math.sin(a)*.82,.052,.06,.052));
  }
  const head=group(p,-9.77,3.74,0);head.rotation.y=-Math.PI/2;
  lamp(k,head,0,0,0,.42,0xfff8d3);
  k.box(p,black,-9.74,3.37,0,.29,.48,.65);
  // Pilot slats, steam pipe and valves.
  for(let i=-6;i<=6;i++){
    const slope=group(p,-10.44,1.08,.205*i);
    slope.rotation.z=-.68;
    k.box(slope,i%3===0?gold:red,0,-.44,0,.13,1.35,.145);
  }
  k.box(p,red,-11.19,.156,0,.32,.17,2.97);
  k.box(p,dark,-10.32,1.27,0,.29,.32,2.82);
  for(const z of [-1.03,1.03]){
    k.wire(p,gold,[[-9.42,2.32,z],[-8.54,2.43,z],[-6,2.43,z],[-5.73,2.7,z]],.049);
    side(k.cyl(p,steel,-9.37,.98,z,.326,1.15,.326));
    side(k.cyl(p,gold,-9.94,.98,z,.34,.09,.34));
  }
  k.cyl(p,black,-8.68,3.66,0,.305,1.1,.305);
  k.spike(p,black,-8.68,3.87,0,.605,1.195,.605).rotation.x=Math.PI;
  for(const [y,c,r,d] of [[3.26,steel,.52,.22],[3.44,gold,.37,.08],[4.3,gold,.552,.08],[4.5,steel,.62,.22],[4.61,dark,.64,.13]]){
    k.cyl(p,c,-8.68,y,0,r,d,r);
  }
  for(const [x,h,c] of [[-7.34,.61,red],[-6.18,.38,gold]]){
    k.cyl(p,c,x,3.34,0,.34,h,.34);k.ball(p,c,x,3.34+h*.5,0,.34,.244,.34);
    k.cyl(p,gold,x,3.25,0,.42,.09,.42);
    k.cyl(p,light,x,3.34+h*.38,0,.35,.07,.35);
  }
  k.box(p,wood,-4.84,2.65,0,1.93,2.57,2.26);
  for(const sign of [-1,1]){
    const z=1.155*sign;
    k.box(p,col,-4.84,2.6,z,1.8,2.32,.08);
    k.box(p,gold,-4.84,3.14,z*1.05,1.52,1.04,.09);
    k.box(p,black,-4.84,3.14,z*1.09,1.37,.89,.07);
    k.box(p,glass,-4.84,3.14,z*1.125,1.22,.77,.025,'glow');
    k.box(p,wood,-4.84,3.14,z*1.14,.10,.89,.07);
    k.box(p,wood,-4.84,3.14,z*1.14,1.34,.08,.07);
    k.box(p,gold,-4.84,1.59,z*1.065,1.63,.058,.06);
    k.box(p,gold,-4.84,2.41,z*1.065,1.63,.058,.06);
  }
  k.box(p,red,-4.84,3.92,0,2.36,.15,2.63);
  k.box(p,gold,-4.84,4.03,0,2.44,.115,2.71);
  k.box(p,black,-4.84,4.19,0,2.55,.24,2.78);
  k.box(p,steel,-4.84,4.354,0,2.01,.15,2.03);
  k.freeze(p);
}
function carriage(k,train,col){
  const p=group(train);
  k.box(p,dark,0,1.03,0,7.51,.49,2.25);
  k.box(p,black,0,2.23,0,6.97,2.42,2.23);
  k.box(p,wood,0,1.45,1.125,7.01,.61,.32);
  k.box(p,col,0,1.45,1.305,7.01,.58,.125);
  for(const y of [1.14,1.57,3.44,3.83])k.box(p,gold,0,y,1.46,7.1,.072,.062);
  for(const x of [-3.36,-1.12,1.12,3.36]){
    k.box(p,wood,x,2.57,1.18,.247,2.47,.59);
    k.box(p,gold,x,2.54,1.51,.072,2.1,.053);
    for(const y of [1.77,3.31]){
      k.box(p,gold,x,y,1.364,.33,.145,.35);
      face(k.cyl(p,light,x,y,1.576,.043,.044,.043));
    }
  }
  for(const x of [-2.24,0,2.24]){
    k.box(p,col,x,3.64,1.265,2.13,.38,.36);
    k.box(p,0x543030,x,3.34,1.17,2.04,.15,.25);
    k.box(p,0x774137,x,1.69,1.32,2,.11,.45);
    for(const z of [-.73,0,.73])face(k.cyl(p,light,x+z,3.648,1.48,.059,.05,.059,'glow'));
    for(const d of [-.84,.84])k.box(p,gold,x+d,1.357,1.41,.087,.26,.053);
    k.box(p,gold,x,1.357,1.41,1.65,.035,.053);
  }
  for(const x of [-3.49,3.49])lamp(k,p,x,3.5,1.528,.137);
  k.box(p,dark,0,3.97,0,7.39,.27,3.15);
  k.box(p,steel,0,4.16,0,7.15,.175,2.47);
  k.box(p,black,0,4.27,0,7.01,.13,1.86);
  for(const x of [-2.45,-.119,2.45])k.box(p,black,x,.8,0,1.7,.51,1.65);
  // Baggage and mail coach behind the shooting gallery.
  k.box(p,wood,7.51,2.14,0,7.15,2.61,2.32);
  k.box(p,black,7.51,3.57,0,7.34,.29,2.7);
  for(let i=0;i<6;i++){
    const x=4.64+i*1.137;
    k.box(p,red,x,2.19,1.19,1.07,2.24,.18);
    k.box(p,gold,x,2.59,1.29,.895,1.06,.08);
    k.box(p,dark,x,2.59,1.34,.78,.95,.08);
    k.box(p,i%2?glass:0xe49b4b,x,2.59,1.42,.71,.83,.04,'glow');
    k.box(p,dark,x,2.59,1.49,.075,.825,.04);
  }
  k.freeze(p);
}
export function locomotive(k,train,index){
  const col=stations[index][3];
  engine(k,train,col);carriage(k,train,col);
  const wheels=[-8.38,-6.9,-5.42].map(x=>wheel(k,train,x,.81,1.09,.78));
  const small=[-9.83,-4.11,-2.84,-1.64,1.64,2.84,4.73,5.93,9.15,10.35].map(x=>wheel(k,train,x,.585,1.09,.55));
  const rod=group(train);
  k.box(rod,steel,-6.89,0,1.47,3.19,.213,.088);
  k.box(rod,light,-6.89,0,1.53,2.94,.038,.04);
  for(const x of [-8.38,-6.9,-5.42])face(k.cyl(rod,gold,x,0,1.56,.139,.143,.139));
  k.freeze(rod);
  const texture=document.createElement('canvas');texture.width=texture.height=128;
  const c=texture.getContext('2d');
  const puff=(x,y,r)=>{
    const g=c.createRadialGradient(x,y,r*.42,x,y,r);
    g.addColorStop(0,'#fff9f1cc');g.addColorStop(.72,'#fff8e9a0');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  };
  puff(65,65,49);puff(82,53,30);puff(48,41,32);puff(46,77,38);puff(86,85,29);
  const map=k.keep(new T.CanvasTexture(texture));
  map.colorSpace=T.SRGBColorSpace;
  const steam=Array.from({length:12},(_,i)=>{
    const material=k.keep(new T.SpriteMaterial({color:i%3?0xffdeba:0xefd9ce,map,
      transparent:true,depthWrite:false}));
    const sprite=new T.Sprite(material);
    train.add(sprite);return sprite;
  });
  return (time,menu)=>{
    const a=time*3.91;
    for(const disk of wheels)disk.rotation.z=a;
    for(const disk of small)disk.rotation.z=a*.78/.55;
    rod.position.set(.312*Math.cos(a),.81+.312*Math.sin(a),0);
    steam.forEach((p,i)=>{
      const u=(time*.44+i/steam.length)%1;
      const s=(.26+u*.89)*(1-Math.pow(u,5));
      p.visible=menu;
      p.position.set(-8.68+u*u*6.6,4.67+u*3.76,Math.sin(u*9)*.272);
      p.material.opacity=.68*(1-u*u);
      p.material.rotation=u*2.2+i;
      p.scale.set(3.3*s,2.5*s,1);
    });
  };
}
