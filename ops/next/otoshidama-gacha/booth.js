// The roof, wooden case, handmade cords and stands are independent
// of the original prizes. Reuse the 100 real models, including paper UVs.
export const palettes=[
  [0x8c2228,0xeb6044,0xf4c562,0xfff4cc,0x54302a,0x312233],
  [0x244966,0x39739f,0x92d6dc,0xefffff,0x193047,0x1a2d4e],
  [0xad3a63,0xeb839a,0xffbd82,0xffefe6,0x804046,0x462536],
  [0x274043,0x11796e,0xf2bd51,0xffefb5,0x313032,0x1a193b],
  [0x7b4916,0xcb8d25,0xffdf65,0xfffae0,0x431c18,0x250f22]
];
export function building(T,tone,slots,rand){
  const [red,vermilion,brass,cream,wood,night]=palettes[tone];
  const root=new T.Group(),colors=new Map();
  function paint(c){
    if(!colors.has(c))colors.set(c,c===cream?new T.MeshBasicMaterial({color:c}):
      new T.MeshStandardMaterial({color:c,metalness:c===brass?.48:.05,roughness:c===brass?.3:.72}));
    return colors.get(c);
  }
  function mesh(g,c,x,y,z,parent=root){
    const m=new T.Mesh(g,paint(c));
    m.position.set(x,y,z);parent.add(m);return m;
  }
  function block(w,h,d,c,x,y,z,parent){
    return mesh(new T.BoxGeometry(w,h,d),c,x,y,z,parent);
  }
  function tube(r,h,c,x,y,z,t=r,n=12){
    return mesh(new T.CylinderGeometry(t,r,h,n),c,x,y,z);
  }
  function loop(r,c,x,y,z,b=.025){
    return mesh(new T.TorusGeometry(r,b,5,26),c,x,y,z);
  }
  function sprig(x,y,z,s){
    const branch=block(.065,.78,.064,wood,x,y,z);
    branch.rotation.z=s*.16;
    for(let i=0;i<6;i++){
      const a=i%2===1?1:-1;
      const leaf=mesh(new T.IcosahedronGeometry(.15,0),i%3?0x2c664c:0x93ae56,x+.108*a,y-.27+i*.107,z+.025);
      leaf.scale.set(.56,1.3,.44);leaf.rotation.z=-a*.89;
    }
  }
  function lantern(x,y,z){
    const n=mesh(new T.SphereGeometry(.27,14,12),vermilion,x,y,z);
    n.scale.set(.93,1.48,.93);
    for(const s of [-1,1]){
      tube(.135,.071,wood,x,y+s*.382,z);
      tube(.14,.03,brass,x,y+s*.35,z);
    }
    for(let i=-3;i<=3;i++){
      const r=.253*Math.sqrt(1-(i*.091/.399)**2);
      loop(r,i===0?brass:red,x,y+i*.091,z,.009).rotation.x=Math.PI/2;
    }
    tube(.027,.42,wood,x,y+.59,z);
    tube(.071,.222,brass,x,y-.52,z,.014,7);
    block(.14,.147,.025,cream,x,y,z+.254).rotation.z=Math.PI/4;
  }
  // Cedar lattice, gilded backing, crane-coloured curtains.
  block(7.54,5.18,.26,wood,0,2.47,-.95);
  for(let i=0;i<12;i++){
    const x=-3.34+i*.608;
    block(.585,4.9,.076,i%2?red:vermilion,x,2.53,-.776);
    for(let j=0;j<6;j++){
      const y=.545+j*.77;
      block(.32,.32,.022,red,x,y,-.715).rotation.z=Math.PI*.25;
      block(.07,.07,.042,brass,x,y,-.702).rotation.z=Math.PI*.25;
    }
  }
  for(const s of [-1,1]){
    block(.238,5.95,1.49,wood,s*3.653,2.68,-.15);
    block(.195,5.91,.063,red,s*3.653,2.64,.629);
    for(const y of [.22,2.48,4.82])block(.289,.17,1.61,brass,s*3.65,y,-.117);
    lantern(s*3.313,3.94,.654);
    sprig(3.32*s,.866,.36,s);
    tube(.271,.45,wood,3.32*s,.31,.35,.23);
    tube(.273,.066,brass,3.32*s,.48,.35);
    for(let i=0;i<3;i++){
      block(.129,.956,.24,wood,s*(3.29+i*.47),5.31+i*.107,.85).rotation.z=-s*.73;
    }
  }
  for(const y of [0,2.28,4.56]){
    block(7.86,.188,2.16,wood,0,y,.09);
    block(7.76,.139,.075,red,0,y,1.176);
    for(const s of [-1,1])block(7.8,.027,.077,brass,0,y+s*.078,1.18);
    for(let i=-5;i<=5;i++)block(.076,.076,.03,brass,i*.692,y,1.22).rotation.z=.7854;
  }
  for(let i=0;i<6;i++){
    const x=((i%3)-1)*2.124, y=(i<3?2.28:0)+.13;
    slots.push([x,y+.115,.124]);
    tube(.8,.095,wood,x,y,.1,.8,28);
    tube(.761,.057,brass,x,y+.049,.1,.76,28);
    tube(.713,.031,red,x,y+.085,.1,.706,28);
    loop(.773,brass,x,y+.973,-.663,.018);
  }
  // A curved tiled roof. Merge the stationary, untextured geometry below.
  for(let i=-15;i<=15;i++){
    const x=i*.278,h=Math.abs(i/15)**3*.478;
    block(.31,.18,2.77,night,x,5.36+h,-.15).rotation.x=.28;
    const tile=tube(.114,2.87,night,x,5.45+h,-.15,.079);
    tile.rotation.x=-1.29;
    const cap=tube(.104,.031,brass,x,5.041+h,1.25,.104,6);
    cap.rotation.x=Math.PI/2;
    if(i%2===0)block(.47,.49,.035,i%4===0?red:vermilion,x*.81,4.85,.798);
  }
  for(let i=-18;i<=18;i++){
    const t=i/18;
    const rope=tube(.069,.284,i%2?brass:cream,t*3.37,4.72+.373*t*t,.94,.072,7);
    rope.rotation.z=1.13+.18*t;
  }
  const gem=mesh(new T.IcosahedronGeometry(.302,1),brass,0,4.827,1.19);gem.scale.z=.48;
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    loop(.115,red,Math.sin(a)*.104,4.827+Math.cos(a)*.104,1.336,.025);
  }
  for(let i=0;i<86;i++){
    const x=rand()*22-11,y=rand()*12-2;
    if(Math.abs(x)<3.74&&y<5.66)continue;
    const r=.026+rand()*.043;
    block(r,r,r,rand()<.4?brass:cream,x,y,-1.1-rand()*1.92).rotation.z=.785;
  }
  return root;
}
