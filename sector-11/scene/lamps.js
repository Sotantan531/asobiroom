// Physical emitter positions in the workshop's local axes. Related wicks
// share one emitter for shading. A chandelier is split into a ring of four.
import {local} from '../engine/mason.js';
const lamps = {
  lantern: [[0,.267,.348,1.83]], hanging: [[0,-.31,0,2.13]],
  candlestand: [[0,1.391,0,1.36]], candles: [[.009,.279,.021,.798]],
  candle: [[0,.218,0,.372]], tablelight: [[0,.672,0,1.28]],
  chandelier: [[.954,-.843,0,1.14],[-.954,-.843,0,1.14],[0,-.843,.954,1.14],[0,-.843,-.954,1.14]],
  hearth: [[0,.489,1.2,2.11]],
};
export function emitters(map) {
  const list=[];
  for(const p of map.props){
    const table=lamps[p.id];
    if(!table)continue;
    for(const [x,y,z,flux] of table){
      const [a,b,c]=local(p,x*p.scale,y*p.scale,z*p.scale);
      list.push({x:a,y:b,z:c,power:flux*p.scale,p});
    }
  }
  return list;
}
// A 1 m cell only needs the four most influential local lights. The diffuse
// tail of more distant sources is present in the baked irradiance volume.
export function clusters(lamps){
  const w=80,h=32,d=74,n=w*h*d*4;
  const scores=new Float32Array(n), ids=new Uint16Array(n);
  lamps.forEach(({x,y,z,power},i)=>{
    const u=x+39.5,v=y+7.5,t=z+36.5,r=8;
    for(let k=Math.max(0,Math.ceil(t-r));k<=Math.min(d-1,t+r);k++){
      const z2=(k-t)**2;
      for(let j=Math.max(0,Math.ceil(v-r));j<=Math.min(h-1,v+r);j++){
        const yz=z2+(j-v)**2;
        if(yz>r*r)continue;
        for(let a=Math.max(0,Math.ceil(u-r));a<=Math.min(w-1,u+r);a++){
          const d2=yz+(a-u)**2;
          if(d2>r*r)continue;
          const score=power/(.19+d2);
          const cell=(a+w*(j+h*k))*4;
          let l=cell+3;
          if(scores[l]>=score)continue;
          while(l>cell&&scores[l-1]<score){
            scores[l]=scores[l-1];ids[l]=ids[l-1];l--;
          }
          scores[l]=score; ids[l]=i+1;
        }
      }
    }
  });
  return {ids,w,h,d};
}
