// The rose, lobes and lancets are openwork. Black stone spandrels close
// just the four corners of the square bay. The glazing has a separate pass
// so the view through a pane is continuous, even between playable rooms.
import {PI,TAU,span,cos,sin,hypot,abs,add,min,max,mix,unit,circle} from '../engine/mason.js';
import {divisions,lights} from '../world/reveals.js';
import {pointed,spring,foil} from './tracery.js';

function rondel(m,x,y,z,r,n=5,small=false){
  const far=m.far;
  const w=r*(small?.085:.064);
  m.paint('shade').tube(circle(x,y,z,r,far?14:32),w*1.31,far?5:8);
  if(far&&small)return;
  m.paint('mould',.86).tube(foil(x,y,z,r*.91,n,far?20:40,.32),w,far?4:6);
  if(!far&&!small){
    m.paint('iron').tube(circle(x,y,z,r*.18,16),w*.68,5);
    for(let i=0;i<n;i++){
      const a=TAU*i/n;
      m.tube([[x+r*.14*sin(a),y+r*.14*cos(a),z],[x+r*.576*sin(a),y+r*.576*cos(a),z]],w*.37,4);
    }
  }
}
function glazier(m,x,y,z,r,n=24,tint=1){
  m.paint('pane',tint);
  for(let k=0;k<n;k++){
    const u=k*TAU/n,v=u+TAU/n;
    const pt=a=>[x+cos(a)*r,y+sin(a)*r,z];
    const color=a=>[.5+.43*cos(a),.5+.43*sin(a)];
    m.face([x,y,z],pt(u),pt(v),null,[[.5,.5],color(u),color(v)]);
  }
}
function petal(m,r){
  const rows=span(0,PI,19),z=.04;
  const p=rows.map(t=>[r*.138*sin(t)*(.71+.31*t/PI),r*(.115+.593*t/PI),z]);
  const left=p.map(([x,y,z])=>[-x,y,z]);
  m.paint('pane');
  for(let k=0;k<rows.length-1;k++){
    const uv=([x,y])=>[.5+x/(r*.25),y/(r*.55)];
    const points=[left[k],p[k],p[k+1],left[k+1]];
    if(!k){points.shift();m.face(...points,null,points.map(uv));}
    else if(k===rows.length-2){points.pop();m.face(...points,null,points.map(uv));}
    else m.face(...points,points.map(uv));
  }
}
function roseStone(m,r,d,through){
  const n=m.far?32:80;
  const A=span(0,TAU,n);
  // Cut a circular aperture out of the ashlar and line the reveal.
  const edge=(a,z,s)=>[s*cos(a),s*sin(a),z];
  const outside=(a,z)=>edge(a,z,r/max(abs(cos(a)),abs(sin(a))));
  for(let i=0;i<n;i++){
    const a=A[i],b=A[i+1];
    for(const side of [-1,1]){
      const z=side*d*.5;
      const pts=[edge(a,z,r*.971),outside(a,z),outside(b,z),edge(b,z,r*.971)];
      if(side<0)pts.reverse();
      m.paint('course').face(...pts,pts.map(([x,y])=>[x,y]));
    }
    m.paint('shade').face(edge(a,d*.5,r*.971),edge(b,d*.5,r*.971),edge(b,-d*.5,r*.971),edge(a,-d*.5,r*.971));
  }
  for(const [rr,width,z,t] of [[1.025,.046,.24,'mould'],[.968,.056,.145,'shade'],[.913,.018,.095,'stone'],
    [.695,.023,.096,'shade'],[.167,.029,.076,'shade']]){
    m.paint(t).tube(circle(0,0,z,r*rr,n),r*width,m.far?5:9);
  }

  // Stone mullions and intermediate rosettes interlock all the way round.
  for(let j=0;j<16;j++){
    m.at(0,0,0,0,()=>{
      const pts=span(0,PI,m.far?8:18).map(t=>[r*.138*sin(t)*(.71+.31*t/PI),r*(.115+.593*t/PI),.093]);
      m.paint('shade').tube(pts,r*.018,m.far?5:7);
      m.tube(pts.map(([x,y,z])=>[-x,y,z]),r*.018,m.far?5:7);
      if(!m.far){
        m.paint('iron').tube([[0,.165*r,.07],[0,.687*r,.07]],.016,5);
        m.paint('stone').tube([[0,.687*r,.092],[0,.9*r,.092]],.045,5);
        m.tube(foil(0,r*.763,.095,r*.073,4,22),r*.008,5);
      }
    },0,j*TAU/16);
    m.at(0,0,0,0,()=>{
      rondel(m,0,.798*r,.078,.139*r,5);
      m.paint('stone').tube([[0,r*.175,.064],[0,r*.675,.08]],r*.015,m.far?4:7);
      if(!m.far)m.paint('iron').tube(circle(0,.792*r,.163,.132*r,21),.016,5);
    },0,(j+.5)*TAU/16);
  }
  if(through){
    // The back of the belfry window is visible from the bell stair.
    // Return the lead around each petal on that face as well.
    for(const [k,w] of [[.17,.023],[.689,.025],[.962,.036]]){
      m.paint('shade').tube(circle(0,0,-.102,k*r,n),w*r,m.far?5:8);
    }
    for(let j=0;j<16;j++){
      m.at(0,0,0,0,()=>{
        const left=span(.217,PI,m.far?7:14).map(t=>[
          r*.138*sin(t)*(.71+.31*t/PI),r*(.115+.593*t/PI),-.088]);
        m.paint('shade').tube(left,r*.017,m.far?4:7);
        m.tube(left.map(([x,y,z])=>[-x,y,z]),r*.017,m.far?4:7);
        m.paint('iron').tube([[0,.174*r,-.088],[0,.685*r,-.088]],.014,5);
      },0,j*TAU/16);
      if(!m.far)m.at(0,0,0,0,()=>{
        m.paint('basalt').tube(foil(0,.798*r,-.092,.12*r,5,30),.028,6);
      },0,(j+.5)*TAU/16);
    }
    m.paint('stone').tube(foil(0,0,-.097,.125*r,8,m.far?26:56),.032,6);
  }
  rondel(m,0,0,.19,r*.151,8);
  if(!m.far)m.paint('mould').tube(foil(0,0,.16,r*.23,16,96,.252),.046,7);
}
function lenses(m,r) {
  glazier(m,0,0,.045,r*.165,36);
  for(let j=0;j<16;j++){
    m.at(0,0,0,0,()=>petal(m,r),0,j*TAU/16);
    m.at(0,0,0,0,()=>glazier(m,0,.798*r,.043,.138*r,24),0,(j+.5)*TAU/16);
  }
}
function roseGlass(m,r,through){
  // Cobalt quarries bridge the cusps left between the sixteen lenses.
  // The belfry has playable space on both sides of its leaded window.
  glazier(m,0,0,0,r*.979,64,[.041,.048,.073]);
  lenses(m,r);
  if(through)m.at(0,0,0,PI,()=>lenses(m,r));
}
function fan(m,w,h,rise,mat,cols,base=0){
  const n=12;
  const half=w*.5;
  const rows=span(0,n,n).map(i=>spring(i/n));
  m.paint(mat);
  const uv=([x,y])=>[x*cols/w+cols*.5,(y-base)*cols/(w*1.28)];
  if(h>base+.001)m.face([-half,base,0],[half,base,0],[half,h,0],[-half,h,0],[[0,0],[cols,0],[cols,(h-base)*cols/(w*1.28)],[0,(h-base)*cols/(w*1.28)]]);
  if(rise<.01)return;
  for(let j=0;j<n;j++){
    const [u,v]=rows[j],[a,b]=rows[j+1];
    const p=[[-half*u,h+rise*v,0],[half*u,h+rise*v,0],[half*a,h+rise*b,0],[-half*a,h+rise*b,0]];
    if(j===n-1){p.pop();m.face(...p,null,p.map(uv));}
    else m.face(...p,p.map(uv));
  }
}
function mullions(m,w,h,rise,d,cols,base=0){
  const {step,spring,rad}=divisions(w,h,cols);
  const head=min(rise*.92,step*.87);
  const n=m.far?5:8;
  for(let i=0;i<cols;i++){
    const x=-w*.5+(i+.5)*step;
    m.paint('shade');
    if(i){
      m.lathe(x-step*.5,base,.021,[[0,rad*1.42],[.177,rad*1.37],[.228,rad],
        [spring-base-.115,rad],[spring-base-.074,rad*1.3],[spring-base,rad*1.31]],8);
      if(!m.far&&cols>=3)m.paint('mould',.69).lathe(x-step*.5,base,.101,
        [[0,.076],[.189,.076],[.252,.045],[spring-base-.131,.045],
        [spring-base-.103,.064],[spring-base,.073]],7);
      m.paint('shade');
    }
    m.tube(pointed(x,spring,.04,step,head,m.far?5:11),rad,n);
    if(!m.far){
      m.paint('iron').tube(pointed(x,spring-.03,.06,step-rad*2.35,head*.91,12),.016,5);
      m.tube([[x,base,.038],[x,spring+head,.038]],.016,5);
      for(const s of [-1,1]){
        m.tube([[x+s*step*.403,base,.038],[x+s*step*.403,spring+head*.47,.038]],.019,5);
      }
      if(spring-base>1.32)rondel(m,x,spring+head*.08,.055,step*.272,4,true);
    }
  }
  const count=max(1,Math.round((h-base)/.91));
  for(let i=1;i<=count;i++){
    m.paint('iron').box(0,base+(spring-base)*i/count,.05,w,.034,.041);
  }
  if(cols>=3){
    rondel(m,0,h+rise*.49,.048,w*.157,5);
    for(const s of [-1,1])rondel(m,w*s*.281,h+rise*.222,.048,w*.088,4,true);
  }else if(cols===2)rondel(m,0,h+rise*.51,.043,w*.159,5);
}
function grille(m,w,h,rise){
  const rows=max(3,Math.round(w/.171));
  for(let i=1;i<rows;i++){
    const x=w*(i/rows-.5);
    const height=h+rise*Math.sqrt(1-Math.pow(abs(x*2/w),1.44));
    m.paint('iron').lathe(x,0,0,[[0,.024],[height,.024]],6);
    if(!m.far)m.paint('brass',.5).lathe(x,h*.6,0,[[0,.036],[.09,.044],[.14,.029]],6);
  }
  for(const f of [.12,.6,.91])m.paint('iron').box(0,f*h,0,w,.046,.088,.008);
}
export function window(yard,cut){
  const {x,y,z,w,h,rise,d,rot,type,room}=cut;
  const p={x,y,z,rot,room};
  if(type==='rose'){
    p.y+=h*.5;
    const id='rose/'+w+'/'+d;
    yard.put(yard.design(id,m=>roseStone(m,w*.5,d,room==='court')),p,{near:w>6?26:17});
    yard.put(yard.design(id+' stained',m=>roseGlass(m,w*.5,room==='court'),false),p,{shadow:false});
    return;
  }
  if(type==='grille'){
    const id='grille:'+w+':'+h+':'+rise+(cut.lightwell?':sky':'');
    yard.put(yard.design(id,m=>{
      grille(m,w,h,rise);
      if(!cut.lightwell)return;
      // A deep return on every side. From the tunnel the far sky is
      // visible only between the inner and outer courses of iron.
      const depth=1.73;
      m.paint('daylight').box(0,.216,depth,w,.936+rise,.044);
      m.paint('shade').box(0,-.037,depth*.5,w,.065,depth);
      m.paint('shade').box(0,h+rise+.012,depth*.5,w,.048,depth);
      for(const s of [-1,1]){
        m.paint('damp').box(s*(w/2+.037),0,depth*.5,.08,h+rise,depth);
      }
      for(let i=-4;i<=4;i++){
        const x=w*i/9;
        m.paint('iron',.631).box(x,0,depth-.135,.037,h+rise,.037);
      }
      for(const v of [.201,.635,1.023,1.34])m.paint('iron').box(0,v,depth-.162,w,.035,.049);
      m.paint('mould').box(0,-.057,.816,w,.297,1.12,.031);
    }),p);
    return;
  }
  if(!['door','glass','entry','iron'].includes(type))return;
  const large=type==='glass', base=large?0:h;
  const clear=room!=='nave'&&room!=='apse'&&large;
  const cols=large?lights(w):max(1,Math.round(w/.65));
  const id=['window',type,w,h,rise,d,clear].join(':');
  const q={...p,y:y+base};
  if(large)yard.put(yard.design(id+' tracery',m=>mullions(m,w,h,rise,d,cols)),p,{near:16});
  else if(rise>.07)yard.put(yard.design(id+' shield',m=>grille(m,w,.026,rise)),q,{near:6});
  if(large||type==='entry'){
    const mat=clear?'glaze':type==='entry'?'pane':room==='nave'&&w>2?'window':'pane';
    yard.put(yard.design(id+' vitreous',m=>fan(m,w,h,rise,mat,cols,base),false),p,
      {shadow:false,transparent:true});
  }
}
