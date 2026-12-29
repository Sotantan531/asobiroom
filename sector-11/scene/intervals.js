// On each cardinal half-axis a ray is completely specified by two slopes.
// Every point in a world-space bounding box projects inside a rectangle of
// slopes. Every cut in a perpendicular wall does too. Intersect successively
// with the openings, retaining all rays that go round a side of the wall.
// Different openings can only grow the bounding rectangle of the remainder.
// No depth history, framebuffer readback, centre ray or brightness threshold.
const {min,max,abs}=Math;
export function directions(piers=[]){
  // Every drum, foot and capital in tracery.js surrounds this smaller
  // core at both levels of detail. Ignore the flutes and the end caps.
  const poles=piers.filter(p=>p.r>.19&&p.h>.1&&(!p.scale||p.scale===1)).map(p=>({
    p,r:p.r*.606-.012,ports:[],depth:0,low:0,high:0,left:0,right:0,
  }));
  const sides=Array.from({length:6},()=>[]);
  function pillars(){
    for(const arr of sides)arr.length=0;
    for(const w of poles){
      const {p,r}=w;
      const x=p.x-X,z=p.z-Z;
      const alongZ=abs(z)>abs(x);
      const d=abs(alongZ?z:x),u=alongZ?x:z;
      if(d<r+.08||d>r*55||p.y-Y>1.1+d*.85||Y-p.y-p.h>1.1+d*.85)continue;
      // The two horizontal tangent slopes solve (d*s-u)^2=r^2*(1+s^2).
      // In height retain only the common interval for every possible
      // crossing depth. A box in front of the far rim is never rejected.
      const a=d*d-r*r;
      const cut=r*Math.sqrt(a+u*u);
      w.left=(u*d-cut)/a;
      w.right=(u*d+cut)/a;
      const lo=p.y-Y+.036,hi=p.y+p.h-Y-.036;
      w.low=lo/(lo>0?d-r:d+r);
      w.high=hi/(hi>0?d+r:d-r);
      w.depth=d+r+.012;
      sides[alongZ?(z<0?5:4):(x<0?1:0)].push(w);
    }
    // Only the closest piers are useful in a long arcade. Omitting a
    // candidate here keeps more geometry in the draw.
    for(let i=0;i<sides.length;i++){
      const arr=sides[i];
      arr.sort((a,b)=>a.depth-b.depth);
      for(let k=0;k<min(9,arr.length);k++)faces[i].push(arr[k]);
    }
  }
  const faces=Array.from({length:6},()=>[]);
  let X,Y,Z;
  function prepare(pos,active){
    X=pos.x; Y=pos.y; Z=pos.z;
    for(const list of faces)list.length=0;
    for(const w of active){
      const list=faces[w.axis*2+(w.offset<0?1:0)];
      w.projected=list.length<14;
      if(!w.projected)continue;
      const d=abs(w.offset), f=1/d;
      w.depth=d+.011;
      w.left=(w.u1-w.u)*f;w.right=(w.u2-w.u)*f;
      w.low=(w.v1-w.v)*f;w.high=(w.v2-w.v)*f;
      for(let i=0;i<w.openings.length;i++){
        const a=w.openings[i],p=w.ports[i];
        p.x=(a.a-w.u)*f;p.z=(a.b-w.u)*f;
        p.y=(a.start-w.v)*f;p.t=(a.end-w.v)*f;
      }
      list.push(w);
    }
    pillars();
  }

  // Coordinates relative to the eye. Ignore a plane that intersects the
  // object. The interval must vanish strictly in front of the nearest point.
  function covered(item,side,lo,hi,a,b,c,d){
    if(lo<=.05&&hi>=-.05)return false;
    const positive=lo>0;
    const list=faces[positive?side:side+1];
    const near=positive?lo:-hi;
    const n=1/near, f=1/(positive?hi:-lo);
    let l=a*(a<0?n:f),r=b*(b>0?n:f);
    let bottom=c*(c<0?n:f),top=d*(d>0?n:f);
    for(let j=0;j<list.length;j++){
      const w=list[j];
      if(w.depth>=near||l>=w.right||r<=w.left||top<=w.low||bottom>=w.high)continue;
      const left=l<w.left,right=r>w.right,under=bottom<w.low,over=top>w.high;
      // Parts of both dimensions can bypass the panel. Their union still
      // fills the original bounds, so this wall cannot help reduce them.
      if(left&&right||under&&over||(left||right)&&(under||over))continue;
      let x=Infinity,y=Infinity,z=-Infinity,t=-Infinity;
      if(left||right){
        x=left?l:w.right;z=right?r:w.left;
        y=bottom;t=top;
      }else if(under||over){
        x=l;z=r;
        y=under?bottom:w.high;t=over?top:w.low;
      }
      for(let k=0;k<w.ports.length;k++){
        const p=w.ports[k];
        if(p.x>r||p.z<l||p.y>top||p.t<bottom)continue;
        x=min(x,p.x);z=max(z,p.z);y=min(y,p.y);t=max(t,p.t);
      }
      if(x>z){if(!w.p)item.obstruction=w;return true;}
      l=max(l,x);r=min(r,z);bottom=max(bottom,y);top=min(top,t);
    }
    return false;
  }
  function hidden(item){
    const {min:a,max:b}=item.box;
    const x=a.x-X,u=b.x-X,y=a.y-Y,v=b.y-Y,z=a.z-Z,w=b.z-Z;
    return covered(item,2,y,v,x,u,z,w)||covered(item,0,x,u,z,w,y,v)||covered(item,4,z,w,x,u,y,v);
  }
  return {prepare,hidden};
}
