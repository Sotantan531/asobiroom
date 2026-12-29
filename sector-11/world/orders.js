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
  // Keep the silhouette of the shafts when the joints and carving fade.
  const shaftSides=timber?8:nave?14:12,memberSides=nave?12:10;
  const drumSides=timber?8:nave?20:14;
  const collars=nave?[3.26,5.72,12.56]:[];
  return {foot,capital,members,radius:timber?.69:.65,shaftSides,drumSides,memberSides,collars};
}

// Taper beneath the buttress roots and first fork in the garden trees.
export const rootstock=[[0,.066],[.059,.052],[.136,.046],[.21,.038],[.246,.032],[.32,.027]];
