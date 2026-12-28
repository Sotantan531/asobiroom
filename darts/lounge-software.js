// For browsers with WebGL disabled. Project the same indexed meshes, with
// flat lighting and an inverse-depth buffer instead of the fragment program.
import { Vector3 } from '../billiards/vendor/three.core.min.js';
function project(frame,zBuffer,geometry,camera) {
  const {width:w,height:h,data}=frame;
  const {position,normal,finish}=geometry.attributes;
  const index=geometry.index.array;
  const coords=new Float32Array(position.count*3);
  const p=new Vector3();
  for(let i=0;i<position.count;i++) {
    p.fromBufferAttribute(position,i).project(camera);
    coords[i*3]=(1+p.x)*w*.5;
    coords[i*3+1]=(1-p.y)*h*.5;
    coords[i*3+2]=p.z;
  }
  for(let i=0;i<index.length;i+=3) {
    const j=index[i], a=j*3, b=index[i+1]*3, c=index[i+2]*3;
    const x=coords[a], y=coords[a+1], z=coords[a+2];
    const u=coords[b], v=coords[b+1], s=coords[c], t=coords[c+1];
    const area=(u-x)*(t-y)-(v-y)*(s-x);
    if (area>=0 || Math.max(z,coords[b+2],coords[c+2])>1) continue;
    const x1=Math.max(0,Math.ceil(Math.min(x,u,s))), x2=Math.min(w-1,Math.max(x,u,s));
    const y1=Math.max(0,Math.ceil(Math.min(y,v,t))), y2=Math.min(h-1,Math.max(y,v,t));
    if(x2<x1||y2<y1) continue;
    const lit=finish.getW(j)<0, nx=normal.getX(j), ny=normal.getY(j);
    const shine=lit ? 0 : 115*finish.getW(j)**2*Math.max(0,1-Math.abs(nx+.43)*6);
    const light=lit ? 1 : .7+ny*.24+Math.max(0,normal.getZ(j))*.24;
    const r=finish.getX(j)*255*light+shine;
    const g=finish.getY(j)*255*light+shine*.79;
    const blue=finish.getZ(j)*255*light+shine*.54;
    for(let py=y1;py<=y2;py++) for(let px=x1;px<=x2;px++) {
      const ab=((t-y)*(px-x)-(s-x)*(py-y))/area;
      const ac=((u-x)*(py-y)-(v-y)*(px-x))/area;
      if(ab<0||ac<0||ab+ac>1) continue;
      const depth=z+(coords[b+2]-z)*ab+(coords[c+2]-z)*ac;
      const k=py*w+px;
      if(depth>=zBuffer[k]) continue;
      zBuffer[k]=depth;
      data[k*4]=r;
      data[k*4+1]=g;
      data[k*4+2]=blue;
      data[k*4+3]=255;
    }
  }
}
export function softwareView(canvas) {
  const ctx=canvas.getContext('2d');
  let front;
  return (w,h,interior,room,housing,shell)=>{
    canvas.width=w;
    canvas.height=h;
    if (front && front.width===w && front.height===h && room.position.x===0) {
      ctx.putImageData(front,0,0);
      return;
    }
    const frame=ctx.createImageData(w,h), depth=new Float32Array(w*h);
    project(frame,depth.fill(1),interior,room);
    if (shell) project(frame,depth.fill(1),housing,shell);
    ctx.putImageData(frame,0,0);
    if(room.position.x===0) front=frame;
  };
}
