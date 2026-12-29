// Exterior returns of the bell stair, the pentice against the nave and
// the arcaded niches on the processional wall. All dimensions are in m.
import {PI,circle} from '../engine/mason.js';
import {pointed,leaf,foil,rib} from './tracery.js';
const court='court';

function pinnacle(m){
  m.paint('stone').lathe(0,0,0,[[0,.32],[.081,.329],[.124,.279],[.724,.256],
    [.81,.273],[.88,.31],[.91,.3],[.96,.218],[1.931,.034]],8,true,PI/8);
  m.paint('shade').lathe(0,.778,0,[[0,.32],[.037,.349],[.087,.319]],8);
  if(!m.far)for(let j=0;j<4;j++){
    m.at(0,0,0,j*PI/2,()=>{
      for(const s of [-1,1])m.paint('mould').lathe(s*.143,.114,.24,
        [[0,.034],[.52,.033],[.559,.056],[.674,.017]],6);
      m.paint('shade').tube(pointed(0,.491,.239,.239,.159,7),.054,6);
      m.paint('mould').tube(pointed(0,.497,.272,.264,.178,6),.018,5);
      for(let j=0;j<5;j++){
        const t=j/5;
        leaf(m,0,.947+.95*t,.208-.173*t,.117*(1.-.49*t),.112,.097);
      }
    });
  }
  m.paint('brass',.548).ball(0,1.914,0,.064,.071,.064,7,4);
  m.paint('iron').lathe(0,1.929,0,[[0,.037],[.369,.007]],6);
}
function pier(m){
  // A succession of sloping offsets throws rain clear of the lower face.
  const profile=[[0,.023,.883],[.177,.019,.897],[.306,.131,.747],
    [5.967,.143,.677],[6.135,.041,.619],[6.736,-.049,.542],[9.852,-.049,.54],
    [10.195,-.12,.493],[13.618,-.12,.493],[13.936,-.168,.466],[15.51,-.168,.465]];
  for(let i=1;i<profile.length;i++){
    const [h,z,w]=profile[i-1],[k,b,u]=profile[i];
    const a=[-w*.5,h,z],c=[w*.5,h,z],d=[u*.5,k,b],e=[-u*.5,k,b];
    m.paint(i%3?'damp':'course',.823);
    m.face(a,c,d,e);
    m.face([-w*.5,h,-.465],a,e,[-u*.5,k,-.465]);
    m.face(c,[w*.5,h,-.465],[u*.5,k,-.465],d);
  }
  for(const [y,z,w] of [[.239,.149,.926],[3.659,.143,.787],[5.838,.145,.867],
    [6.82,-.045,.741],[9.71,-.047,.714],[13.48,-.12,.677],[15.49,-.173,.751]]){
    m.paint('shade').box(0,y,z-.237,w,.174,.637,.018);
    m.paint('mould').box(0,y+.131,z-.237,w+.037,.087,.682,.014);
  }
  m.at(0,15.689,-.243,0,()=>pinnacle(m));
  if(!m.far)for(const sign of [-1,1]){
    m.paint('stone').lathe(.209*sign,6.87,-.042,[[0,.077],[2.77,.068],[2.893,.113],[3.107,.018]],6);
    m.paint('stone').lathe(.184*sign,10.21,-.137,[[0,.077],[3.207,.061],[3.312,.119],[3.577,.021]],6);
  }
}
function gable(m){
  // The line of the ridge continues back over the actual tower slab.
  const w=3.118,top=19.418;
  m.paint('course').face([-w,15.289,.038],[w,15.289,.038],[0,top,.038]);
  for(const sign of [-1,1]){
    const x=sign*w;
    m.paint('basalt').face([x,15.29,.011],[x,15.29,-12],[0,top,-12],[0,top,.011]);
    const rib=[[x,15.347,.089],[0,top,.089]];
    m.paint('shade').tube(rib,.196,8,true);
    m.paint('mould').tube(rib.map(([x,y,z])=>[x,y+.106,z+.071]),.09,7,true);
    for(let i=0;i<9;i++){
      const t=(i+.5)/9;
      m.paint('stone').lathe(x*t,top-(top-15.31)*t+.067,.086,
        [[0,.101],[.179,.088],[.239,.117],[.307,.062],[.431,.018]],7);
    }
    m.paint('stone').lathe(2.939*sign,8.693,0,[[0,.137],[6.691,.151],[6.97,.199],[7.14,.148]],7);
    m.paint('shade').tube([[x,15.357,.051],[x,15.357,-11.83]],.147,6);
  }
  m.at(0,top-.08,.039,0,()=>pinnacle(m));
  const y=16.167;
  m.paint('stone').tube(circle(0,y,.183,.834,m.far?24:49),.136,8);
  m.paint('mould',.843).tube(foil(0,y,.247,.71,5,40,.319),.066,6);
  m.paint('brass',.71).tube(circle(0,y,.251,.27,28),.051,5);
  // Recessed arcade and oculi above the lowest arch.
  for(let i=-2;i<=2;i++){
    const x=i*.991;
    m.paint('mould',.692).tube(pointed(x,6.41,.093,.934,1.094,8),.076,7);
    m.paint('shade').tube(foil(x,6.728,.061,.253,3,24,.316),.059,6);
    m.paint('stone').lathe(x-.495,5.93,.121,[[0,.098],[.085,.072],[.388,.071],[.528,.097]],6);
  }
  for(const radius of [2.589,2.744]){
    m.paint(radius<2.7?'shade':'mould').tube(circle(0,10.81,.093,radius,64),.078,7);
  }
  for(const d of [0,1])for(const s of [-1,1]){
    const x=2.135*s,z=.156,h=d?12.998:8.614;
    m.paint('stone').tube(foil(x,h,z,.363,4,32,.32),.065,7);
  }
  rib(m,pointed(0,3.174,.137,3.794,2.497,12),.114);
  for(const s of [-1,1]){
    m.paint('mould').lathe(s*1.904,0,.108,[[0,.175],[.269,.191],[.35,.123],[2.855,.123],
      [2.96,.176],[3.063,.19],[3.206,.195]],10);
  }
}
function niche(m){
  // Mounted stone ribs, kept clear of door swings and the head of each
  // figure. The narrow lancets terminate in a crocketed hood.
  for(const x of [-.481,.481]){
    m.paint('shade').lathe(x,.093,.021,[[0,.088],[.544,.075],[.609,.056],
      [1.913,.046],[2.069,.083],[2.164,.075]],7);
  }
  for(const [z,w,h,mat,r] of [[.011,1.109,1.125,'shade',.08],[.076,.951,1.001,'stone',.051],
      [.035,.777,.841,'mould',.022]]){
    m.paint(mat).tube(pointed(0,2.233,z,w,h,m.far?6:12),r,7);
  }
  m.paint('shade').tube(foil(0,2.566,.056,.236,4,m.far?16:32,.321),.034,6);
  m.paint('stone').lathe(0,3.286,.059,[[0,.066],[.139,.079],[.253,.02]],7);
  if(!m.far)for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const t=i/4;
      leaf(m,s*(.559-t*t*.409),2.341+t*1.112,.062,.117,.154,.136,s*.083);
    }
    m.paint('brass',.481).tube(pointed(s*.217,1.948,.082,.387,.452,9),.017,5);
  }
}
const stations=Array.from({length:10},(_,k)=>k===0?-16.621:k===9?18.62:k*4-17);
function pentice(m){
  // The weathering of the coping slopes out beyond the wall. Each length
  // is bedded between the actual stones over the heads of the pier shafts.
  m.paint('basalt').face([0,5.889,-17],[0,5.889,19],[5.985,7.234,19],[5.985,7.234,-17]);
  m.paint('shade').box(.14,5.586,1,.429,.292,36,.023);
  for(const [i,z] of stations.entries()){
    m.paint('shade').tube([[0,5.917,z],[6.01,7.266,z]],.082,7,true);
    if(i===9)break;
    const w=stations[i+1]-z,t=z+w*.5;
    for(const [y,h,d,mat] of [[5.588,.068,.486,'mould'],[5.677,.087,.52,'damp'],
      [5.758,.044,.593,'stone'],[5.803,.029,.551,'shade']]){
      m.paint(mat,.795).box(.087,y,t,d,h,w,.011);
    }
    for(let j=1;j<8;j++){
      const a=z+w*j/8;
      m.paint('mould',.77).box(.043,5.798,a,.42,.127,.242,.017);
      if(!m.far){
        m.paint('stone',.75).box(.037,5.539,a,.419,.132,.133,.011);
        m.paint('damp',.71).ball(-.147,5.544,a,.063,.069,.057,6,4);
      }
    }
  }
}

// A miniature tabernacle over an inverted foliate bell. The drip at the
// foot clears the voussoirs and returns the water to the courtyard.
function spire(m){
  const n=m.far?8:12;
  m.paint('shade',.75).lathe(0,4.911,0,[[0,.041],[.077,.071],[.147,.058],
    [.233,.148],[.329,.208],[.382,.211],[.432,.267],[.477,.307],[.516,.35]],n);
  for(const [y,w,h,mat] of [[5.406,.543,.192,'damp'],[5.473,.628,.045,'shade'],
    [5.536,.654,.083,'stone'],[5.62,.629,.212,'course'],[5.777,.706,.057,'shade'],
    [5.828,.744,.11,'mould'],[5.932,.612,.081,'damp']]){
    m.paint(mat,.839).box(0,y,0,w,h,w,.012);
  }
  m.paint('stone').lathe(0,5.996,0,[[0,.314],[.096,.319],[.162,.236],
    [.741,.218],[.77,.284],[.821,.291],[.926,.211],[1.862,.024]],8,true,PI/8);
  m.paint('shade').lathe(0,6.765,0,[[0,.28],[.044,.317],[.089,.279]],8);
  m.paint('mould',.911).lathe(0,7.769,0,[[0,.032],[.051,.056],[.073,.051],
    [.091,.047],[.14,.083],[.176,.077],[.269,.02]],8);
  if(m.far)return;
  for(let j=0;j<4;j++){
    m.at(0,0,0,j*PI/2,()=>{
      m.paint('shade',.693).tube(foil(0,5.692,.312,.111,4,22),.022,5);
      m.paint('mould',.82).ball(0,5.69,.315,.047,.041,.019,7,5);
      for(const s of [-1,1]){
        m.paint('mould',.911).lathe(s*.124,6.084,.191,
          [[0,.047],[.087,.036],[.459,.029],[.523,.049],[.581,.041]],6);
        m.paint('mould',.834);
        leaf(m,s*.064,5.104,.119,.171,.281,.153,s*.031);
      }
      m.paint('shade').tube(pointed(0,6.601,.19,.246,.153,6),.036,6);
      m.paint('mould',.879).tube(pointed(0,6.588,.227,.233,.138,6),.016,5);
      for(let i=0;i<4;i++)leaf(m,0,6.93+.209*i,.181-.041*i,.094,.106,.096-.01*i);
    });
  }
}
export function precinct(yard,map){
  const mount=(name,make,x,y,z,rot=0)=>yard.put(yard.design(name,make),
    {room:court,x,y,z,rot},{near:11,shadow:false});
  for(const x of map.boxes)if(x.kind==='buttress')mount('buttress',pier,x.x,0,-16.395);
  mount('gable',gable,-24,0,-16.686);
  mount('pentice',pentice,-17.118,0,0);
  for(const z of stations)mount('rainwater head',spire,-17.06,0,z);
  yard.static({room:court,x:-24,y:0,z:-16.772},m=>{
    for(const [y,h,d,t] of [[5.719,.347,.32,'shade'],[5.985,.154,.451,'mould'],
      [6.112,.242,.372,'stone'],[14.795,.49,.231,'stone'],[15.24,.199,.516,'mould']]){
      m.paint(t).box(-2.5,y,0,19,h,d,.024);
    }
    for(let k=0;k<31;k++)m.paint('shade').box(.61*k-11.66,14.803,.076,.371,.485,.345,.019);
    for(let i=0;i<6;i++)for(const s of [-1,1]){
      const x=(3.252+i*.649)*s;
      m.paint('shade').tube(pointed(x,13.84,.079,.622,.652,5),.069,6);
      m.paint('mould').lathe(x-.322,13.653,.044,[[0,.059],[.233,.067]],6);
    }
    // Roof over the confessional wing, facing the tower across the court.
    m.paint('basalt').face([-12,5.81,35.823],[7,5.81,35.823],[7,8.619,41.38],[-12,8.619,41.38]);
    m.paint('shade').box(-2.5,5.62,35.766,19,.238,.467);
    for(let k=0;k<=6;k++){
      const x=k*19/6-12;
      m.paint('stone').tube([[x,5.84,35.8],[x,8.67,41.38]],.104,7);
    }
  },{shadow:false});
  for(const p of map.props)if(p.room==='procession'&&p.id.startsWith('saint')&&p.x>-14&&
    p.id!=='saint10'&&p.id!=='saint13'){
    yard.put(yard.design('processional niche',niche),{room:p.room,x:-11.269,y:0,z:p.z,rot:-PI/2},{near:7});
  }
}
