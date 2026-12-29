// Avoid inferring sight from the rectangular guard used for walking.
// The newel and turned spindle profiles are shared with both visual LODs.
export const newel=(i,n,w,h)=>h>.9&&(i===0||i===n||(w>5.1&&i%6===0));
export function spindle(h,timber,far){
  const v=h-.264,r=timber?.034:.056;
  if(far)return timber?[[0,.042],[v,.039]]:
    [[0,.081],[v*.166,.054],[v*.63,.046],[v*.744,.073],[v,.074]];
  return [[0,r*1.45],[v*.114,r*1.29],[v*.174,r*.88],
    [v*.251,r*1.02],[v*.353,r*.92],[v*.638,r*.77],[v*.69,r*1.07],
    [v*.756,r*1.31],[v*.84,r*1.15],[v,r*1.46]];
}

// A cap block runs from post to post with a recessed joint on both ends.
export function capStones(w,n,visit){
  for(let i=0;i<n;i+=2){
    const a=w*(i/n-.5)+.002,b=w*(Math.min(i+2,n)/n-.5)-.002;
    visit(a,b,Math.min(.009,(b-a)*.1));
  }
}

// At the head of each gothic light a carved stone occupies the spandrel
// between the point and the coping. A tangent to its concave lower arc
// is wholly inside the masonry. Measure from the shaft toward the point.
export function infill(step,v){
  const phi=1.203,cos=Math.cos(phi),sin=Math.sin(phi),half=step*.5;
  const c=1-.541*(1-cos),s=Math.sqrt(1-c*c);
  const h=.14+v*(.713+.254*s/sin);
  const dy=.254*v*c*(1-cos)/(sin*s);
  const y=h-.041*dy+.001;
  const margin=v+.264-.018-y-dy*.5;
  return {y,rise:dy/half,height:Math.min(margin,.116)};
}
