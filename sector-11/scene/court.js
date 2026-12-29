import {PI,TAU,add,unit,mix,cos,sin,span,rand,min,max} from '../engine/mason.js';

// Knotted roots and forked, dead trees. All branches are tapered sweeps.
// The higher order twigs are omitted in the distant silhouettes.
function winter(m,seed) {
  const random=rand(seed), signed=()=>2*random()-1;
  function limb(base,v,l,r,order){
    const count=order>2?6:3;
    const path=[base],radii=[r];
    for(let j=1;j<=count;j++){
      const y=j/count;
      const k=order===4?.13:.29;
      v=unit(add(v,[signed(),signed()+.33,signed()],k));
      path.push(add(path.at(-1),v,l/count));
      radii.push(r*(1.-y*(order<=1?.943:.598)));
    }
    const sides=order===4?(m.far?6:12):order>1?5:3;
    m.paint('bark',.68+random()*.48).tube(path,radii,sides);
    if(order<=0 || (m.far&&order<=1))return;
    const n=order>3?7:order===3?4:order>1?3:2;
    for(let k=0;k<n;k++){
      const i=count-Math.floor(k*count*.797/n);
      const a=random()*1.175+2.4*k+seed;
      const dir=unit(add([sin(a),random()*1.18-.22,cos(a)],v,k===0?1.32:.59));
      limb(path[i],dir,l*(.44+random()*.38),r*(.291+.224*random()),order-1);
    }
  }
  m.paint('bark',.57).lathe(0,0,0,[[0,.065],[.059,.052],[.136,.046],[.21,.038],[.246,.032],[.32,.027]],12);
  for(let i=0;i<(m.far?5:11);i++){
    const a=i*TAU/11,d=sin(a),c=cos(a),k=.098+.044*random();
    m.tube([[0,.098,0],[d*.038,.039,c*.038],[d*.059,.011,c*.059],[d*k,-.001,c*k]],[.022,.018,.011,.002],6);
  }
  limb([0,.046,0],[signed()*.147,1.,signed()*.11],.421,.044,4);
}
// A leaf is folded down each side of its midrib. Ivy, grass and white
// anemones use different proportions, curvature and crown colour.
function petiole(m,pos,a,length,width,drop,bend,tint){
  const A=sin(a),B=cos(a);
  const vec=(t,w,h)=>[pos[0]+t*A*length+w*B*width,pos[1]+h*width+t*drop+sin(PI*t)*bend,pos[2]+t*B*length-w*A*width];
  const p=vec(.38,0,.335),v=vec(.94,0,0);
  m.paint('moss',tint);
  for(const s of [-1,1]){
    const l=vec(.34,s*.62,0),q=vec(.678,s*.46,0);
    m.face(pos,l,p).face(p,l,q,v);
  }
}
function ivy(m,seed){
  const random=rand(seed);
  for(let j=0;j<6;j++){
    const h=1.072+2.69*random(),x=(random()-.5)*.63,z=(random()-.5)*.22;
    const n=Math.floor(h*10);
    const path=span(0,h,n).map(t=>[x+.076*sin(t*5+j)+.04*sin(t*2.94),-t,.034*cos(6*t)+z]);
    m.paint('moss',.48).tube(path,.012,4);
    for(let i=0;i<path.length;i++){
      if(m.far&&i%2===0)continue;
      const size=.053+random()*.103;
      petiole(m,path[i],(i%2?1:-1)*(random()*1.7+.9),size,size*.73,-size*1.1,.013,
        [1.05,.89,.47].map(t=>t*(.45+random()*.81)));
    }
  }
}
function flowers(m,seed){
  const random=rand(seed);
  // Rough earth between split flagstones and bent blades of grass.
  const bed=span(0,TAU,23).slice(0,-1).map(a=>{
    const r=.44+.095*sin(a*7)+.041*cos(a*11);
    return [r*sin(a),.006+random()*.017,r*cos(a)];
  });
  m.paint('moss',.27).cap(bed,[0,.045,0],true);
  for(let i=0;i<(m.far?35:113);i++){
    const a=random()*TAU,r=Math.sqrt(random())*.506;
    const p=[r*sin(a),.01,r*cos(a)];
    const k=random();
    petiole(m,p,a+.36,.056+k*.147,.018+.031*k,.183+.14*k,.045,[.35+.72*k,.39+.74*k,.26+.41*k]);
    if(i>=15)continue;
    const stem=add(p,[.051*sin(a),.211+.219*random(),.051*cos(a)]);
    const middle=add(p,[.058*cos(a),.116,.058*sin(a)]);
    m.paint('moss',.73).tube([p,middle,stem],.0041,4);
    const s=.03+random()*.031;
    if(!m.far)petiole(m,middle,a*1.391,.071,.037,.019,.022,.91);
    for(let j=0;j<5;j++){
      const t=a+j*TAU/5;
      const end=add(stem,[s*sin(t),s*.51,s*cos(t)]);
      const left=add(stem,[s*.76*sin(t-.72),s*.28,s*.76*cos(t-.72)]);
      const right=add(stem,[s*.76*sin(t+.72),s*.28,s*.76*cos(t+.72)]);
      m.paint('ceramic',1.54).face(stem,left,end,right);
    }
    if(!m.far)m.paint('gild').ball(stem[0],stem[1]+.011,stem[2],.012,.018,.012,5,3);
  }
}

function reservoir(m) {
  const pool=(y,r)=>{
    const edge=span(0,TAU,48).slice(0,-1).map(a=>[r*sin(a),y,r*cos(a)]);
    m.paint('water').cap(edge,[0,y,0],true);
  };
  pool(.009,1.593);
  pool(1.153,.818);
}
function stream(m){
  const dice=rand(19547);
  const n=m.far?7:17;
  for(let i=0;i<16;i++){
    const a=i*TAU/16,k=dice(),flow=dice();
    // Fixed ballistic paths. A few broken lips are barely flowing.
    const end=.268+.198*k, initial=.027+flow*.134;
    const arc=span(0,1,n).map(t=>{
      const r=.853+end*t+t*t*.023;
      return [r*sin(a),1.184+initial*t-(1.182+initial)*t*t,r*cos(a)];
    });
    const q=span(0,1,n).map(t=>[sin(a)*(.19+t*.516),1.627+.397*t-.891*t*t,cos(a)*(.19+t*.516)]);
    m.paint('spray',.86+.28*flow);
    if(!(i%2))m.tube(q,span(0,1,n).map(t=>.011-.005*t),m.far?4:7);
    if(i===3||i===8||i===12)continue;
    m.tube(arc,span(0,1,n).map(t=>(.012+.013*k)*(.226+.783/(1.+2.53*t))),m.far?4:7);
    if(!m.far&&k>.451){
      m.tube(arc.map(([x,y,z],i)=>{
        const u=i/n;
        return [x+.047*u*u,y+.033*u*(1.-u),z+.044*u];
      }),.0042,4);
    }
    const [x,y,z]=arc[n];
    for(let j=0;j<(m.far?2:13);j++){
      const a=6.28*dice(),r=.064*dice(),y=.014+dice()**2*.073,v=.0017+dice()*.0062;
      m.ball(x+r*sin(a),y,z+r*cos(a),v,v*1.27,v,4,3);
    }
  }
}

function spire(m,size,tall) {
  const r=size;
  const u=tall;
  m.paint('shade',.84).lathe(0,0,0,[[0,r],[u*.57,r],[u*.606,r*1.09],[u*.631,r*.91],[u*.936,r*.91],[u*.97,r],[u,r]],8,false,PI/8);
  for(let i=0;i<8;i++){
    m.at(0,0,0,i*PI/4,()=>{
      const front=r*.867;
      m.paint('basalt').box(0,.668*u,front,r*.387,u*.24,.11);
      m.paint('pane',.62).box(0,.693*u,front+.062,r*.265,u*.2,.034);
      for(const s of [-1,1])m.paint('mould').lathe(s*r*.227,u*.655,front,[[0,.094],[u*.273,.083],[u*.349,.097],[u*.452,.012]],6);
      m.paint('stone').tube([[-.226*r,u*.92,front],[0,u*.977,front],[.226*r,u*.92,front]],.112,5);
    });
  }
  m.paint('basalt').lathe(0,u,0,[[0,1.093*r],[.58*r,.781*r],[r*.948,.722*r],[r*4.29,.029]],8,true,PI/8);
  m.paint('brass').tube([[0,u+r*4.23,0],[0,u+r*4.84,0]],.033,5);
  m.tube([[-.173*r,u+r*4.622,0],[.173*r,u+r*4.622,0]],.042,6);
}
function skyline(yard) {
  // Gabled roofs, buttresses and the remote western end of the monastery
  // rise above the cloister vaults. The tall steeple cuts the moonlit mist.
  const at={room:'court',x:-33.5,y:5.87,z:1};
  yard.static(at,m=>{
    const w=2.91;
    for(const s of [-1,1]){
      m.paint('basalt',.91).face([0,2.44,-18],[w*s,0,-18],[w*s,0,18],[0,2.44,18]);
      for(let i=0;i<=9;i++){
        const z=i*4-18;
        m.paint('shade').tube([[s*w,.018,z],[0,2.44,z]],.063,5);
        m.paint('shade').box(s*w,-.58,z,.61,.866,.61,.061);
        m.paint('stone').lathe(s*w,.236,z,[[0,.276],[.41,.215],[.472,.244],[.629,.205],[1.644,.019]],6);
        if(s===1){
          m.paint('stone').box(2.36,-2.754,z,.546,2.553,.556,.041);
          m.paint('mould').box(2.37,-1.08,z,.698,.27,.694,.042);
        }
      }
    }
    m.paint('shade').box(0,-.221,0,5.09,.257,36);
  },{shadow:false});
  for(const [x,z,l,h] of [[-38,-13,1.43,10.08],[-39,-10,1.28,8.6],[-42,-6,2.33,13.61],
    [-41,11,1.98,12.62],[-36.63,19.89,1.34,8.8],[-29.33,-25.26,3.33,15.7],[-20.14,-25.22,1.95,15.19]]){
    yard.static({room:'court',x,y:h>15?14.91:2.03,z},m=>spire(m,l,h>15?h-9:h),{shadow:false});
  }
}
export function court(yard,objects){
  let number=0;
  const unique={tree:winter,bedflowers:flowers,vine:ivy,jet:reservoir};
  for(const p of objects){
    const build=unique[p.id];
    if(!build)continue;
    if(p.id==='jet')yard.put(yard.design('overflow',stream),p,{transparent:true,near:11,shadow:false});
    const seed=9134+(number++%4)*26;
    const id='garden '+p.id+' '+seed;
    yard.put(yard.design(id,m=>build(m,seed)),p,{near:p.id==='tree'?15:8,shadow:false});
  }
  skyline(yard);
}
