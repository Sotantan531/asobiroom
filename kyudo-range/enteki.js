// SI units on the inclined face. The same rings drive the printed paper,
// the shot map and the score. A 60 m round uses only the points on the face.
export const ENTEKI_RINGS = Object.freeze([
  { radius: 0.10, points: 10, color: '#f8cd35' },
  { radius: 0.20, points:  9, color: '#d43835' },
  { radius: 0.30, points:  7, color: '#2483b9' },
  { radius: 0.40, points:  5, color: '#212630' },
  { radius: 0.50, points:  3, color: '#fffdf0' },
].map(Object.freeze));

export const ENTEKI = Object.freeze({
  name: '遠的・得点的',
  range: 60,
  height: 0.97,
  radius: ENTEKI_RINGS.at(-1).radius,
  tilt: Math.PI / 12,
  rings: ENTEKI_RINGS,
  bonus: 0,
});

// The 9 mm shaft in gear.js can touch a line even if its axis falls
// outside that ring. Score the highest ring contacted by the shaft.
const shaftRadius = 0.0045;
export function entekiPoints(distance) {
  if (!(distance >= 0)) return 0;
  for (const ring of ENTEKI_RINGS) {
    if (distance <= ring.radius + shaftRadius + 1e-10) return ring.points;
  }
  return 0;
}
