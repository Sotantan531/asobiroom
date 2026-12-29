import {PI,TAU,add,unit,mix,cos,sin,span,rand,min,max} from '../engine/mason.js';

// Knotted roots and forked, dead trees. All branches are tapered sweeps.
// The higher order twigs are omitted in the distant silhouettes.
function winter(m,seed) {
  // Build both levels from a single tree. Branch order and the major
  // contour must survive the change in tessellation at the far threshold.
  const dice=rand(seed*13), signed=()=>2*dice()-1;
  const bark=(a=1)=>m.paint('bark',[.848*a,.972*a,1.041*a]);
  function limb(base,v,l,r,order){
    const count=order>2?7:order?4:3;
    const path=[base],radii=[r];
    for(let j=1;j<=count;j++){
      const t=j/count;
      const k=order===4?.115:order>=2?.258:.329;
      v=unit(add(v,[signed(),signed()+.27,signed()],k));
      const point=add(path.at(-1),v,l/count);
      if(order<3&&point[1]<.334)point[1]=Math.max(.298,point[1]+.018);
      path.push(point);
      radii.push(r*(1.-t*(order===0?.909:order===1?.764:.559)));
    }
    const sides=order===4?(m.far?8:13):order>1?(m.far?4:6):3;
    const tint=.692+dice()*.391;
    if(!m.far||order>0){
      bark(tint).tube(path,radii,sides);
      if(order>1&&!m.far){
        // Fissures in the bole split into the first pair of branches.
        const n=order===4?8:3;
        for(let i=0;i<n;i++){
          const edge=path.map(([x,y,z],j)=>{
            const a=i*TAU/n+.287*sin(i*2.8+j*.67)+j*.016;
            return [x+radii[j]*sin(a)*.94,y,z+radii[j]*cos(a)*.94];
          });
          bark(.69+i%4*.127).tube(edge,radii.map(q=>q*.137),4);
        }
      }
    }
    if(order===0)return;
    const n=order===4?7:order===3?4:order===2?3:2;
    for(let k=0;k<n;k++){
      const i=count-Math.floor(k*(order===4?.54:.856)*count/n);
      const a=seed*1.37+dice()*1.012+2.4*k;
      const w=[sin(a),dice()*.97+(order>2?.109:-.318),cos(a)];
      const dir=unit(add(w,v,k===0?1.242:.379));
      const scale=.443+dice()*.242;
      limb(path[i],dir,l*scale,r*(.342+.138*dice()),order-1);
    }
  }
  bark(.709).lathe(0,0,0,[[0,.066],[.059,.052],[.136,.046],[.21,.038],[.246,.032],[.32,.027]],12);
  for(let i=0;i<11;i++){
    const a=i*TAU/11,d=sin(a),c=cos(a),k=.098+.044*dice();
    if(m.far&&i%2)continue;
    m.tube([[0,.098,0],[d*.038,.039,c*.038],[d*.059,.011,c*.059],[d*k,-.001,c*k]],[.022,.018,.011,.002],6);
  }
  limb([0,.059,0],[signed()*.059,1.,signed()*.082],.42,.041,4);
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
    const n=Math.floor(h*12);
    const path=span(0,h,n).map(t=>[x+.076*sin(t*5+j)+.04*sin(t*2.94),-t,.034*cos(6*t)+z]);
    m.paint('moss',.48).tube(path,.012,4);
    for(let i=0;i<path.length;i++){
      const size=.066+random()*.13;
      const az=(i%2?1:-1)*(random()*1.7+.9);
      const colour=[.97,1.13,.43].map(t=>t*(.45+random()*.81));
      if(!m.far||i%3!==1)petiole(m,path[i],az,size,size*.73,-size*.831,.041,colour);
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

// A wild rose grows from the court side of the coping. The second arch
// under the bell stair lost its foliage, so the silhouette varies by bay.
function rose(m,x,y,z,r,dice){
  const direction=dice()*TAU, tilt=.35+dice()*.91;
  m.at(x,y,z,direction,()=>{
    for(let i=0;i<(m.far?1:2);i++){
      const steps=i?5:6;
      for(let j=0;j<steps;j++){
        const t=(j+(i?.414:0))*TAU/steps;
        const q=i?.659:1, h=i?.718:.28;
        const p=(n,a,v)=>[n*q*r*sin(t+a),v*r,n*q*r*cos(t+a)];
        const a=p(.81,-.464,h),b=p(.81,.464,h),base=p(.018,0,.016);
        m.paint('ceramic',i?'e3e6d5':'fdfcfe');
        if(m.far)m.face(base,a,p(1.,.07,h+.13),b);
        else{
          const mid=p(.73,.047,h*.655);
          m.face(base,a,mid).face(base,mid,b);
          m.face(mid,a,p(1.,-.231,h+.15),p(.996,.051,h+.091));
          m.face(mid,p(.996,.051,h+.091),p(.976,.25,h+.157),b);
        }
      }
    }
    if(!m.far)m.paint('gild').ball(0,.32*r,0,.25*r,.39*r,.25*r,5,4);
  },tilt);
}
function brambles(m,seed){
  const k=seed===2?1.:seed===1?.748:.593;
  const dice=rand(751+seed*906);
  const signed=()=>dice()-.5;
  for(let i=0;i<5;i++){
    const dir=i%2?-1:1;
    const offset=signed()*.487, spread=(.384+.931*dice())*k;
    const z=-.182-.081*dice();
    let path=[[offset,-.884,z-.021],[offset+.026*dir,-.64,z],[offset,-.379,z+.056],
      [offset+dir*.184,-.114,z+.061],[offset+dir*.204,.043,z+.112]];
    const height=.048+dice()*.161;
    for(let j=1;j<11;j++){
      const t=j/10;
      const droop=.39*(i%2)*t**2;
      path.push([offset+dir*(.204+t*spread),.04+height*sin(t*PI)-droop,z+.116+.396*Math.sqrt(t)+.027*sin(i+j)]);
    }
    m.paint('moss',.68).tube(path,span(.017,.007,path.length-1),m.far?3:5);
    for(let j=2;j<path.length;j++){
      const p=path[j];
      for(let k=0;k<4;k++){
        const a=TAU*k/4+signed()*.851,size=.061+.122*dice();
        const lift=.056-.109*dice();
        const tint=[.711,1.021,.411].map(t=>t*(.371+1.065*dice()));
        if(!m.far||k===0||k===2)petiole(m,p,a,size,.661*size,lift,.066,tint);
      }
      if(i%2===1||j<=5||j>13||dice()<.218)continue;
      const stem=add(p,[.117*signed(),.073+.18*dice(),.136*signed()]);
      m.paint('moss',1.06).tube([p,stem],.0037,3);
      rose(m,...stem,.024+dice()*.039,dice);
    }
  }
}
function bracken(yard,rails){
  // Grow only from actual copings so a change to an opening never
  // leaves unsupported roses at eye height over an escape route.
  const copings=rails.filter(p=>p.room==='procession');
  for(const [i,p] of copings.entries()){
    const id=yard.design('climbing rose '+i%3,m=>brambles(m,i%3));
    yard.put(id,{room:p.room,x:p.x,y:p.y+p.h+.007,z:p.z+(i%2?.154:-.087),rot:PI/2},
      {near:8.3,limit:36,shadow:false});
  }
}

// The checkerboard ends at a worn threshold. A recessed iron gully
// drains onto the outer flags. Leave the original floor datum for feet.
function causeway(m){
  const roll=rand(91713);
  m.paint('shade',.512).box(0,-.024,0,.419,.026,3.32);
  for(let i=-3;i<=3;i++){
    const z=i*.468, high=.0083+.0043*Math.abs(i)/3;
    m.paint('mould',.698+roll()*.343).box(.0593,-.028,z,.306,.028+high,.461,.0087,true);
    m.paint('stone',.871+roll()*.248).box(-.185,-.02,z,.067,.029,.461,.0066,true);
  }
  m.paint('iron',.581);
  for(const x of [-.099,-.147])m.box(x,-.002,0,.009,.011,3.252);
  if(m.far)return;
  for(let j=-32;j<=32;j++)m.box(-.123,.001,j*.05,.042,.006,.0124);
  // Wet ivy leaves and single curled petals collect along the jambs.
  for(let j=0;j<69;j++){
    const x=(j%3?.283:-.286)+(j%3?1:-1)*roll()**2*.733;
    const z=(j%2?1:-1)*1.61*(1.-roll()**2*.77);
    const a=roll()*TAU;
    if(j%3===2){
      petiole(m,[x,.002,z],a,.068+.103*roll(),.043+.061*roll(),0,.002,[.691,.539,.211]);
    }else{
      const size=.017+.022*roll();
      const point=(u,v,t)=>[x+size*(u*cos(a)-v*sin(a)),.0016+size*t,z+size*(v*cos(a)+u*sin(a))];
      const stem=point(0,0,.025),l=point(.42,-.46,.09),r=point(.47,.43,.051);
      const tip=point(1.,.11,.42*roll()+.071),mid=point(.59,0,.184);
      m.paint('ceramic',[.868,.856,.713]);
      m.face(stem,r,mid).face(stem,mid,l).face(mid,r,tip).face(mid,tip,l);
    }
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
export function* court(yard,objects,map){
  let placed=0;
  const ordinal=Object.create(null);
  const unique={tree:winter,bedflowers:flowers,vine:ivy,jet:reservoir};
  for(const p of objects){
    placed++;
    const build=unique[p.id];
    if(!build)continue;
    if(p.id==='jet')yard.put(yard.design('overflow',stream),p,{transparent:true,near:11,shadow:false});
    const index=ordinal[p.id]??0;
    ordinal[p.id]=index+1;
    const seed=9134+(index%4)*26;
    const id='garden '+p.id+' '+seed;
    yard.put(yard.design(id,m=>build(m,seed)),p,{near:p.id==='tree'?15:8,shadow:false});
    yield .69+.043*placed/objects.length;
  }
  bracken(yard,map.rails);
  for(const q of map.portals)if(q.gardenStep){
    const sill=yard.design('garden fall',causeway);
    yard.put(sill,{room:q.a,x:-17,y:q.y,z:q.z},{near:8.2,shadow:false});
  }
  yield .743;
  skyline(yard);
}
