import * as T from '../vendor/three-0.160.1.js';
import {group,TAU} from './mesh.js';

function gate(k,p,old){
  const {box,cyl,ball,fin}=k;
  const wood=old?0x5f8491:0xcc3934,roof=old?0x386673:0x096d6e;
  const gild=old?0x9d9f8c:0xffcf51;
  const floors=old?1:3;
  for(let j=0;j<floors;j++){
    const deck=group(p,0,j*1.75,0);
    deck.scale.set(1-j*.19,1,1-j*.16);
    box(deck,old?0x70969e:0xfdf0b9,0,.078,0,6.22,.201,2.81);
    box(deck,gild,0,.274,0,6.03,.081,2.73);
    for(let i=-2;i<=2;i++){
      if(!i)continue;
      for(const s of [-1,1]){
        cyl(deck,wood,i*1.32,1.1,s*1.01,.152,1.89,.152);
        for(const y of [.45,1.72])cyl(deck,gild,i*1.32,y,s*1.01,.182,.084,.182);
      }
      if(!old){
        ball(deck,0xff9a59,i*1.24,1.31,1.42,.124,.238,.124,'glow');
        if(j>0&&Math.abs(i)===2)box(deck,0xffda8e,i*.97,.995,.791,.98,1.093,.215,'glow');
      }
    }
    box(deck,wood,0,1.933,0,6.231,.326,2.667);
    box(deck,gild,0,1.778,0,6.377,.06,2.706);
    if(old)continue;
    for(const s of [-1,1]){
      const slope=fin(deck,roof,[[0,2.767],[s*1.284,2.352],[s*2.856,2.062],[s*3.771,2.286],[s*3.648,2.048],[s*2.956,1.968],[0,1.95]],3.289,'paint');
      const rim=fin(deck,gild,[[0,2.04],[s*2.853,2.037],[s*3.753,2.261],[s*3.693,2.147],[s*2.921,1.963],[0,1.957]],3.313,'paint');
      slope.position.y=rim.position.y=.11;
    }
  }
  if(old){
    for(const side of [-1,1])for(let i=0;i<4;i++){
      const c=cyl(p,0x5b8189,side*(3.77+i*.497),1.543,-.87-i*.53,.301,3.14-i*.49,.301);
      c.rotation.z=side*(.04+i*.068);
    }
  }else{
    cyl(p,gild,0,6.594,0,.054,1.261,.054);
    ball(p,0xffec7e,0,6.79,0,.223,.267,.223,'glow');
    for(let i=0;i<7;i++)box(p,0x98c5be,0,-.059-i*.13,1.42+i*.279,2.72,.178,.499);
  }
  p.rotation.y=-.16;
}
function wreck(k,p){
  const {box,hull,fin,wire,ring}=k;
  const wood=0x90564b;
  const hullPiece=hull(p,wood,[[-3.44,.51,.16,.21],[-2.63,.33,.892,.909],[-1.34,.09,.969,1.304],
    [1.033,.19,1.075,1.389],[2.343,.31,.94,.829],[3.75,.827,.341,.158]]);
  hullPiece.scale.y=.91;
  box(p,0x4d3334,-.24,.897,0,5.615,.24,1.78);
  box(p,0x795347,-1.86,1.35,0,1.37,1.2,1.478);
  box(p,0x31232d,-1.88,2.03,0,1.619,.145,1.692);
  for(let i=-2;i<=2;i++){
    const z=1.304-.075*i*i;
    k.ball(p,0x18263b,i*.888,.35,z,.164,.17,.09);
    ring(p,0xc4a264,i*.888,.35,z+.045,.161,.031);
  }
  const mast=group(p,.81,.961,0);
  box(mast,0x5a3841,0,1.556,0,.163,3.825,.155);
  box(mast,0x694747,-.13,2.623,0,3.283,.101,.094);
  fin(mast,0x97a6a2,[[-1.258,2.544],[1.113,2.544],[.827,.749],[.41,.99],[.326,.65],[.043,1.56],[-.106,.747],[-.74,1.247]],.03);
  mast.rotation.z=-.275;
  wire(p,0x57464e,[[-3.241,1.133,0],[-.49,2.416,0],[1.74,4.33,0],[3.5,1.056,0]],.035);
  p.rotation.set(-.11,-.315,.119);
}
function thermal(k,p,rows,rng){
  for(let i=-3;i<=3;i++){
    const y=2.24+rng()*2;
    const spire=group(p,i*1.07,-.3,Math.cos(i*4)*1.247-.344);
    spire.rotation.z=Math.sin(i*3)*.267;
    for(let j=0;j<6;j++){
      const w=.72-j*.087;
      k.stone(spire,0x442c50,.112*Math.sin(j),j*y/6,0,w,y*.33,w,'stone');
      if(j>1)k.ring(spire,0xff613e,0,(j-.67)*y/6,0,w,.029,'glow').rotation.x=Math.PI/2;
    }
    k.ball(spire,0xffb255,0,y,0,.333,.222,.338,'glow');
    if(i%3===0){
      const heat=new T.PointLight(0xff5532,9,5.3);
      heat.position.y=y+.17;spire.add(heat);
    }
  }
  for(let i=0;i<52;i++){
    const m=.018+rng()*.049;
    rows.push([0xff9956,rng()*6.88-3.51,1.621+rng()*3.42,-5-rng(),m,m,m]);
  }
}
export function reef(parent,k,zone,rng){
  const seabed=group(parent,0,-2.556,0);
  const bed=zone<4?0xc5c39f:zone===8?0x372e47:0x30495c;
  const turf=new T.PlaneGeometry(48,36,k.low?33:57,k.low?24:43);
  const pos=turf.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getY(i);
    pos.setZ(i,Math.sin(x*.84+z*.55)*.148+.118*Math.cos(z*1.38)+rng()*.064+Math.sin(x*.371)*.481);
  }
  turf.computeVertexNormals();k.mesh(seabed,turf,bed,0,-.05,-7,1,1,1,'stone').rotation.x=-Math.PI/2;
  const rock=[],limbs=[],polyps=[],sparks=[];
  for(let i=0;i<(k.low?58:137);i++){
    const x=(rng()-.5)*28,z=(rng()-.66)*21;
    const h=.18+rng()*rng()*Math.min(4,Math.abs(x)*.174+Math.max(0,-z)*.089);
    rock.push([zone===8?(i%2?0x562f44:0x342c46):zone<3?(i%2?0x447078:0x7a9076):i%2?0x2f566b:0x20314d,x,-.066,z,1.352*h,h,h,rng(),rng(),rng()]);
  }
  const colors=zone<4?[0xff705c,0xfdcc77,0xff9368,0xbc75ff]:zone===8?[0xf97837,0xfe423d,0xdf6224]:[0xc275d7,0x38ddcb,0x68a3fe];
  // Bent branching coral and luminous polyps, grouped into instanced draws.
  const count=k.low?17:28;
  for(let i=0;i<count;i++){
    const sign=i%2?1:-1;
    const x=sign*(2.721+rng()*6),z=1.67-rng()*11,y=.293;
    const tint=colors[i%colors.length];
    function branch(x,y,z,len,angle,n){
      const xx=x+Math.sin(angle)*len,yy=y+Math.cos(angle)*len;
      const r=len*.116;
      limbs.push([tint,(xx+x)/2,(yy+y)/2,z,r,len*1.164,r,0,0,-angle]);
      if(n===0){polyps.push([tint,xx,yy,z,.07,.101,.078]);return;}
      for(const side of [-1,1])branch(xx,yy,z+.166*rng(),len*(.494+.23*rng()),angle+(.29+.43*rng())*side,n-1);
    }
    branch(x,y,z,.369+rng()*(zone===3?1.465:.697),rng()*.6-.3,k.low?1:2);
  }
  if(zone===3||zone===4||zone===1){
    for(let i=0;i<(k.low?43:78);i++){
      const x=(i%2?1:-1)*(2.106+rng()*7.68),z=1.906-rng()*13;
      const ht=.324+rng()*(zone===3?3.873:1.045);
      limbs.push([i%2?0x39947c:0x57a64e,x,ht*.5,z,.043,ht,.047,0,0,.038]);
      for(let n=0;n<4;n++){
        const sign=n%2?1:-1;
        polyps.push([n%2?0x53b26c:0x7ccc5e,x+sign*.129,ht*(.29+n*.2),z,.096,.39,.042,0,0,-sign*.51]);
      }
    }
  }
  const feature=group(seabed,zone===5?-.81:.02,-.248,-6.28);
  if(zone===5)wreck(k,feature);
  if(zone===8)thermal(k,feature,sparks,rng);
  if(zone>=9)gate(k,feature,zone===9);
  k.freeze(feature);
  k.crowd(seabed,k.rock,rock);
  k.crowd(seabed,k.tube,limbs,'skin');
  const bud=k.keep(new T.SphereGeometry(1,7,5));
  k.crowd(seabed,bud,polyps,zone>4?'glow':'skin');
  if(sparks.length)k.crowd(seabed,bud,sparks,'glow');
  return seabed;
}
