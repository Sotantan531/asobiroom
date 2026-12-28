import { T, Batch } from './engine.js?v=kyudo20261229';
import { skin, knit, sweep } from './tailoring.js?v=kyudo20261229';

// Shaft centres in the local frames of the two hands, in metres.
// A legacy two-shaft pose uses both slots. In the four-shot standing
// sequence the bow hand guides just one shaft, the other stays in the glove.
export const HAYA_SLOT = [0.028, 0.014, -0.006];
export const OTOYA_SLOT = [0.028, -0.029, -0.006];
// Keep the long end of the spare clear of the glove cuff along +Z.
export const RIGHT_SLOT = [-0.029, -0.054, -0.005];
export const GROOVE = [.006,-.0025,.001];
// Direction of a level shaft crossing the three guiding fingers. This is
// not the glove's longitudinal axis: the nock enters the palm sideways.
export const FEED_AXIS = new T.Vector3(-.84,0,-.543).normalize();
const fingerNames=['index','middle','ring','little'];

// Keep the pad of the thumb just under the
// arrow at (.020, .060). The knuckles curl around the *front* of the grip.
function tenouchi(detail, pose) {
  const hand = new Batch(), n = detail ? 13 : 4, digits={};
  const guide=pose==='guide',carrying = pose === 'carry'||guide, loose = pose === 'loose';
  // Keep the outer edge of the grip seated along the palm crease. As
  // the little finger closes, its base approaches the heel of the thumb.
  const heel = loose ? -0.002 : 0;
  hand.add(knit([
    [-0.052 + heel, 0.0005, 0.0005, -0.031, 0.007],
    [-0.049 + heel, 0.009, 0.013, -0.031, 0.007], [-0.038 + heel, 0.018, 0.023, -0.032, 0.005],
    [-0.021, 0.019, 0.034, -0.034, 0.011], [0.001, 0.018, 0.033, -0.033, 0.011],
    [0.021, 0.017, 0.03, -0.033, 0.009], [0.039, 0.012, 0.022, -0.03, 0.008],
    [0.043, 0.005, 0.014, -0.03, 0.008], [0.044, 0.0005, 0.0005, -0.03, 0.008],
  ], n + 2), skin);
  const nail = detail && new T.SphereGeometry(1, 12, 8);
  for (let i = 0; i < 4; i++) {
    const y = [0.024,.0054,-.0129,-.0302][i] + (i>1?heel*i/3:0);
    const r = 0.0102 - i * 0.0005, z = 0.007 - i * 0.002;
    // Fan out at the proximal knuckles while keeping the palm seated on
    // the grip. The two middle pads remain together between the shafts.
    // Compensate for flatter pads on the four-sided low-detail fingers.
    const offset = detail ? [0.0138, -0.01365, 0.0129, -0.01273] : [0.0131, -0.0132, 0.0115, -0.0124];
    const padY = (i < 2 ? HAYA_SLOT : OTOYA_SLOT)[1] + offset[i];
    const spread=carrying&&(!guide||i<2);
    const fan = spread ? padY - (y - 0.004) : 0;
    let finger = [
      [-0.037, y + 0.002, -0.006, 0.012],
      [-0.03, y + 0.001, -0.019, r * 1.05],
      [-0.01, y - 0.001, -0.025, r],
      [0.012, y - 0.002, -0.024, r * 0.98],
      [0.022, y - 0.003, -0.018, r],
      [0.025, y - 0.004, -0.006, r * 0.96],
      [0.023, y - 0.005, z, r * 0.89],
      [0.02, y - 0.005, z + 0.005, 0.0035],
      [0.018, y - 0.005, z + 0.006, 0.0004],
    ];
    // The two lower fingers unroll from the first joint, nails travelling
    // with the pads, without lifting the whole hand off the bow.
    const angle = loose && i>1 ? .052 + .023*i : 0;
    let nailAt = [0.0336-.00056*i, y - 0.005 + fan, z - 0.005];
    let nailYaw=angle-.17;
    if (spread) {
      for (const p of finger) {
        const t = T.MathUtils.smoothstep(p[0], -0.029, 0.017);
        p[1] += fan * t;
        p[3] *= 1 - 0.04 * t;
      }
    } else if(i===0) {
      // A relaxed index points along the shaft. Bend the PIP and DIP
      // separately, leaving the metacarpal and the thumb web in place.
      const bend=pose==='curled'?1:pose==='extended'?-.48:.05;
      finger=[
        [-.036,.026,-.005,.0117],[-.032,.025,-.021,.0105],
        [-.028,.024,-.035,.0102],[-.025,.023,-.045,.0099],
        [-.022+.005*bend,.022,-.056+.002*bend,.009],
        [-.018+.014*bend,.021,-.067+.006*bend,.0085],
        [-.014+.019*bend,.020,-.077+.012*bend,.0076],
        [-.011+.021*bend,.019,-.082+.017*bend,.0045],
        [-.01+.021*bend,.018,-.083+.019*bend,.0007],
      ];
      const tip=finger[6], arc=.38+.9*bend;
      nailAt=[tip[0]-.00735*Math.cos(arc),tip[1],tip[2]-.00735*Math.sin(arc)];
      nailYaw=-arc;
    } else if (angle) {
      const c = Math.cos(angle), s = Math.sin(angle);
      for (const p of [...finger.slice(4), nailAt]) {
        const dx = p[0] - 0.012, dz = p[2] + 0.024;
        p[0] = 0.012 + c * dx + s * dz;
        p[2] = -0.024 - s * dx + c * dz;
      }
    }
    if(!spread&&(!loose||i===1)&&i>0) {
      // The three pads run parallel to the leather. The medial surface
      // of the distal middle phalanx seats under the flat of the thumb.
      const x=.026-.0005*i, padY=y-.004, end=.009-(i-1)*.0018;
      finger.splice(4,5,
        [.022,y-.003,-.017,r],[x,padY,-.007,r*.97],
        [x,padY,end-.004,r*.94],[x-.001,padY,end+.001,r*.63],
        [x-.002,padY,end+.003,.0005]);
      nailAt=[x+r*.9,padY,end-.005];
      nailYaw=-.08;
    }
    if (pose==='finger'+i) {
      // The outer knuckle stays planted. Bring the fingertip toward the
      // hand, bringing the nail with it. Independent additive blends.
      for(const joint of [...finger.slice(4),nailAt]){
        const delta=T.MathUtils.smoothstep(joint[2],-.019,.005);
        joint[2]+=.0035*delta;
        joint[0]-=.0009*delta;
        if(i===3)joint[1]+=.0011*delta;
      }
    }
    digits[fingerNames[i]]=[hand.colors.length/3,n,detail?22:8];
    const surface=sweep(finger,n,[0,1,0],detail?22:8);
    if(i===1 && !carrying)seatPads(surface,false);
    hand.add(surface,i===3 ? 0xdaa17e : skin);
    if (detail) hand.add(nail, 0xf5c9ad, nailAt, [0,nailYaw,0], [0.0011, 0.0054, 0.006]);
  }
  // The web and upper thumb pad support the shaft throughout tenouchi.
  // Close just the distal thumb to meet the middle fingertip in a ring.
  const thumb = carrying ? [
    [.0275,.043,.014,.010,.009],
    [.028,.043,.010,.010,.009],
    [.028,.043,.004,.010,.009],
    [.027,.043,-.003,.010,.009],
    [.026,.043,-.012,.0098,.009],
    [.024,.043,-.020,.0086],
    [.021,.043,-.026,.0052],
    [.019,.043,-.028,.0005],
  ] : [
    [.0275,.034,.017,.012,.011],
    [.026,.022,.010,.011,.010],
    [.0255,.020,.001,.0108,.0103],
    [.0255,.020,-.011,.0105,.010],
    [.023,.020,-.023,.0098,.0096],
    [.019,.020,-.034,.0087],
    [.016,.020,-.039,.0057],
    [.015,.020,-.041,.0006],
  ];
  if (pose==='thumb') for(let j=4;j<thumb.length;j++){
    const flex=(j-3)/4;
    thumb[j][0]-=.005*flex;
    thumb[j][1]-=.003*flex;
    thumb[j][2]+=.002*flex;
  }
  const sections=detail?26:13,ridges=detail?n:8;
  digits.thumb=[hand.colors.length/3,ridges,sections];
  const cap=sweep([
    [-0.031, -0.021, 0.03, 0.003],
    [-0.032, 0.002 - heel, 0.034, 0.024, 0.018],
    [-0.023, 0.024, 0.026, 0.018, 0.017],
    [-0.009, 0.036, 0.024, 0.014, 0.012],
    [0.009, detail ? 0.0421 : 0.0436, 0.022, 0.013, 0.012],
    [0.023, detail ? 0.0451 : 0.04635, 0.019, 0.011, 0.01],
    ...thumb,
  ], ridges, [0, 1, 0], sections);
  if(!carrying)seatPads(cap,true);
  hand.add(cap, skin);
  if (detail) {
    if(carrying) {
      hand.add(nail,0xf7c8b2,[.032,.043,-.021],[0,.35,0],[.001,.0056,.006]);
    } else {
      const at = thumb[5].slice(0,3);
      at[0]+=.008;
      at[2]-=.0021;
      hand.add(nail,0xf7c8b2,at,[0,.36,0],[.0011,.0058,.007]);
    }
  }
  const g=hand.geometry();
  if(!carrying)fitLeather(g);
  g.userData.digits=digits;
  return g;
}

// Compress living tissue over the shared area instead of overlapping
// two circular finger tubes. Both pads present the same tangent plane.
function seatPads(mesh,thumb) {
  const p=mesh.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(x<.015 || z<-.020 || z>.015)continue;
    const plane=.0098;
    if(thumb && y<.0122 && z<.006) { p.setY(i,plane); continue; }
    p.setY(i,thumb?Math.max(plane,y):Math.min(plane,y));
  }
  mesh.computeVertexNormals();
}

// The grip has a rounded rectangular cross-section (stave.js). Follow
// its changing width through a roll, distributing the displacement into
// the palm. The nail and knuckle surfaces outside the pads stay fixed.
function leatherRadius(x,y,z) {
  const h=T.MathUtils.clamp((y+.027)/.064,0,1);
  const a=.0165-.0006*h,b=.0129-.0006*h;
  return Math.hypot(x,z)/((x/a)**4+(z/b)**4)**.25;
}
function fitLeather(g,turn=0) {
  const p=g.attributes.position,c=Math.cos(turn),s=Math.sin(turn);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=Math.hypot(x,z);
    if(r>.031||r<1e-5||y>.045)continue;
    const base=leatherRadius(x,y,z),w=1-T.MathUtils.smoothstep(r-base,.0003,.011);
    const bound=leatherRadius(x*c-z*s,y,x*s+z*c);
    const pressed=turn ? r+w*(bound-base) : Math.max(bound+.00018,r-w*.0007);
    p.setXYZ(i,x*pressed/r,y,z*pressed/r);
  }
  g.computeVertexNormals();
  return g;
}

// Work around the shaft in millimetres: distance along the shaft,
// height, and outward normal in the transverse plane. This keeps the
// three contacting pads independent even as the hand turns sideways.
function guidePad(axial,height,depth,radius) {
  const {x,z}=FEED_AXIS;
  return [(x*axial-z*depth)*.001,height*.001,(z*axial+x*depth)*.001,radius*.001];
}

// The thumb of a mitsugake receives the string directly below the nock.
// Index and middle fingers close over the thumb. The two exposed fingers
// have no leather cap. On release the grip opens about the knuckles.
function yugake(detail, pose, four=false) {
  const hand = new Batch(), n = detail ? 13 : 4, digits={};
  const patches=[];
  const deck=pose==='floorPair'||pose==='floorSingle';
  const feed=pose==='feed'||pose==='cup',cup=pose==='cup';
  function hide(mesh, color) {
    const offset=hand.colors.length/3;
    hand.add(mesh,color);
    patches.push([offset,hand.colors.length/3]);
  }
  hide(sweep([
    [0.017, -0.044, 0.107, 0.031, 0.03], [0.023, -0.041, 0.081, 0.034, 0.031],
    [0.026, -0.037, 0.051, 0.039, 0.028], [0.025, -0.04, 0.026, 0.036, 0.023],
    [0.018, -0.036, 0.011, 0.027, 0.012],
  ], n + 2, [0, 1, 0]), 0xc7854b);
  const ridges=detail?n:8;
  digits.thumb=[hand.colors.length/3,ridges,detail?14:7];
  hide(sweep(feed ? [
    [.013,-.033,.067,.023],[.010,-.027,.035,.018],
    guidePad(-17,-22,-12,14),guidePad(-7,-18,-9,13),
    guidePad(4,-17,-7,13.6),guidePad(cup?9:16,-16.2,-5,12),
    guidePad(cup?16:23,-14,-4,7),guidePad(cup?19:26,-12,-3,.6),
  ] : [
    [0.013, -0.033, 0.067, 0.023], [0.012, -0.022, 0.032, 0.018],
    [0.01, -0.022, 0.009, 0.014], [0.011, -0.023, 0, 0.013, 0.01],
    [0.007, -0.022, -0.01, 0.014], [0.003, -0.022, -.031, four?.013:.012], [0.003, -0.023, four?-.044:-.038, 0.006],
    [0.003,-0.023,four?-.046:-.04,.00015],
  ], ridges, [0, 1, 0], detail ? 14 : 7), 0xe3ab66);
  // The reinforced ledge at the root of the hard leather cap bears
  // against the serving. The narrow channel is clear above the ledge.
  const recess=feed?.0013:0;
  hide(sweep([
    [-.002,-.015,.002,.0015],[.001,-.013,.001,.0028],
    [.006,-.008-recess,.001,.004,.005],[.011,-.011,.002,.004],
    [.014,-.016,.001,.001],
  ],detail?9:5,[0,1,0],detail?11:4),0x99633f);
  for (let i = 0; i < 4; i++) {
    const y = -0.008 - 0.017 * i, z = i * 0.005, r = 0.01 - 0.00065 * i;
    // The protected thumb and wrist do not stretch with the fingers.
    // Uncurl the middle and index fingers at their knuckles, keeping the
    // bare ring and little fingers tucked into the palm.
    // The string settles in the thumb groove before the middle finger
    // wraps over the cap. The index then rests alongside the middle.
    const open = pose === 'hook' || (pose==='ring' && i<2) || (pose === 'middle' && i === 0);
    const finger = i >= 2 ? spareFinger(i, y, r) : (deck||pose==='pinch') && !i ? [
      [.037,-.012,.033,r*1.27],[.035,-.004,.01,r],
      [.028,.004,-.008,r],[.016,.012,-.016,r],
      [.001,.0147,-.018,r],[-.012,.012,-.012,r*.84],
      [-.017,.009,-.004,.001],
    ] : pose === 'release' ? [
      [0.037, y - 0.006, 0.033, r * 1.27], [0.036, y - 0.002, 0.005 + z, r],
      [0.037, y - 0.001, -0.019, r], [0.035, y, -0.04, r],
      [0.028, y, -0.055, r], [0.014, y - 0.003, -0.066, r * 0.86],
      [0.007, y - 0.004, -0.067, 0.001],
    ] : open ? [
      [0.037, y - 0.006, 0.033, r * 1.27], [0.036, y - 0.002, 0.005 + z, r],
      [0.035, y - 0.001, -0.017, r], [0.031, y - 0.001, -0.036, r],
      [0.021, y - 0.002, -0.053, r], [0.006, y - 0.007, -0.061, r * 0.86],
      [-0.002, y - 0.008, -0.061, 0.001],
    ] : [
      [0.037, y - 0.006, 0.033, r * 1.27], [0.036, y - 0.002, 0.005 + z, r],
      [0.031, y - 0.002, -0.017, r], [0.022, y - 0.004, -0.039, r],
      [0.002, y - 0.008 + z * 0.4, -0.05 + z, r], [-0.014, y - 0.008, -0.042 + z, r * 0.86],
      [-0.016, y - 0.007, -0.033 + z, 0.001],
    ];
    if (pose==='pass' && i>=2) {
      for (let j=3;j<finger.length;j++) finger[j][1]+=(i===2?1:-1)*.002*(j-2);
    }
    const covered=i<2 || (four && i===2);
    if (four && i===2) {
      // The leather-covered ring joins the thumb. The pad remains in
      // contact with the spare shaft even as the cap is released.
      const flex=open||pose==='release' ? 0 : 1;
      for(let j=1;j<5;j++){
        const w=Math.sin(Math.PI*j/5);
        finger[j][2]-=w*(.014+.007*flex);
        finger[j][1]+=.0038*flex*w;
        finger[j][3]+=.001*w;
      }
    }
    // At the deck the arm pronates and two shafts lie side by side.
    // Spread from the knuckles to grasp just outside the two plates.
    // A single remaining shaft needs the ordinary narrow aperture.
    if(deck && i>0) {
      for(let j=1;j<finger.length;j++) {
        const w=T.MathUtils.smoothstep(j,1,5);
        if(i===1) {
          finger[j][0]+=.011*w;
          finger[j][1]+=.006*w;
        } else {
          const space=pose==='floorPair'?.008:detail?0:-.0005;
          finger[j][1]+=(i===2?space:-space)*w;
          finger[j][0]+=.001*w;
          finger[j][2]+=.0018*w;
        }
      }
    }
    if(feed && i<2) {
      // The first push is carried by the cap, index and middle. On the
      // second pass the distal joints flex around the side of the nock.
      const push = i===0 ? cup ? [
        [.041,-.016,.023,.0113],guidePad(-32,-3,14,10),
        guidePad(-23,9,16,10),guidePad(-14,16,8,9.6),
        guidePad(-3,14.8,0,9.4),guidePad(4,10.6,-9,8),
        guidePad(7,5,-15,.6),
      ] : [
        [.041,-.018,.019,.0113],[.039,-.004,.003,.010],
        [.030,.008,-.006,.010],[.016,.0146,-.006,.0095],
        [.001,.0142,.001,.0095],[-.009,.014,-.003,.008],
        [-.016,.013,-.005,.001],
      ] : cup ? [
        [.037,-.026,.028,.012],guidePad(-31,-20,9,10),
        guidePad(-26,-14,20,9.6),guidePad(-17,-7,23,9.4),
        guidePad(-5,-2,17,9.2),guidePad(7,0,12.65,8.1),
        guidePad(14,1,10,.6),
      ] : [
        [.037,-.026,.028,.012],guidePad(-29,-18,9,10),
        guidePad(-19,-15,14,9.6),guidePad(-9,-10,13,9.4),
        guidePad(1,-6,13,9.2),guidePad(11,-5,12.5,8.1),
        guidePad(18,-5,12,.6),
      ];
      finger.splice(0,finger.length,...push);
    }
    // A retained otoya turns across the knuckles as the draw hand
    // pronates. Hook the little finger round it, independently of the cap.
    if(pose==='retain' && i>=2) {
      const end=i===2 ? [
        [.008,-.043,-.015,r],[-.009,-.047,-.014,r],
        [-.017,-.048,-.005,r*.91],[-.016,-.048,.004,.001],
      ] : [
        [.002,-.065,-.019,r],[-.029,-.065,-.020,r],
        [-.041,-.061,-.007,r*.92],[-.040,-.060,.002,.001],
      ];
      finger.splice(3,4,...end);
    }
    const sides=i<2?ridges:n;
    digits[fingerNames[i]]=[hand.colors.length/3,sides,detail?22:6];
    const shape=sweep(finger,sides,[0,1,0],detail?22:6);
    if(covered) hide(shape,[0xd29964,0xb87f49,0xa87447][i]);
    else hand.add(shape,i===2?skin:0xd79977);
    if(detail && covered) {
      // Welt follows the outside of each leather finger, moving with it.
      const edge=[];
      for(let j=0;j<=18;j++) {
        const pos=shape.attributes.position;
        const v=(j+1)*n+Math.round(n*.75);
        edge.push([pos.getX(v),pos.getY(v),pos.getZ(v)]);
      }
      hand.tube(0x895834,edge,.00059,4,20);
      for(let j=2;j<17;j+=2) {
        const [x,y,z]=edge[j], [a,b,c]=edge[j+1];
        hand.tube(0xedbd82,[[x,y-.0004,z],[a,b-.0004,c]],.00047,4,1);
      }
    }
  }
  hand.add(knit([
    [-0.036, 0.029, 0.029], [-0.034, 0.038, 0.038], [-0.026, 0.041, 0.04],
    [0.03, 0.04, 0.039], [0.035, 0.031, 0.03],
  ], n + 4), 0x784431, [0.018, -0.044, 0.102], [Math.PI / 2 - 0.2, 0, 0]);
  if (detail) {
    // A reinforced plate, thumb groove, three shallow compression
    // creases at the wrist and a hand-sewn edge above the himo.
    hide(sweep([
      [.045,-.045,.081,.015,.008],
      [.048,-.041,.066,.021,.01],
      [.048,-.039,.048,.024,.011],
      [.045,-.041,.032,.022,.01],
      [.035,-.038,.017,.014,.006],
      [.031,-.038,.013,.001,.001],
    ],10,[0,1,0],14),0xb07743);
    hand.tube(0x74422c,[[.002,-.012,.005],[-.002,-.022,.004],[.001,-.032,.006]],.0019,6,9);
    for(let i=0;i<3;i++){
      const z=.048+i*.006,d=i*.001;
      hand.tube(0x965e36,[[.05-d,-.017,z],[.056-d,-.025,z-.003],[.059-d,-.038,z],[.056-d,-.051,z-.003]],.0007,5,10);
    }
    for(let i=0;i<10;i++){
      const t=i/10,x=.05+.0066*Math.sin(t*Math.PI);
      hand.tube(0xe8ca91,[[x,-.025,.026+.049*t],[x+.0006,-.024,.029+.049*t]],.00062,4,1);
    }
    const thread = [];
    for (let i = 0; i <= 75; i++) {
      const a = i * 0.25;
      thread.push([0.018 + 0.04 * Math.cos(a), -0.049 + 0.039 * Math.sin(a) + 0.00013 * i,
        0.076 + 0.00072 * i - 0.008 * Math.sin(a)]);
    }
    hand.tube(0xcd9a57, thread, 0.0025, 4, 76);
    hand.tube(0x704331, [[0.053, -0.04, 0.075], [0.054, -0.036, 0.033], [0.046, -0.033, 0.008]], 0.0014, 4, 12);
  }
  const g=hand.geometry();
  g.userData.patches=patches;
  g.userData.digits=digits;
  return g;
}

// Bare fingertips close on opposing sides of the spare at toriya. They
// keep this shape while the first two fingers open at hanare.
function spareFinger(i, y, r) {
  const [x, cy, z] = RIGHT_SLOT;
  const pad = cy + (i === 2 ? 0.0122 : -0.01165);
  return [
    [0.032, y - 0.004, 0.033, r * 1.27],
    [0.033, y - 0.001, 0.013, r],
    [0.024, y, -0.004, r],
    [0.006, pad, -0.014, r],
    [-0.014, pad, -0.014, r],
    [x + 0.002, pad, z, r * 0.9],
    [x + 0.001, pad, z + 0.008, 0.001],
  ];
}

export function hands(detail) {
  function withPoses(build, ...poses) {
    const rest = build(detail, 'rest'), targets = poses.map(pose => build(detail, pose));
    if(build===tenouchi) {
      for(let j=1;j<6;j++)targets.push(fitLeather(rest.clone(),j*Math.PI/6));
      targets.push(tenouchi(detail,'guide'));
    }
    for (const key of ['position', 'normal']) rest.morphAttributes[key] = targets.map(p => p.attributes[key]);
    return rest;
  }
  let four;
  return {
    hand: withPoses(tenouchi,'carry','loose','curled','extended','thumb','finger1','finger2','finger3'),
    get drawHand4() { return four ??=withPoses((detail,pose)=>yugake(detail,pose,true),'release','hook','middle','pinch','pass','ring','floorPair','floorSingle','feed','cup','retain'); },
    drawHand: withPoses(yugake, 'release', 'hook', 'middle','pinch','pass','ring','floorPair','floorSingle','feed','cup','retain'),
  };
}


// Only the colour buffer is private to each leather dye. Skin, reinforcing
// thread and bindings keep their own colour. Vertex and morph buffers are
// shared for every member of a team using the same style of glove.
export function dyedGlove(base, key) {
  const pigment = {tan:0xe7bd88,dark:0x79442b,ivory:0xf5ebd7,ink:0x3e3937}[key];
  if (!pigment) return base;
  const g = new T.BufferGeometry();
  g.index=base.index;
  g.userData=base.userData;
  g.attributes={...base.attributes,color:base.attributes.color.clone()};
  g.morphAttributes=base.morphAttributes;
  const color=g.attributes.color, dye=new T.Color(pigment);
  for(const [a,b] of base.userData.patches) for(let i=a;i<b;i++) {
    const shade=Math.min(1.24,color.getX(i)/.57);
    color.setXYZ(i,shade*dye.r,shade*dye.g,shade*dye.b);
  }
  return g;
}

// Read joint centres and pads back from the same lofts and morph weights
// used for display. Only requested by an inspector, never by the play loop.
// All points and unit directions returned here are in world space.
export function handLandmarks(actor) {
  actor.g.updateMatrixWorld(true);
  function sample(part, elbow, right) {
    const mesh=part.userData.batch.geometry, weights=part.morphTargetInfluences;
    const local=v=>v.applyMatrix4(part.matrixWorld);
    const wrist=local(right ? new T.Vector3(.018,-.044,.102) : new T.Vector3(-.027,-.014,.046));
    const normal=elbow.clone().applyMatrix4(actor.g.matrixWorld).sub(wrist).normalize();
    const dorsal=new T.Vector3(right?1:-1,0,0).transformDirection(part.matrixWorld);
    const fingers={}, p=new T.Vector3(), delta=new T.Vector3(), base=new T.Vector3();
    function point(i) {
      base.fromBufferAttribute(mesh.attributes.position,i);
      p.copy(base);
      for(let j=0;j<weights.length;j++) if(weights[j]) {
        p.addScaledVector(delta.fromBufferAttribute(mesh.morphAttributes.position[j],i).sub(base),weights[j]);
      }
      return p;
    }
    for(const [name,[first,n,steps]] of Object.entries(mesh.userData.digits)) {
      function joint(t) {
        const offset=first+n*Math.round(steps*t);
        const centre=new T.Vector3();
        for(let i=0;i<n;i++) centre.add(point(offset+i));
        return local(centre.multiplyScalar(1/n));
      }
      const thumb=name==='thumb';
      const anchor=right
        ? (name==='little'||name==='ring') ? RIGHT_SLOT : [0,-.02,-.03]
        : (thumb||name==='middle') ? [.025,.010,-.003] : [0,name==='index'?.023:name==='ring'?-.018:-.036,0];
      const centre=new T.Vector3(...anchor), contact=new T.Vector3();
      let best=Infinity;
      for(let j=Math.ceil(.5*steps);j<=steps;j++) for(let i=0;i<n;i++) {
        const d=point(first+j*n+i).distanceToSquared(centre);
        if(d<best) { best=d; contact.copy(p); }
      }
      fingers[name]={mcp:joint(thumb?.42:0),pip:joint(thumb?.61:.36),dip:joint(thumb?.81:.65),tip:joint(1),contact:local(contact)};
    }
    const result={wrist,normal,dorsal,hand:local(new T.Vector3()),fingers};
    if(!right)result.thumbMiddleGap=padClearance(mesh.userData.digits,point,local,fingers);
    else result.groove=local(new T.Vector3(...GROOVE));
    return result;
  }
  return {left:sample(actor.left,actor.elbowL,false),right:sample(actor.right,actor.elbowR,true)};
}

// The adjacent pads have different ring pitches. Distance between two
// indexed vertices can overstate a very small gap. Sample in both directions
// against the real opposing triangles, retaining the closest pad locations.
function padClearance(digits,point,local,fingers) {
  const tri=new T.Triangle(),q=new T.Vector3();
  const triangle=(a,b,c,opposing,near,far)=>{
    tri.set(a,b,c);
    for(const v of opposing){
      tri.closestPointToPoint(v,q);
      const d=q.distanceToSquared(v);
      if(d<best) {
        best=d;
        near.copy(q);
        far.copy(v);
      }
    }
  };
  function surface(name){
    const [start,n,steps]=digits[name], offset=Math.floor(.53*steps);
    const p=Array.from({length:(steps-offset+1)*n},(_,i)=>point(start+offset*n+i).clone());
    const contact=new T.Vector3();
    const inspect=other=>{
      const near=p.filter(v=>name==='thumb'?v.y<.026:v.y>-.002);
      const sample=near.length?near:p;
      other.compare(sample,contact);
    };
    const compare=(sample,opposite)=>{
      for(let j=0;j<p.length-n && best>1e-16;j++) {
        const k=j+1-((j+1)%n===0?n:0);
        triangle(p[j],p[j+n],p[k],sample,contact,opposite);
        triangle(p[k],p[j+n],p[k+n],sample,contact,opposite);
      }
    };
    return {inspect,compare,contact};
  }
  let best=Infinity;
  const a=surface('thumb'),b=surface('middle');
  a.inspect(b);
  if(best>1e-16)b.inspect(a);
  fingers.thumb.contact.copy(local(a.contact));
  fingers.middle.contact.copy(local(b.contact));
  return fingers.thumb.contact.distanceTo(fingers.middle.contact);
}

const spareAxis=new T.Vector3(),inverseGlove=new T.Quaternion();
// Called only after the final, independent shaft transforms have been set.
// Retaining the otoya must not change the trajectory or any reload event.
export function alignFingers(a,motion) {
  const w=a.right.morphTargetInfluences;
  w[10]=0;
  if(motion.kind!=='haya'||!a.spare?.visible||motion.floorGrip)return;
  spareAxis.set(0,0,-1).applyQuaternion(a.spare.quaternion)
    .applyQuaternion(inverseGlove.copy(a.right.quaternion).invert());
  const held=motion.phase==='prep' ? motion.approach||0 :
    motion.phase==='enter'||motion.phase==='waiting' ? 0 : 1;
  w[10]=held*.87*T.MathUtils.smoothstep(spareAxis.y,.07,.69);
}
