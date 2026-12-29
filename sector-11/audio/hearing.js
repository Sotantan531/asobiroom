export const radius = 14; // garden hearing distance
export const surfaces = {
  stone:  { pace:1,    contact:1,   scratch:1,   high:4550 },
  wet:    { pace:1.06, contact:.96, scratch:.88, high:5270 },
  stairs: { pace:.96,  contact:1.1, scratch:.91, high:5120 },
  wood:   { pace:.89,  contact:1,   scratch:.77, high:3020 },
  carpet: { pace:.92,  contact:.69, scratch:.48, high:2010 },
};

// Listener coordinates are fixed at the origin in the Web Audio graph.
// Move each emitter into listener space once, including head pitch. Yaw 0
// faces -Z, positive yaw turns right, positive pitch looks up.
export function listenerPoint(p) {
  return {
    x:p.x, y:p.y + 1.62, z:p.z,
    left:Math.cos(p.yaw), turn:Math.sin(p.yaw),
    flat:Math.cos(p.pitch), lift:Math.sin(p.pitch),
  };
}
export function relative(ear, pos, height = 0) {
  const x = pos.x - ear.x, y = pos.y + height - ear.y, z = pos.z - ear.z;
  const forward = x*ear.turn - z*ear.left;
  return {
    x:x*ear.left + z*ear.turn,
    y:y*ear.flat - forward*ear.lift,
    z:-forward*ear.flat - y*ear.lift,
    gap:Math.hypot(x, y, z),
  };
}

export const wallLoss=.41;
export const stoneLevel=factor=>factor**1.5;

// Inset the test just short of the sound source. An impact on a door
// remains audible while a footfall beyond it is muffled by the leaf.
export function barrier(ear,point,height,gap,blocked){
  if(gap<=.65||!blocked)return false;
  const inset=Math.min(.26,gap*.21)/gap;
  const y=point.y+height;
  return blocked(ear,{
    x:point.x+(ear.x-point.x)*inset,
    y:y+(ear.y-y)*inset,
    z:point.z+(ear.z-point.z)*inset,
  });
}
