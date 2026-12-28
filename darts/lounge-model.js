// FLIGHTLINE • the back bar, adjoining lanes and the die-cast housing.
// World Y points up, the throw line is on +Z. Build indexed geometry once,
// batching all fixed scenery so the number of bottles doesn't cost draw calls.
import * as T from '../billiards/vendor/three.module.min.js';

class Batch {
  positions = [];
  normals = [];
  surfaces = [];
  indices = [];
  matrix = new T.Matrix4();
  normal = new T.Matrix3();
  vector = new T.Vector3();
  cube = new T.BoxGeometry();
  add(g, color, gloss, x, y, z, sx=1, sy=1, sz=1, rx=0, ry=0, rz=0) {
    const { position, normal } = g.attributes;
    const start = this.positions.length / 3;
    this.matrix.makeRotationFromEuler(new T.Euler(rx,ry,rz));
    this.matrix.scale(this.vector.set(sx,sy,sz)).setPosition(x,y,z);
    this.normal.getNormalMatrix(this.matrix);
    const r = (color >> 16) / 255, v = ((color >> 8) & 255) / 255, b = (color & 255) / 255;
    for (let i=0; i<position.count; i++) {
      const p = this.vector.fromBufferAttribute(position,i).applyMatrix4(this.matrix);
      this.positions.push(p.x,p.y,p.z);
      p.fromBufferAttribute(normal,i).applyNormalMatrix(this.normal);
      this.normals.push(p.x,p.y,p.z);
      this.surfaces.push(r,v,b,gloss);
    }
    if (g.index) for (const i of g.index.array) this.indices.push(start+i);
    else for (let i=0;i<position.count;i++) this.indices.push(start+i);
  }
  box(x,y,z,w,h,d,color,gloss=.06,ry=0) {
    this.add(this.cube,color,gloss,x,y,z,w,h,d,0,ry);
  }
  // Revolve the actual vertical profile, including neck, foot and turned lip.
  turned(x,y,z,profile,color,gloss=.52,n=20) {
    this.add(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),n),color,gloss,x,y,z);
  }
  round(x,y,z,radius,height,color,gloss=.24,n=16) {
    this.add(new T.CylinderGeometry(radius,radius,height,n),color,gloss,x,y,z);
  }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3));
    g.setAttribute('finish',new T.Float32BufferAttribute(this.surfaces,4));
    g.setIndex(this.indices);
    return g;
  }
}
const iron=0x171826, brass=0xb6753c, oak=0x71381c, cream=0xffce89, cyan=0x66e6ff;
const lit=-1;
function pendant(m,x,y,z) {
  m.round(x,(y+586)/2,z,2,586-y,iron);
  m.round(x,y+69,z,11,22,brass,.75);
  m.turned(x,y,z,[[55,8],[56,11],[55,17],[50,33],[42,46],[32,55],[14,62],[13,66],[2,66]],0x885025,.95,36);
  m.round(x,y+9,z,55,2,cream,lit,32);
  m.round(x,y+13,z,56,2,brass,.8,32);
  m.turned(x,y,z,[[.1,-17],[6,-14],[7,-6],[6,9],[5,12]],0xffefbd,lit);
}

function bottle(m,x,y,z,h,r,i) {
  const glass=[0x532814,0x281e15,0x975123,0x612322,0x183b38,0x713323][i%6];
  const paper=[0xffdf99,0x211920,0xdea163,0x1a1c26,0x8c2f1a][i%5];
  const neck=i%3 ? .72 : .62;
  const profile=[[.84,0],[.98,.025],[1,.1],[1,neck-.12],[.96,neck-.05],
    [.47,neck+.02],[.39,neck+.07],[.38,.96],[.45,.97],[.45,1]];
  m.turned(x,y,z,profile.map(([u,v])=>[u*r,v*h]),glass,.94,12);
  m.round(x,y+h*.963,z,r*.45,h*.085,i%2?0x291314:brass,.51,10);
  m.round(x,y+h*.84,z,r*.4,h*.048,paper,.31,10);
  m.round(x,y+h*.34,z,r*1.012,h*.27,paper,.12,12);
  m.box(x,y+h*.36,z+r*1.015,r*1.14,h*.039,.4,i%2?cream:0x250f12);
  m.box(x,y+h*.30,z+r*1.015,r*.73,h*.016,.4,brass);
}
function tumbler(m,x,y,z,r,h) {
  m.turned(x,y,z,[[r*.77,0],[r*.83,1],[r,h],[r-1.5,h],[r*.78,4]],0xaf6231,.88);
  m.round(x,y+h-1,z,r,1.6,cream,.8);
  m.round(x,y+2,z,r*.84,3,brass,.9);
  m.round(x,y+h*.44,z,r*.88,h*.55,0xda7125,.43);
}
export const lamps=[[-1170,220,-340],[-855,261,-340],[-623,236,-340],[-453,304,-340],
  [453,225,-385],[860,252,-385],[1255,210,-385]];
export const tables=[352,755,1113];
function counter(m) {
  m.box(-968,12,-750,1056,1080,42,0x231521);
  for (let x=-1480; x<-440; x+=42) m.box(x,78,-718,40,668,12,0x603220,.14);
  for (let x=-1466; x<-399; x+=256) {
    m.box(x,86,-658,18,674,174,0x291923);
    m.box(x,86,-568,4,674,6,brass,.6);
  }
  // Recessed light strips behind the bottles, never painted on the wall.
  for (let row=0; row<4; row++) {
    const y=-58+row*132;
    m.box(-966,y,-644,1040,12,158,0x341a1b,.3);
    m.box(-966,y+5,-562,1040,3,5,0xc77641,.7);
    m.box(-966,y-8,-634,1040,3,10,0xffba5b,lit);
    if (row===3) break;
    for (let i=0; i<24; i++) {
      const j=(19*i+row*11+7)%41;
      const x=-477-i*42-(i%3)*1.6;
      if (Math.abs(((x+1466+128)%256)-128)<24 || j===15) continue;
      bottle(m,x,y+6,-621+(j%3)*8,73+j*.85,11+j%7,j);
    }
  }
  // Slatted walnut front, a bullnose top, inlaid rail and bronze footrest.
  m.box(-966,-282,-329,1230,396,338,0x1f1012);
  for(let x=-1570; x<-348; x+=22) m.box(x,-282,-153,19,380,16,oak,.22);
  m.box(-966,-83,-324,1240,44,376,0x341511,.34);
  m.box(-966,-62,-324,1244,9,379,0xaa542c,.45);
  m.box(-966,-69,-133,1244,3,4,brass,.88);
  m.box(-966,-104,-151,1232,4,12,0xffb349,lit);
  m.add(new T.CylinderGeometry(6,6,1220,12),brass,.87,-966,-388,-106,1,1,1,0,0,Math.PI/2);
  for (const x of [-1080,-890,-702,-516,-313]) {
    m.round(x,-474,-42,56,9,iron,.5);
    m.round(x,-336,-42,9,276,0x665851,.94);
    m.add(new T.TorusGeometry(44,3,6,22),brass,.91,x,-304,-42,1,1,1,Math.PI/2);
    m.turned(x,-199,-42,[[8,-12],[39,-8],[55,-4],[58,1],[59,11],[54,17],[42,19],[.1,19]],0x733727,.37,28);
    m.round(x,-197,-42,59,2,brass,.61,28);
  }
  for (const x of [-918,-605,-451]) {
    tumbler(m,x,-57,-217,17,41);
    tumbler(m,x-41,-57,-252,15,34);
  }
  bottle(m,-501,-57,-305,119,20,8);
  tumbler(m,-380,-57,-219,19,52);
  tumbler(m,-420,-57,-190,15,43);
  for (const [x,y,z] of lamps) pendant(m,x,y,z);
}

// A second bank of machines, with raised double/triple rings.
function lane(m,x,z,tint) {
  m.box(x,-65,z-89,287,830,173,iron,.28);
  m.box(x,30,z,268,479,15,0x162c43,.24);
  for (const s of [-1,1]) {
    m.box(x+s*139,-51,z-4,15,758,42,0x385064,.69);
    m.box(x+s*137,36,z+18,4,427,4,tint,lit);
    m.box(x+s*128,-334,z+18,3,170,4,tint,lit);
    m.box(x+s*65,209,z+14,85,5,15,0xb0eaff,lit);
  }
  m.box(x,240,z+14,292,44,63,iron,.41);
  m.box(x,285,z+6,247,47,15,0x1f4563,.3);
  m.box(x,285,z+15,128,5,3,tint,lit);
  m.box(x,-140,z+12,228,55,7,0x0a1528);
  for (let i=-1;i<=1;i++) m.box(x+63*i,-140,z+17,47,13,2,i>0?0xff693b:tint,lit);
  m.box(x,-196,z+25,294,23,94,0x302f42,.4);
  m.add(new T.CylinderGeometry(125,125,27,48),iron,.35,x,54,z+18,1,1,1,Math.PI/2);
  m.add(new T.TorusGeometry(123,2.7,6,48),tint,lit,x,54,z+30);
  const ring=(r,R,a,span,c)=>m.add(new T.RingGeometry(r,R,4,1,a,span),c,0,x,54,z+32);
  const step=Math.PI/10;
  for (let i=0;i<20;i++) {
    const a=(i-.47)*step;
    const c=i%2?0xdbd5be:0x071224, f=i%2?0x2584ed:0xff3e38;
    for (const [r,R,color] of [[13,52,c],[53,62,f],[63,89,c],[90,101,f],[105,110,0x93bec9]])
      ring(r,R,a,step*.94,color);
  }
  m.add(new T.CircleGeometry(11,18),0xf84931,0,x,54,z+32);
}
function lanes(m) {
  m.box(654,26,-784,2120,1060,36,0x171626);
  for (let x=-360;x<1670;x+=31) m.box(x,30,-751,23,1050,43,0x553536,.14);
  for (let x=216;x<1590;x+=376) lane(m,x,-558,x===968 ? 0xff8756 : cyan);
  m.box(1688,60,-95,38,1130,1610,0x241928);
  for (let z=-760;z<650;z+=53) m.box(1664,20,z,25,990,40,0x483034);
  for (const z of [-630,-248,134,516]) m.box(1640,4,z,5,920,8,0x398199,lit);
  // Tall round tables between the bar and the adjacent lanes.
  for (const x of tables) {
    m.round(x,-326,-143,9,298,0x674331,.76);
    m.turned(x,-480,-143,[[78,0],[78,3],[68,7],[16,10],[8,19]],iron,.77,24);
    m.round(x,-183,-143,104,13,0x4c2518,.28,36);
    m.round(x,-176,-143,104,3,brass,.62,36);
    m.round(x,-174,-143,103,3,0x974627,.32,36);
    m.turned(x,-171,-143,[[12,0],[14,3],[15,6],[12,36],[10,38],[8,29]],0xc15d0d,.9);
    m.round(x,-153,-143,13,20,0xffaf38,lit);
    m.turned(x,-141,-143,[[.1,0],[4,6],[2,11],[.1,17]],0xfff4b5,lit);
    tumbler(m,x+45,-171,-123,15,37);
  }
}
export function interior() {
  const m=new Batch();
  m.box(0,-490,-70,3400,20,1640,0x281926,.31);
  // The wider sightline reaches the left wall and the throw lane.
  m.box(-1503,30,-40,40,1100,1700,0x271e29);
  for (let z=-720;z<650;z+=95) m.box(-1473,30,z,25,990,80,0x462a27);
  for (const x of [-180,180]) {
    m.box(x,-478,47,8,2,1060,0x24556a,.35);
    m.box(x,-476,47,2,2,1060,0x45bdd9,lit);
  }
  m.box(0,555,-60,3500,30,1600,0x221921);
  for (let z=-732; z<640; z+=189) {
    m.box(0,489,z,3400,43,35,iron);
    m.box(0,471,z,3400,9,55,0x422e28,.51);
  }
  for (let x=-1500;x<1500;x+=314) {
    m.add(new T.CylinderGeometry(37,37,1460,20),0x514447,.6,x,414,-42,1,1,1,Math.PI/2);
  }
  counter(m);
  lanes(m);
  return m.geometry();
}

// Matching cross-section for the main machine. The front display (HTML/SVG)
// lives at z=-38, the target and the tips of the darts are at z=0.
export function housing() {
  const m=new Batch();
  const p=new T.Shape();
  p.moveTo(-229,284);
  p.lineTo(-223,203); p.lineTo(-223,-294); p.lineTo(-229,-318);
  p.lineTo(-208,-349); p.lineTo(-191,-390); p.lineTo(-191,-770);
  p.lineTo(191,-770); p.lineTo(191,-390); p.lineTo(208,-349);
  p.lineTo(229,-318); p.lineTo(223,-294); p.lineTo(223,203);
  p.lineTo(229,284); p.lineTo(205,309); p.lineTo(-205,309); p.closePath();
  const chassis=new T.ExtrudeGeometry(p,{depth:133,bevelSize:4,bevelThickness:4,bevelSegments:3});
  m.add(chassis,0x1a2539,.34,0,0,-176);
  for (const s of [-1,1]) {
    m.box(s*228,0,-65,8,559,38,0x354559,.74);
    m.box(s*231,0,-80,6,544,6,cyan,lit);
    m.box(s*227,0,-152,6,594,12,0x2b3849,.67);
    for(let j=0;j<12;j++) m.box(s*227,218-j*7,-116,4,3,46,0x060913);
    m.box(s*201,14,-170,10,538,22,iron,.56);
  }
  m.box(0,350,-99,421,100,110,iron,.44);
  m.box(0,406,-99,379,24,104,0x253a57,.56);
  m.box(0,-752,-103,445,38,142,iron,.42);
  m.box(0,-316,-100,456,19,129,0x304054,.62);
  m.box(0,284,-105,457,14,123,0x473f4b,.61);
  return m.geometry();
}
