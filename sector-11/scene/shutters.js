import {PI,sin,local,circle} from '../engine/mason.js';
import {orient} from '../engine/yard.js';
import {smooth,clamp} from '../sim/tuning.js';
import {foil} from './tracery.js';

// A pair of pierced brass leaves rides on two of the six mullions of the
// lantern. The central opening continues to pass light when at rest.
// The glass and wick never leave the bracket.
function leaf(m,side) {
  const u=-side*.076,lip=.039;
  for(const k of [-1,1]){
    m.paint('iron',.84).box(u+k*.055,.145,0,.036,.218,.008,.002);
    m.paint('brass',.92).box(u,.145+(k>0?.17:0),0,.075,.048,.008,.002);
  }
  m.paint('brass',.78).lathe(0,.11,0,[[0,.007],[.012,.011],[.026,.011],[.029,.006],
    [.255,.006],[.258,.01],[.278,.01],[.29,.006]],m.far?5:8);
  if(m.far)return;
  // Cross the vertical slot with a pair of lobed eyes and a central rosette.
  for(const k of [-1,1]){
    const y=.254+k*.086;
    m.paint('brass').box(u,y-.008,.006,.148,.016,.009,.002);
    m.paint('iron').tube(circle(u,.254+k*.048,.002,.021,12),.004,5);
    for(const s of [-1,1])m.paint('steel').ball(u+s*.051,y,.012,.006,.006,.004,6,4);
  }
  m.paint('brass').tube(foil(u,.254,.006,lip,4,24),.005,6);
  m.paint('iron').tube([[u-lip,.254,0],[u+lip,.254,0]],.004,5);
  m.paint('brass',1.24).ball(u,.254,.006,.009,.009,.008,6,5);
  for(const s of [-1,1])m.paint('brass',.69).tube([[u+s*.043,.151,.005],
    [u+s*.043,.357,.005]],.0029,5);
}

function pair(yard,p){
  const leaves=[];
  for(const side of [-1,1]){
    const [x,y,z]=local(p,side*.13683*p.scale,0,.429*p.scale);
    const a={x,y,z,room:p.room,rot:p.rot+side*PI/6,scale:p.scale};
    const id=yard.design('lanternLeaf'+side,m=>leaf(m,side));
    const t=yard.put(id,a,{dynamic:true,near:3.46,shadow:false});
    leaves.push({t,a,side});
  }
  return value=>{
    for(const {t,a,side} of leaves)
      orient(t.matrix,a.x,a.y,a.z,a.rot+side*value,a.scale);
  };
}

export function shutters(yard,props,maps){
  const set=[];
  maps.lamps.forEach(({p},i)=>{
    if(p.id!=='lantern'||!Number.isFinite(p.shutter))return;
    set.push({i,t:props.lights.get(p),open:pair(yard,p),delay:p.shutter,last:-1});
  });
  return (s,reduce)=>{
    for(const q of set){
      const v=s.escape?clamp((s.time-s.escapeAt-q.delay)/(reduce?.87:.56)):0;
      if(v===q.last)continue;
      q.last=v;
      const k=smooth(v);
      const surge=reduce?0:sin(PI*k);
      q.open(1.562*k+.17*surge);
      const flux=.59+.74*k+.39*surge;
      for(const w of q.t.lamps)w.enabled=flux;
      maps.setLevel(q.i,flux);
    }
  };
}
