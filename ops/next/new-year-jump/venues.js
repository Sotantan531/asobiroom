import {dates} from './solstice.js';
import {sequence} from '../core/vault.js';

// All sets use the existing metre-scale theatre's opaque, baked geometry.
// The same batches feed the depth-buffered software renderer.
export function venue(month,count){
  return ({T,player,root,npcs,scene,hemi,key,fill,box,mesh,M,emit,human})=>{
    const rnd=sequence(2205+month),tau=Math.PI*2;
    const season=dates[month], winter=season===0,spring=season===1,summer=season===2,fall=season===3;
    const night=[0x163052,0x362450,0x112446,0x371933][season];
    const haze=[0x4675a3,0x76538b,0x395d8b,0x8c4754][season];
    scene.background=new T.Color(night);
    scene.fog=new T.FogExp2(haze,0.026);
    hemi.intensity=1.45;hemi.color.set(0xffe4d9);hemi.groundColor.set(winter?0x93ceff:0xc78495);
    key.intensity=2.48;key.position.set(-3.45,6,4.4);key.color.set(0xffdbac);
    fill.intensity=2.9;fill.color.set([0x84dcff,0xe2abff,0x84bfff,0xff9a7c][season]);
    const lights=new Map();
    const glow=c=>{
      if(!lights.has(c))lights.set(c,emit(c));
      return lights.get(c);
    };
    const ice=M(0xc4e3ff), wood=M(0x6c3f3f), cherry=M(0xba3929),gold=M(0xffba54),dark=M(0x243050),
      sky=glow(0xffdfa1),white=glow(0xfff3d5),sea=M([0x306590,0x554169,0x205d7b,0x603853][season]);
    const color=[0xb4f2ff,0xff9baf,0xffc56a,0xfa5732][season];
    const ball=(x,y,z,r,m,s=1,d=1)=>{const n=mesh(new T.IcosahedronGeometry(r,0),m,x,y,z);n.scale.set(1,s,d);return n;};
    const cone=(x,y,z,r,h,m,t=0,n=9)=>mesh(new T.CylinderGeometry(t,r,h,n),m,x,y,z);
    function beam(x,y,z,u,v,w,r,m){
      const delta=new T.Vector3(u-x,v-y,w-z);
      const p=box(r,delta.length(),r,m,(x+u)/2,(y+v)/2,(z+w)/2);
      p.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
    }
    function lantern(x,y,z,size,c){
      cone(x,y,z,.14*size,.29*size,glow(c),.14*size,10);
      for(const k of [-1,1])cone(x,y+.158*k*size,z,.118*size,.041*size,dark,.118*size);
      cone(x,y-.258*size,z,.023*size,.14*size,gold,.012*size);
    }
    function lightsOnLine(a,b,z,base,n,drop){
      let prev=[a,base,z];
      for(let i=1;i<=n;i++){
        const t=i/n,x=a+(b-a)*t,y=base-drop*4*t*(1-t);
        beam(...prev,x,y,z,.023,dark);prev=[x,y,z];
        if(i<n)lantern(x,y-.25,z,1.07,i%3?[0xffcca0,0xff978e,0xff6951,0xff732e][season]:0xffedb5);
      }
    }
    // Folded mountains, small waterside homes and their reflections.
    box(96,.32,54,sea,0,-.78,-18);
    for(let k=0;k<18;k++){
      const x=-45+k*5.2,y=4+rnd()*7,z=-24-rnd()*8;
      cone(x,y/2-1.2,z,4+rnd()*7,y,M(k%2?0x233563:0x352855),0,6);
      if(winter)cone(x,y-.75-y*.19,z,2.6,y*.26,ice,0,6);
    }
    for(let i=0;i<35;i++){
      const x=-34+i*2,z=-16.5-rnd()*5,h=1+rnd()*1.9;
      box(1.96,h,2.22,dark,x,h*.5-.65,z);
      cone(x,h-.34,z,1.96,.74,winter?ice:M(0x372c54),.45,4).rotation.y=.785;
      for(let j=-1;j<=1;j++)if(rnd()>.36)box(.32,.44,.035,rnd()>.5?sky:white,x+j*.53,h-.99,z+1.127);
    }
    for(let i=0;i<124;i++){
      const x=(rnd()-.5)*35,y=.7+rnd()*14,z=-20-rnd()*8;
      ball(x,y,z,.019+rnd()*.036,i%3?white:glow(color));
      box(.24+rnd()*.86,.016,.048,i%4?M(0x5482a0):glow(color),x,-.608,-5-rnd()*10);
    }
    const moon=mesh(new T.SphereGeometry(fall?1.99:1.5,24,16),white,-.22,6.79,-15.1);
    moon.scale.z=.82;
    // Boardwalk with a hand-painted circular mark under each competitor.
    for(let i=0;i<29;i++){
      const x=(i-14)*.59;
      box(.582,.34,10.8,i%2?M(0x90564b):M(0x825044),x,-.17,1.13);
      for(const z of [-3.73,3.73])cone(x,.002,z,.028,.012,gold,.028,5);
    }
    for(const side of [-1,1]){
      const x=side*4.66;
      for(let j=0;j<9;j++){
        const xx=x+side*j*.66;
        box(.178,1.15,.18,cherry,xx,.55,-2.38);
        box(.247,.12,.235,gold,xx,1.15,-2.38);
      }
      for(const y of [.28,.98])box(5.52,.13,.14,cherry,x+side*2.63,y,-2.38);
      for(const xx of [2.65,5.12]){
        const m=side*xx;
        box(.116,2.66,.116,dark,m,1.33,-1.9);
        box(.72,.09,.11,dark,m-side*.27,2.61,-1.9);
        lantern(m-side*.51,2.18,-1.9,1.78,side===1?0xff7956:0xffcb70);
        box(.5,.42,.47,wood,m,.21,-1.9);
        box(.58,.076,.54,gold,m,.46,-1.9);
      }
    }
    lightsOnLine(-8,8,-3.9,5.77,22,2.08);
    function pine(x,z,height){
      box(.24,height*.74,.27,wood,x,height*.36,z);
      for(let i=0;i<4;i++){
        const y=height*(.31+i*.21),r=height*(.33-i*.049);
        cone(x,y,z,r,height*.36,M(0x225c69));
        cone(x,y+.19,z,r*.95,height*.34,ice);
        for(let j=0;j<5;j++)ball(x+r*.77*Math.cos(j*tau/5),y-height*.106,z+r*.77*Math.sin(j*tau/5),.051,j%2?sky:white);
      }
    }
    function flowers(x,z,scale){
      const shades=fall?(month===10?[0xffc95c,0xf5a51c,0xdf6b15]:[0xee3f36,0xd35127,0xff9d31]):
        month===4?[0xd28be9,0x935cd6,0xeba0e5]:[0xffb8c5,0xfb83ab,0xffd1d7];
      beam(x,-.1,z,x+.39,2.36*scale,z-.1,.31*scale,wood);
      for(let k=0;k<6;k++){
        const x1=x+scale*(rnd()-.5)*3.74,z1=z+(rnd()-.5)*2.09,y=(2.25+rnd()*1.08)*scale;
        beam(x+.26,1.49*scale,z,x1,y,z1,.108*scale,wood);
        for(let j=0;j<4;j++)ball(x1+(rnd()-.5)*1.75*scale,y+(rnd()-.5)*.77*scale,z1+(rnd()-.5)*1.9,
          (.38+rnd()*.56)*scale,M(shades[(rnd()*3)|0]),.67);
        if(month===4)for(let i=0;i<7;i++)ball(x1+(rnd()-.5)*.93,y-.61,z1+rnd(),.12,M(shades[i%3]),2+3*rnd());
      }
    }
    if(winter){
      for(let k=0;k<8;k++)pine((k%2?1:-1)*(2.9+rnd()*6),-2-rnd()*2,2.55+rnd()*2.45);
      for(const x of [-3.7,-2.4,2.4,3.7]){
        for(let i=0;i<2;i++)ball(x,i?.75:.39,-1.14,i?.28:.42,ice);
        cone(x,1.054,-1.14,.204,.168,cherry,.143);
        for(const s of [-1,1])ball(x+.088*s,.81,-.893,.026,dark);
        ball(x,.74,-.83,.061,gold);
      }
      const x=.18,z=-8.5;
      cone(x,1.64,z,.86,4.6,ice,.56,18);
      for(let i=0;i<3;i++)cone(x,.46+i*1.29,z,.802-i*.079,.52,cherry,.782-i*.079,18);
      cone(x,3.85,z,1.08,.23,dark,1.08,16);
      cone(x,4.44,z,.56,1.05,sky,.56,16);
      for(let k=0;k<8;k++)box(.07,1.05,.08,cherry,x+.6*Math.cos(k*Math.PI/4),4.44,z+.6*Math.sin(k*Math.PI/4));
      cone(x,5.21,z,.89,.56,dark,.06,8);
    }else if(spring||fall){
      for(let i=0;i<6;i++)flowers((i%2?1:-1)*(3.49+1.44*Math.floor(i/2)),-3+.64*rnd(),.78+rnd()*.39);
      if(fall){
        const x=-.43,z=-7.8;
        for(let j=0;j<5;j++){
          const w=1.32-j*.133,h=.35+j*.9;
          box(1.55*w,.82,1.55*w,cherry,x,h,z);
          for(let i=-2;i<=2;i++)box(.16*w,.48,.18,sky,x+i*.283*w,h,z+.776*w);
          cone(x,h+.59,z,2*w,.51,dark,.81*w,4).rotation.y=.785;
          box(2.8*w,.1,2.8*w,gold,x,h+.33,z);
        }
        cone(x,5.46,z,.09,1.28,gold);
      }else{
        for(let k=-11;k<=11;k++){
          const x=k*.49,y=.74-1.22*(k/11)**2;
          box(.505,.31,2.12,cherry,x,y,-7.5);
          box(.082,.91,.079,cherry,x,y+.51,-6.45);
          box(.6,.09,.15,cherry,x,y+.96,-6.45).rotation.z=-.46*k/11;
          if(k%3===0)lantern(x,y+1.27,-6.45,1.35,0xff9789);
        }
      }
    }else{
      // A summer festival drum platform and three bursts above the water.
      for(const x of [-1,1])for(const z of [-7,-9])box(.17,3,.17,cherry,x,1,z);
      for(let i=-5;i<=5;i++)box(.216,1.59,2.09,i%2?cherry:ice,i*.21,.55,-8);
      box(3.25,.3,3.25,wood,0,1.49,-8);
      cone(0,2.3,-8,.71,.95,cherry,.71,20).rotation.x=Math.PI/2;
      cone(0,2.3,-7.51,.65,.08,white,.65,20).rotation.x=Math.PI/2;
      cone(0,3.47,-8,2.85,1.12,dark,.24,4).rotation.y=.785;
      for(const side of [-1,1])lightsOnLine(Math.min(0,side*10),Math.max(0,side*10),-6.8,3.66,13,1.1);
      for(let i=-1;i<=1;i++)for(let k=0;k<15;k++){
        const angle=k*tau/15;
        for(let n=1;n<=4;n++){
          const radius=n*.51;
          ball(i*4.6+Math.cos(angle)*radius,5.15+(i+1)%2+Math.sin(angle)*radius-.06*n*n,-11,
            .048,glow([0xff7d72,0xffdc71,0x80ffdc][i+1]));
        }
      }
    }
    for(let i=0;i<count;i++){
      const x=(i-(count-1)/2)*1.09;
      const body=i?human(root,x,0,i,1,-.045*x):player;
      if(i)npcs.push(body);
      body.root.position.set(x,0,0);body.root.rotation.y=.08-.055*x;
      const mark=glow([0xffcd75,0x6ae3fa,0xff8987,0xbcf589][i]);
      for(const r of [.384,.412]){
        const loop=mesh(new T.TorusGeometry(r,.009,4,36),mark,x,.013,0);
        loop.rotation.x=Math.PI/2;
      }
    }
  };
}
