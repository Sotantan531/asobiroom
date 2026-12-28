import {parks} from './atlas.js';
export const points=[...parks,{id:'gate',name:'中央広場',i:8,x:0,z:0}];
export const start={x:0,z:2.82};
export const roads=parks.flatMap((_,i)=>[[i,(i+1)%8],[i,8]]);
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const radius=i=>i===8?4.28:3.75;
export function landing(i){
  const p=points[i];
  return {x:p.x,z:p.z+2.82};
}
export function closest(p){
  let best=8;
  for(const e of parks)if(distance(p,e)<distance(p,points[best]))best=e.i;
  return best;
}
const project=(p,a,b)=>{
  const dx=b.x-a.x,dz=b.z-a.z;
  const t=Math.min(1,Math.max(0,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz)));
  return {x:a.x+t*dx,z:a.z+t*dz};
};
export function surface(p){
  for(const d of points){
    const r=distance(d,p),min=d.i===8?2.12:2.59;
    if(r<min)return r<.0001?landing(d.i):{x:d.x+min*(p.x-d.x)/r,z:d.z+min*(p.z-d.z)/r};
    if(r<radius(d.i))return p;
  }
  let best=Infinity,point=start;
  const clamp=(q,r)=>{
    const d=distance(p,q);
    if(d-r<best){
      best=d-r;
      const t=Math.min(1,r/Math.max(.0001,d));
      point={x:q.x+(p.x-q.x)*t,z:q.z+(p.z-q.z)*t};
    }
  };
  for(const d of points)clamp(d,radius(d.i));
  for(const [a,b] of roads)clamp(project(p,points[a],points[b]),.76);
  return point;
}

// The sixteen junctions of each circular path are aligned with every
// bridge. The visitor walks round the architecture even in one-tap mode.
const graph=points.flatMap(p=>Array.from({length:16},(_,i)=>{
  const a=i*Math.PI/8;
  return {x:p.x+Math.sin(a)*2.82,z:p.z+Math.cos(a)*2.82,links:[]};
}));
const edges=[];
function connect(x,y){
  edges.push([x,y]);
  const dist=distance(graph[x],graph[y]);
  graph[x].links.push([y,dist]);
  graph[y].links.push([x,dist]);
}
for(let i=0;i<graph.length;i++)connect(i,i%16===15?i-15:i+1);
function bridge(i,j){
  const a=points[i],b=points[j];
  return i*16+(Math.round(8*Math.atan2(b.x-a.x,b.z-a.z)/Math.PI)+16)%16;
}
for(const [a,b] of roads)connect(bridge(a,b),bridge(b,a));

export function route(from,goal){
  if(!Number.isInteger(goal)||!points[goal])return [];
  const target=goal*16;
  const cost=graph.map(()=>Infinity),prev=graph.map(()=>-1),done=new Set();
  let shortest=Infinity,pair;
  for(const edge of edges){
    const q=project(from,graph[edge[0]],graph[edge[1]]),len=distance(q,from);
    if(len<shortest){shortest=len;pair=edge;}
  }
  for(const i of pair)cost[i]=distance(from,graph[i]);
  while(done.size<graph.length){
    let curr=-1,value=Infinity;
    for(let i=0;i<graph.length;i++)if(!done.has(i)&&cost[i]<value){curr=i;value=cost[i];}
    if(curr<0||curr===target)break;
    done.add(curr);
    for(const [next,dist] of graph[curr].links){
      const n=value+dist;
      if(n<cost[next]){cost[next]=n;prev[next]=curr;}
    }
  }
  const path=[];
  for(let i=target;i!==-1;i=prev[i])path.unshift({x:graph[i].x,z:graph[i].z});
  return path;
}

export function walker(initial=start){
  let pos={...initial},path=[],goal=null,facing=0,steps=0;
  return {
    get pos(){return pos;},get goal(){return goal;},
    get angle(){return facing;},get steps(){return steps;},
    travel(i){goal=i;path=route(pos,i);},
    reset(i){path=[];pos=landing(i);goal=null;facing=0;},
    stop(){path=[];goal=null;},
    tick(dt,dx,dz){
      const o=pos,power=Math.min(1,Math.hypot(dx,dz));
      let budget=Math.max(0,Math.min(.1,dt))*(power>.04?5.3:13.4);
      if(power>.04){
        this.stop();
        const d=Math.max(1,Math.hypot(dx,dz));
        while(budget>1e-6){
          const step=Math.min(.14,budget);
          pos=surface({x:pos.x+dx/d*step,z:pos.z+dz/d*step});
          budget-=step;
        }
      }else while(path.length&&budget>1e-6){
        const q=path[0],dist=distance(pos,q);
        if(budget>=dist){pos={x:q.x,z:q.z};budget-=dist;path.shift();}
        else{pos={x:pos.x+(q.x-pos.x)*budget/dist,z:pos.z+(q.z-pos.z)*budget/dist};break;}
      }
      const d=distance(o,pos);
      if(d>.0001){facing=Math.atan2(pos.x-o.x,pos.z-o.z);steps+=d*3.4;}
      const reached=!path.length?goal:null;
      if(reached!==null){goal=null;facing=0;}
      return {moving:d>.0001,arrived:reached};
    }
  };
}
