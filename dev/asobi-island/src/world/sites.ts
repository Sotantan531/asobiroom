/** Sampling exclusions for tall rocks and plants around modeled landmarks.
 * Positions are in meters, with Z positive south towards the harbor. */
export const huts = [
  [-33.1, 13.45, 0.38, 1.04],
  [-19.26, 16.46, -0.198, 1],
  [26.85, 15.58, -0.37, 0.84],
] as const;
const pockets = [
  ...huts.map(([x, z, , s]) => [x, z, 4.44 * s]),
  [16.6, 15.76, 4.4],
  [-9.57, 20.82, 2.94],
  [5.84, 18.1, 2.84],
  [-33.41, -21.05, 4.8],
  [-24, -7.22, 5.63],
  [22.3, -3.77, 4.23],
  [27.486, -3.579, 2.576],
  [15.597, -13.174, 3.231],
  [10.22, -10.16, 4.7],
  [-43.85, -11.19, 3.35],
  [42.8, -13.32, 4.42],
  [-4.76, -7.53, 5.98],
  [2.17, -9.79, 4.83],
  [7.73, -31.82, 5.19],
  [0, -48, 9.52],
  [-26.12, -26.31, 3.41],
];
export function reserved(x: number, z: number, r = 0) {
  if (Math.abs(x) < 11.6 + r && Math.abs(z - (4.07 - (x < 0 ? 2.38 : 4.8) * (x / 11.7) ** 2)) < 3 + r)
    return true;
  for (const [a, b, w] of pockets) {
    if ((x - a) ** 2 + (z - b) ** 2 < (w + r) ** 2) return true;
  }
  return false;
}
