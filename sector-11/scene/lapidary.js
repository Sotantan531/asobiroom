import {PI,TAU,circle,sin,cos,rand,span,mix,hypot} from '../engine/mason.js';
import {pointed,foil} from './tracery.js';
import {script} from './relics.js';

export function shard(m,dice,w,h,d) {
  const points=Array.from({length:6},(_,k)=>{
    const t=k*TAU/6;
    return [w*(.34+dice()*.193)*sin(t),0,d*(.31+dice()*.214)*cos(t)];
  });
  const ring=points.map(p=>[.743*p[0],h*(.64+.36*dice()),p[2]*(.7+.3*dice())]);
  for(let i=0;i<6;i++){
    const j=(i+1)%6;
    m.face(points[i],points[j],ring[j],ring[i],null,null,[.25,.34,.95,.85]);
    m.face([-.07*w,h,0],ring[i],ring[j]);
  }
}
function debris(m,seed){
  const dice=rand(seed);
  const amp=()=>dice()-.5;
  for(let i=0;i<(m.far?6:23);i++){
    const w=.011+.113*dice()**2;
    const x=amp()*.184+(i<4?amp()*.794:amp()*.364);
    m.at(x,0,amp()*.196,amp()*PI,()=>{
      if(i%4===0) {
        m.paint('bark',i%3===0?'674636':'493421');
        const len=.04+w;
        m.face([.001,.008,-len/2],[.041,.021,.01],[.017,.024,len*.33],[0,.011,len*.61]);
        m.face([0,.011,len*.61],[-.029,.024,len*.31],[-.044,.017,-.016],[.001,.008,-len/2]);
        if(!m.far)m.paint('bark',1.1).tube([[.001,.015,-len/2],[0,.011,len*.707]],.002,3);
      }else{
        m.paint(i%2?'shade':'stone',.375+.49*dice());
        shard(m,dice,w,w*(.19+.281*dice()),w*.672);
      }
    });
  }
}
function collapse(m){
  const rnd=rand(55);
  m.paint('shade').box(0,0,0,1.51,.475,3.32,.063);
  for(let i=0;i<(m.far?43:146);i++){
    const x=(rnd()-.5)*1.831,z=(rnd()-.5)*3.416;
    const q=Math.max(.02,.877-.466*Math.abs(x)-.162*z*z);
    const scale=i<43?.337+.44*rnd():.089+rnd()*.163;
    m.at(x,q*rnd(),z,PI*rnd(),()=>{
      m.paint(i%3?'damp':'mould',.689+.362*rnd());
      shard(m,rnd,scale,scale*(.55+.42*rnd()),scale*1.13);
    },rnd()-.5,rnd()-.5);
  }
  m.at(-.03,.91,.14,.282,()=>{
    m.paint('stone').lathe(0,-1.13,0,[[-.21,.26],[0,.33],[.08,.41],[.26,.415],[.36,.317],
      [2.09,.32],[2.17,.43],[2.34,.39],[2.45,.34]],12);
    for(let k=0;k<7;k++){
      const a=TAU*k/7;
      m.paint('mould',.89).lathe(.314*sin(a),-.812,.314*cos(a),[[0,.086],[1.77,.078]],6);
    }
  },1.375);
}
// At the head of the stair the lightwell runs in the depth of the floor.
// A splayed reveal, shallow grille, light diffuser and damp rim share it.
function well(m){
  m.at(0,-.26,0,0,()=>{
    m.paint('daylight').box(0,.128,0,2.01,.012,1.42);
    for(const s of [-1,1]){
      m.paint('shade').box(s*1.048,-.006,0,.152,1.26,1.71,.017);
      m.paint('shade').box(0,-.006,s*.76,2.13,1.26,.136,.019);
      m.paint('mould').box(s*1.086,-.042,0,.152,.145,1.79,.025);
      m.paint('mould').box(0,-.042,s*.823,2.3,.145,.143,.022);
    }
    for(let i=-4;i<=4;i++){
      m.paint('iron').box(i*.225,.026,0,.053,.065,1.48,.008);
    }
    for(let i=-3;i<=3;i++){
      m.paint('iron').box(0,.057,i*.215,2.07,.059,.057,.008);
      for(let k=-4;k<=4;k+=2)m.paint('brass',.417).ball(k*.225,.027,i*.215,.031,.021,.031,5,4);
    }
    const dice=rand(144);
    for(let i=0;i<24;i++){
      const x=(dice()-.5)*2,z=(i%2?1:-1)*.719,h=dice()**2*.478+.079;
      m.paint('moss',.43+dice()*.175).tube([[x,0,z],[x-.012,-h*.392,z+.026*h],[x-.073,-h,z]],[.027,.011,.002],4);
    }
  },.304);
}
function crucifix(m){
  m.paint('iron').lathe(0,.134,0,[[0,.44],[.12,.412],[.176,.353],[.229,.189],[.278,.137]],12);
  for(const [material,k,z] of [['iron',1,0],['brass',.83,.052],['wood',.67,.093]]){
    m.paint(material).box(0,.348,z,.149*k,1.799,.091,.017);
    m.box(0,1.579-.067*k,z,1.276,.134*k,.09,.014);
  }
  for(const p of [[0,2.161],[-.638,1.58],[.638,1.58]]){
    m.paint('brass').tube(foil(...p,.064,.155,4,32,.33),.043,7);
  }
  m.paint('brass').tube(circle(0,1.58,.018,.446,38),.031,6);
  m.paint('gild').tube(circle(0,1.58,.017,.387,38),.011,5);
  for(let i=0;i<24;i++)m.at(0,1.58,.016,0,()=>{
    m.paint('brass').box(0,.316,0,.034,i%3?.155:.259,.034);
  },0,i*TAU/24);
  m.paint('gild').ball(0,1.58,.154,.11,.11,.066,12,6);
}
function threshold(m){
  // Grooved jambs for the descending portcullis. The two wings continue
  // beyond it to a second, deliberately unnumbered, bricked-up arch.
  for(const s of [-1,1]){
    const x=s*2.866;
    for(const k of [-.304,.304]){
      m.paint('iron').box(x,0,k,.161,3.79,.115,.026);
      m.paint('brass').box(x-s*.092,0,k,.022,3.716,.062);
    }
    m.paint('stone').box(x,0,7.092,.28,3.78,.862,.04);
  }
  m.paint('iron').box(0,.003,0,5.69,.018,.488);
  for(let i=-11;i<=11;i++)m.paint('brass',.48).box(i*.243,.021,0,.084,.004,.466);
  m.at(0,.003,7.552,PI,()=>{
    m.paint('basalt',.256).box(0,0,0,3.91,2.236,.067,.009);
    m.paint('iron').tube(pointed(0,2.07,.071,3.96,1.51,14),.183,8);
    m.paint('mould').tube(pointed(0,2.07,.211,4.09,1.614,16),.061,7);
    m.paint('shade').tube(pointed(0,2.07,.12,3.65,1.292,14),.078,8);
    for(const s of [-1,1]){
      m.paint('stone').lathe(s*2.,0,.092,[[0,.239],[.16,.256],[.37,.186],[1.88,.169],[2.08,.243]],8);
      m.paint('brass',.47).tube([[s*.019,.03,.066],[s*.019,2.09,.066]],.012,5);
    }
    for(let k=-7;k<=7;k++){
      m.paint('iron').box(k*.239,.043,.039,.198,2.082,.051,.009);
    }
    m.paint('daylight').box(0,.018,.061,.033,2.052,.015);
    m.paint('daylight').box(0,.009,.063,3.651,.022,.02);
  });
}

export function lapidary(yard,map,others){
  const special={collapse,well,cross:crucifix,finale:threshold};
  for(const p of others)if(special[p.id])yard.put(yard.design(p.id,special[p.id]),p,{near:11});
  const id=Array.from({length:4},(_,i)=>yard.design('rubble '+i,m=>debris(m,871+i*361)));
  const dice=rand(580);
  for(const {room,x,y,z,r,style} of map.piers){
    if(y>7 || style==='timber')continue;
    const count=room==='nave'||room==='procession'?4:2;
    for(let i=0;i<count;i++){
      const a=TAU*(i+dice()*.573)/count, u=x+(r+.14)*sin(a),v=z+(r+.14)*cos(a);
      if(!map.floors.some(f=>f.y===y&&Math.abs(u-f.x)<f.w/2-.18&&Math.abs(v-f.z)<f.d/2-.169))continue;
      yard.put(id[Math.floor(dice()*4)],{room,x:u,y:y+.004,z:v,rot:a,scale:.741+.91*dice()},{near:6,limit:16,shadow:false});
    }
  }
  for(const [room,x,y,z] of [
    ['entry',1.78,0,19.67],['nave',-1.981,0,-6.73],['nave',5.87,0,11.72],
    ['nave',-6.267,0,5.42],['westLoft',-7.741,6,8.24],['choir',-4.98,6,20.16],
    ['choir',1.952,6,21.216],['library',22.07,0,-4.74],['library',27.831,0,1.67],
    ['reading',20.05,6,-8.65],['scriptorium',32.05,0,-25.55],['archive',19.12,0,-25.11],
    ['cells',25.23,6,27.69],['abbot',31.08,6,-22.91],
  ]){
    for(let j=0;j<4;j++){
      const id=yard.design('scrap'+j,m=>script(m,.172+dice()*.099,.166+dice()*.142,false),false);
      yard.put(id,{room,x:x+(dice()-.5)*.83,y:y+.007+.005*j,z:z+(dice()-.5)*1.31,rot:dice()*PI},{limit:9,shadow:false});
    }
  }
}
