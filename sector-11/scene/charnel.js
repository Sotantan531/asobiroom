import {PI,TAU,cos,sin,span,rand,circle} from '../engine/mason.js';
import {pointed,foil,leaf} from './tracery.js';

// The ossuary grille leans outwards. The casing below the nave floor is
// terminated on a horizontal plane, clear of the flagstones overhead.
export function well(m){
  const angle=.304,c=cos(angle),d=sin(angle),width=1.114,depth=.827;
  const upper=.661;
  const foot=(x,z)=>[x,-.26-d*z,z*c];
  const top=(x,z)=>[x,upper,z*c];
  const ring=[[-width,depth],[width,depth],[width,-depth],[-width,-depth]];
  for(let j=0;j<4;j++){
    const a=ring[j],b=ring[(j+1)%4];
    m.paint('damp',.764).face(foot(...a),foot(...b),top(...b),top(...a));
    if(!m.far)for(const k of [0,1,2]){
      const x=a[0]+k*(b[0]-a[0])/3,z=a[1]+k*(b[1]-a[1])/3;
      m.paint('shade').tube([foot(x,z),top(x,z)],.019,4);
    }
  }
  m.at(0,-.26,0,0,()=>{
    m.paint('daylight').box(0,.128,0,2.01,.012,1.42);
    for(const s of [-1,1]){
      m.paint('shade').box(s*1.048,-.006,0,.152,.36,1.71,.017);
      m.paint('shade').box(0,-.006,s*.76,2.13,.36,.136,.019);
      m.paint('mould').box(s*1.086,-.061,0,.152,.145,1.79,.025);
      m.paint('mould').box(0,-.061,s*.823,2.3,.145,.143,.022);
      m.paint('basalt').box(0,-.083,s*.756,2.132,.091,.085,.013);
      m.paint('basalt').box(1.019*s,-.083,0,.093,.091,1.517,.013);
      if(!m.far){
        for(let k=-3;k<=3;k++)m.paint('stone',.714+.09*sin(k*19+s)).box(
          k*.341,-.074,s*.877,.336,.207,.128,.012);
        for(let k=-2;k<=2;k++)m.paint('stone',.74+.13*sin(k*37+s)).box(
          s*1.147,-.073,k*.324,.132,.221,.315,.013);
      }
    }
    for(let i=-4;i<=4;i++)m.paint('iron').box(i*.225,.026,0,.053,.065,1.48,.008);
    for(let i=-3;i<=3;i++){
      m.paint('iron').box(0,.057,i*.215,2.07,.059,.057,.008);
      for(let k=-4;k<=4;k+=2)m.paint('brass',.417).ball(k*.225,.027,i*.215,.031,.021,.031,5,4);
    }
  },angle);
  const dice=rand(144);
  for(let i=0;i<39;i++){
    const edge=i%2?1:-1,side=i%3===0;
    const x=side?1.046*edge:(dice()-.5)*2.18,z=side?(dice()-.5)*1.38:edge*.746;
    const h=dice()**2*.492+.09;
    const path=span(0,1,5).map(t=>[x+.032*sin(5*t+i),-.252-d*z-t*h,z*c+.021*sin(t*6)]);
    m.paint('moss',.544+dice()*.439).tube(path,[.017,.014,.011,.009,.007,.0019].map(r=>r*Math.min(1,h*6)),4);
    for(let k=0;k<5;k++){
      const [a,b,f]=path[k];
      const width=.022+dice()*.045,thick=.4*width;
      const yaw=(k%2?1:-1)*(1.31+dice());
      const tone=[.787+dice()*.568,.887+dice()*.416,.74];
      if(m.far&&k>1)continue;
      m.at(a,b-.063,f,yaw,()=>{
        m.paint('moss',tone);
        const t=[0,-width*.956,width],mid=[0,-width*.289,thick+.673*width];
        const l=[-width*.55,-width*.179,width*.441],r=[width*.55,-width*.179,width*.441],root=[0,.024,0];
        m.face(root,l,mid).face(l,t,mid).face(root,mid,r).face(mid,t,r);
      });
    }
  }
}

function mortuary(m){
  // The nave-facing and chapel-facing ends of a double-sided rack. Their
  // lips bear the loose skulls. The treatment repeats the hood over each bay.
  m.paint('basalt').box(0,.024,-.033,.953,2.839,.081,.013);
  for(const [y,h,w,d] of [[0,.089,1.072,.082],[.082,.122,1.04,.121],[.214,.06,.987,.091],
     [2.722,.061,.98,.103],[2.793,.091,1.03,.124],[2.87,.058,1.062,.149]]){
    m.paint('stone',.852).box(0,y,.021,w,h,d,.013);
  }
  const n=m.far?6:12;
  for(const s of [-1,1]){
    m.paint('shade').box(.432*s,.25,.038,.139,2.5,.125,.02);
    m.paint('mould').lathe(.394*s,.218,.096,[[0,.092],[.082,.084],[.12,.062],[.144,.049],
      [1.636,.045],[1.672,.067],[1.695,.056],[1.776,.083],[1.81,.088]],n);
    if(!m.far){
      m.paint('brass',.82).lathe(.394*s,.223,.099,[[.179,.057],[.21,.058],[.24,.054],
       [.256,.05],[1.619,.05],[1.66,.061],[1.679,.062]],9);
      m.paint('mould',.872);
      for(let k=0;k<5;k++){
        m.at(.394*s,1.896,.091,-PI*.728+k*1.146,()=>leaf(m,0,0,.047,.078,.123,.06,.014*s));
      }
    }
  }
  for(let j=0;j<3;j++){
    const w=.93-.129*j,z=.061+.016*j;
    m.paint(j===1?'mould':'stone',j===0?.719:.983).tube(pointed(0,2.004,z,w,.71-.098*j,n),j===1?.049:.026,n);
  }
  for(const [w,y,z] of [[.493,1.015,.081],[.535,.961,.057],[.404,.903,.071]]){
    m.paint('mould',.947).box(0,y,z,w,y>1?.031:.064,y>1?.321:.307,.016);
  }
  m.paint('stone').lathe(0,.348,.058,[[0,.034],[.179,.074],[.26,.063],[.379,.11],[.432,.108],[.56,.191]],n);
  m.paint('brass',.804).tube(foil(0,1.544,.033,.269,4,n*4,.316),.021,6);
  m.paint('mould').box(0,1.302,.043,.052,.509,.066,.01);
  m.box(0,1.602,.042,.311,.052,.068,.009);
  if(m.far)return;
  for(const p of [[0,1.79],[-.142,1.625],[.142,1.625],[0,1.322]]){
    m.paint('brass').ball(p[0],p[1],.074,.045,.039,.019,8,4);
  }
  m.paint('mould').tube(foil(0,2.218,.036,.187,6,36,.28),.022,6);
  m.paint('brass',.768).tube(circle(0,2.218,.039,.22,26),.013,5);
  for(let j=0;j<6;j++){
    m.at(0,2.218,.041,0,()=>leaf(m,0,0,.008,.079,.146,.022),0,j*TAU/6);
  }
  for(const s of [-1,1]){
    m.paint('stone').tube([[s*.226,.934,.093],[s*.197,.803,.113],[s*.27,.687,.087],
      [s*.274,.523,.092],[s*.156,.499,.078]],.036,7);
    m.paint('mould');
    for(let j=0;j<3;j++){
      m.at(s*(.274-.047*j),.406+.136*j,.055,0,()=>leaf(m,0,0,.008,.134,.258,.102,.041*s),0,-s*.47);
    }
  }
}

export function charnel(yard){
  const id=yard.design('mortuary',mortuary);
  for(const [z,rot] of [[11.702,0],[4.767,PI]]){
    yard.put(id,{room:'ossuary',x:.13,y:-4,z,rot},{near:6});
  }
}
