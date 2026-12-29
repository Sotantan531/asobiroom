import { C,n,circle,line,diamond,txt,lat,translate,group,path,rect,heading } from './ink.mjs';

// Elevation symbols. Each opening uses the position, spring line, width
// and rise of its matching wall cut. Tracery is a drafting convention.
function lancet(w,h,rise,windows) {
  const a=w/2,m=h+rise,r=rise||.01;
  const arch=(d,extra)=>path(`M${n(-a+d)} 0 V${n(-h)} Q${n(-a+d)} ${n(-h-.64*r)} 0 ${n(-m+d)} Q${n(a-d)} ${n(-h-.64*r)} ${n(a-d)} ${n(-h)} V0Z`,
    d===0?(windows?'#233f54':C.ink):'none',d===0?C.cut:C.blue,extra);
  let s=arch(0,1.7);
  if(windows){
    s+=arch(2.6,1);
    s+=line(0,-2,0,-h+r*.22,C.edge,1.4);
    for(let i=1;i<=4;i++)s+=line(-a+3,-h*.2*i,a-3,-h*.2*i,C.blue,.82);
    s+=circle(0,-h-r*.28,Math.min(r*.28,w*.23),'#172c40',C.edge,.85);
    if(w>36) {
      for(const d of [-1,1]){
        const v=d*a*.5;
        s+=path(`M${n(v)} -1V${n(-h*.87)} Q${n(v)} ${n(-h)} 0 ${n(-h)}`,'none',C.blue,1.2);
      }
    }
  }
  return s;
}
function rose(r) {
  let s=circle(0,0,r,'#162d40',C.cut,2.4)+circle(0,0,r*.956,'none',C.edge,1.2);
  for(let i=0;i<12;i++) {
    const petal=path('M0 -15Q-7 -29 -13 -37Q-25 -51 -14 -67Q-10 -74 0 -81Q10 -74 14 -67Q25 -51 13 -37Q7 -29 0 -15Z',
      i%3===0?'#4e4756':'#24485c','#ceb993',1.7)+
      path('M0 -20V-51Q-10 -56 -5 -63Q-2 -66 0 -70Q2 -66 5 -63Q10 -56 0 -51','none',C.ice,1.3)+
      circle(0,-88,5,'#3e6178',C.cut,1.05)+circle(0,-39,5,'#657b8a',C.cut,1.1);
    s+=group(petal,`transform="rotate(${i*30}) scale(${(r/100).toFixed(4)})"`);
  }
  return s+circle(0,0,r*.18,'#735051',C.cut,1.5)+circle(0,0,r*.117,'#3c6470',C.edge,1)+
    diamond(0,0,r*.08,C.label);
}
export const northCuts=m=>m.walls.filter(w=>w.room==='nave'&&w.fix===-24).flatMap(w=>w.cuts);
export function aperture(q,m) {
  return q.type==='rose'?translate(rose(q.w*m/2),0,-q.h*m/2):lancet(q.w*m,q.h*m,q.rise*m,q.type==='glass');
}
export function elevation(data) {
  const nave=data.rooms.get('nave');
  const width=nave.x2-nave.x1,h=nave.y2,m=18.75;
  const x=1996,y=748,w=width*m,top=y-h*m,half=w/2;
  const cuts=northCuts(data.m);
  const rosette=cuts.find(c=>c.type==='rose');
  let s=heading(1753,212,'北壁の立面','NORTH WALL',563);
  s+=rect(x-half,top,w,h*m,'#23323a',C.cut,1.9)+rect(x-half,top,w,h*m,'url(#slabs)');
  for(const q of cuts) s+=translate(aperture(q,m),x+q.x*m,y-q.y*m);
  for(const d of [-1,1]) {
    const X=x+d*half;
    s+=rect(X-6,top-8,12,h*m+8,'#645e53',C.cut,1.7);
    for(let p=0;p<5;p++)s+=rect(X-9,y-p*h*m/5-4,18,5,C.edge,C.cut,.85);
  }
  s+=line(x-half-11,top-3,x+half+11,top-3,C.edge,3.5)+line(x-half-13,top-8,x+half+13,top-8,C.cut,2.6);
  s+=line(x-half-11,y,x+half+11,y,C.label,2.2);
  const height=x+half+46;
  s+=line(height,top,height,y,C.edge,1.5);
  for(const b of [top,y])s+=line(height-19,b,height+20,b,C.edge,1.2)+line(height-5,b+5,height+5,b-5,C.label,2);
  s+=translate(lat(0,0,h+' m',21,C.label,'middle',.8),height+27,(top+y)/2,-90);
  const Y=top-48;
  s+=line(x-half,Y,x+half,Y,C.edge,1.3);
  for(const u of [x-half,x+half])s+=line(u,Y-13,u,Y+22,C.edge,1.2)+line(u-5,Y+5,u+5,Y-5,C.label,2);
  s+=rect(x-51,Y-18,102,36,'#0e1e28')+lat(x,Y,width+' m',20,C.ivory,'middle',.4);
  s+=txt(1752,805,'薔薇窓の直径 '+rosette.w+' m。下段は七つの尖頭窓。',20,C.label);
  s+=txt(1752,840,'祭壇の背後を正面から見た立面。窓の装飾は略図。',19,C.faint);
  return s;
}
