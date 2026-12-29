// A Cosmatesque pavement links two opposite portals. Its sightline and
// the opening between the pews share the centre of the actual transept.
// All stone joins face upward and use metre-space UVs with chipped seams.
import {TAU,cos,sin,rand,up} from '../engine/mason.js';

export function crossing(m){
  const roll=rand(31043);
  function tessera(mat,tint,h,pts){
    const [a,b,c]=pts;
    if((b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0]))pts.reverse();
    const q=pts.map(([x,z])=>[x,h,z]);
    m.paint(mat,tint).face(q[0],q[1],q[2],q[3],pts,up);
  }
  function strip(x,z,w,d,mat,tint,h){
    tessera(mat,tint,h,[[x,z],[x,z+d],[x+w,z+d],[x+w,z]]);
  }
  function roundel(x,z,r){
    const n=32;
    const p=(i,u)=>[x+cos(i*TAU/n)*u*r,z+sin(i*TAU/n)*u*r];
    for(let i=0;i<n;i++){
      const f=.78+roll()*.39;
      const band=(lo,hi,mat,tint,h,slit=.019)=>{
        const a=i+slit,b=i+1-slit;
        tessera(mat,tint,h,[p(a,lo),p(b,lo),p(b,hi),p(a,hi)]);
      };
      band(.594,1,'basalt',.43,.0014,0);
      band(.949,.992,'brass',1.21*f,.0022);
      band(.725,.753,'marble',1.29*f,.0022);
      band(.679,.697,'brass',f,.0022);
      const a=p(i+.03,.778),b=p(i+.03,.926),c=p(i+.97,.778),d=p(i+.97,.926);
      tessera(i%2?'marble':'mould',(i%2?1.18:.82)*f,.0022,[a,b,c]);
      tessera(i%2?'mould':'marble',(i%2?.88:1.18)*f,.0022,[b,c,d]);
    }
    for(let i=0;i<16;i++){
      tessera('basalt',.346,.0013,[[x,z],p(i*2,.657),p(i*2+2,.657)]);
      const u=p(i*2,i%2?.48:.642);
      const a=p(i*2-1,.232),b=p(i*2+1,.232);
      tessera('marble',i%2?.838:1.21,.0024,[[x,z],a,u]);
      tessera('brass',i%2?.927:1.31,.0024,[[x,z],u,b]);
    }
  }
  for(const sign of [-1,1]){
    const start=sign===1?1.21:-10.84;
    const w=9.63;
    for(const dz of [-1,1]){
      const z=3+dz*.891;
      strip(start,z-.101,w,.202,'basalt',.351,.0013);
      for(const side of [-1,1]){
        strip(start,z+side*.072-.012,w,.024,'marble',1.26,.0022);
        strip(start,z+side*.094-.003,w,.006,'brass',1.22,.0022);
      }
      const count=43,step=w/count;
      for(let j=0;j<count;j++){
        const x=start+step*j;
        if(roll()<.037)continue;
        tessera(j%2?'mould':'marble',.912+roll()*.6,.0023,
          [[x+.007,z],[x+step*.5,z+.051],[x+step-.007,z],[x+step*.5,z-.051]]);
      }
    }
    roundel(sign*2.135,3,.585);
    roundel(sign*6.9,3,.735);
  }
}
