import {PI,hypot,rand} from '../engine/mason.js';
import {foil,leaf} from './tracery.js';

// One carved cap every two arches. The two narrow throats under the lip
// lead into the broad, worn top. The transverse UV follows the full ogee.
const side=[
  [.086,-.114,.39],[.102,-.107,.68],[.108,-.098,.77],[.108,-.089,.86],
  [.099,-.081,.57],[.099,-.077,.55],[.112,-.073,.93],[.118,-.066,1.04],
  [.118,-.061,.91],[.112,-.057,.74],[.104,-.056,.68],[.105,-.043,.99],
  [.109,-.037,.91],[.108,-.024,.88],[.101,-.013,.96],[.087,-.002,1.07],
  [.074,.003,1.14],[.038,.007,1.05]
];
const profile=[...side,...side.slice().reverse().map(([z,y,t])=>[-z,y,t])];
function section(x,height,edge,tone,r){
  // taper into the mortar bed at the ends of each short length
  const bruise=.0035*r(),polish=.0022*r();
  let arc=0,last=null;
  return profile.map(([z,y,shade])=>{
    const point=[x,height+y-edge*(y+.051)*.155+polish,
      z*(1.-.075*edge)-(z>0?1:-1)*bruise*(.36+.64*r())];
    if(last)arc+=hypot(point[1]-last[1],point[2]-last[2]);
    last=point;
    return {point,arc,ao:shade*tone*(.89+.15*r())};
  });
}
export function coping(m,w,h,n){
  if(m.far){
    m.paint('stone').box(0,h-.104,0,w,.115,.21);
    m.paint('mould',.86).box(0,h-.067,0,w,.026,.229);
    return;
  }
  m.paint('shade',.64).box(0,h-.114,0,w,.098,.169);
  const r=rand(1387+n);
  for(let i=0;i<n;i+=2){
    const a=w*(i/n-.5)+.002,b=w*(Math.min(i+2,n)/n-.5)-.002;
    const sc=.781+.254*r(),u=r(),v=r(),e=Math.min(.009,(b-a)*.1);
    const rows=[section(a,h,1,.53,r),section(a+e,h,0,.95,r),
      section(b-e,h,0,.93,r),section(b,h,1,.55,r)];
    m.paint('coping',sc);
    for(let j=1;j<rows.length;j++)for(let k=1;k<profile.length;k++){
      const l=rows[j-1],q=rows[j],face=[l[k-1],q[k-1],q[k],l[k]];
      m.face(...face.map(a=>a.point),face.map(k=>[u+k.point[0],v+k.arc]),null,face.map(a=>a.ao));
    }
  }
}

// Pier with a socketed, pierced quatrefoil crest. Repeat ornament on
// both sides since the gallery can be examined from the floor below.
export function crest(m,x,h){
  const y=h+.238;
  m.paint('shade').tube(foil(x,y,0,.118,4,m.far?16:32,.315),.035,m.far?5:7);
  if(m.far)return;
  m.paint('stone').box(x,h+.028,0,.209,.044,.248,.008);
  m.paint('mould').box(x,h+.116,0,.193,.037,.208,.009);
  m.paint('stone').lathe(x,h+.117,0,[[0,.098],[.036,.069],[.06,.045],[.068,.048]],8,true,PI/8);
  for(const face of [0,PI])m.at(x,0,0,face,()=>{
    m.paint('coping').tube(foil(0,y,.024,.117,4,32,.304),.019,6);
    m.paint('mould',.77).tube(foil(0,y,.032,.092,4,32,.351),.008,5);
    for(const s of [-1,1]){
      leaf(m,s*.069,h+.139,.025,.053,.072,.032,s*.021);
      leaf(m,s*.057,h-.127,.106,.046,.147,.022,-s*.027);
    }
    // Recessed lancet on the newel shaft.
    const foot=.13;
    const spine=[[-.053,foot+.031,.113],[-.053,h-.235,.113],[-.044,h-.191,.113],
      [0,h-.136,.113],[.044,h-.191,.113],[.053,h-.235,.113],[.053,foot+.031,.113]];
    m.paint('shade').tube(spine,.015,6);
    m.paint('mould').tube(spine.map(([x,y,z])=>[x,y,z+.013]),.009,5);
    m.paint('coping').ball(0,h-.178,.118,.015,.018,.016,6,4);
  });
  m.paint('mould').box(x,.099,0,.194,.054,.257,.008);
}
