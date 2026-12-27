// Referee for one 20 g COUNT-UP visit. Inputs are the two release coordinates
// in the hand plane and the two components of the final swipe velocity.
// Replay the original darts/flight.js parabola, then darts/board.js wires.
// gp-test.mjs checks parity against both game files, including the bull.
const depth = 2400, gravity = 6600;
const hand = 720 + 35 / Math.hypot(-0.075,-0.25,1);
const wheel = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
const scale = 170 / (393.7/2);

export function releaseScore(release) {
  if (!Array.isArray(release) || release.length!==4 || !release.every(Number.isFinite)) return null;
  const [x,y,vx,vy] = release;
  const speed = Math.hypot(vx,vy);
  // Allow overshooting the viewport under pointer capture.
  if (Math.max(Math.abs(x),Math.abs(y))>10000 || speed<0.45 || speed>2000) return null;
  const forward = 6200 + 3100 * (speed/(speed+1.2));
  const t = (depth-hand)/forward;
  const steer = 370 / (1+speed/3.5);
  const dx = x + (x/hand*forward + vx*steer)*t;
  const dy = y + (y/hand*forward + vy*steer - gravity*0.23/2)*t + gravity*t*t/2;
  const r = Math.hypot(dx,dy);
  if (r>170) return 0;
  if (r<44.5*scale/2) return 50;
  const n = wheel[(Math.floor(Math.atan2(dx,-dy)/(Math.PI/10)+0.5)+20)%20];
  if (r>170-19.1*scale) return n*2;
  if (r>=104.7*scale && r<123.8*scale) return n*3;
  return n;
}

export function verifyVisit(elapsed, score, moves) {
  if (elapsed<500 || !Array.isArray(moves) || moves.length!==3) return false;
  const points = moves.map(releaseScore);
  return !points.includes(null) && points[0]+points[1]+points[2]===score;
}
