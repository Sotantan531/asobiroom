const axes=[[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]];
const token=(a,b)=>a+11+(b+11)*23;

// Precompute the exact board topology, including off-board exits. Numeric
// ids are stable as long as the original axial coordinates are unchanged.
export function hexGrid(star){
  const cells=[],radius=[],order=[],slots=new Map(),rows=new Map();
  for(let q=-8;q<=8;q++)for(let r=-8;r<=8;r++){
    const coords=[q,r,-q-r].map(Math.abs);
    if(coords.filter(a=>a<=4).length<(star?2:3))continue;
    slots.set(token(q,r),cells.length);
    cells.push([q,r]);radius.push(Math.max(...coords));
    rows.set(r,(rows.get(r)||0)+1);
    order.push(rows.get(r));
  }
  const cell=([q,r])=>slots.get(token(q,r))??-1;
  const neighbours=cells.map(([q,r])=>axes.map(([dq,dr])=>cell([q+dq,r+dr])));
  const notation=i=>String.fromCharCode(65+(star?8:4)+cells[i][1])+order[i];
  const distance=(a,b)=>{
    const x=cells[a][0]-cells[b][0],y=cells[a][1]-cells[b][1];
    return Math.max(Math.abs(x),Math.abs(y),Math.abs(x+y));
  };
  return {cells,cell,radius,neighbours,distance,notation};
}
