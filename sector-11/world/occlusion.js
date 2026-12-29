import {cores} from './cores.js';
import {order,rootstock} from './orders.js';
import {trestle,pitch,axleY,axleZ,journals} from './mill.js';
import {reveals} from './reveals.js';

// Capsule clearance stays independent of sight. The shoulder of a figure,
// trestle or plinth can stop a body but leave a clear line past its edge.
// Every optical part is placed in the same local axes as the visible mesh.
function parts(map,p){
  const size=p.scale??1,s=Math.sin(p.rot||0)*size,c=Math.cos(p.rot||0)*size;
  const common={room:p.room,solid:false,kind:'optical',source:p.type??p.id??p.style};
  function box(x,y,z,w,h,d){
    map.boxes.push({...common,x:p.x+c*x+s*z,y:p.y+y*size,z:p.z+c*z-s*x,
      rot:p.rot??0,w:w*size,h:h*size,d:d*size});
  }
  function post(x,y,z,r,h,sides){
    map.cylinders.push({...common,x:p.x+c*x+s*z,y:p.y+y*size,z:p.z+c*z-s*x,r:r*size,h:h*size,sides});
  }
  return {box,post};
}

function colonnade(map,p){
  const {post}=parts(map,p);
  const {r,h}=p;
  const {foot,capital,members,radius,shaftSides,drumSides,memberSides,collars}=order(r,h,p.style);
  const x=foot*.29+.002,y=h-capital*.38+.018;
  // Common inradius across the coarser distant shaft and the recessed
  // joints of each near drum. Treat the attached shafts separately.
  const drum=(radius-.018)*Math.cos(Math.PI/drumSides);
  const distant=radius*Math.cos(Math.PI/shaftSides);
  post(0,0,0,r*Math.min(drum,distant)-.0002,h);
  // Both levels of the small shafts have the same facets. Preserve the
  // few millimetres at each corner outside the old inscribed circle.
  for(const a of members)post(a.x,x,a.z,r*a.ratio-.0002,y-x,memberSides);
  for(const y of collars){
    post(0,y+.002,0,r*.737,.209);
    post(0,y+.065,0,r*.854,.132);
  }
  post(0,0,0,r*.791,foot*.434);
  post(0,0,0,r*.702,foot*.68);
  post(0,0,0,r*.664,foot);
  post(0,h-capital,0,r*.654,capital);
  post(0,h-capital*.49,0,r*.75,capital*.49);
  post(0,h-capital*.14,0,r*.88,capital*.14);
}
function mill({box},p){
  // The rotating teeth and interrupted spokes stay open. At a chamfer
  // two crossing boxes reach the flats without crossing the bevel.
  trestle(p,(_,x,y,z,w,h,d,e)=>{
    const t=e+.0002;
    box(x,y+t,z,w-2*t,h-2*t,d-.0004);
    box(x,y+t,z,w-.0004,h-2*t,d-2*t);
    box(x,y+.0002,z,w-2*t,h-.0004,d-2*t);
  });
  for(const x of [-pitch,0,pitch]){
    for(let i=1;i<journals.length;i++){
      const [z0,r0]=journals[i-1],[z1,r1]=journals[i];
      // A square inside the smaller inscribed circle, including at the
      // waist of the 12-sided journal underneath the hollow bronze boss.
      const w=Math.min(r0,r1)*Math.SQRT2*Math.cos(Math.PI/12)-.0004;
      box(x,axleY-w/2,axleZ+(z1+z0)/2,w,w,z1-z0-.0004);
    }
  }
}
function fountain({post}){
  // Water is transparent for sight. The stone coping crosses the sight
  // line at the lips of both bowls. The urn above is much narrower.
  post(0,0,0,1.699,.491);
  post(0,.48,0,.506,.149);
  post(0,.6,0,.344,.18);
  post(0,.742,0,.217,.47);
  post(0,1.22,0,.41,.264);
  post(0,1.324,0,.657,.195);
  post(0,1.453,0,.795,.106);
  post(0,1.48,0,.107,.658);
}

function coreBoxes(id){
  return cores[id].map(([a,b,c,x,y,z])=>[(a+x)/2000,b/1000,(c+z)/2000,(x-a)/1000,(y-b)/1000,(z-c)/1000]);
}

export function occlusion(map){
  const mesh=new Set([...Object.keys(cores),'mill','figure','barrel','jet','fountain','tree',
    'pier','foot','cap','collapse','altarSide','canopy','dial']);
  for(const o of [...map.boxes,...map.cylinders])if(mesh.has(o.kind))o.opaque=false;
  for(const p of map.piers)colonnade(map,p);
  for(const wall of map.walls)for(const c of wall.cuts)reveals(c,parts(map,c));
  let bones=0;
  for(const p of map.props){
    const id=p.id==='bones'&&bones++%2?'bones2':p.id;
    if(id in cores){
      const {box}=parts(map,p);
      for(const b of coreBoxes(id))box(...b);
    }else if(id==='gears')mill(parts(map,p),p);
    else if(id==='fountain')fountain(parts(map,p));
    else if(id==='reredos'){
      const {box}=parts(map,p);
      // The hidden stair is flanked by a pair of projecting jambs. The
      // shell must not close the gap between each jamb and the sliding slab.
      for(const s of [-1,1]){
        box(s*1.62,0,.301,.382,2.681,1.842);
        box(s*1.62,.007,.301,.45,.219,1.85);
      }
      box(0,2.652,.26,6.701,.47,1.774);
    }else if(id==='wheel'){
      const {box,post}=parts(map,p);
      box(0,-1.426,-.516,3.214,2.972,.746);
      for(const s of [-1,1])post(s*1.562,-1.45,0,.151,3.);
    }else if(id==='barrel')parts(map,p).post(0,0,0,.258,.93);
    else if(id==='tree'){
      // Raised bark, roots and a tapered bole shared by both tree LODs.
      const {post}=parts(map,p);
      for(let i=1;i<rootstock.length;i++){
        const [y,r]=rootstock[i-1],[top,next]=rootstock[i];
        const k=Math.cos(Math.PI/12)-.002;
        // Each narrower section runs to the foot. The union of occupied
        // points is unchanged, but rays behind the taper can now be
        // proved hidden by a single cylinder across several bark seams.
        post(0,0,0,(r+next)*.5*k,(top+y)*.5);
        post(0,0,0,next*k,top);
      }
    }else if(id==='collapse')parts(map,p).box(0,0,0,1.37,.465,3.18);
  }
  for(const g of map.gates){
    // Moving members are registered and aligned by the mechanisms system.
    if(g.style==='altar')g.cores=coreBoxes('altar');
    if(g.style==='books')g.cores=[
      [0,0,0,g.w-.11,g.h-.003,.08],
      ...[-1,1].map(s=>[s*(g.w-.107)*.5,.017,0,.084,g.h-.038,g.d]),
      [0,0,0,g.w-.07,.207,g.d-.01],[0,g.h-.2,0,g.w-.082,.192,g.d-.012],
    ];
    if(g.cores)g.opaque=false;
  }
}
