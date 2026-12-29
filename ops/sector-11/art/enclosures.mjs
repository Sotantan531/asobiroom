// Check the final, simplified index stream, never the high-detail source.
// UV seams can split a geometric edge. Only weld identical binary32 points.
// An opening, a reversed edge or an ambiguous join disqualifies a component.
export function enclosures(pos,ix){
  const byPoint=new Map(),vertex=new Uint32Array(pos.length/3);
  for(let i=0;i<vertex.length;i++){
    const k=3*i,key=[pos[k],pos[k+1],pos[k+2]].join(',');
    if(!byPoint.has(key))byPoint.set(key,byPoint.size);
    vertex[i]=byPoint.get(key);
  }
  const edges=new Map(),n=ix.length/3;
  const parent=Uint32Array.from({length:n},(_,i)=>i);
  function root(k){
    while(k!==parent[k])k=parent[k]=parent[parent[k]];
    return k;
  }
  function edge(x,y,j){
    const key=Math.min(x,y)*vertex.length+Math.max(x,y);
    const prior=edges.get(key);
    if(!prior){
      edges.set(key,{x,y,j,count:1});
      return;
    }
    parent[root(j)]=root(prior.j);
    if(prior.x!==y||prior.y!==x)prior.invalid=true;
    prior.count++;
  }
  for(let i=0;i<n;i++){
    const a=vertex[ix[3*i]],b=vertex[ix[3*i+1]],c=vertex[ix[3*i+2]];
    edge(a,b,i);edge(b,c,i);edge(c,a,i);
  }
  const open=new Uint8Array(n),volume=new Float64Array(n);
  for(const e of edges.values()){
    if(e.count!==2||e.invalid||e.x===e.y)open[root(e.j)]=1;
  }
  // Signed tetrahedra relative to a vertex of each component. Accumulate
  // in double precision. Zero thickness and inside-out shells stay two sided.
  for(let i=0;i<n;i++){
    const k=root(i);
    if(open[k])continue;
    const a=3*ix[3*i],b=3*ix[3*i+1],c=3*ix[3*i+2],o=3*ix[3*k];
    const x=pos[b]-pos[a],y=pos[b+1]-pos[a+1],z=pos[b+2]-pos[a+2];
    const u=pos[c]-pos[a],v=pos[c+1]-pos[a+1],w=pos[c+2]-pos[a+2];
    const iX=y*w-z*v,iY=z*u-x*w,iZ=x*v-y*u;
    if(iX*iX+iY*iY+iZ*iZ<1e-18)open[k]=1;
    volume[k]+=iX*(pos[a]-pos[o])+iY*(pos[a+1]-pos[o+1])+iZ*(pos[a+2]-pos[o+2]);
  }
  const ranges=[];
  let inside=false;
  for(let i=0;i<n;i++){
    const k=root(i),ok=!open[k]&&volume[k]>1e-7;
    if(ok!==inside){ranges.push(i);inside=ok;}
  }
  if(inside)ranges.push(n);
  return ranges;
}
