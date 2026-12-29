// A span of oak beams in the light well between the high library and
// the east stair. The bottom is outside the glass and out of bounds.
import {PI,circle} from '../engine/mason.js';
import {pointed,foil} from './tracery.js';

function drainage(m){
  // A recessed runnel leads to the iron catch basin. Do not create a
  // walkable floor in this sealed space in the navigation mesh.
  const depth=16.45;
  m.paint('shade').box(0,-.211,0,3,.173,depth);
  m.paint('wet',.716);
  for(const s of [-1,1]){
    m.box(.829*s,-.092,0,1.342,.109,depth,.013);
    m.paint('damp',.83).box(.182*s,-.113,0,.072,.134,depth,.012);
    m.paint('wet',.714);
  }
  m.paint('iron',.561);
  for(let i=-8;i<=8;i++)m.box(0,-.012,i*.064,.313,.032,.028);
  m.paint('damp');
  for(const s of [-1,1])m.box(s*1.283,0,0,.122,.27,depth,.022);
}

function bay(m){
  // Back of the old well. Blind twin lancets and the quatrefoil are cut
  // in the terminal wall, below the ledge from which the ivy trails.
  const n=m.far?6:13;
  m.paint('damp').box(0,0,.015,2.447,3.379,.092,.028);
  for(const s of [-1,1]){
    const x=s*.514;
    m.paint('basalt',.627).box(x,.37,.111,.88,1.715,.052);
    m.paint('shade',1.16).tube(pointed(x,2.071,.12,.926,.62,n),.084,m.far?5:8);
    if(!m.far)for(let j=-3;j<=3;j++){
      m.paint('iron',.681).box(x+.121*j,.391,.17,.032,1.678,.022,.005);
    }
    m.paint('mould',.821).tube(pointed(x,2.061,.189,.896,.592,n),.04,6);
    m.paint('stone').lathe(s*1.018,.214,.182,
      [[0,.126],[.175,.13],[.22,.091],[1.646,.085],[1.697,.127],[1.863,.121]],m.far?6:10);
  }
  m.paint('mould').lathe(0,.214,.181,
    [[0,.118],[.175,.107],[.224,.082],[1.691,.067],[1.73,.11],[1.893,.114]],m.far?6:10);
  m.paint('shade').tube(circle(0,2.633,.123,.303,n*2),.069,6);
  m.paint('mould').tube(foil(0,2.633,.202,.291,4,n*2,.337),.032,6);
  for(const y of [.18,3.039])m.paint('stone').box(0,y,.099,2.517,.177,.412,.027);
}

function truss(m){
  m.paint('heart').box(0,10.734,0,3.193,.253,.279,.024);
  m.paint('wood').box(0,10.655,0,3.114,.107,.321,.011);
  m.paint('shade').box(0,5.431,0,3.157,.421,.271,.024);
  m.paint('mould',.946).box(0,5.724,0,3.169,.137,.346,.026);
  m.paint('shade').tube(pointed(0,4.641,0,2.619,.861,m.far?7:15),.141,m.far?6:9);
  for(const s of [-1,1]){
    for(const y of [4.532,10.498])m.paint('mould').box(s*1.326,y,0,.416,.222,.383,.038);
    if(!m.far)for(let i=-1;i<=1;i++){
      m.paint('iron',.951).ball(s*(1.281+i*.079),10.839,.148,.023,.023,.017,7,4);
    }
  }
}

export function lightwell(yard){
  const room='reading';
  yard.static({room:'library',x:17.5,y:0,z:-6.725},drainage,{shadow:false});
  const face=yard.design('lancet pair',bay);
  yard.put(face,{room,x:17.5,y:5.923,z:-14.756},{near:7.49});
  yard.put(face,{room,x:17.5,y:5.923,z:1.306,rot:PI},{near:7.49});
  const oak=yard.design('bridge rafters',truss);
  for(const z of [-5.14,-.86])yard.put(oak,{room,x:17.5,y:0,z},{near:8});
  yard.static({room,x:16.143,y:0,z:-9.992},m=>{
    for(const [y,w,d] of [[5.78,.262,.16],[10.729,.182,.19],[10.906,.316,.168]]){
      m.paint('mould',.818).box(0,y,0,w,d,9.68,.026);
    }
  });
}
