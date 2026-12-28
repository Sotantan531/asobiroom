// Referee for one 20 g COUNT-UP visit. Inputs are the two release coordinates
// in the hand plane and the two components of the final swipe velocity.
// Replay the original darts/flight.js parabola, then darts/board.js wires.
// gp-test.mjs checks parity against both game files, including the bull.
const depth = 2400, gravity = 6600;
const hand = 720 + 35 / Math.hypot(-0.075,-0.25,1);
export const wheel = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
export const scale = 170 / (393.7/2);

export function arc(release) {
  if (!Array.isArray(release) || release.length!==4 || !release.every(Number.isFinite)) return null;
  const [x,y,vx,vy] = release;
  const speed = Math.hypot(vx,vy);
  // Allow overshooting the viewport under pointer capture.
  if (Math.max(Math.abs(x),Math.abs(y))>10000 || speed<0.45 || speed>2000) return null;
  const forward = 6200 + 3100 * (speed/(speed+1.2));
  const t = (depth-hand)/forward;
  const steer = 370 / (1+speed/3.5);
  const velocity=[x/hand*forward + vx*steer,y/hand*forward + vy*steer - gravity*0.23/2,forward];
  const start=[x,y,hand];
  const dx=x+velocity[0]*t, dy=y+velocity[1]*t+gravity*t*t/2;
  const r=Math.hypot(dx,dy);
  let score=0,label='MISS';
  if(r<44.5*scale/2){
    score=50;
    label=r<15.9*scale/2?'D-BULL':'S-BULL';
  }else if(r<=170){
    const n=wheel[(Math.floor(Math.atan2(dx,-dy)/(Math.PI/10)+.5)+20)%20];
    const factor=r>170-19.1*scale?2:r>=104.7*scale&&r<123.8*scale?3:1;
    score=factor*n;
    label=['','S','D','T'][factor]+n;
  }
  return {start,velocity,seconds:t,x:dx,y:dy,score,label};
}

export function releaseScore(release){
  return arc(release)?.score??null;
}

export function dartPoint({start,velocity},t){
  return [start[0]+velocity[0]*t,start[1]+velocity[1]*t+gravity*t*t/2,hand+velocity[2]*t];
}

// As in darts/flight.js, resting pins are a visual pose only.
export function dartFilms(moves){
  const pins=[];
  return moves.map((move,i)=>{
    const item=arc(move);
    if(!item)return null;
    const clip={...item,index:i+1,pins:pins.slice()};
    if(Math.hypot(item.x,item.y)<204){
      const n=pins.length;
      const [x,y,z]=item.velocity;
      const u=x/z-[.265,.13,.34][n%3];
      const v=(y+gravity*item.seconds)/z+[.13,.255,.015][n%3];
      const d=Math.hypot(u,v,1);
      pins.push({x:item.x,y:item.y,dir:[u/d,v/d,1/d],roll:.43+n*.78});
    }
    return clip;
  });
}

export function verifyVisit(elapsed, score, moves) {
  if (elapsed<500 || !Array.isArray(moves) || moves.length!==3) return false;
  const points = moves.map(releaseScore);
  return !points.includes(null) && points[0]+points[1]+points[2]===score;
}
