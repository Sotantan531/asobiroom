// Metres, +Z south. Architecture, navigation and the directory map use the
// same measured footprints. The aisles at x,z = -10,0,10 stay unobstructed.
export const HALF = 15.5;
export const EXIT = { x:0,z:HALF };
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const posts=[[1.45,10],[-10,8.5],[-8.5,0],[-10,-8.5],[1.5,-10],[10,-8.5],[8.5,0],[10,8.5]];
export const obstacles=[];
function fixture(type,x,z,w,d,h,style=0,turn=false) {
  if(turn) [w,d]=[d,w];
  obstacles.push({type,x,z,w,d,h,style,turn,left:x-w/2,right:x+w/2,near:z-d/2,far:z+d/2});
}
posts.forEach(([x,z],i)=>fixture('switch',x,z,.68,.68,2.2,i));
for (const sx of [-1,1]) for(const sz of [-1,1]) {
  // Four tiled shop cores, flanked with displays. The centre remains a crossroads.
  fixture('pier',sx*5,sz*5,3.5,3.5,3.7);
  fixture('counter',sx*5,sz*2.8,3.35,.8,1.1,4);
  fixture('counter',sx*2.8,sz*5,3.35,.8,1.1,1,true);
  fixture('rack',sx*5,sz*7.35,3,.9,1.75,sz>0?0:1);
  fixture('rack',sx*7.35,sz*5,3,.9,1.75,sx>0?1:0,true);
  fixture('column',sx*12.8,sz*5,1.35,1.35,3.7);
  fixture('column',sx*5,sz*12.8,1.35,1.35,3.7);
}
for (const side of [-1,1]) {
  for(const z of [-11,-2,8,12]) fixture('shelf',side*14.93,z,3.65,1,2.55,z===-11?(side<0?3:5):z===-2?4:1,true);
  for(const x of [-11,-6,6,11]) fixture('shelf',x,side*14.93,3.65,1,2.55,side===1?5:4);
  fixture('counter',side*12.5, -7.65,2.7,.85,1.08,side===1?5:3);
  fixture('rack',side*7.4,-12.6,2.9,.95,1.76,1);
  fixture('counter',side*7.55,12.4,2.9,.88,1.1,side===1?4:1);
  fixture('rack',side*12.7, 2.3,3.2,.95,1.75,0);
  fixture('counter',side*2.6,-12.6,2.8,.85,1.15,4);
}
fixture('bench',-1.9,12.65,2.2,.67,.53);
fixture('bench',2.2,12.65,2.2,.67,.53);
fixture('lift',0,-15.18,4.5,.62,3.3);

export function blocked(x,z,r=.29) {
  if(Math.max(Math.abs(x),Math.abs(z))>HALF-r) return true;
  for (const b of obstacles) {
    if(x>b.left-r&&x<b.right+r&&z>b.near-r&&z<b.far+r) return true;
  }
  return false;
}
export function slide(p,dx,dz,canEnter=()=>true) {
  if(!blocked(p.x+dx,p.z) && canEnter(p.x+dx,p.z)) p.x+=dx;
  if(!blocked(p.x,p.z+dz) && canEnter(p.x,p.z+dz)) p.z+=dz;
}
// Segment vs. tall display cases, pillars and clothing. Low counters stop
// walking but do not block a beam at head height.
export function sight(a,b) {
  const dx=b.x-a.x, dz=b.z-a.z;
  for(const box of obstacles) {
    if(box.h<1.4) continue;
    let enter=0,leave=1;
    if(Math.abs(dx)<1e-6) {
      if(a.x<box.left||a.x>box.right) continue;
    }else{
      const l=(box.left-a.x)/dx,r=(box.right-a.x)/dx;
      enter=Math.max(enter,Math.min(l,r));leave=Math.min(leave,Math.max(l,r));
    }
    if(enter>leave) continue;
    if(Math.abs(dz)<1e-6) {
      if(a.z<box.near||a.z>box.far) continue;
    }else{
      const n=(box.near-a.z)/dz,f=(box.far-a.z)/dz;
      enter=Math.max(enter,Math.min(n,f));leave=Math.min(leave,Math.max(n,f));
    }
    if(enter<=leave) return false;
  }
  return true;
}
