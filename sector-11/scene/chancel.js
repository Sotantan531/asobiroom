// The lateral gables are heavier than their corbels. A stepped system of
// stone courses and splayed bracket ribs brings the load into the two jambs.
// The lowest free end is 2.14 m above the sanctuary pavement.
import {PI,sin,cos,span,circle} from '../engine/mason.js';
import {leaf,foil,pointed} from './tracery.js';

function corbels(m){
  const n=m.far?7:16;
  for(const side of [-1,1]){
    m.at(1.83*side,2.667,0,side===1?0:PI,()=>{
      for(const [w,h,d,base,stone] of [[1.513,.105,1.818,-.119,'stone'],
        [1.413,.033,1.86,-.148,'brass'],[1.343,.086,1.733,-.226,'mould'],
        [1.289,.051,1.683,-.266,'stone'],[1.157,.045,1.557,-.311,'mould']]){
        m.paint(stone,stone==='brass'?.72:.68).box(w/2-.014,base,0,w,h,d,.017);
      }
      for(const z of [-.681,0,.681]){
        const arch=span(0,1,n).map(t=>[
          .02+1.13*(1-cos(PI*.5*t)),-.594+.262*sin(PI*.5*t),z]);
        m.paint('shade').tube(arch,.095,m.far?5:10,true);
        for(const s of [-1,1]){
          m.paint('mould',.754).tube(arch.map(([a,b,c])=>[a,b+.002,c+s*.073]),.049,m.far?5:7,true);
          if(!m.far)m.paint('brass',.844).tube(arch.map(([a,b,c])=>[a,b+.002,c+s*.111]),.012,5);
        }
        m.paint('stone').lathe(.058,-.612,z,[[0,.063],[.028,.094],[.062,.117],[.093,.121],[.127,.093],
          [.241,.101],[.342,.17],[.372,.16]],m.far?6:10);
        m.paint('brass',.65).lathe(.058,-.513,z,[[0,.12],[.027,.119]],m.far?6:10);
        if(!m.far)m.at(.066,-.551,z,PI/2,()=>{m.paint('mould');leaf(m,0,0,.104,.132,.237,.131);});
      }
      // Drops at the end of the projection.
      for(const z of [-.627,.627]){
        m.paint('shade').lathe(1.201,-.435,z,[[.012,.034],[.077,.068],[.128,.146],[.179,.149]],9);
        m.paint('brass').lathe(1.201,-.4,z,[[0,.063],[.018,.08],[.032,.066]],9);
      }
    });
  }
}

function dais(m){
  for(const [y,w,h,d,mat] of [[0,3.724,.186,3.267,'shade'],[.186,3.759,.086,3.295,'mould'],
    [.272,3.697,.167,3.239,'shade'],[3.365,3.733,.12,3.287,'mould'],[3.485,3.781,.227,3.321,'stone'],
    [3.712,3.849,.152,3.376,'mould']]){
    m.paint(mat,.823).box(0,y,0,w,h,d,.026);
  }
  for(let i=0;i<4;i++){
    const w=i%2?3.22:3.7;
    const z=i%2?1.852:1.612;
    m.at(0,0,0,PI*i/2,()=>{
      // A processional blind arcade turns both sides of the stair stop.
      for(let j=0;j<=3;j++){
        const x=(j/3-.5)*(w-.24);
        m.paint('shade').lathe(x,.427,z,[[0,.119],[.154,.119],[.189,.096],[.251,.081],
          [1.964,.082],[2.008,.116],[2.112,.132],[2.153,.142]],m.far?6:9);
        if(j===3)break;
        const cx=x+(w-.24)/6;
        m.paint('stone').tube(pointed(cx,2.557,z,(w-.24)/3,.735,9),.076,7);
        m.paint('shade').tube(pointed(cx,2.492,z,(w-.24)/3-.14,.587,7),.051,6);
        m.paint('mould',.89).tube(foil(cx,2.463,z,.264,4,m.far?12:32,.37),.051,6);
        if(!m.far){
          m.paint('brass',.642).tube(circle(cx,2.45,z+.036,.283,24),.015,5);
          for(const s of [-1,1]){
            m.paint('stone',.784).tube(pointed(cx+.183*s,1.647,z,.369,.492,7),.032,6);
          }
          m.paint('shade').lathe(cx,.433,z,[[0,.058],[1.041,.042],[1.197,.076]],6);
        }
      }
    });
  }
}
function gallery(m){
  for(const [inset,h,y,mat] of [[0,.074,5.732,'shade'],[.036,.113,5.66,'mould'],[.069,.054,5.606,'stone'],
    [.092,.115,5.491,'shade'],[.076,.037,5.454,'stone']]){
    m.paint(mat).box(.845-inset*.5,y,0,1.721-inset,h,4.952-2*inset,.012);
  }
  for(const z of [-2.064,-1.032,0,1.032,2.064]){
    const arc=span(0,PI*.5,12).map(t=>[1.58*(1-cos(t)),4.754+.782*sin(t),z]);
    m.paint('mould').tube(arc,.094,8,true);
    for(const s of [-1,1])m.paint('shade').tube(arc.map(([x,y,z])=>[x,y+.022,z+.082*s]),.052,6,true);
    m.paint('stone').lathe(.073,4.603,z,[[0,.064],[.14,.152],[.186,.172],[.26,.161],[.496,.24],[.78,.252],[.871,.293]],8);
    m.paint('mould').tube(foil(1.553,5.304,z,.16,5,40,.231).map(([x,y])=>[1.553,y,z+x-1.553]),.025,6);
  }
}
function musicRest(m){
  // An oak and brass rack rising from the two organ manuals. The stop lip
  // and the open antiphonal share the inclination of the back board.
  m.paint('wood').box(0,-.037,0,.723,.036,.378,.006);
  m.paint('heart').box(0,-.024,.181,.742,.073,.021,.006);
  m.paint('brass').box(0,.008,.173,.732,.012,.016,.004);
  for(const s of [-1,1]){
    m.paint('oak').box(s*.337,-.012,0,.038,.024,.384,.006);
    m.paint('brass').tube([[s*.316,-.076,-.161],[s*.316,-.093,.121],[s*.316,-.026,.135]],.012,6,true);
    if(!m.far){
      m.paint('gild',.76).box(s*.304,-.003,0,.01,.006,.344);
      for(const z of [-.157,.153])m.paint('brass').ball(.336*s,.012,z,.016,.013,.016,7,5);
    }
  }
}
export function chancel(yard){
  yard.put(yard.design('cantor rack',musicRest),{room:'choir',x:0,y:7.198,z:21.852,rot:PI,tilt:.982},{near:5});
  yard.static({room:'choir',x:0,y:6,z:22.68,rot:PI},m=>{
    for(const s of [-1,1]){
      // Carved candle brackets above the two end stops.
      m.paint('oak').box(s*1.548,1.232,.754,.591,.052,.492,.009);
      m.paint('brass').box(s*1.548,1.228,.769,.613,.012,.488,.004);
      for(const a of [-1,1]){
        const x=s*1.548+a*.195;
        m.paint('wood').tube([[x,.891,.483],[x,1.053,.548],[x,1.174,.761],[x,1.236,.951]],.042,7,true);
      }
      m.paint('brass').tube([[s*.246,1.08,.58],[s*.246,1.081,.813],[s*.246,1.166,.801],
        [s*.246,1.246,.747],[s*.246,1.278,.676],[s*.246,1.26,.619]],.021,9,true);
      m.paint('iron').box(s*.246,1.123,.659,.057,.095,.148,.009);
    }
  });
  yard.put(yard.design('cantor gallery',gallery,false),{room:'westLoft',x:-6.9,y:0,z:9},{near:10});
  yard.put(yard.design('retable consoles',corbels),{room:'altar',x:0,y:.60,z:-18.53},{near:14});
  yard.put(yard.design('blind ambulatory',dais),{room:'altar',x:0,y:.60,z:-22.19},{near:9});
}
