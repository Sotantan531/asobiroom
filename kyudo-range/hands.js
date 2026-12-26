import { T, Batch } from './engine.js?v=20261224r1';
import { skin, knit, sweep } from './tailoring.js?v=20261224r1';

// The grip is 28–30 mm wide. Keep the pad of the thumb just under the
// arrow at (.020, .060). The knuckles curl around the *front* of the grip.
function tenouchi(detail) {
  const hand = new Batch(), n = detail ? 9 : 4;
  hand.add(knit([
    [-0.049, 0.009, 0.013, -0.031, 0.007], [-0.038, 0.018, 0.023, -0.032, 0.005],
    [-0.021, 0.019, 0.034, -0.034, 0.011], [0.001, 0.018, 0.033, -0.033, 0.011],
    [0.021, 0.017, 0.03, -0.033, 0.009], [0.039, 0.012, 0.022, -0.03, 0.008],
    [0.043, 0.005, 0.014, -0.03, 0.008],
  ], n + 2), skin);
  const nail = detail && new T.SphereGeometry(1, 8, 5);
  for (let i = 0; i < 4; i++) {
    const y = 0.024 - i * 0.019, r = 0.0102 - i * 0.0005, z = 0.007 - i * 0.002;
    hand.add(sweep([
      [-0.037, y + 0.002, -0.006, 0.012],
      [-0.03, y + 0.001, -0.019, r * 1.05],
      [-0.01, y - 0.001, -0.025, r],
      [0.012, y - 0.002, -0.024, r * 0.98],
      [0.022, y - 0.003, -0.018, r],
      [0.025, y - 0.004, -0.006, r * 0.96],
      [0.023, y - 0.005, z, r * 0.89],
      [0.02, y - 0.005, z + 0.005, 0.0035],
      [0.018, y - 0.005, z + 0.006, 0.0004],
    ], n, [0, 1, 0], detail ? 15 : 8), i === 3 ? 0xdaa17e : skin);
    if (detail) hand.add(nail, 0xf5c9ad, [0.032, y - 0.005, z - 0.005], [0, -0.12, 0], [0.0017, 0.0058, 0.007]);
  }
  hand.add(sweep([
    [-0.032, 0.002, 0.034, 0.024, 0.018],
    [-0.023, 0.024, 0.026, 0.018, 0.017],
    [-0.009, 0.036, 0.024, 0.014, 0.012],
    [0.009, 0.041, 0.022, 0.013, 0.012],
    [0.023, 0.044, 0.019, 0.011, 0.01],
    [0.031, 0.044, 0.015, 0.007, 0.009],
    [0.033, 0.044, 0.014, 0.0004],
  ], n, [0, 1, 0], detail ? 12 : 6), skin);
  if (detail) hand.add(nail, 0xf7c8b2, [0.022, 0.045, 0.029], [0.2, 0.22, 0.14], [0.008, 0.006, 0.0016]);
  return hand.geometry();
}

// The thumb of a mitsugake receives the string directly below the nock.
// Index and middle fingers close over the thumb. The two exposed fingers
// have no leather cap. On release the grip opens about the knuckles.
function yugake(detail, released) {
  const hand = new Batch(), n = detail ? 9 : 4;
  hand.add(sweep([
    [0.017, -0.044, 0.107, 0.031, 0.03], [0.023, -0.041, 0.081, 0.034, 0.031],
    [0.026, -0.037, 0.051, 0.039, 0.028], [0.025, -0.04, 0.026, 0.036, 0.023],
    [0.018, -0.036, 0.011, 0.027, 0.012],
  ], n + 2, [0, 1, 0]), 0xc7854b);
  hand.add(sweep([
    [0.013, -0.033, 0.067, 0.023], [0.012, -0.022, 0.032, 0.018],
    [0.006, -0.022, 0.009, 0.014], [0.003, -0.023, 0, 0.011],
    [0.002, -0.022, -0.01, 0.014], [0, -0.022, -0.031, 0.012], [0, -0.023, -0.039, 0.002],
  ], n, [0, 1, 0], detail ? 13 : 6), 0xe3ab66);
  for (let i = 0; i < 4; i++) {
    const y = -0.008 - 0.017 * i, z = i * 0.005, r = 0.01 - 0.00065 * i;
    // The protected thumb and wrist do not stretch with the fingers.
    // Uncurl the middle and index fingers at their knuckles, keeping the
    // bare ring and little fingers tucked into the palm.
    const finger = released && i < 2 ? [
      [0.037, y - 0.006, 0.033, r * 1.27], [0.036, y - 0.002, 0.005 + z, r],
      [0.037, y - 0.001, -0.019, r], [0.035, y, -0.04, r],
      [0.028, y, -0.055, r], [0.014, y - 0.003, -0.066, r * 0.86],
      [0.007, y - 0.004, -0.067, 0.001],
    ] : [
      [0.037, y - 0.006, 0.033, r * 1.27], [0.036, y - 0.002, 0.005 + z, r],
      [0.026, y - 0.002, -0.016 + z, r], [0.005, y - 0.002, -0.024 + z, r],
      [-0.013, y - 0.007, -0.018 + z, r], [-0.017, y - 0.012, 0.002 + z, r * 0.86],
      [-0.013, y - 0.012, 0.008 + z, 0.001],
    ];
    hand.add(sweep(finger, n, [0, 1, 0], detail ? 11 : 6), [0xdd9f57, 0xc08a50, skin, 0xd79977][i]);
  }
  hand.add(knit([
    [-0.036, 0.029, 0.029], [-0.034, 0.038, 0.038], [-0.026, 0.041, 0.04],
    [0.03, 0.04, 0.039], [0.035, 0.031, 0.03],
  ], n + 4), 0x784431, [0.018, -0.044, 0.102], [Math.PI / 2 - 0.2, 0, 0]);
  if (detail) {
    const thread = [];
    for (let i = 0; i <= 75; i++) {
      const a = i * 0.25;
      thread.push([0.018 + 0.04 * Math.cos(a), -0.049 + 0.039 * Math.sin(a) + 0.00013 * i,
        0.076 + 0.00072 * i - 0.008 * Math.sin(a)]);
    }
    hand.tube(0xcd9a57, thread, 0.0025, 4, 76);
    hand.tube(0x704331, [[0.053, -0.04, 0.075], [0.054, -0.036, 0.033], [0.046, -0.033, 0.008]], 0.0014, 4, 12);
  }
  return hand.geometry();
}

export function hands(detail) {
  const drawHand = yugake(detail, false), open = yugake(detail, true);
  for (const key of ['position', 'normal']) drawHand.morphAttributes[key] = [open.attributes[key]];
  return { hand: tenouchi(detail), drawHand };
}
