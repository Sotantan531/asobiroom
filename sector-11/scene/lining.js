// Lower linenfold panelling in the refectory and abbot's apartments.
// The boards sit on the inside faces of the original .40 m masonry.
// Widths run between jambs so that no plank bridges a doorway.
import {E,W,N,S} from '../world/plan.js';
import {cos,sin,circle} from '../engine/mason.js';
import {pointed,foil} from './tracery.js';

function linenfold(m,bay,h){
  const x=0;
  m.paint('wood',.824).box(x,.144,.019,bay-.016,h-.239,.017,.006);
  if(m.far)return;
  const head=h-.346;
  m.paint('oak',.66).box(x,.235,.026,bay-.144,head-.185,.038,.008);
  m.paint('heart').tube([[x-bay*.383,.206,.046],[x+bay*.383,.206,.046]],.012,6);
  for(const side of [-1,1]){
    m.paint('oak',.81).tube([[x+side*bay*.369,.212,.042],[x+side*bay*.369,head,.042]],.016,6);
    m.paint('wood',1.37).tube(pointed(x+side*bay*.171,head-.037,.043,bay*.339,.135,5),.013,5);
  }
  m.paint('oak',.86).tube(pointed(x,head,.046,bay*.741,.215,6),.019,5);
  m.paint('brass',.616).tube(foil(x,head+.101,.064,.053,4,16,.32),.0063,4);
}

function rails(m,w,h,n){
  m.paint('heart',.81).box(0,.018,.002,w,h-.009,.023);
  for(let i=0;i<=n;i++){
    const x=(w-.042)*(i/n-.5);
    m.paint('oak',.785+.114*sin(i*12.29)).box(x,.103,.024,.042,h-.184,.048,.008);
  }
  for(const [y,b,d,t] of [[0,.148,.069,.41],[.127,.037,.077,.85],[h-.123,.082,.068,.48],[h-.045,.053,.086,.97]]){
    m.paint('oak',t).box(0,y,d*.42,w,b,d,.009);
  }
  if(!m.far)m.paint('brass',.573).box(0,h-.072,.063,w,.008,.009);
}

function lowerWalls(yard,room,y,h){
  return (x,z,rot,a,b)=>{
    const w=b-a,mid=(a+b)*.5;
    const p={room,x:x??mid,y,z:z??mid,rot};
    // Panels come from a small family of cutters. Only the continuous
    // sills and stiles have to be made to measure for each run.
    const count=Math.max(1,Math.round(w/.57));
    const step=(w-.042)/count,width=Math.floor(step*20)/20;
    const rail=yard.design('rails/'+w.toFixed(3)+'/'+h,m=>rails(m,w,h,count));
    yard.put(rail,p,{near:5.4,shadow:false});
    const id=yard.design('fold/'+width+'/'+h,m=>linenfold(m,width,h));
    for(let i=0;i<count;i++){
      const a=(i+.5-count/2)*step;
      yard.put(id,{room,x:p.x+a*cos(rot),y,z:p.z-a*sin(rot),rot},{near:5.4,shadow:false});
    }
  };
}

export function lining(yard,others){
  for(const p of others)if(p.id==='credence')yard.put(yard.design('serving cupboard',credence),p,{near:6.8});
  const dine=lowerWalls(yard,'refectory',0,1.286);
  for(const [a,b] of [[16.23,22.238],[24.186,25.772]])dine(null,7.2,S,a,b);
  for(const [a,b] of [[7.238,8.531],[10.493,14.727],[17.952,18.76]])dine(16.2,null,E,a,b);
  for(const [a,b] of [[7.23,8.638],[11.88,13.606],[16.721,19.892],[21.859,23.758]])dine(25.8,null,W,a,b);
  dine(null,23.8,N,22.01,25.77);
  dine(null,23.8,N,17.24,18.694);
  dine(17.2,null,E,19.23,21.014);
  dine(17.2,null,E,22.955,23.77);
  const office=lowerWalls(yard,'abbot',6,.934);
  for(const [a,b] of [[16.23,24.28],[24.72,33.776]])office(null,-28.8,S,a,b);
  for(const [a,b] of [[16.23,20.04],[22.886,24.226],[24.74,29.45],[32.05,33.722]])office(null,-19.2,N,a,b);
  office(16.2,null,E,-28.735,-22.903);
  office(16.2,null,E,-20.016,-19.241);
  office(33.8,null,W,-23.758,-19.253);
  office(24.7,null,E,-20.549,-19.229);
  office(24.3,null,W,-20.549,-19.229);
}
function credence(m){
  // A serving cupboard. Pairs of inset doors share the stiles, but have
  // independent forged straps, drop pulls and a blind trefoil in each leaf.
  const far=m.far;
  const foot=far?[[0,.083],[.145,.072]]:
    [[0,.086],[.027,.086],[.036,.069],[.093,.051],[.114,.071],[.135,.077],[.145,.077]];
  for(const x of [-1.504,-.51,.51,1.504])for(const z of [-.261,.237]){
    m.paint('wood').lathe(x,0,z,foot,far?6:10);
  }
  m.paint('heart').box(0,.128,0,3.276,.699,.629,.015);
  for(const [y,w,h,d,mat] of [
    [.121,3.341,.05,.696,'oak'],[.166,3.326,.046,.672,'wood'],
    [.777,3.285,.063,.679,'wood'],[.831,3.396,.022,.702,'oak'],
    [.85,3.421,.07,.727,'heart'],[.917,3.456,.028,.763,'oak']]){
    m.paint(mat,.96).box(0,y,0,w,h,d,.007);
  }
  for(let j=-3;j<=3;j++){
    const x=j*.531;
    m.paint('wood').box(x,.195,.309,.073,.588,.072,.007);
    if(j===3)continue;
    const c=x+.2655,sign=j%2?1:-1;
    m.paint('oak',.702+.103*cos(j*12.176)).box(c,.213,.314,.452,.562,.036,.008);
    m.paint('heart').box(c,.271,.323,.36,.461,.047,.012);
    m.paint('oak',.719).box(c,.284,.342,.338,.433,.024,.006);
    m.paint('iron').box(c+.164*sign,.459,.352,.059,.1,.026,.006);
    if(far)continue;
    m.paint('wood',1.24).tube(pointed(c,.509,.361,.304,.178,8),.014,6);
    for(const a of [-1,1])m.paint('wood',1.23).tube([[c+a*.15,.294,.357],[c+a*.15,.514,.357]],.016,7);
    m.paint('oak',.9).tube(foil(c,.528,.37,.113,3,24,.524),.011,6);
    m.paint('brass',.56).tube(circle(c+.164*sign,.485,.382,.031,14),.007,5);
    m.paint('brass').ball(c+.164*sign,.523,.366,.011,.012,.022,7,5);
    for(const y of [.265,.725]){
      const a=c-.224*sign,b=a+sign*.144;
      m.paint('iron').tube([[a,y,.357],[b,y,.365]],.013,5);
      for(const g of [-1,1])m.tube([[b-sign*.041,y,.365],[b,y+.022*g,.367],[b+.028*sign,y+.024*g,.368]],.006,5);
      m.paint('brass').ball(a+sign*.025,y,.37,.007,.007,.009,6,4);
    }
  }
}
