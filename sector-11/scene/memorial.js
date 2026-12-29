// Blind arcading and funerary brasses. A narrow back plate, an independent
// archivolt and grouped shafts sit on the same courses as the walls.
import {PI,circle,sin,span} from '../engine/mason.js';
import {leaf,pointed,foil} from './tracery.js';

const roman={
  I:[[.5,0],[.5,1]],V:[[0,1],[.5,0],[1,1]],X:[[0,1],[1,0],null,[0,0],[1,1]],
  M:[[0,0],[0,1],[.5,.34],[1,1],[1,0]],
  C:[[1,.96],[.58,1],[.21,.9],[0,.58],[.11,.21],[.46,.024],[1,.03]],
  L:[[0,1],[0,0],[1,0]],D:[[0,0],[0,1],[.61,1],[1,.71],[1,.29],[.61,0],[0,0]]
};

function date(m,y,number){
  const size=.079;
  const text=['MCCLX','MCCLXV','MCCLXXI','MCCLXXXI','MCCLXXXV'][number];
  const start=-(text.length*.5-.5)*size;
  m.paint('iron').box(0,y-.088,.063,1.012,.215,.043,.015);
  if(m.far)return;
  m.paint('brass',.834);
  for(let i=0;i<text.length;i++){
    const x=start+size*i;
    let last=null;
    for(const point of roman[text[i]]){
      const a=point&&[x+size*.686*(point[0]-.5),y+(point[1]-.402)*size*1.246,.086];
      if(a&&last)m.tube([a,last],.0058,4);
      last=a;
    }
  }
  for(const s of [-1,1]){
    m.ball(s*.429,y+.016,.09,.015,.015,.009,7,4);
    m.box(0,y+.014+s*.088,.079,.973,.009,.012);
  }
}

function keyFlower(m,y){
  const z=.085;
  m.paint('shade').tube(circle(0,y,z,.208,m.far?12:28),.032,5);
  m.paint('mould',.94).tube(foil(0,y,z,.192,4,m.far?16:40,.438),.024,5);
  if(m.far)return;
  for(let i=0;i<4;i++){
    m.at(0,y,z,0,()=>{
      m.paint('brass',.83).ball(0,.093,.002,.022,.057,.012,6,4);
    },0,i*PI/2);
  }
  m.paint('stone').ball(0,y,z,.066,.066,.042,9,4);
}

// Low relief on beaten metal. Rings of vertices lead to a raised ridge,
// keeping parallax on the leaves even at glancing angles.
function almond(m,x,y,z,w,h,theta){
  m.at(x,y,z,0,()=>{
    const q=span(0,1,m.far?3:7);
    const edge=(t,k)=>[k*w*(.018+.482*sin(PI*t)),h*t,.003+t*t*.017+(k?0:.024*sin(PI*t))];
    for(let i=0;i<q.length-1;i++)for(const [a,b] of [[-1,0],[0,1]]){
      m.face(edge(q[i],a),edge(q[i],b),edge(q[i+1],b),edge(q[i+1],a));
    }
  },0,theta);
}

function palm(m,y){
  const z=.079;
  for(const s of [-1,1]){
    const curve=t=>[s*(.034+.395*sin(t*1.57)),y-.45+.916*t,z];
    m.paint('brass',.875).tube(span(0,1,m.far?5:13).map(curve),.014,m.far?4:6);
    const n=m.far?3:6;
    for(let i=0;i<n;i++){
      const t=.15+.765*i/n,[x,v]=curve(t);
      m.paint('brass',i%2?.842:.642);
      almond(m,x,v,z,.092,.218,s*(.573-1.055*(1-t)));
      if(!m.far)almond(m,x,v,z-.008,.065,.133,s*(.21-1.255*(1-t)));
    }
  }
}

function steel(m,y){
  const z=.091,h=y+.411;
  m.paint('steel',.84);
  for(const s of [-1,1]){
    const u=[0,y-.475,z],v=[0,y+.212,z+.037],k=[.073*s,y+.212,z];
    if(s>0)m.face(u,k,v);
    else m.face(u,v,k);
  }
  m.paint('brass').tube(span(-1,1,10).map(t=>[t*.214,y+.219-t*t*.098,z]),.024,6);
  m.paint('iron').lathe(0,y+.207,z,[[0,.041],[.057,.027],[.181,.026],[.216,.042]],7);
  m.paint('brass').ball(0,h+.029,z,.067,.059,.043,8,5);
  if(!m.far){
    for(let j=0;j<4;j++)m.paint('brass',.79).lathe(0,h-.143+j*.041,z,[[0,.029],[.012,.031]],6);
    for(const s of [-1,1])m.ball(s*.212,y+.121,z,.039,.041,.028,6,5);
  }
}

function paten(m,y){
  const z=.086;
  m.paint('mould',.77).tube(circle(0,y,z,.267,m.far?16:38),.031,6);
  m.paint('brass').tube(foil(0,y,z,.245,8,m.far?24:64,.379),.009,5);
  for(let j=0;j<8;j++){
    m.paint(j%2?'brass':'mould',.941);
    almond(m,0,y,z,.059,j%2?.195:.158,j*PI/4);
  }
  m.paint('gild').ball(0,y,z+.01,.051,.051,.037,7,4);
}

function bell(m,y){
  const z=.094;
  // Splayed lip, moulded shoulders, canons, swinging clapper.
  const body=[[0,.265],[.032,.263],[.077,.203],[.241,.168],[.332,.146],[.393,.076],[.414,.018]];
  const path=body.map(([v,w])=>[w,y+v-.228,z]);
  const left=path.map(([x,v,d])=>[-x,v,d]);
  for(let j=1;j<body.length;j++){
    m.paint(j%2?'brass':'steel',j===4?1:.68);
    m.face(left[j-1],path[j-1],path[j],left[j]);
  }
  m.paint('brass');
  for(const edge of [path,left])m.tube(edge,.017,5);
  for(const j of [0,2,4])m.tube([left[j],path[j]],.009,5);
  m.tube(circle(0,y+.264,z,.075,15),.02,6);
  m.ball(0,y-.266,z,.043,.051,.042,7,4);
}

function wardKey(m,y){
  // Eroded bit with individual wards, a turned barrel and quatrefoil bow.
  // It is fixed to the plaque by straps and never has an item highlight.
  m.at(0,y,.113,0,()=>{
    const n=m.far?6:13;
    m.paint('brass',1.086).lathe(0,-.438,0,[
      [0,.031],[.019,.034],[.036,.026],[.255,.026],[.268,.041],[.281,.042],
      [.29,.031],[.511,.027],[.521,.044],[.539,.044],[.561,.034],[.588,.036]],n);
    m.paint('brass',.911).box(-.082,-.341,-.019,.136,.073,.039,.006);
    for(const [x,h] of [[-.047,.041],[-.097,.066],[-.145,.048]]){
      m.paint('gild',.776).box(x-.017,-.341-h,-.016,.032,h+.056,.034,.003);
    }
    m.paint('brass',.81).tube(circle(0,.286,0,.147,m.far?12:28),.025,n);
    m.paint('gild',.928).tube(foil(0,.286,.009,.144,4,m.far?16:32,.404),.014,m.far?4:7);
    if(!m.far){
      m.paint('brass',.775).tube(circle(0,.286,.01,.047,18),.012,6);
      for(const t of [-.218,.049])m.paint('steel',.79).box(-.06,t,-.012,.12,.031,.046,.003);
    }
  },0,-.386);
}

function emblem(m,id,y){
  m.paint('basalt',.89).box(0,y-.586,.043,1.054,1.177,.058,.024);
  if(!m.far)for(const s of [-1,1]){
    m.paint('brass',.596).box(s*.493,y-.568,.072,.013,1.129,.014,.002);
    m.box(0,y+s*.556,.072,.996,.013,.014,.002);
    for(const k of [-1,1])m.paint('steel').ball(s*.452,y+k*.508,.074,.021,.021,.016,7,4);
  }
  palm(m,y);
  if(id===1)steel(m,y);
  if(id===2)paten(m,y);
  if(id===3)bell(m,y);
  if(id===4)wardKey(m,y);
}

function crown(m,p){
  const {spring:y,base:b}=p;
  const tall=y>2.1;
  const mat=tall?'mould':'stone';
  const n=m.far?4:12;
  const peak=pointed(0,y,.052,1.22,.773,n);
  const floor=peak.map(([x,_,z])=>[x,b,z]);
  const dark=p.id===0;
  // The glints at the cusps come from the metal itself. None of the
  // recesses are emissive and none are interactive items.
  m.paint(dark?'shade':'basalt',tall?.769:.854);
  for(let j=0;j<peak.length-1;j++){
    const a=peak[j],k=peak[j+1],u=floor[j],v=floor[j+1];
    const uv=[u,v,k,a].map(([x,y])=>[x,y]);
    const t=Math.min(1,.38+Math.min(j,peak.length-j-2)*1.221/n);
    m.face(u,v,k,a,uv,null,[.381,.419,t,t]);
  }
  // Vertical jambs carry the two archivolts, with continuous raised
  // cords along the spring line. Vary the metals between nave and crypt.
  const details=m.far?[]:[[1.174,.741,.014,'brass'],[1.421,.889,.036,'shade']];
  for(const [w,h,r,finish] of [[1.305,.823,.059,mat],...details]){
    const z=r>.05?.068:.063;
    const path=pointed(0,y,z,w,h,n);
    path.unshift([-w/2,b,z]);
    path.push([w/2,b,z]);
    m.paint(finish,finish==='brass'?.695:.98).tube(path,r,m.far?4:8);
  }
  for(const s of [-1,1]){
    const x=s*.654;
    if(!m.far){
      m.paint('shade').lathe(x,y-.194,.054,[[0,.073],[.043,.082],[.066,.071],
        [.114,.082],[.143,.095],[.162,.086],[.19,.087]],8);
      m.paint(mat).lathe(x,b-.021,.057,[[0,.086],[.124,.093],[.151,.074],[.183,.078],[.221,.059]],8);
      leaf(m,x,y-.164,.091,.134,.136,.048);
      m.paint('brass',.73).box(x,y-.046,.07,.162,.012,.159,.003);
    }
    const path=span(0,1,n).map(t=>[s*(.527-.262*t*t),y-.042+.229*t-.11*t**3,.075]);
    m.paint('stone',.914).tube(path,.027,m.far?4:6);
    m.paint('mould',.91).tube(pointed(s*.416,y-.082,.073,.306,.193,n),.021,5);
  }
  m.paint('shade').box(0,b-.201,.047,1.491,.113,.126);
  m.paint(mat,.898).box(0,b-.091,.051,1.49,.104,.167,.016);
  if(!m.far)m.paint(mat).box(0,b-.214,.053,1.483,.051,.149,.007);
  keyFlower(m,y+.322);
}

function screen(m,p){
  crown(m,p);
  const y=(p.base+p.spring)*.5+.092;
  if(p.id>0){
    emblem(m,p.id,y);
    date(m,p.base+.157,p.id);
  }else{
    // Empty blind double lancets repeat the openings across the court.
    const h=p.spring-.532, b=p.base+.025;
    for(const s of [-1,1]){
      const path=pointed(s*.267,h,.073,.492,.384,m.far?4:10);
      path.unshift([path[0][0],b,.073]);
      path.push([path.at(-1)[0],b,.073]);
      m.paint('basalt').tube(path,.037,m.far?4:6);
      if(!m.far){
        m.paint('mould',.863).tube(path.map(([x,v])=>[x,v,.097]),.019,6);
        m.paint('stone').tube(foil(s*.267,h+.036,.073,.145,3,24,.462),.014,5);
      }
    }
  }
  if(p.spring>2.1){
    m.paint('shade').box(0,.316,.046,1.483,.095,.147,.007);
    if(!m.far)for(let j=-2;j<=2;j++){
      m.paint('mould',.85).tube(foil(.278*j,.451,.102,.109,4,24,.388),.021,6);
    }
  }
}

export function memorials(yard,map){
  for(const p of map.memorials){
    const key='memorial/'+p.spring+'/'+p.id;
    yard.put(yard.design(key,m=>screen(m,p)),p,{near:6.8});
  }
}
