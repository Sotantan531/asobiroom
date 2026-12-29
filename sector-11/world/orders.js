// Shared dimensions for the clustered piers and their visibility solids.
export function order(r,h,style) {
  const nave=style==='nave',timber=style==='timber';
  const count=nave?8:timber?4:6;
  const foot=Math.min(h*.26,nave?1.04:.54);
  const capital=Math.min(h*.25,nave?1.01:.59);
  const members=Array.from({length:count},(_,j)=>{
    const a=j*2*Math.PI/count;
    const ratio=timber?.14:.169+(j%2===0?.034:0);
    const d=r*(.807-ratio);
    return {a,ratio,x:d*Math.sin(a),z:d*Math.cos(a)};
  });
  return {foot,capital,members,radius:timber?.69:.65};
}
