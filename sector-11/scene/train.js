// Local XY coordinates at the headstocks. Both gear centres and link
// pitch are defined here for the animation and the section tests.
const {PI,sin,cos}=Math;
export {pitch} from '../world/mill.js';
export const teeth=24, gearPlane=.362;
export const crankX=2.147, guideZ=.607, lower=.682, upper=2.866;
export const guide=.253, links=68;
const h=upper-lower,arc=PI*guide;
export const circuit=2*(h+arc), linkPitch=circuit/links;

export const roll=(index,turn)=>index===1?turn+PI/teeth:-turn;

// Positive travel runs up the outer side. Angle is the tangent expressed
// as a rotation from +Y. The weight is pinned through link number four.
export function follower(i,travel,side){
  let t=(i*linkPitch+travel)%circuit;
  if(t<0)t+=circuit;
  if(t<h)return [side*guide,lower+t,0];
  t-=h;
  if(t<arc){
    const a=t/guide;
    return [side*guide*cos(a),upper+guide*sin(a),side*a];
  }
  t-=arc;
  if(t<h)return [-side*guide,upper-t,side*PI];
  const a=(t-h)/guide;
  return [-side*guide*cos(a),lower-guide*sin(a),side*(PI+a)];
}
export function hoist(time,pulse=0){
  const t=Number.isFinite(time)?Math.max(0,time):0;
  // The slower escapement keeps ticking after the winding clutch releases.
  const drive=t<.56?t*t/.56:2*t-.56;
  const main=Math.min(12,drive);
  const turn=.65*main+.071*Math.max(0,drive-12)+pulse;
  const lift=1.26*(.5-.5*cos(main*PI/12))+.049*pulse;
  return {turn,lift};
}
