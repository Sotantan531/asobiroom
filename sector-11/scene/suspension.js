import {PI,TAU,cos,sin,span,min} from '../engine/mason.js';
import {orient} from '../engine/yard.js';
import {Matrix4} from '../engine/three.js';
import {fitting} from '../world/anchors.js';

function links(m,height,thick=1){
  const count=Math.ceil(height/(.103*thick)),gap=height/count;
  m.paint('iron',.82);
  if(m.far){
    m.tube([[0,0,0],[0,height,0]],.021*thick,5,true);
    return;
  }
  const path=span(0,TAU,10).map(t=>[cos(t)*gap*.303,sin(t)*gap*.641,0]);
  for(let j=0;j<count;j++){
    const t=(j+.5)*gap;
    const pts=path.map(([x,y])=>j%2?[0,t+y,x]:[x,t+y,0]);
    m.tube(pts,.102*gap,4);
  }
}

// The four outer chain ends meet the eyes cast into the large hoop at
// each quarter. The shorter cast stays, inside them, support the bowl.
// Heights here are local to the Blender fitting. The vertical run from
// the pivot to the ceiling is measured in world space for each vault.
const lift=3.114,seat=-1.226,eye=.986,shoulder=lift-.194,neck=.134;
function bridle(m){
  const dx=eye-neck,dy=shoulder-seat,length=Math.hypot(dx,dy);
  const n=m.far?8:16;
  m.paint('iron').lathe(0,lift,0,[[-.49,.022],[-.386,.064],[-.333,.061],
    [-.29,.123],[-.256,.118],[-.221,.143],[-.164,.143],[-.128,.089],
    [-.111,.107],[-.084,.107],[-.069,.041],[0,.028]],n);
  for(let j=0;j<4;j++)m.at(0,0,0,PI*.5*j,()=>{
    m.at(0,seat,eye,0,()=>links(m,length,1.23),-Math.atan2(dx,dy));
    if(!m.far){
      m.paint('brass',.71).ball(0,shoulder,.136,.044,.053,.038,9,6);
      m.paint('brass',.74).ball(0,seat,eye,.036,.029,.034,8,5);
    }
  });
  m.paint('iron',.71).lathe(0,0,0,[[-.029,.018],[lift-.424,.018]],m.far?5:8);
  if(!m.far){
    for(const y of [0,lift-.532])m.paint('brass').lathe(0,y,0,[
      [-.033,.021],[-.008,.038],[.009,.041],[.053,.028],[.088,.031],[.093,.016]],10);
    m.paint('brass').lathe(0,lift,0,[[-.297,.116],[-.284,.132],[-.269,.13],[-.255,.115]],n);
  }
}

export function suspension(yard,props){
  const arms=[];
  const lower=new Matrix4().makeTranslation(0,-lift,0);
  for(const h of props.hanging){
    const p=h.p;
    if(p.id==='bell')continue;
    const chandelier=p.id==='chandelier';
    const height=(fitting(p)??((p.chain??2.64)+.342)*1000)*.001;
    // The refectory chandeliers meet the beams almost directly.
    const long=chandelier&&height>lift*p.scale+.14;
    const drop=long?lift*p.scale:0;
    let cage;
    if(long)cage=yard.put(yard.design('bridle',bridle),{...p,id:'bridle'},{near:10,dynamic:true});
    if(height>.069){
      const id='chain/'+p.id+'/'+height.toFixed(3)+'/'+drop.toFixed(3);
      yard.put(yard.design(id,m=>m.at(0,drop,0,0,()=>links(m,height-drop,chandelier?1.09:.78))),
        {...p,scale:1},{near:chandelier?8:5});
    }
    // A longer pendulum has a smaller angular amplitude for the same
    // impulse. Use a fixed pivot so the load never slides off the chain.
    const amplitude=long?.371:1;
    const rate=long?Math.sqrt(9.81/(drop+p.scale*1.32)):1.441;
    arms.push({h,p,cage,drop,amplitude,rate});
  }
  return (time,fx)=>{
    const force=.011+.049*min(1,fx.swing||0);
    for(const {h,p,cage,drop,amplitude,rate} of arms){
      const angle=force*amplitude*sin(time*rate+p.z);
      orient(h.matrix,p.x,p.y+drop,p.z,p.rot,p.scale,angle*.476,angle);
      if(cage){
        h.matrix.multiply(lower);
        cage.matrix.copy(h.matrix);
      }
    }
  };
}
