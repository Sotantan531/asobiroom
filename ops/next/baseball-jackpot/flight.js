// Coordinates are metres. The catcher looks down +z with first base on +x.
// A single trajectory drives the ruling, the live shot and all replay cameras.
export const side=27.432,corner=side/Math.SQRT2;
export const bases=[[0,0],[corner,corner],[0,corner*2],[-corner,corner]];
export const fielders=[[0,18.44],[0,-1.2],[17.43,22.28],[11.8,33],[-17.43,22.28],[-11.8,33],[-43,62],[0,84],[43,62]];
export const radius=a=>122-24*(a/(Math.PI*.25))**2;
export const wall=2.83;
export const clip=(v,a,b)=>Math.max(a,Math.min(b,v));
const drag=.171;
const carry=t=>-Math.expm1(-drag*t)/drag;
function air(s,t){
  const fade=carry(t),drift=t-fade;
  return [s.vx*fade+s.wind[0]*drift,.96+s.vy*fade-s.gravity/drag*drift,s.vz*fade+s.wind[1]*drift];
}
function ground(s,t){
  const u=t-s.land,d=(1-Math.exp(-u*.86))/.86;
  const bounce=Math.max(.082,.91*Math.abs(Math.sin(u*Math.PI*1.28))*Math.exp(-u*1.3));
  return [s.at[0]+s.vx*s.slide*d,bounce,s.at[2]+s.vz*s.slide*d];
}
const free=(s,t)=>t<=s.land?air(s,t):ground(s,t);
export function ball(s,t){
  if(!s)return [0,.96,0];
  if(s.clear||!s.wall||t<s.wall)return free(s,t);
  const [x,y,z]=s.rebound;
  const u=t-s.wall,v=1-.058*(1-Math.exp(-u*1.24));
  return [x*v,Math.max(.072,y+.89*u-4.86*u*u),z*v];
}
export function trajectory(speed,angle,direction,wind){
  const elevation=angle*Math.PI/180;
  const phi=direction*Math.PI/180;
  const energy=speed*Math.cos(elevation);
  const shot={speed,angle,direction,wind,
    vx:Math.sin(phi)*energy,vy:Math.sin(elevation)*speed,vz:Math.cos(phi)*energy,
    gravity:9.81-clip(.046*(speed-20),0,1.45)};
  let lo=0,hi=12;
  for(let i=0;i<18;i++){
    const mid=(lo+hi)/2;
    if(air(shot,mid)[1]>.06)lo=mid;else hi=mid;
  }
  shot.land=hi;
  shot.at=air(shot,hi);
  shot.slide=.72*Math.exp(-drag*shot.land);
  shot.distance=Math.hypot(shot.at[0],shot.at[2]);
  const margin=t=>{
    const [x,,z]=free(shot,t);
    return Math.hypot(x,z)-radius(Math.atan2(x,z));
  };
  lo=0;hi=shot.land+4.5;
  if(margin(hi)>0){
    for(let i=0;i<15;i++){
      const t=(lo+hi)/2;
      if(margin(t)>0)hi=t;else lo=t;
    }
    shot.wall=hi;
    shot.rebound=free(shot,hi);
    shot.clear=hi<shot.land&&shot.rebound[1]>wall;
  }
  return shot;
}

export const hands=(speed,home)=>clip(.37+side/(6.74+.0219*speed)+(home?.13:0),3.07,5.18);
const range=(member,i,t)=>{
  const reflex=.75-.0028*member.value[4];
  const stride=3.43+.031*member.value[2]+.009*member.value[4];
  const dive=member.talent==='wall'?.91:0;
  return (.67+.008*member.value[4]+dive)+(i<2?.77:1)*stride*Math.max(0,t-reflex);
};
function reach(s,defense){
  const end=s.clear?s.wall:s.land+6;
  for(let t=.13;t<=end;t+=1/24){
    const [x,y,z]=ball(s,t);
    if(y>3.16)continue;
    let best=0,pick=-1;
    for(let i=0;i<9;i++){
      const athlete=defense[i],origin=fielders[i];
      if(y>2.16+.01*athlete.value[4]+(athlete.talent==='wall'?.13:0))continue;
      const spare=range(athlete,i,t)-Math.hypot(origin[0]-x,origin[1]-z);
      if(spare>best){best=spare;pick=i;}
    }
    if(pick>=0)return {pickup:t,spot:[x,y,z],fielder:pick};
  }
  if(s.clear)return null;
  const spot=ball(s,end);
  const distance=fielders.map(([x,z])=>Math.hypot(x-spot[0],z-spot[2]));
  return {pickup:end,spot,fielder:distance.indexOf(Math.min(...distance))};
}
export function field(s,defense,runner,forced){
  const stop=reach(s,defense);
  if(!stop)return {kind:'hr',bases:4,stop:s.land};
  const {pickup,spot,fielder}=stop;
  const arm=defense[fielder].value[3],release=.795-.0031*defense[fielder].value[4];
  const velocity=21+arm*.192;
  const arrives=n=>pickup+release+Math.hypot(spot[0]-bases[n][0],spot[2]-bases[n][1])/velocity;
  const relay=arrives(2),finish=arrives(1);
  const pace=hands(runner,false);
  if(pickup<s.land&&(!s.wall||s.wall>pickup)){
    return {...stop,kind:'fly',bases:0,stop:pickup,toPlate:arrives(0)-pickup};
  }
  if(finish<=pace){
    const next=relay+side/(23+defense[3].value[3]*.19)+.285;
    const turn=forced&&relay<pace-.25&&next<pace-.12;
    return {...stop,kind:turn?'double':'ground',bases:0,stop:turn?next:finish,via:turn?relay:null,to:1};
  }
  const taken=arrives(3)>pace*2.65&&runner>69?3:relay>pace*1.82?2:1;
  return {...stop,kind:['','one','two','three'][taken],bases:taken,
    stop:pickup+Math.min(1.83,relay-pickup),to:2};
}
export function path(event,t){
  const ruling=event.ruling,shot=event.shot;
  if(!shot)return [0,.98,-1.24];
  if(ruling.pickup===undefined||t<ruling.pickup)return ball(shot,t);
  if(ruling.to===undefined)return ruling.spot;
  const via=ruling.via;
  const forwarding=via&&t>via;
  const start=forwarding?via:ruling.pickup,end=via&&!forwarding?via:ruling.stop;
  const p=clip((t-start)/(end-start),0,1);
  const [x,y,z]=forwarding?[bases[2][0],1,bases[2][1]]:ruling.spot;
  const [fx,fz]=bases[via&&!forwarding?2:ruling.to];
  return [x+(fx-x)*p,y+(1-y)*p+4.82*p*(1-p),z+(fz-z)*p];
}
