import { T, Batch } from './engine.js?v=kyudo20261227';
import { skin, knit, sweep } from './tailoring.js?v=kyudo20261227';

// Shaft centres in the local frames of the two hands, in metres. Both
// arrows pass along -Z while carried in the left hand during toriyumi.
export const HAYA_SLOT = [0.028, 0.014, -0.006];
export const OTOYA_SLOT = [0.028, -0.029, -0.006];
// Keep the long end of the spare clear of the glove cuff along +Z.
export const RIGHT_SLOT = [-0.029, -0.054, -0.005];

// The grip is 28–30 mm wide. Keep the pad of the thumb just under the
// arrow at (.020, .060). The knuckles curl around the *front* of the grip.
function tenouchi(detail, pose) {
  const hand = new Batch(), n = detail ? 13 : 4;
  const carrying = pose === 'carry', loose = pose === 'loose';
  // Keep the outer edge of the grip seated along the palm crease. As
  // the little finger closes, its base approaches the heel of the thumb.
  const heel = loose ? -0.005 : 0;
  hand.add(knit([
    [-0.052 + heel, 0.0005, 0.0005, -0.031, 0.007],
    [-0.049 + heel, 0.009, 0.013, -0.031, 0.007], [-0.038 + heel, 0.018, 0.023, -0.032, 0.005],
    [-0.021, 0.019, 0.034, -0.034, 0.011], [0.001, 0.018, 0.033, -0.033, 0.011],
    [0.021, 0.017, 0.03, -0.033, 0.009], [0.039, 0.012, 0.022, -0.03, 0.008],
    [0.043, 0.005, 0.014, -0.03, 0.008], [0.044, 0.0005, 0.0005, -0.03, 0.008],
  ], n + 2), skin);
  const nail = detail && new T.SphereGeometry(1, 12, 8);
  for (let i = 0; i < 4; i++) {
    const y = 0.024 - i * 0.019 + heel * i / 3, r = 0.0102 - i * 0.0005, z = 0.007 - i * 0.002;
    // Fan out at the proximal knuckles while keeping the palm seated on
    // the grip. The two middle pads remain together between the shafts.
    // Compensate for flatter pads on the four-sided low-detail fingers.
    const offset = detail ? [0.0138, -0.01365, 0.0129, -0.01273] : [0.0131, -0.0132, 0.0115, -0.0124];
    const padY = (i < 2 ? HAYA_SLOT : OTOYA_SLOT)[1] + offset[i];
    const fan = carrying ? padY - (y - 0.004) : 0;
    const finger = [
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
    // Leave the index softly bent above the other knuckles. The lower
    // three fingers unroll from the first joint, nails travelling with
    // the pads, without lifting the whole hand off the bow.
    const angle = carrying ? 0 : i === 0
      ? pose==='curled' ? .22 : pose==='extended' ? 1.86 : 1.14
      : loose ? 0.58 + 0.065 * i : 0;
    const nailAt = [0.0336-.00056*i, y - 0.005 + fan, z - 0.005];
    if (carrying) {
      for (const p of finger) {
        const t = T.MathUtils.smoothstep(p[0], -0.029, 0.017);
        p[1] += fan * t;
        p[3] *= 1 - 0.04 * t;
      }
    } else if (angle) {
      const c = Math.cos(angle), s = Math.sin(angle);
      for (const p of [...finger.slice(4), nailAt]) {
        const dx = p[0] - 0.012, dz = p[2] + 0.024;
        p[0] = 0.012 + c * dx + s * dz;
        p[2] = -0.024 - s * dx + c * dz;
      }
    }
    if (pose==='finger'+i) {
      // The outer knuckle stays planted. Bring the fingertip toward the
      // hand, bringing the nail with it. Independent additive blends.
      for(const joint of [...finger.slice(4),nailAt]){
        const delta=T.MathUtils.smoothstep(joint[2],-.019,.005);
        joint[2]+=.004*delta;
        joint[0]-=.0024*delta;
        joint[1]+=(i===3?.0037:.0016)*delta;
      }
    }
    hand.add(sweep(finger, n, [0, 1, 0], detail ? 22 : 8), i === 3 ? 0xdaa17e : skin);
    if (detail) hand.add(nail, 0xf5c9ad, nailAt, [0, angle - 0.17, 0], [0.0018, 0.0055, 0.0052]);
  }
  // The web and upper thumb pad support the shaft throughout tenouchi.
  // Close just the distal thumb to meet the middle fingertip in a ring.
  const thumb = carrying ? [
    [0.031, 0.044, 0.015, 0.007, 0.009],
    [0.032, 0.044, 0.014, 0.004],
    [0.033, 0.044, 0.014, 0.0004],
  ] : loose ? [
    [0.036, 0.041, 0.019, 0.01, 0.009],
    [0.046, 0.034, 0.019, 0.007],
    [0.049, 0.028, 0.018, 0.0004],
  ] : [
    [0.033, 0.034, 0.015, 0.01, 0.009],
    [0.032, 0.016, 0.011, 0.009],
    [0.024, 0.006, 0.007, 0.0004],
  ];
  if (pose==='thumb') {
    thumb[0][0]-=.002;
    thumb[1][2]-=.004;
    thumb[2][2]-=.0035;
    thumb[2][1]-=.003;
  }
  hand.add(sweep([
    [-0.031, -0.021, 0.03, 0.003],
    [-0.032, 0.002 - heel, 0.034, 0.024, 0.018],
    [-0.023, 0.024, 0.026, 0.018, 0.017],
    [-0.009, 0.036, 0.024, 0.014, 0.012],
    [0.009, detail ? 0.0421 : 0.0436, 0.022, 0.013, 0.012],
    [0.023, detail ? 0.0451 : 0.0461, 0.019, 0.011, 0.01],
    ...thumb,
  ], n, [0, 1, 0], detail ? 16 : 8), skin);
  if (detail) {
    const at = carrying ? [0.022, 0.045, 0.029] : loose ? [0.038, 0.039, 0.028] : [0.033, 0.022, 0.021];
    if (pose==='thumb') at[2]-=.0035;
    hand.add(nail, 0xf7c8b2, at, [0.2, 0.22, carrying ? 0.14 : loose ? -0.46 : -1.55], [0.008, 0.006, 0.0016]);
  }
  return hand.geometry();
}

// The thumb of a mitsugake receives the string directly below the nock.
// Index and middle fingers close over the thumb. The two exposed fingers
// have no leather cap. On release the grip opens about the knuckles.
function yugake(detail, pose, four=false) {
  const hand = new Batch(), n = detail ? 13 : 4;
  const patches=[];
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
  hide(sweep([
    [0.013, -0.033, 0.067, 0.023], [0.012, -0.022, 0.032, 0.018],
    [0.01, -0.022, 0.009, 0.014], [0.011, -0.023, 0, 0.013, 0.01],
    [0.007, -0.022, -0.01, 0.014], [0.003, -0.022, -.031, four?.013:.012], [0.003, -0.023, four?-.044:-.038, 0.006],
    [0.003,-0.023,four?-.046:-.04,.00015],
  ], n, [0, 1, 0], detail ? 14 : 7), 0xe3ab66);
  for (let i = 0; i < 4; i++) {
    const y = -0.008 - 0.017 * i, z = i * 0.005, r = 0.01 - 0.00065 * i;
    // The protected thumb and wrist do not stretch with the fingers.
    // Uncurl the middle and index fingers at their knuckles, keeping the
    // bare ring and little fingers tucked into the palm.
    // The string settles in the thumb groove before the middle finger
    // wraps over the cap. The index then rests alongside the middle.
    const open = pose === 'hook' || (pose==='ring' && i<2) || (pose === 'middle' && i === 0);
    const finger = i >= 2 ? spareFinger(i, y, r) : pose==='pinch' && !i ? [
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
    const shape=sweep(finger, n,[0,1,0],detail?22:6);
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
    for (const key of ['position', 'normal']) rest.morphAttributes[key] = targets.map(p => p.attributes[key]);
    return rest;
  }
  let four;
  return {
    hand: withPoses(tenouchi,'carry','loose','curled','extended','thumb','finger1','finger2','finger3'),
    get drawHand4() { return four ??=withPoses((detail,pose)=>yugake(detail,pose,true),'release','hook','middle','pinch','pass','ring'); },
    drawHand: withPoses(yugake, 'release', 'hook', 'middle','pinch','pass','ring'),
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
  g.attributes={...base.attributes,color:base.attributes.color.clone()};
  g.morphAttributes=base.morphAttributes;
  const color=g.attributes.color, dye=new T.Color(pigment);
  for(const [a,b] of base.userData.patches) for(let i=a;i<b;i++) {
    const shade=Math.min(1.24,color.getX(i)/.57);
    color.setXYZ(i,shade*dye.r,shade*dye.g,shade*dye.b);
  }
  return g;
}
