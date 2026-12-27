// All branch choices are derived from a small private expedition seed.
// The seven original statues keep their gaze and contact rules.
export const levels=['easy','normal','hard'];
export const names=['かんたん','ふつう','むずかしい'];
export const cases=[
  {title:'逆鐘',clue:'誰もいないのに鐘が揺れている。',tool:'集音器',unit:'打',target:'大きな音の山',id:'bell'},
  {title:'逆火',clue:'燭台の蝋が天井へ昇っている。',tool:'熱画像',unit:'点',target:'冷たい青い輪',id:'frost'},
  {title:'残留痕',clue:'水滴の跡に指が浮かんでいる。',tool:'紫外線',unit:'枚',target:'光る手の形',id:'palm'},
];
const rooms=[
  ['玄関ホール',35.5,65],['礼拝堂',41.5,22],
  ['書庫',11,20],['鐘楼',2,43],['温室',99,53],['研究室',76,58],
  ['儀式室',75,78],['石造地下風区画',11,83],['聖具室',60,21],['応接室',10,53],
];
export const whole=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const stream=s=>()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);
export const randomSeed=()=>{
  try{return crypto.getRandomValues(new Uint32Array(1))[0]%2147483646+1;}
  catch{return Math.floor(Math.random()*2147483646)+1;}
};

// Use a real wall with a clear space for the instrument, room for a
// standing player and a line of approach connected to the spawn grid.
export function mounts(map) {
  const options=[];
  for(const [name,ax,az] of rooms) {
    const r=map.rooms.find(q=>q.name===name);
    if(!r)continue;
    const list=[];
    const add=(x,z,dx,dz)=>{
      for(const t of [-.67,0,.67]){
        const u=x+dz*t,v=z+dx*t;
        if(map.free(u-dx*.35,v-dz*.35)||!map.clear(u+dx*.63,v+dz*.63,.37))return;
      }
      const stand={x:x+dx*1.38,z:z+dz*1.38};
      const contact={x:x+dx*.17,z:z+dz*.17};
      const slot=map.nearCell(stand.x,stand.z);
      if(!map.clear(stand.x,stand.z,.46)||slot<0||map.initial[slot]<0)return;
      if(dist(stand,map.point(slot))>1.02||!map.line(stand,contact,.034)||!map.line(stand,map.point(slot),.3))return;
      list.push({...contact,stand,slot,normal:{x:dx,z:dz},zone:name,
        priority:Math.hypot(x-ax,z-az)});
    };
    for(let d=1.5;d<=r.w-1.5;d++){
      add(r.x+d,r.z,0,1);add(r.x+d,r.z+r.h,0,-1);
    }
    for(let d=1.5;d<=r.h-1.5;d++){
      add(r.x,r.z+d,1,0);add(r.x+r.w,r.z+d,-1,0);
    }
    list.sort((a,b)=>a.priority-b.priority);
    if(list.length)options.push(list[0]);
  }
  if(options[0]?.zone!==rooms[0][0]||options[1]?.zone!==rooms[1][0]||options.length<6)
    throw Error('玄関から計器までの通路が見つかりません。');
  return options;
}

export function sequence(options,level,seed){
  if(!levels.includes(level)||!whole(seed,1,2147483647))throw TypeError('調査票の形式が異なります');
  const random=stream(seed),roll=n=>Math.floor(random()*n);
  const stations=[options[0]];
  const candidates=options.slice(2);
  for(let i=0;i<=levels.indexOf(level);i++){
    const anchor=stations.at(-1);
    // Prefer the nearer half after the first room to avoid repeated
    // cross-map walks while still allowing both wings to appear.
    candidates.sort((a,b)=>dist(a,anchor)-dist(b,anchor));
    const choose=roll(i?Math.ceil(candidates.length/2):candidates.length);
    stations.push(candidates.splice(choose,1)[0]);
  }
  stations.push(options[1]);
  const available=[0,1,2];
  return stations.map((site,i)=>{
    if(!available.length)available.push(0,1,2);
    const phenomenon=available.splice(roll(available.length),1)[0];
    return {...site,index:i,phenomenon,mark:1+roll(5),reading:1+roll(5),frequency:1+roll(7),on:false};
  });
}
export function meter(site,tool,dial){
  if(!site||!whole(tool,0,2)||!whole(dial,1,7))return 0;
  const offset=Math.abs(site.frequency-dial);
  return tool===site.phenomenon?100-offset*14:3+((tool*11+dial*3)%9);
}
export const verified=(site,d)=>meter(site,d.tool,d.dial)===100&&d.reading===site.reading;
export const diagnosis=(site,d)=>verified(site,d)&&d.mark===site.mark;
export const knobs=()=>({tool:0,dial:4,reading:0,mark:0});
export function ending(run){
  if(!run.send)return 'ashes';
  return !run.misses&&!run.assist&&!run.resumed?'reply':'echo';
}
export function create(options,{level,seed,role='solo',save=null}){
  const sites=sequence(options,level,seed);
  const run={level,seed,role,sites,index:0,desk:false,assist:false,misses:0,shutter:0,cooldown:0,
    pulse:0,alarm:0,notes:0,resumed:false,send:false,stamp:0,deskId:0,knobs:knobs()};
  if(save&&validRecovery(save,level,seed)){
    Object.assign(run,{index:save.index,misses:save.misses,assist:save.assist,resumed:true,send:save.send,
      notes:role==='explorer'?save.notes||0:0});
    for(let i=0;i<run.index;i++)sites[i].on=true;
  }
  return run;
}
export function record(run,send=false){
  const site=run.sites[run.index];
  if(!site||!run.desk||site.on||!diagnosis(site,run.knobs))return false;
  site.on=true;
  run.index++;
  if(run.index===run.sites.length)run.send=!!send;
  run.knobs=knobs();
  return true;
}
export const recovery=(run,time)=>({version:1,at:Date.now(),index:run.index,level:run.level,seed:run.seed,
  send:run.send,assist:run.assist,misses:run.misses,elapsed:Math.round(time*1000),notes:run.notes});
export function validRecovery(save,level,seed){
  return !!save&&save.version===1&&levels.includes(level)&&level===save.level&&
    whole(seed,1,2147483647)&&save.seed===seed&&whole(save.at,1,8.64e15)&&
    whole(save.index,0,3+levels.indexOf(level))&&whole(save.misses,0,1e6)&&
    (save.notes===undefined||whole(save.notes,0,save.index))&&
    typeof save.assist==='boolean'&&typeof save.send==='boolean'&&whole(save.elapsed,0,86400000);
}

// A floor plan routes to the nearest unobserved plate or the gate. Walk
// along a visible segment, never through furniture or a sealed doorway.
export function navigation(map) {
  let slot=-1,field,position=-1,trace=[],focus=null;
  let bypass=null;
  function unsafe(p,b,e){
    const dx=b.x-p.x,dz=b.z-p.z;
    const t=clamp(((e.x-p.x)*dx+(e.z-p.z)*dz)/Math.max(.001,dx*dx+dz*dz),0,1);
    return t>0&&Math.hypot(p.x+dx*t-e.x,p.z+dz*t-e.z)<.98;
  }
  function detour(p,target,statues) {
    const near=statues.filter(e=>dist(p,e)<6.3&&map.line(p,e,.19));
    // A statue is still solid while frozen. Keep the chosen side stable
    // until the investigator has cleared it, even as the camera turns.
    if(bypass&&dist(p,bypass)>.34&&dist(bypass.origin,bypass.blocker)<.54&&
       map.line(p,bypass,.30)&&!near.some(e=>unsafe(p,bypass,e)))return bypass;
    bypass=null;
    const blocker=near.filter(e=>unsafe(p,target,e)).sort((a,b)=>dist(p,a)-dist(p,b))[0];
    if(!blocker)return target;
    const len=Math.max(.01,dist(p,blocker));
    const nx=(blocker.x-p.x)/len,nz=(blocker.z-p.z)/len;
    let cost=Infinity;
    for(const sign of [1,-1])for(const offset of [-.64,0,.51]){
      const candidate={x:blocker.x+sign*nz*1.37+nx*offset,z:blocker.z-sign*nx*1.37+nz*offset};
      if(!map.clear(candidate.x,candidate.z,.35)||!map.line(p,candidate,.31))continue;
      if(near.some(e=>unsafe(p,candidate,e)))continue;
      const value=dist(p,candidate)+dist(target,candidate)+(map.line(candidate,target,.3)?0:2);
      if(value<cost){
        cost=value;
        bypass={...candidate,origin:{x:blocker.x,z:blocker.z},blocker};
      }
    }
    return bypass||target;
  }
  function route(p,goal,statues=[]){
    const destination=goal.slot??map.nearCell(goal.x,goal.z);
    const start=map.nearCell(p.x,p.z);
    if(start<0||destination<0)return {target:goal,length:dist(p,goal),trace:[]};
    if(slot!==destination||!field){
      slot=destination;field=map.field(slot);position=-1;bypass=null;
    }
    if(position!==start){
      position=start;
      trace=[];
      let node=start;
      while(field[node]>0){
        let next=node;
        map.neighbors(node,i=>{if(field[i]>=0&&field[i]<field[next])next=i;});
        if(next===node)break;
        node=next;trace.push(map.point(next));
      }
      focus=null;
    }
    const walkTo=goal.stand||goal;
    if(dist(p,walkTo)<.73&&map.line(p,goal,.03))focus=goal;
    else if(!focus||dist(p,focus)<.59||!map.line(p,focus,.3)){
      focus=null;
      if((trace.length<9||dist(p,walkTo)<6)&&map.line(p,walkTo,.3))focus=walkTo;
      for(let i=Math.min(trace.length,9)-1;!focus&&i>=0;i--)
        if(map.line(p,trace[i],.31))focus=trace[i];
      if(!focus)focus=map.point(start);
    }
    const target=statues.length?detour(p,focus,statues):focus;
    return {target,length:Math.max(dist(p,goal),trace.length),trace,bypass:target!==focus};
  }
  return route;
}

// In survey mode a pressed microphone or a misread instrument attracts
// stone, and a timed observation from the second player can hold it back.
// Contact remains lethal and the original camera test runs before this.
export function listen(run,e,gap,dt){
  const {time,steps,running,path,inView}=dt;
  const nearby=path>=0&&path<=(running?22:steps?11:6);
  const detected=gap<6.8&&inView||nearby||run.alarm>time&&gap<28;
  if(detected)e.awakeUntil=time+(e.type==='chase'?4.25:6.4);
  if(run.shutter>time&&run.subject===e.id)return 'flash';
  if((e.awakeUntil||0)<=time)return 'idle';
  if(run.pulse>time)return 'dazzled';
  return 'track';
}
export function lockNearest(run,time,actors,p) {
  if(!run||run.cooldown>time||run.desk)return false;
  const subject=actors.reduce((a,b)=>!a||dist(a,p)>dist(b,p)?b:a,null);
  if(!subject||dist(subject,p)>20)return false;
  run.subject=subject.id;
  run.shutter=time+5;
  run.cooldown=time+18;
  return true;
}
