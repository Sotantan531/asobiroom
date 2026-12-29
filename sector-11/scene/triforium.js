import {PI,span,sin,cos} from '../engine/mason.js';
import {pointed,foil,leaf} from './tracery.js';
import {setbacks} from '../world/moon.js';

// Viewed from the aisle, three vaulted stone brackets transfer this
// narrower gallery to the side wall. Transverse masonry still ties each
// landing into the paired great piers. Local +X faces the centre aisle.
const wall=-10.74;
function consoles(m){
  const L=setbacks.length, bay=L-2*setbacks.end, lip=setbacks.lip-wall;
  const n=m.far?6:14;
  for(const [y,h,out,mat] of [[5.428,.095,.052,'mould'],[5.514,.041,.021,'shade'],
    [5.541,.188,0,'stone'],[5.713,.091,.06,'mould'],[5.793,.046,.034,'shade']]){
    m.paint(mat).box(lip-.124,y,0,.248+out*2,h,bay+.019,.014);
  }
  for(const z of [-1.74,0,1.74]){
    const chord=span(0,1,n).map(t=>[
      .053+(lip-.188)*(1-cos(t*PI*.5)),4.282+1.161*sin(t*PI*.5),z]);
    m.paint('shade').tube(chord,.156,m.far?5:10,true);
    m.paint('stone').box(.027,4.287,z,.302,1.485,.508,.037);
    for(const s of [-1,1]){
      m.paint('mould').tube(chord.map(([x,y,a])=>[x,y-.01,a+.121*s]),.066,m.far?5:8,true);
      if(!m.far)m.paint('stone').tube(chord.map(([x,y,a])=>[x,y+.056,a+.169*s]),.047,6,true);
    }
    m.paint('mould').lathe(.06,4.075,z,[[0,.041],[.121,.164],[.168,.203],[.231,.294],[.295,.3]],m.far?7:12);
    m.paint('shade',.74).box(.014,4.34,z,.417,.082,.651,.021);
    if(!m.far)leaf(m,.242,4.59,z,.213,.338,.117);
  }
  // Nailhead frieze and a run of carved quatrefoils along the opening.
  if(!m.far)for(let k=-9;k<=9;k++){
    const z=k*bay/20;
    m.paint('mould',1.1).tube(foil(0,5.626,0,.089,4,24,.323)
      .map(([a,b])=>[lip+.011,b,z+a]),.016,5);
    m.paint(k%2?'shade':'brass',.83).ball(lip+.014,5.626,z,.02,.03,.03,6,4);
  }
  for(const s of [-1,1]){
    const at=s*(bay*.5+.008), width=3.97, mid=-8.885-wall;
    const path=pointed(mid,3.65,at,width,1.98,n);
    for(let j=0;j<path.length-1;j++){
      const a=path[j],b=path[j+1];
      const surface=[a,b,[b[0],5.785,at],[a[0],5.785,at]];
      if(s>0)surface.reverse();
      m.paint('course',.83).face(...surface,surface.map(([x,y])=>[x,y]));
      const under=[a,[a[0],a[1],s*L*.5],[b[0],b[1],s*L*.5],b];
      if(s<0)under.reverse();
      m.paint('vault',.91).face(...under,under.map(([x,y,z])=>[x+.36*y,z]));
    }
    m.paint('mould').tube(path,.107,m.far?5:9,true);
    m.paint('shade',.88).tube(pointed(mid,3.756,at,4.14,1.944,n),.078,m.far?5:7,true);
    m.paint('mould').box(mid,5.722,at,width,.122,.176,.023);
    for(const x of [mid-1.563,mid+1.563]){
      m.paint('shade').tube(foil(x,5.217,at,.343,4,m.far?16:32,.353),.057,6);
      m.paint('mould').ball(x,5.217,at,.087,.087,.082,7,5);
    }
  }
}
export function triforium(yard){
  const id=yard.design('west consoles',consoles);
  for(const k of setbacks.starts)yard.put(id,{room:'nave',x:wall,y:0,z:k+setbacks.length/2},{near:14});
}
