// Join coplanar masonry, preserving every cut in the original panels.
// Sweep perpendicular strips to find the complement of the union. The
// uncovered intervals, including stairwells and the outer notches of each
// floor plan, behave exactly like openings in portals.js. Build once.
const {min,max}=Math;
export function sheets(panels){
  const groups=new Map(),output=[];
  for(const p of panels){
    const k=p.axis+'/'+p.h;
    if(!groups.has(k))groups.set(k,[]);
    groups.get(k).push(p);
  }
  for(const list of groups.values()){
    if(list.length===1){output.push(list[0]);continue;}
    const {axis,h}=list[0];
    const u1=min(...list.map(p=>p.u1)),u2=max(...list.map(p=>p.u2));
    const v1=min(...list.map(p=>p.v1)),v2=max(...list.map(p=>p.v2));
    const openings=list.flatMap(p=>p.openings);
    const vx=[...new Set(list.flatMap(p=>[p.u1,p.u2]))].sort((a,b)=>a-b);
    const gaps=[];
    for(let i=1;i<vx.length;i++){
      const a=vx[i-1],b=vx[i];
      if(b-a<1e-7)continue;
      const cut=(start,end)=>{
        if(end-start<1e-7)return;
        const old=gaps.find(p=>Math.abs(p.b-a)<1e-7&&p.start===start&&p.end===end);
        if(old)old.b=b;
        else gaps.push({a,b,start,end});
      };
      const row=list.filter(p=>p.u1<=a&&p.u2>=b).sort((p,q)=>p.v1-q.v1);
      let t=v1;
      for(const p of row){
        cut(t,p.v1);
        t=max(t,p.v2);
      }
      cut(t,v2);
    }
    for(const {a,b,start,end} of gaps)openings.push({a:a-.009,b:b+.009,start:start-.009,end:end+.009});
    // Disjoint spans can still be useful individually from a side chapel.
    if(gaps.length>1)output.push(...list);
    output.push({axis,h,u1,u2,v1,v2,openings});
  }
  return output;
}
