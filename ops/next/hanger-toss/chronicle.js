// 120 Hz with one fixed ring: three shots, two suspended garments, the
// moving bar and the weather clock. Under 181 KiB even at maximum length.
const hz=120,width=37,count=1201;
const lerp=(a,b,t)=>a+(b-a)*t;
export class Chronicle {
  constructor(){
    this.data=new Float32Array(width*count);
    this.clear();
  }
  clear(){
    this.ticks=this.count=0;
    this.events=[];
  }
  event(type,b){
    if(type==='launch'){
      this.events.push({index:b.shot-1,released:this.ticks/480,power:b.power,angle:Math.atan2(-b.heading[0],b.heading[1])*180/Math.PI});
    }
    const row=this.events[b.shot-1];
    if(!row)return;
    if(type==='hook')row.contact=this.ticks/480;
    if(type==='miss'||type==='detach'||type==='clear'){
      Object.assign(row,{end:this.ticks/480,position:b.closest,peak:b.crest,turns:b.revolutions,
        entered:!!b.entered,hinge:!!b.garmentHit,other:!!b.frameHit,obstacle:b.obstacle,
        fell:type==='detach',won:type==='clear',near:row.released+(b.closestAt||b.age)});
    }
  }
  capture(sim){
    if(!this.events.length||this.ticks++%4)return;
    const data=this.data,k=width*(this.count++%count);
    data.fill(NaN,k,k+width);
    data[k]=sim.ROD.x;
    data[k+1]=sim.motionTime;
    function store({body:{position:p,quaternion:q}},slot){
      const base=k+2+slot*7;
      data[base]=p.x;data[base+1]=p.y;data[base+2]=p.z;
      data[base+3]=q.x;data[base+4]=q.y;data[base+5]=q.z;data[base+6]=q.w;
    }
    for(const b of sim.active)store(b,b.shot-1);
    sim.clothes.forEach((g,i)=>store(g,3+i));
  }
  get start(){return Math.max(0,this.count-count)/hz}
  get duration(){return Math.max(0,Math.min(this.count,count)-1)/hz}
  sample(time){
    const f=Math.min(this.duration,Math.max(0,time))*hz+Math.max(0,this.count-count);
    const l=Math.floor(f),t=f-l;
    const i=(l%count)*width,j=(Math.min(this.count-1,l+1)%count)*width,data=this.data;
    function at(slot){
      const k=2+7*slot;
      if(!Number.isFinite(data[i+k]))return null;
      const a=i+k,b=Number.isFinite(data[j+k])?j+k:a;
      let dot=0;
      for(let c=3;c<7;c++)dot+=data[a+c]*data[b+c];
      const n=c=>lerp(data[a+c],data[b+c],t);
      const q=c=>lerp(data[a+c],data[b+c]*(dot<0?-1:1),t);
      const x=q(3),y=q(4),z=q(5),w=q(6),len=Math.hypot(x,y,z,w)||1;
      return {position:{x:n(0),y:n(1),z:n(2)},quaternion:{x:x/len,y:y/len,z:z/len,w:w/len}};
    }
    return {
      all:[at(0),at(1),at(2),at(3),at(4)],rodX:lerp(data[i],data[j],t),time:lerp(data[i+1],data[j+1],t),
    };
  }
  end(sim){
    const main=this.events[sim.winner?.shot-1]||this.events.at(-1);
    if(!main||this.count<=0)return null;
    const contact=Math.min(this.duration,Math.max(0,(main.contact??main.near??main.end??this.duration)-this.start));
    const snap=this.sample(contact);
    const offset=Math.max(-.59,Math.min(.59,(main.position?.rodX??snap.rodX)-snap.rodX));
    const fallback=snap.all[main.index]||snap.all.find(Boolean);
    return {main,contact,offset,seconds:this.duration,sample:t=>{
      const snap=this.sample(t);
      const target=snap.all[main.index]||snap.all.find(Boolean)||fallback;
      return {...snap,pose:{...target,rodX:snap.rodX}};
    }};
  }
}
export function oldClip(sim,highlight){
  const {clip,offset}=highlight;
  return {contact:clip.contactTime,offset,main:{won:true},seconds:clip.duration,
    sample(t){return {pose:clip.sample(t)}}};
}
