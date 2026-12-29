import {order} from '../world/orders.js';
import {PI,TAU,add,mul,unit,sub,cos,sin,hypot,span,circle,mix,rand,min,max} from '../engine/mason.js';

// Pointed arch. Each half starts vertical at the impost and ends at the
// shared crown. Changing phi adjusts the radius of the two centres.
export function spring(t,phi=1.203){
  return [(cos(phi*t)-cos(phi))/(1-cos(phi)),sin(phi*t)/sin(phi)];
}
export function pointed(x,y,z,w,h,n,phi=1.203){
  return span(-1,1,n*2).map(t=>{
    const [i,j]=spring(1-Math.abs(t),phi);
    return [x+Math.sign(t)*i*w*.5,y+h*j,z];
  });
}
export function foil(x,y,z,r,lobes,n=40,k=.22){
  return span(0,TAU,n).map(a=>{
    const size=(1-k+k*Math.sqrt(.5+.5*cos(lobes*a)))*r;
    return [x+size*sin(a),y+size*cos(a),z];
  });
}
// Carved acanthus leaf. Ridge and scalloped lobes follow a curved spine.
export function leaf(m,x,y,z,w,h,depth,tilt=0){
  const n=m.far?4:9;
  function sample(u,v){
    const spread=(.075+.46*sin(PI*v)**.71)*w*(1+.19*cos(6.61*PI*v+.8));
    const lip=v**2.4;
    const keel=1-Math.abs(u);
    return [x+u*spread+tilt*v*v,y+h*(v-.059*lip*lip-.011*absLobe(u,v)),
      z+depth*(.82*lip+.43*keel*sin(PI*v)+.107*cos(PI*2*u)*v+.124*sin(PI*v*6)*u*u)];
  }
  function absLobe(u,v){return Math.abs(u)*sin(PI*v*6.61)*sin(PI*v);}
  const rows=span(0,1,n).map(v=>[-1,-.54,0,.54,1].map(u=>sample(u,v)));
  for(let j=0;j<n;j++)for(let i=0;i<4;i++){
    const p=rows[j],q=rows[j+1];
    m.face(p[i],p[i+1],q[i+1],q[i],null,null,[.55+.4*j/n,.56+.41*j/n,.72+.28*j/n,.72+.28*j/n]);
  }
}
// Rib spanning the arch, with paired rolls and a recessed fillet.
export function rib(m,path,r,mat='mould',subtle='shade',fine=true){
  const n=m.far?5:9;
  m.paint(mat).tube(path,r,n);
  if(m.far||!fine)return;
  for(const s of [-1,1]){
    m.paint(subtle).tube(path.map(p=>add(p,[0,0,s*r*.81])),r*.52,6);
    m.paint(mat,1.05).tube(path.map(p=>add(p,[0,-r*.34,s*r*1.16])),r*.37,7);
  }
}
// Carved drops over the freestanding arches. Keep the contact ring in
// the distant version so both sides of an open cusp read as one piece.
function pendant(m,x,y,r){
  const n=m.far?6:10;
  m.paint('shade',.871).lathe(x,y,0,(m.far?
    [[-2.27,.09],[-1.67,.51],[-1.37,.49],[-.71,.882],[-.33,.83],[.174,.92]]:
    [[-2.27,.07],[-1.948,.299],[-1.809,.309],[-1.693,.537],[-1.463,.493],
      [-1.358,.452],[-1.203,.432],[-.939,.744],[-.641,.906],[-.442,.868],
      [-.328,.755],[-.194,.984],[.157,.893]]).map(([a,b])=>[a*r,b*r]),n);
  if(m.far)return;
  m.paint('mould',1.05).lathe(x,y,0,[[-1.36*r,.48*r],[-1.256*r,.583*r],[-1.14*r,.52*r]],n);
  for(let j=0;j<6;j++)m.at(x,y,0,j*PI/3,()=>{
    m.paint('mould',j%2?.979:.916);
    leaf(m,0,-1.138*r,.539*r,.774*r,.813*r,.53*r);
    m.paint('shade',.88).ball(0,-.474*r,.901*r,.198*r,.181*r,.136*r,5,4);
  });
}

export function archMesh(m,w,h,r,style){
  const timber=['oak','timber'].includes(style);
  const mat=timber?'oak':style==='crypt'?'stone':'mould';
  const shade=timber?'heart':'shade';
  const p=pointed(0,0,0,w,h,m.far?7:18);
  rib(m,p,r,mat,shade);
  if(!m.far){
    const path=pointed(0,r*.12,0,w+r*1.22,h+r*.95,16);
    m.paint(shade,.84).tube(path,.86*r,7);
    m.paint(mat,.86).tube(pointed(0,.22*r,0,w+r*1.91,h+r*1.86,14),.56*r,7);
    // Projecting key and paired collars divide the courses.
    const count=w>5?15:9;
    for(let i=0;i<count;i++){
      const t=(i+.5)/count;
      const k=Math.round(t*(p.length-1)), [x,y]=p[k];
      const a= Math.atan2(p[k+1][1]-p[k-1][1],p[k+1][0]-p[k-1][0]);
      m.at(x,y,0,0,()=>{
        if(i===(count>>1)){
          m.paint(mat).box(0,-r*1.35,0,r*1.92,3.48*r,3.28*r,.04);
          m.paint(timber?'brass':'mould').ball(0,-1.23*r,0,r*.73,r*.86,r*.73,9,5);
        }else m.paint(shade,.79).box(0,-r*.91,0,.024,2*r,2.37*r);
      },0,a);
    }
  }
  const crown=(style==='arch'&&w>5.5&&h>2.2)||style==='open';
  if(crown&&r>.129){
    if(m.far)m.paint('stone').box(0,h-1.35*r,0,1.891*r,2.91*r,3.11*r);
    pendant(m,0,h-1.038*r,r*1.129);
    if(!m.far)for(const sign of [-1,1]){
      m.paint('shade',.789).tube(foil(0,h+.18*r,1.641*r*sign,.913*r,4,24,.41),r*.134,6);
      m.paint('mould',1.127).ball(0,h+.18*r,1.652*r*sign,.397*r,.437*r,.238*r,8,5);
    }
  }
  if(style==='open'){
    // Closed spandrel and fitted traceries. The soffit begins on the
    // abacus and branches towards each oculus, never ending in mid-air.
    const top=h+.223;
    for(let j=0;j<p.length-1;j++){
      const [x,y]=p[j],[a,b]=p[j+1];
      for(const z of [-.092,.092])m.paint('course',.62).face(
        [x,y,z],[a,b,z],[a,top,z],[x,top,z],[[x,y],[a,b],[a,top],[x,top]]);
    }
    const a=min(w*.103,h*.174),b=.462*h;
    for(const s of [-1,1]){
      const x=s*w*.334;
      m.paint('shade').tube(circle(x,b,0,a,m.far?15:32),.081,7);
      m.paint('mould').tube(foil(x,b,0,a*.821,4,m.far?16:32,.344),.046,m.far?5:7);
      const path=span(0,1,m.far?8:18).map(t=>{
        const v=sin(t*1.331)/sin(1.331);
        const u=(1.-cos(1.331*t))/(1.-cos(1.331));
        return [s*w*(.5-.269*u),h*(.247*v-.114*u**4),0];
      });
      m.paint('mould').tube(path,.082,m.far?5:8);
      pendant(m,s*w*.231,h*.167,.111);
      if(!m.far){
        for(const sign of [-1,1]){
          m.paint('mould',.856).tube(circle(x,b,.044*sign,a*1.09,26),.024,5);
          m.paint('shade',.9).tube(path.map(([x,y])=>[x,y-.02,.069*sign]),.034,5);
        }
        // Twin rolled cusps from the outer ring to the pendent bud.
        const curve=span(0,1,12).map(t=>[
          s*w*(.233+.037*t-.023*sin(PI*t)),h*(.148+.218*t),0]);
        m.paint('mould',.811).tube(curve,.041,6);
      }
    }
    rib(m,pointed(0,h*.142,0,w*.462,h*.77,m.far?7:13),.079,'mould','shade',!m.far);
  }
}
export function piers(m,r,h,style){
  const nave=style==='nave', timber=style==='timber', wood=timber||style==='library';
  const main=wood?'wood':'stone', light=wood?'oak':'mould', deep=wood?'heart':'shade';
  const {capital:capH,foot:footH,members,radius,shaftSides,drumSides,memberSides,collars}=order(r,h,style);
  const n=m.far?shaftSides:drumSides;
  const shaft0=footH-.08, shaft1=h-capH+.02;
  const band=(base,profile,mat=main,sides=n,scale=1)=>{
    m.paint(mat).lathe(0,base,0,profile.map(([y,k,c])=>[y,k*r*scale,c]),sides,true,PI/sides);
  };
  const base=(y,full,bottom)=>{
    const profile=bottom?
      [[0,.99,.41],[.09,.99,.77],[.12,.96,1],[.2,.94,1],[.23,.86,.52],[.29,.91,.82],
      [.34,.96,1],[.4,.96,1],[.45,.86,.77],[.49,.83,.53],[.55,.85,.83],[.62,.84,.82],[.69,.76,.56],[.76,.78,.82],[1,.74,.86]]:
      [[0,.74,.56],[.075,.79,.65],[.102,.87,1],[.17,.87,1],[.206,.73,.59],[.27,.76,.55],
      [.51,.82,.74],[.69,.88,.84],[.77,.87,.71],[.82,1,.61],[.88,1,.96],[.96,.96,1],[1,1,.71]];
    const low=bottom?[[0,.96,.54],[.42,.96],[.69,.8],[1,.72]]:[[0,.71,.64],[.22,.83],[.8,1],[1,1]];
    band(y,(m.far?low:profile).map(([v,a,c])=>[v*full,a,c]),main,8);
  };
  base(0,footH,true);
  base(h-capH,capH,false);
  for(const y of collars){
    band(y,[[0,.77,.61],[.069,.92],[.129,.94],[.16,.88,.55],[.196,.9],[.214,.76]],light,n);
  }
  if(nave&&!m.far)for(const seam of [3.26,5.72]){
    band(seam-.368,[[0,.816,.46],[.073,.857,.8],[.089,.862,.97],[.135,.754,.53],[.333,.858,.91],[.372,.924,.5]],main,16);
    for(let j=0;j<8;j++){
      m.at(0,seam-.241,0,j*PI/4,()=>{
        m.paint(light,.98);
        leaf(m,0,0,r*.779,r*.474,.328,r*.238);
        m.paint(deep).tube([[0,.02,r*.825],[0,.158,r*.91],[0,.228,r*1.032]],.016,5);
      });
    }
  }
  // Each segment is a dressed drum with its own recessed horizontal joint.
  if(!m.far){
    const layers=Math.ceil((shaft1-shaft0)/(nave?.96:.82));
    const dice=rand(131+Math.floor(h*56));
    const sub=(shaft1-shaft0)/layers;
    for(let k=0;k<layers;k++){
      m.paint(main,.84+dice()*.18).lathe(0,shaft0+k*sub,0,[[0,r*(radius-.018),.42],
        [.012,r*radius,.96],[sub-.012,r*radius,.86],[sub,r*(radius-.018),.47]],n,false,PI/n);
    }
  }else band(shaft0,[[0,radius,.87],[shaft1-shaft0,radius,.91]],main,n);
  for(const [i,member] of members.entries()){
    const {a,x,z,ratio:rad}=member;
    const profile=m.far?[[footH*.29,r*rad],[shaft1+capH*.62,r*rad]]:[
      [footH*.29,r*rad*1.34,.71],[footH*.43,r*rad*1.39,.8],[footH*.49,r*rad*1.08,.71],
      [footH*.58,r*rad*1.21],[footH*.63,r*rad*1.3],[footH*.69,r*rad*1.15],
      [shaft0,r*rad,.78],[shaft1,r*rad,.82],[shaft1+capH*.15,r*rad*1.32],[shaft1+capH*.24,r*rad*1.12,.63],
      [shaft1+capH*.58,r*rad*1.59,.76],[h-.08,r*rad*1.36,.82]];
    m.paint(light,i%2?.89:1).lathe(x,0,z,profile,memberSides,true);
    if(!m.far){
      const initial=shaft1+capH*.16;
      m.at(0,0,0,a,()=>{
        m.paint(light);
        leaf(m,0,initial,r*.78,r*.49,.67*capH,.32*r);
        m.paint(wood?'brass':'mould',.84);
        m.tube([[0,initial,r*.82],[0,initial+.39*capH,r*.94],[0,initial+.59*capH,r*1.068]],.024,6);
        const ya=initial+.55*capH;
        for(const s of [-1,1]){
          const spiral=span(0,1,13).map(t=>[s*r*(.23-.127*(1-t*.83)*cos(t*7.26)),
            ya+r*.13*(1-.83*t)*sin(t*7.26),.93*r+.07*r*t]);
          m.tube(spiral,spiral.map((_,i)=>r*(.034-.022*i/13)),5);
        }
      });
      if(nave){
        for(let j=1;j<=14;j++){
          const y=shaft0+(shaft1-shaft0)*j/15;
          m.paint(deep).lathe(x,y,z,[[0,r*rad+.001,.63],[.014,r*rad+.001,.62]],9,false);
        }
      }
    }
  }
}
