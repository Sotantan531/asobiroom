import {mix,cos,sin,hypot,PI,span,rand} from '../engine/mason.js';
import {base} from '../engine/yard.js';

// The slab planes belong to collision and visibility. A stone lip and a
// separate riser per step make the visible run, including at the helix.
function handrail(m,track,count,wood,spiral){
  const r=spiral?.059:.044;
  const stile=wood?'oak':'iron',bar=wood?'wood':'iron';
  const path=span(0,1,count*(spiral?3:1)).map(t=>track(t));
  for(let i=0;i<=count;i++){
    const [x,y,z]=track(i/count);
    const finial=i===0||i===count;
    if(finial){
      m.paint(stile).lathe(x,y-.04,z,[[0,.109],[.126,.103],[.144,.082],[.311,.084],
        [.346,.062],[.918,.063],[.967,.084],[1.014,.074],[1.07,.095],[1.102,.083]],8);
      m.paint('brass').ball(x,y+1.148,z,.071,.091,.071,9,6);
    }else if(spiral&&!m.far){
      m.paint(stile).lathe(x,y-.08,z,[[0,.052],[.226,.05],[.256,.063],[.324,.051],[.411,.026],
        [.68,.036],[.714,.054],[.759,.051],[.85,.037],[1.07,.044]],7);
    }else m.paint(stile).lathe(x,y-.08,z,[[0,.033],[1.06,.033]],6);
  }
  for(const dy of [.069,.938,1.007]){
    m.paint(dy===.938&&wood?'brass':bar).tube(path.map(([x,y,z])=>[x,y+dy,z]),dy===.938?r*.45:r,spiral?9:7,true);
  }
}
function stair(m,o){
  const {x1,z1,y1,x2,z2,y2,w,style,steps,rails}=o;
  const len=hypot(x2-x1,z2-z1),height=y2-y1;
  const h=height/steps, run=len/steps,wood=style==='wood';
  const rnd=rand(Math.round(len*731));
  const cloth=o.room==='altar',crypt=o.room==='ossuary';
  const side=wood?'wood':crypt?'damp':'stone',top=wood?'oak':crypt?'wet':'stair';
  for(let j=0;j<steps;j++){
    const t=j*h, z=run*(j+.5);
    m.paint(side,.76+rnd()*.12).box(0,t-.168,z,w,h+.129,run+.004,.009);
    m.paint(top,.87+rnd()*.16).box(0,t+h-.054,z-.015,w+.028,.053,run+.032,.009);
    m.paint(wood?'oak':'mould',.91).box(0,t+h-.046,z-run*.5-.038,w+.013,.028,.031,.007);
    if(crypt){
      // Light catches a broken, brighter arris along each wet tread.
      m.paint('stone',1.25).box(0,t+h-.004,z-run*.5+.045,w-.12,.006,.036);
      for(const s of [-1,1])m.paint('shade',.94).box(s*(w*.5-.096),t-.036,z,.189,h+.132,run+.004,.012);
    }
    if(cloth){
      const a=t+h+.008,b=z-run*.5-.055,c=z+run*.5-.055,f=1.175;
      const u=j*(h+run)/2.35,q=u+h/2.35,v=q+run/2.35;
      m.paint('runner');
      m.face([f,a-h,b],[-f,a-h,b],[-f,a,b],[f,a,b],[[1,u],[0,u],[0,q],[1,q]]);
      m.face([-f,a,c],[f,a,c],[f,a,b],[-f,a,b],[[0,v],[1,v],[1,q],[0,q]]);
      m.paint('brass').tube([[-f-.063,a-h+.02,b-.024],[f+.063,a-h+.02,b-.024]],.016,6,true);
    }
  }
  if(crypt){
    // The two lamp brackets tie into the balustrade above the treads.
    for(const [s,t] of [[-1,1.82],[1,3.88]]){
      const x=s*(w*.5-.069);
      m.paint('iron').lathe(x,.25*t,t,[[0,.073],[.977,.066],[1.009,.091],[1.43,.086],
        [1.49,.096],[1.517,.072]],8);
      m.paint('brass').lathe(x,.25*t,t,[[1.449,.093],[1.477,.095]],8);
    }
  }
  // A continuous underside stops pinholes between treads when viewed below.
  const rise=Math.atan2(height,len);
  m.at(0,height*.5-.13,len*.5,0,()=>{
    m.paint(wood?'heart':'shade').box(0,-.119,0,w,.136,hypot(height,len)+.014);
    for(const s of [-1,1]){
      m.paint(side).box(s*(w*.5-.057),-.127,0,.123,.229,hypot(height,len),.014);
    }
  },-rise);
  if(rails==='both')for(const s of [-1,1]){
    const x=s*(w*.5-.068);
    const track=t=>[x,mix(h*.39,height,t),len*t];
    handrail(m,track,Math.ceil(len/.51),wood,false);
  }
}
function circular(m,o){
  const {inner,outer,steps,start,arc,y1,y2}=o;
  const h=(y2-y1)/steps,turn=arc/steps;
  const at=(a,r,y)=>[r*cos(a),y,r*sin(a)];
  const rnd=rand(158124);
  function wedge(a,b,r,s,y,z,mat,shade){
    const A=at(a,r,y), B=at(b,r,y), C=at(b,s,y), D=at(a,s,y);
    const E=at(a,r,z), F=at(b,r,z), G=at(b,s,z), H=at(a,s,z);
    m.paint(mat,shade);
    m.face(A,D,C,B);m.face(E,F,G,H);
    m.face(A,B,F,E);m.face(C,D,H,G);
    m.face(D,A,E,H);m.face(B,C,G,F);
  }
  for(let j=0;j<steps;j++){
    const a=start+turn*j,b=a+turn;
    const y=j*h;
    wedge(a,b,inner,outer,y-.18,y+h-.053,'wood',.82+rnd()*.21);
    wedge(a-.0145,b,inner-.021,outer+.021,y+h-.053,y+h,'oak',.87+rnd()*.21);
    m.paint('brass').tube([at(a-.0148,inner+.05,y+h-.021),at(a-.0148,outer-.05,y+h-.021)],.014,6,true);
  }
  for(const s of [inner+.053,outer-.061]){
    const track=t=>at(start+arc*t,s,t*(y2-y1)+h*.36);
    handrail(m,track,steps,true,true);
    for(const level of [-.14,-.201]){
      m.paint(level===-.14?'wood':'brass').tube(span(0,1,steps*2).map(k=>at(start+arc*k,s,k*(y2-y1)+level)),level===-.14?.118:.046,9,true);
    }
  }
}
export function* stairs(yard,map){
  let finished=0;
  for(const p of map.ramps){
    const q={room:p.room,x:p.x1,y:p.y1,z:p.z1,rot:Math.atan2(p.x2-p.x1,p.z2-p.z1)};
    yard.static(q,m=>stair(m,p));
    yield .43+.047*(++finished/map.ramps.length);
  }
  for(const p of map.spirals){
    const q={room:p.room,x:p.x,y:p.y1,z:p.z};
    yard.put(yard.design('helical stair',m=>circular(m,p)),q,{near:17});
  }
}
