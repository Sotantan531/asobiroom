import {PI,span,rand,min,max,sin,cos,circle} from '../engine/mason.js';
import {pointed,foil,leaf} from './tracery.js';

const hides=['714531','82492d','56332a','88412e','784434','9a623e','524739','9c533d','534033','53483b',
  '4e3934','8b704b','745641','523c2b','693339','393638','864c36','4b5040','3e4144','883a36','4e2e2b'];
function book(m,x,y,z,w,h,d,tilt,tone,series,far) {
  const l=x-w*.5,r=x+w*.5,back=z-d;
  const u=series*2;
  const t=y+h;
  // Spines include their own convex shoulders, leather and raised bands.
  // The pages sit .7cm inside the closed boards and the spine projects.
  const faces=far?1:3;
  const radii=far?[0,0]:[-.007,.003,.003,-.007];
  m.paint('binding',tone);
  const start=m.count;
  for(let i=0;i<=faces;i++){
    const a=i/faces,b=(a-.5)*1.1;
    const nx=far?0:sin(b),nz=far?1:cos(b);
    m.vert(l+w*a,y,z+radii[i],nx,0,nz,u+a,0,.64);
    m.vert(l+w*a+tilt,t,z+radii[i],nx,0,nz,u+a,1,.78);
    const j=start+2*i;
    if(i){m.triangle(j-2,j,j+1);m.triangle(j-2,j+1,j-1);}
  }
  m.paint('leather',tone);
  m.face([l,y,back],[l,y,z-.006],[l+tilt,t,z-.006],[l+tilt,t,back]);
  m.face([r,y,z-.006],[r,y,back],[r+tilt,t,back],[r+tilt,t,z-.006]);
  m.paint('paper',.56).face([l+tilt,t,z-.006],[r+tilt,t,z-.006],[r+tilt,t,back],[l+tilt,t,back]);
  if(!far&&w>.073&&series%3===1){
    for(const k of [.149,.793]){
      const u0=y+h*k;
      const xx=x+tilt*k;
      m.paint('brass',.69).face([xx-w*.47,u0,z+.005],[xx+w*.47,u0,z+.005],
        [xx+w*.46,u0+.007,z+.005],[xx-w*.46,u0+.007,z+.005]);
    }
  }
}
function lectern(m,w,d,h,n,sides,seed){
  const dice=rand(seed);
  const bays=max(1,Math.round(w/1.47));
  const delta=w/bays, full=d/2;
  const low=.21, pitch=(h-.495)/n;
  const back=sides?0:-full+.042;
  const backWidth=sides?.081:.076;
  m.paint('heart',.59).box(0,.073,back,w,h-.138,backWidth);
  m.paint('wood').box(0,0,0,w+.06,.152,d+.039,.024);
  m.paint('oak').box(0,.138,0,w+.084,.082,d+.066,.016);
  m.paint('wood').box(0,h-.205,0,w+.034,.201,d+.059,.026);
  m.paint('oak').box(0,h-.132,0,w+.12,.049,d+.12,.009);
  m.paint('brass',.69).box(0,h-.078,0,w+.081,.012,d+.089);
  m.paint('wood').box(0,h-.066,0,w+.137,.064,d+.137,.011);
  for(let i=0;i<=bays;i++){
    const x=i*delta-w*.5;
    m.paint('wood').box(x,.117,0,.103,h-.209,d+.034,.016);
    m.paint('oak').box(x,.193,0,.147,.063,d+.071,.009);
  }
  for(let j=0;j<=n;j++){
    const t=low+j*pitch;
    m.paint('wood').box(0,t,0,w,.052,d,.007);
    m.paint('oak').box(0,t+.034,0,w,.018,d+.037,.004);
  }
  for(let s=0;s<(sides?2:1);s++)m.at(0,0,0,s*PI,()=>{
    const z=full+.019;
    for(let i=0;i<=bays;i++){
      const x=i*delta-w*.5;
      m.paint('oak').lathe(x,0,z,[[.246,.064],[.32,.076],[.36,.077],[.423,.052],
        [h-.517,.052],[h-.479,.067],[h-.42,.056],[h-.254,.105],[h-.197,.104]],m.far?5:9);
      if(!m.far){
        m.paint('brass',.78).lathe(x,h-.424,z,[[0,.064],[.027,.067]],7);
        m.paint('oak');leaf(m,x,h-.41,z+.05,.132,.21,.069);
      }
      if(i===bays)continue;
      const xx=x+delta*.5;
      m.paint('heart').tube(pointed(xx,h-.633,z,delta-.047,.428,m.far?4:10),.047,7);
      m.paint('oak').tube(pointed(xx,h-.671,z+.021,delta-.092,.415,m.far?4:10),.026,6);
      if(!m.far)for(const a of [-1,1]){
        const centre=xx+a*(delta*.5-.194);
        m.paint('wood').tube(circle(centre,h-.343,z,.087,12),.015,5);
        m.paint('brass',.75).tube(foil(centre,h-.343,z+.013,.075,4,16),.012,4);
      }
      for(let j=0;j<n;j++){
        const height=low+.052+j*pitch, free=pitch-.06;
        const width=delta-.139;
        const end=x+.068+width;
        let pos=x+.068, prevTilt=0;
        let set=hides[Math.floor(dice()*hides.length)];
        const code=Math.floor(dice()*731);
        const stack=1+Math.floor(dice()*8);
        let k=0;
        const air=dice()<.16?.21:0;
        while(pos+.046<end-air){
          const wide=min(end-pos,.043+dice()**.77*.068);
          const thick=.79*(sides?full-.041:d-.08)*(.84+dice()*.175);
          const a=dice(), lean=a>.926&&pos+.156<end-air?.039+dice()*.044:0;
          if(k++%stack===0)set=hides[Math.floor(dice()*hides.length)];
          const b=min(free-.013,free*(.745+.231*dice()));
          book(m,pos+wide*.5,height,z-.049-.054*dice(),wide-.003,b,thick,
            lean-.009*prevTilt,set,code+k%stack,m.far);
          prevTilt=lean?1:0;
          pos+=wide+lean;
        }
      }
    }
  });
}
// A forged guide, spacers and turned hooks engage the high end of the
// rolling ladder. The running surface is parallel to the bookcase.
function guide(m){
  const h=4.563;
  m.paint('iron').tube([[-.774,h,-.571],[.774,h,-.571]],.022,8,true);
  for(const s of [-1,1]){
    const u=.331*s;
    m.paint('oak').box(.692*s,h-.102,-.659,.117,.211,.072,.012);
    m.paint('brass',.65).tube([[.692*s,h,-.65],[.692*s,h,-.559]],.037,8,true);
    const bow=span(.154,PI*1.168,9).map(t=>[u,h+.052*sin(t),-.576+.055*cos(t)]);
    m.paint('iron').tube(bow,.017,6);
    if(!m.far){
      m.paint('brass',.86).ball(.693*s,h,-.555,.026,.026,.023,7,5);
      m.paint('brass',.964).tube([[u,4.401,-.452],[u,4.642,-.513]],.021,7);
    }
  }
}
export function* bookcases(yard,map){
  for(const p of map.props)if(p.id==='ladder'){
    yard.put(yard.design('traveller',guide),p,{near:6,limit:16});
  }
  let i=0;
  for(const p of map.stacks){
    const seed=21538+821*i++;
    const id=['case',p.w,p.h,p.double].join('/');
    yard.put(yard.design(id,m=>lectern(m,p.w,p.d,p.h,p.rows,p.double,seed)),p,{near:5.6});
    yield .5+.148*i/map.stacks.length;
  }
  const s=map.gates.find(q=>q.style==='books');
  const g=yard.put(yard.design('concealed panel',m=>lectern(m,s.w-.107,s.d,s.h,8,true,702)),
    s,{dynamic:true,near:8});
  return g;
}
