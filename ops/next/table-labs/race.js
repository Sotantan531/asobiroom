import {index,sign,variations} from './position.js';

export const loc=(tile,n)=>[Math.floor(tile/n),tile%n];
export const point=(tile,n)=>{
  const [r,c]=loc(tile,n);
  return (r+1)+'行'+(c+1)+'列';
};
export const inGrid=(r,c,n)=>index(r,n)&&index(c,n)?r*n+c:-1;
export const terminal=(p,ply)=>p.win===null?null:p.win===0?0:(p.win===p.turn?1:-1)*(100000-ply);

// The root is always unrestricted. A bounded beam is optional below it for
// wide move sets. Never use the beam to verify an opening or a forced win.
export function planner({depth=7,options,play,value,key,width}){
  return (p,{ms=235}={})=>variations({
    root:p,ms,depth,key,terminal,play,options:(a,k)=>{
      const list=options(a,k);
      return k&&width&&list.length>width?list.slice(0,width):list;
    },
    evaluate:q=>value(q)*sign(q.turn)
  });
}

export function progress(a,b,side) {
  const lead=sign(side)*(b-a);
  return lead===0?'変化なし':lead>0?lead+'前進':(-lead)+'後退';
}
