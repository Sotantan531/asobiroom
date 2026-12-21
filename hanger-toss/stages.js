export const HLEVEL = {
  1: {
    title: 'HOOK SHOT',
    desc: '1.94m先のラックへ、反時計回り1回転。',
    challenge: 'ハンガーをラックに掛けろ！',
  },
  2: {
    title: 'DOUBLE SPIN',
    desc: '2.74m先のラックへ、反時計回り2回転。',
    challenge: '遠くのラックへダブルスピン！',
  },
  3: {
    title: 'ATRIUM DROP',
    desc: '吹き抜けの玄関。2階から1階へ落下しながら2回転。',
    challenge: '2階から1階のラックへ！',
  },
  4: {
    title: 'LONG HALLWAY',
    desc: '長い廊下の5.60m先へ。反時計回り3回転のロングショット。',
    challenge: '5.60m先のラックに掛けろ！',
  },
  5: {
    title: 'UPSTAIRS',
    desc: '階段下から上の踊り場へ。高いラックを狙う上向きショット。',
    challenge: '階段上のラックへ！',
  },
  6: {
    title: 'THROUGH THE DOOR',
    desc: '開いたドアを抜け、隣の部屋のラックへ。',
    challenge: 'ドアの向こうへ！',
  },
  7: { title: 'LOW CEILING', desc: '低い梁と天井の下を通す低軌道ショット。', challenge: '低い軌道でラックへ！' },
  8: {
    title: 'MOVING TARGET',
    desc: 'ランドリールームで左右に移動するラックを狙う。',
    challenge: '動くラックに掛けろ！',
  },
  9: { title: 'TRIPLE HOOK', desc: '高さと距離の違う3台に順番に掛ける。', challenge: '3台すべてに掛けろ！' },
  10: {
    title: 'EXTREME SHOT',
    desc: '大型吹き抜けの2階から5.6m先の1階へ。',
    challenge: '高所からロングショット！',
  },
};
export const STAGE_SPEC = {
  1: { start: [0, 1.12, -1.12], targets: [[0, 0, 0.82]], spin: 1, r: 3.45, pivot: 1.17, yaw: -0.62, pitch: 27 },
  2: { start: [0, 1.12, -1.12], targets: [[0, 0, 1.62]], spin: 2, r: 4, pivot: 1.17, yaw: -0.62, pitch: 27 },
  3: {
    start: [0, 3.86, -0.96],
    targets: [[0, 0, 1.02]],
    spin: 2,
    r: 5.65,
    pivot: 2.54,
    yaw: -Math.PI / 3,
    pitch: 40,
  },
  4: {
    start: [0, 1.12, -1.12],
    targets: [[0, 0, 4.48]],
    spin: 3,
    r: 7.5,
    pivot: 1.52,
    yaw: -Math.PI / 4,
    pitch: 26,
  },
  5: { start: [0, 1.12, -1.6], targets: [[0, 0.9, 2.0]], spin: 2, r: 6.4, pivot: 1.95, yaw: -0.88, pitch: 32 },
  6: { start: [0, 1.12, -1.65], targets: [[0, 0, 2.35]], spin: 2, r: 6.4, pivot: 1.4, yaw: -0.92, pitch: 36 },
  7: { start: [0, 1.12, -1.4], targets: [[0, 0, 1.25]], spin: 1, r: 4.9, pivot: 1.1, yaw: -0.87, pitch: 31 },
  8: { start: [0, 1.12, -1.4], targets: [[0, 0, 1.9]], spin: 2, r: 5.7, pivot: 1.35, yaw: -0.65, pitch: 30 },
  9: {
    start: [0, 1.12, -1.7],
    targets: [
      [-1.45, 0, 0.65],
      [0, 0.22, 1.65],
      [1.45, 0.44, 2.65],
    ],
    spin: 2,
    r: 7.1,
    pivot: 1.45,
    yaw: -0.72,
    pitch: 36,
  },
  10: { start: [0, 4.15, -1.25], targets: [[0, 0, 4.35]], spin: 3, r: 8.4, pivot: 2.7, yaw: -0.9, pitch: 38 },
};
