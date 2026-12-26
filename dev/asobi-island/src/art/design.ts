import { Bone, Skeleton } from 'three';
import type { V } from './geometry';

export const Kai = 0,
  Marine = 1,
  Roy = 2,
  Luna = 3;

/** Palette separated by role. All input colours are sRGB, then converted to linear at authoring. */
export const designs = [
  {
    name: 'Kai',
    hair: 0x593022,
    shine: 0xbf7950,
    root: 0x28151a,
    tone: 0xffb46e,
    light: 0xffdca2,
    shade: 0xbb5234,
    blush: 0xf67a47,
    iris: 0xad530f,
    coat: 0xe93328,
    welt: 0x8d211e,
    trim: 0xff7861,
    trouser: 0x293452,
    cuff: 0x4e5470,
    sole: 0xf7dbb8,
    rubber: 0x6e4933,
    leather: 0x754129,
    breadth: 1,
    size: 1.01,
  },
  {
    name: 'Marine',
    hair: 0x26336c,
    shine: 0x738dd1,
    root: 0x18162f,
    tone: 0xffac69,
    light: 0xffd6a0,
    shade: 0xc05639,
    blush: 0xff7255,
    iris: 0x008fe9,
    coat: 0x106be9,
    welt: 0x17358b,
    trim: 0x2ad9f8,
    trouser: 0x1e355d,
    cuff: 0xfff5df,
    sole: 0xfff4de,
    rubber: 0x354768,
    leather: 0x294467,
    breadth: 0.934,
    size: 0.968,
  },
  {
    name: 'Roy',
    hair: 0x2b222a,
    shine: 0x886054,
    root: 0x1a1322,
    tone: 0xc97846,
    light: 0xf89f63,
    shade: 0x842f20,
    blush: 0xc14f33,
    iris: 0x956204,
    coat: 0x5a702f,
    welt: 0x2b3717,
    trim: 0xa5c265,
    trouser: 0xd4a763,
    cuff: 0xe7c27f,
    sole: 0xe4c597,
    rubber: 0x513627,
    leather: 0x815336,
    breadth: 1.087,
    size: 1.067,
  },
  {
    name: 'Luna',
    hair: 0xe35c1c,
    shine: 0xffb757,
    root: 0x98301a,
    tone: 0xffc393,
    light: 0xffe5ba,
    shade: 0xcb6140,
    blush: 0xfd8865,
    iris: 0x73a600,
    coat: 0xffba1c,
    welt: 0xb36112,
    trim: 0xffdf60,
    trouser: 0xf19b11,
    cuff: 0xffc542,
    sole: 0xffe6ac,
    rubber: 0xb26f22,
    leather: 0x724124,
    breadth: 0.937,
    size: 0.969,
  },
];
export type Palette = (typeof designs)[number];
export const gold = 0xffb511,
  goldEdge = 0xffe579,
  bronze = 0x9b5014,
  brass = 0xe8a456;
export const ivory = 0xfff4dd,
  brown = 0x553222,
  dark = 0x281c29;

/** Names follow the character, so their right hand is on screen left at the front. */
export enum J {
  Pelvis,
  Spine,
  Head,
  Fringe,
  Pony,
  Pack,
  Compass,
  Satchel,
  RThigh,
  RKnee,
  RBoot,
  RArm,
  RElbow,
  RHand,
  LThigh,
  LKnee,
  LBoot,
  LArm,
  LElbow,
  LHand,
  Chart,
  RIndex,
  RIndexTip,
  RMiddle,
  RMiddleTip,
  RRing,
  RRingTip,
  RPinky,
  RPinkyTip,
  LIndex,
  LIndexTip,
  LMiddle,
  LMiddleTip,
  LRing,
  LRingTip,
  LPinky,
  LPinkyTip,
  RThumb,
  RThumbTip,
  LThumb,
  LThumbTip,
}
export const legsAndArms = [
  { s: -1, thigh: J.RThigh, knee: J.RKnee, shoe: J.RBoot, upper: J.RArm, elbow: J.RElbow, hand: J.RHand },
  { s: 1, thigh: J.LThigh, knee: J.LKnee, shoe: J.LBoot, upper: J.LArm, elbow: J.LElbow, hand: J.LHand },
] as const;
export const joints: [parent: number, pos: V][] = [
  [-1, [0, 0.56, 0]],
  [J.Pelvis, [0, 0.635, 0]],
  [J.Spine, [0, 0.98, 0]],
  [J.Head, [0, 1.51, 0.245]],
  [J.Head, [0, 1.541, -0.172]],
  [J.Spine, [0, 0.954, 0.131]],
  [J.Spine, [0, 0.882, 0.175]],
  [J.Pelvis, [-0.205, 0.595, 0.07]],
];
for (const { s, thigh, knee, upper, elbow } of legsAndArms) {
  joints.push(
    [J.Pelvis, [s * 0.122, 0.563, 0]],
    [thigh, [s * 0.15, 0.388, 0.021]],
    [knee, [s * 0.181, 0.2, 0]],
    [J.Spine, [s * 0.2, 0.885, 0]],
    [upper, [s * 0.274, 0.705, 0.012]],
    [elbow, [s * 0.305, 0.552, 0.046]],
  );
}

joints.push([J.Spine, [-0.268, 0.722, 0.304]]);
export function digit(side: number, n: number) {
  const bone = (side < 0 ? J.RIndex : J.LIndex) + n * 2;
  // The extended palm faces +Z, with the fingers pointing down. In this
  // supinated pose each thumb is lateral, on the same side as its shoulder.
  const x = side * (1.5 - n) * 0.033;
  const length = [0.089, 0.094, 0.082, 0.069][n];
  const y = -0.074 + 0.002 * (n - 1) ** 2;
  return { bone, x, y, length };
}
for (const { s, hand } of legsAndArms) {
  const [x, y, z] = joints[hand][1];
  for (let n = 0; n < 4; n++) {
    const finger = digit(s, n);
    joints.push([hand, [x + finger.x, y + finger.y, z - 0.008]]);
    joints.push([finger.bone, [x + finger.x, y + finger.y - finger.length * 0.51, z - 0.008]]);
  }
}

export function thumb(side: number) {
  const base: V = [side * 0.042, -0.015, 0.012];
  const tip: V = [side * 0.077, -0.056, 0.037];
  return { bone: side < 0 ? J.RThumb : J.LThumb, base, tip };
}
for (const { s, hand } of legsAndArms) {
  const [x, y, z] = joints[hand][1];
  const { base, tip, bone } = thumb(s);
  joints.push([hand, [x + base[0], y + base[1], z + base[2]]]);
  joints.push([bone, [x + tip[0], y + tip[1], z + tip[2]]]);
}

export function makeRig() {
  const bones: Bone[] = [];
  for (const [parent, p] of joints) {
    const bone = new Bone();
    bone.name = J[bones.length];
    bone.position.set(...p);
    if (parent >= 0) {
      const [x, y, z] = joints[parent][1];
      bone.position.x -= x;
      bone.position.y -= y;
      bone.position.z -= z;
      bones[parent].add(bone);
    }
    bones.push(bone);
  }
  bones[0].updateMatrixWorld(true);
  return new Skeleton(bones);
}
