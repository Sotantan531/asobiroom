import {PI,TAU,cos,sin,span,unit,cross,sub,circle} from '../engine/mason.js';
import {pointed,foil} from './tracery.js';

// Curved cloth with smooth tangent normals. The section of the habit is
// oval at the shoulder, pinched by a cord and flared towards the hem.
function fabric(m,f,w,h,mat,shade=1){
  m.paint('linen',mat);
  m.grid(w,h,(u,v)=>{
    // Use derivatives from neighbouring threads in this LOD. Infinitesimal
    // derivatives follow narrow folds that no longer exist in a coarse grid.
    const dx=.78/w,dy=.71/h;
    const du=sub(f(u+dx,v),f(u-dx,v)),dv=sub(f(u,Math.min(1,v+dy)),f(u,Math.max(0,v-dy)));
    const sheen=shade*(.83+.16*cos(41.2*u-2*v));
    m.vert(...f(u,v),...unit(cross(du,dv)),.89*u,v*1.573,sheen);
  });
}
function habit(m,version){
  const wool=['756659','94897b','727973'][version];
  const cord=['a69072','836a47','735d40'][version];
  const k=version*.96;
  const n=m.far?46:86;
  m.paint('wood').box(0,1.775,.016,.884,.103,.041,.007);
  for(const x of [-.334,0,.334]){
    m.paint('brass',.557).tube([[x,1.822,.028],[x,1.781,.087],[x,1.789,.134],[x,1.862,.164]],.013,6);
    m.paint('brass',.63).ball(x,1.864,.166,.018,.021,.022,7,4);
  }
  function cloak(u,v){
    const a=u*TAU;
    const cinch=Math.exp(-((v-.659)**2)*367.);
    const bust=Math.exp(-((v-.902)**2)*205.);
    const width=.288-.153*v+.042*bust-.052*cinch-.089*v**29;
    const pleat=.86+.149*sin(9*a+v*1.2+k)+(m.far?.024:.049)*sin(13*a-v*2.83)+(m.far?0:.03*sin(17*a+4*v));
    const wrinkle=1+.12*sin(a*4+v*4.34)+.035*sin(v*11.78+a*2);
    const hem=(.041*sin(5*a-v)+.037*cos(3*a+.18))*(1-v)**4;
    return [sin(a)*width*pleat+.083*(1-v)**2*sin(k)-.017*v,
      .239+v*1.556+hem-.038*sin(a)**2*v,
      .172+.118*cos(a)*wrinkle*pleat*(1.-cinch*.257)-.038*v];
  }
  fabric(m,cloak,n,m.far?16:35,wool);
  // A woven hem follows the cloth. A round cord of fixed radius would
  // turn through itself at the tightest pleats.
  fabric(m,(u,v)=>{
    const [x,y,z]=cloak(u,.011+v*.007);
    return [x+.005*sin(u*TAU),y,z+.004*cos(u*TAU)];
  },n,1,cord,.93);
  for(const s of [-1,1]){
    function sleeve(u,v){
      const a=u*TAU;
      const width=.082-.017*v+.019*cos(v*6.38);
      const pleat=.83+.13*sin(4*a+v*1.644)+(m.far?.042:.093)*cos(7*a+v*2.6);
      return [s*(.159+.115*sin(v*2.86+.217))+.055*version*(1-v)**2+width*pleat*sin(a),
        .947+v*.721-.056*cos(a+1.803*s)*(1-v)**2,
        .203+(.07-.013*v)*pleat*cos(a)-.064*v+.045*sin(PI*v)];
    }
    fabric(m,sleeve,m.far?23:44,m.far?9:18,wool,.91);
    m.paint('linen',cord).tube(span(0,1,22).map(u=>sleeve(u,.041)),.006,4);
  }
  const cowl=(u,v)=>{
    const a=u*TAU;
    const r=1-v*.55;
    return [.234*r*sin(a),1.471+.383*v+.104*sin(a)**2*(1.-v),.143+(.133+.014*cos(7*a))*r*cos(a)+.038*v];
  };
  fabric(m,cowl,n,9,wool,1.06);
  m.paint('linen',cord).tube(span(0,1,n).map(u=>cowl(u,.0)),.009,5);
  m.paint('linen',cord).tube(span(0,TAU,28).map(a=>[.145*sin(a),1.263+.01*cos(a),.144+.101*cos(a)]),.009,6);
  for(const s of [-1,1]){
    const points=span(0,1,11).map(t=>[.081+.027*s*t+.013*sin(6*t+k),1.269-t*(.351+.049*s),.245+.067*t]);
    m.paint('linen',cord).tube(points,.007,5);
    m.paint('linen',cord).ball(...points.at(-1),.018,.027,.016,7,5);
  }
  // Prayer beads looped over the neighbouring wall peg.
  if(!m.far){
    const bead=t=>[-.334+.059*sin(t)*(.46+.54*sin(t)**2),1.615+.194*cos(t),.139-.059*(1-cos(t))];
    m.paint('leather').tube(span(0,TAU,31).map(bead),.0027,4);
    for(let i=0;i<33;i++){
      m.paint(i%11?'oak':'brass',.91).ball(...bead((i+.5)*TAU/33),.009,.011,.008,5,4);
    }
    m.paint('brass',.61).box(-.334,1.338,.024,.011,.082,.011);
    m.box(-.334,1.384,.024,.053,.01,.012);
  }
}
function shrine(m,version){
  const dark=version===0?'wood':'heart';
  const wood=version===1?'wood':'oak';
  m.paint(dark).box(0,1.182,.033,.534,.682,.058,.016);
  m.paint('velvet',version===2?'4f4243':'752e29').box(0,1.249,.067,.431,.564,.027,.003);
  for(let i=0;i<2;i++){
    const y=1.226-.075*i;
    m.paint(wood).box(0,y,.047,.578+i*.035,.055,.109,.009);
    for(const s of [-1,1])m.paint(wood).lathe(.23*s,y,.081,[[0,.045],[.084,.031],[.45,.024],[.489,.034],[.505,.044]],7);
  }
  m.paint('oak').tube(pointed(0,1.734,.086,.46,.313,12),.031,7);
  m.paint('brass').tube(pointed(0,1.723,.107,.411,.289,12),.009,5);
  m.paint('wood').tube(foil(0,1.83,.08,.111,4,28,.281),.018,6);
  const k=version===2?'steel':'brass';
  m.paint(k,.884).box(0,1.308,.092,.028,.433,.022,.004);
  m.box(0,1.598,.098,.288,.029,.027,.004);
  m.paint(k,.724).tube(circle(0,1.614,.095,.094,28),.009,5);
  m.paint('brass').ball(0,1.615,.123,.032,.032,.011,9,6);
  for(const s of [-1,1])m.paint('brass').lathe(.235*s,1.72,.091,[[0,.032],[.033,.037],[.082,.017],[.209,.003]],8);
}

export function oakWall(m,w){
  // Recessed oak panels between the dormitories carry a deep skirting
  // board and blind tracery below a plastered upper storey.
  for(const a of w.pieces){
    const start=(w.axis==='x'?a.x:a.z)-a.w*.5;
    const z=.5*a.d;
    const n=Math.max(1,Math.round(a.w/.562));
    const width=a.w/n;
    const oakHeight=Math.max(0,Math.min(2.914+w.y-a.y,a.h));
    if(a.h>oakHeight+.001)m.paint('vault',.73).box(start+a.w*.5,a.y+oakHeight,0,a.w,a.h-oakHeight,a.d);
    if(oakHeight<.001)continue;
    const woodwork=oakHeight>2.23&&width>.241;
    m.paint('heart').box(start+.5*a.w,a.y,0,a.w,oakHeight,a.d-.014);
    for(let i=0;i<n;i++){
      const x=start+(i+.5)*width;
      m.paint('wood',.78+.11*cos(i*7.189)).box(x,a.y,0,width-.005,oakHeight,a.d);
      m.paint('oak',.718).box(x+width*.5-.026,a.y,0,.052,oakHeight,a.d+.041);
      if(woodwork)m.paint('oak',.918).box(x,a.y+.469,0,width-.116,1.756,a.d+.014);
    }
    for(const [dy,h,d,mat] of [[0,.19,.06,'heart'],[.184,.046,.077,'oak'],[.385,.074,.043,'oak'],
      [2.225,.063,.046,'oak'],[2.302,.079,.031,'wood'],[2.714,.14,.058,'oak'],[2.847,.067,.096,'wood']]){
      if(dy+h>oakHeight+.001)continue;
      m.paint(mat).box(start+.5*a.w,a.y+dy,0,a.w,h,a.d+d);
    }
  }
}
export function monastic(yard,others){
  for(const p of others){
    if(p.id==='habit')yard.put(yard.design('old wool '+p.tint,m=>habit(m,p.tint)),p,{near:4.58,limit:20});
    if(p.id==='wallShrine')yard.put(yard.design('shrine '+p.tint,m=>shrine(m,p.tint),false),p,{limit:23});
  }
}
