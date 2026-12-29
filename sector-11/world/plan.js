import {newel,capStones,infill} from './rails.js';

// Survey drawing. +X east, -Z north. Floors are rectangles by their edges,
// features are positioned by their centre. Height is absolute above the nave.
export const PI = Math.PI, E = PI / 2, W = -E, N = PI, S = 0;

export function plan() {
  const m = {
    rooms: [], floors: [], rugs: [], water: [], boxes: [], cylinders: [], ramps: [], spirals: [],
    doors: [], gates: [], sites: [], events: [], props: [], walls: [], rails: [], piers: [],
    portals: [], glyphs: [], ceilings: [], benches: [], stacks: [], arcades: [], shafts: [], memorials: [],
  };
  let room;
  function zone(id, name, volume, sound = 'room') {
    room = id;
    if (name) {
      const [x1, z1, x2, z2, y1, y2] = volume;
      m.rooms.push({id, name, x1, z1, x2, z2, y1, y2, sound});
    }
  }
  function floor(x1,z1,x2,z2,y=0,material='stone',details={}) {
    if (x1>=x2 || z1>=z2) throw Error('Invalid floor in '+room);
    m.floors.push({room,x:(x1+x2)/2,y,z:(z1+z2)/2,w:x2-x1,d:z2-z1,material,thickness:.24,...details});
  }
  function ceiling(x1,z1,x2,z2,y,material='vault') {
    m.ceilings.push({room,x:(x1+x2)/2,y,z:(z1+z2)/2,w:x2-x1,d:z2-z1,material});
  }
  function box(x,y,z,w,h,d,rot=0,details={}) {
    const o={room,x,y,z,w,h,d,rot,...details};
    m.boxes.push(o);
    return o;
  }
  function post(x,y,z,r,h,details={}) {
    const o={room,x,y,z,r,h,...details};
    m.cylinders.push(o);
    return o;
  }
  function pier(x,y,z,r,h,style='cluster') {
    m.piers.push({room,x,y,z,r,h,style});
    post(x,y,z,r*.83,h,{kind:'pier'});
    post(x,y,z,r,.49,{kind:'foot'});
    post(x,y+h-.56,z,r,.56,{kind:'cap'});
  }
  function arcade(x1,z1,x2,z2,y,rise,radius=.13,style='arch') {
    m.arcades.push({room,x1,z1,x2,z2,y,rise,radius,style});
  }
  function gate(id,lock,x,y,z,w,h,d,rot,style,details={}) {
    const bar=style==='iron';
    m.gates.push({room,id,lock,x,y,z,w,h,d,rot,style,opaque:!bar,bars:bar?Math.ceil(w/.21):0,
      dx:0,dy:-(h+.25),dz:0,...details});
  }
  function portal(to, x,y,z,w,h,rot=0,details={}) {
    m.portals.push({a:room,b:to,x,y,z,w,h,rot,...details});
  }
  // axis X = wall running east-west. Axis Z = north-south, front faces west.
  // Openings are cut out of the actual stone wall. Only the remaining blocks
  // and the detailed jambs can occlude a hunter.
  function wall(axis,fix,lo,hi,y,top,openings=[],d=.4,finish='ashlar') {
    const isX=axis==='x', rot=isX?0:W;
    const coords=t=>isX?[t,fix]:[fix,t];
    const pieces=[];
    function piece(start,end,bottom,cap) {
      if(end-start<.001 || cap-bottom<.001)return;
      const [x,z]=coords((start+end)/2);
      pieces.push(box(x,bottom,z,end-start,cap-bottom,d,rot,{kind:'wall',finish}));
    }
    let at=lo;
    const cuts=[];
    for (const a of openings.slice().sort((a,b)=>a.at-b.at)) {
      const {at:t,w,type='arc',to,id,lock}=a, bottom=a.y??y, spring=a.h??3, rise=a.rise??w*.48;
      const cap=Math.min(top,bottom+spring+rise);
      const [x,z]=coords(t),start=t-w/2,end=t+w/2;
      if(start<at-.001 || end>hi+.001)throw Error('Overlapping opening at '+room+' '+[fix,lo,hi,t]);
      piece(at,start,y,top);
      piece(start,end,y,bottom);
      piece(start,end,cap,top);
      const cut={room,x,y:bottom,z,w,h:spring,rise:cap-bottom-spring,d,rot,type,to,id,lock,...a};
      cuts.push(cut);
      if (to) portal(to,x,bottom,z,w,cap-bottom,rot,{id,type,a:a.from??room});
      if (type==='door') {
        for(const s of [start+.0075,end-.0075]){
          const [u,v]=coords(s);
          box(u,bottom,v,.0151,spring,.09,rot,{kind:'jamb'});
        }
        const [hx,hz]=coords(start+.015);
        m.doors.push({room,id,lock,x:hx,y:bottom,z:hz,w:w-.03,h:spring,d:.115,rot});
      } else if (type==='iron'||type==='books'||type==='stone'||type==='exit') {
        gate(id,lock,x,bottom,z,w,spring+.02,type==='books'?.54:.22,rot,type,a.motion);
      } else if(['glass','window','grille','rose','entry'].includes(type)){
        box(x,bottom,z,w,cap-bottom,.085,rot,{kind:type,opaque:type==='entry'});
      }
      if(!['window','glass','rose','entry'].includes(type) && cut.rise>.02){
        // Five symmetric voussoir sections approximate the small arch heads
        // for sight rays. The visual archivolts use the continuous profile.
        for(let j=0;j<10;j++){
          const t0=(Math.abs(j-4.5)-.5)/5, k=Math.cos(1.203)+(1-Math.cos(1.203))*t0;
          const hh=cut.rise*(1-Math.sqrt(1-k*k)/Math.sin(1.203));
          const [bx,bz]=coords(start+w*(j+.5)/10);
          if(hh>.01)box(bx,cap-hh,bz,w/10,hh,d,rot,{kind:'spandrel',solid:false});
        }
      }
      at=end;
    }
    piece(at,hi,y,top);
    m.walls.push({room,axis,fix,lo,hi,y,top,d,rot,finish,pieces,cuts});
  }
  const along=(...args)=>wall('x',...args), across=(...args)=>wall('z',...args);
  function rail(x1,z1,x2,z2,y,style='stone',h=1.02) {
    const w=Math.hypot(x2-x1,z2-z1),rot=-Math.atan2(z2-z1,x2-x1);
    const x=(x1+x2)/2,z=(z1+z2)/2;
    if(w<.1)return;
    const n=Math.max(1,Math.round(w/(style==='wood'?.24:.53)));
    m.rails.push({room,x,y,z,w,rot,h,style,n});
    box(x,y,z,w,h,.17,rot,{opaque:false,kind:'rail'});
    box(x,y+.005,z,w-.024,.151,.166,rot,{solid:false,kind:'sill'});
    // Only the continuous inner course is opaque. Neither a bevel nor
    // the recessed mortar between carved blocks fills the full handrail
    // envelope when seen at a shallow angle from the gallery.
    box(x,y+h-.141,z,w-.016,.124,.166,rot,{solid:false,kind:'coping'});
    box(x,y+h-.139,z,w-.023,.033,.178,rot,{solid:false,kind:'bolster'});
    const timber=style==='wood',v=h-.264;
    if(!timber){
      const c=Math.cos(rot),s=Math.sin(rot);
      capStones(w,n,(a,b,e)=>{
        const offset=(a+b)/2;
        box(x+c*offset,y+h-.018,z-s*offset,b-a-e*2,.021,.139,rot,{solid:false,kind:'capstone'});
      });
      const step=w/n,head=infill(step,v);
      for(let i=0;i<n;i++)for(const side of [-1,1]){
        const t=step*(i+.5+.25*side)-w*.5;
        box(x+c*t,y+head.y,z-s*t,step*.5,head.height,.09,rot,
          {solid:false,kind:'tracery',rise:-side*head.rise});
      }
    }
    for(let i=0;i<=n;i++){
      const px=x1+(x2-x1)*i/n,pz=z1+(z2-z1)*i/n;
      post(px,y+.143,pz,timber?.022:.038,v,{solid:false,kind:'baluster'});
      if(newel(i,n,w,h)){
        box(px,y,pz,.145,h+.104,.198,rot,{solid:false,kind:'newel'});
        box(px,y+h+.073,pz,.212,.051,.242,rot,{solid:false,kind:'abacus'});
      }else if(!timber){
        post(px,y+.143,pz,.052,v*.124,{solid:false,kind:'baseRoll'});
        post(px,y+.143+v*.719,pz,.057,v*.281,{solid:false,kind:'capital'});
      }
    }
  }
  function ramp(x1,y1,z1,x2,y2,z2,w,style='stone',rails='both',steps=Math.round((y2-y1)/.175)) {
    const r={room,x1,y1,z1,x2,y2,z2,w,style,material:'stairs',steps,rails,thickness:.18};
    m.ramps.push(r);
    return r;
  }
  function prop(id,x,y,z,rot=0,scale=1,extra={}) {
    const o={room,id,x,y,z,rot,scale,...extra};
    m.props.push(o);
    return o;
  }
  function furniture(id,x,y,z,rot,w,d,h,scale=1,details={}) {
    prop(id,x,y,z,rot,scale,details);
    box(x,y,z,w,h,d,rot,{kind:id});
  }
  function bench(x,y,z,rot=PI,scale=1) {
    prop('pew',x,y,z,rot,scale);
    m.benches.push({x,y,z,rot,room,scale});
    const w=3.5*scale;
    box(x,y,z,w,1.03*scale,.62*scale,rot,{opaque:false,kind:'pew'});
  }
  function stack(x,y,z,w,h,rot=0,rows=6,double=false) {
    const d=double?.9:.52;
    m.stacks.push({room,x,y,z,w,h,d,rot,rows,double});
    box(x,y,z,w,h,d,rot,{kind:'shelf'});
  }
  function rug(x,y,z,w,d,style='damask'){m.rugs.push({room,x,y,z,w,d,style});}
  function pool(x,y,z,w,d){m.water.push({room,x,y,z,w,d});}
  function event(kind,x,y,z,id){m.events.push({room,kind,x,y,z,id});}
  function site(type,id,x,y,z,extra={}){m.sites.push({room,type,id,x,y,z,...extra});}
  function shard(group,risk,x,y,z,rot=0){
    // Every candidate has a real stand. Unchosen stands are empty.
    const id=room+'-'+group+'-'+risk;
    furniture('reliquary',x,y,z,rot,.58,.58,.86);
    site('shard',id,x,y+1.075,z,{rot,group,risk});
    prop('candle',x+Math.cos(rot)*.21,y+.86,z-Math.sin(rot)*.21,rot,.8);
  }
  function note(id,label,text,x,y,z,rot=0){site('record',id,x,y,z,{label,text,rot});}
  function plaque(x,y,z,rot,text,small='',scale=1){m.glyphs.push({room,x,y,z,rot,text,small,scale});}
  return {m,zone,floor,ceiling,box,post,pier,arcade,gate,portal,along,across,rail,ramp,prop,furniture,
    bench,stack,rug,pool,event,site,shard,note,plaque};
}
export function arch(at,w,to,h=3,rise=w*.45) {return {at,w,to,h,rise};}
export function door(at,id,to,lock,w=1.7,h=2.65) {
  return {at,id,to,lock,w,h,rise:.84,type:'door'};
}
export function windowBay(at,w,y,h,rise=w*.54,type='glass'){return {at,w,y,h,rise,type};}
export function grille(at,w,id,to,lock,h=2.85){return {at,w,id,to,lock,h,rise:.84,type:'iron'};}
