const tau=Math.PI*2;
const random=s=>()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
export function texture(T,width,height,draw){
  const surface=document.createElement('canvas');
  surface.width=width;surface.height=height;
  draw(surface.getContext('2d'),width,height);
  const map=new T.CanvasTexture(surface);map.colorSpace=T.SRGBColorSpace;
  return map;
}
function ornament(c,x,y,r,n,ink,line) {
  c.save();c.translate(x,y);c.scale(r,r);
  c.fillStyle=ink;c.strokeStyle=line;c.lineWidth=.04;
  for(let i=0;i<n;i++){
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(.28,-.46,.2,-.79,0,-1);
    c.bezierCurveTo(-.2,-.79,-.28,-.46,0,0);c.fill();c.stroke();
    c.rotate(tau/n);
  }
  c.beginPath();c.arc(0,0,.22,0,tau);c.fillStyle='#ebcc82';c.fill();c.stroke();
  c.restore();
}

export function pane(c,index){
  // The original leaded diamonds remain visible around the rosette.
  c.save();
  const marks=['#83414a','#385765','#8a5263','#584665','#375b60'];
  c.strokeStyle='#151421';c.lineWidth=5;
  c.beginPath();c.moveTo(64,25);c.lineTo(64,260);c.moveTo(0,149);c.lineTo(128,149);c.stroke();
  c.strokeStyle='#bf9569';c.lineWidth=1.1;
  c.beginPath();c.moveTo(64,25);c.lineTo(64,260);c.moveTo(0,149);c.lineTo(128,149);c.stroke();
  for(const [r,color] of [[56,'#121422'],[53,'#9e7954'],[51,'#1b2235']]){
    c.beginPath();c.arc(64,113,r,0,tau);c.fillStyle=color;c.fill();
  }
  ornament(c,64,113,48,12,marks[index],'#252031');
  ornament(c,64,113,32,6,'#c9ae78','#543831');
  ornament(c,64,110,25,index+3,'#367589','#171727');
  c.save();c.translate(64,113);
  for(let i=0;i<18;i++){
    c.rotate(tau/18);c.beginPath();c.arc(0,-46,2.5,0,tau);c.fillStyle='#ffd890';c.fill();
  }
  c.restore();
  const glow=c.createRadialGradient(70,111,0,70,111,92);
  glow.addColorStop(0,'#ffecb959');glow.addColorStop(1,'#ffdfac00');
  c.fillStyle=glow;c.fillRect(0,0,128,256);
  c.restore();
}

// A common palm in the glass, on the UV view and in the physical log.
export function palm(c,x,y,size,rotation,ink,wet=true) {
  c.save();c.translate(x,y);c.rotate(rotation);c.scale(size,size);
  c.fillStyle=ink;c.strokeStyle=ink;
  c.beginPath();c.ellipse(.02,.18,.33,.36,-.11,0,tau);c.fill();
  for(const [dx,dy,length,r,a] of [[-.38,.01,.233,.081,-.57],[-.222,-.367,.279,.071,-.18],
    [-.03,-.443,.341,.078,-.05],[.158,-.405,.293,.07,.089],[.323,-.259,.192,.059,.29]]){
    c.beginPath();c.ellipse(dx,dy,r,length,a,0,tau);c.fill();
    if(wet){
      c.lineWidth=.018;c.globalAlpha*=.73;
      c.beginPath();c.moveTo(dx,dy);c.lineTo(dx-.019,.67+.12*Math.cos(47*dx));c.stroke();
      c.globalAlpha/=.73;
    }
  }
  c.save();c.globalCompositeOperation='destination-out';c.globalAlpha=.51;
  c.lineWidth=.028;
  for(let i=0;i<4;i++){
    c.beginPath();c.moveTo(-.22,.15+i*.064);
    c.quadraticCurveTo(-.09,-.02+.046*i,.23,.031+.097*i);c.stroke();
  }
  c.restore();c.restore();
}
export function face(c,w,h,kind){
  const rnd=random(807+kind);
  const light=c.createRadialGradient(w*.35,h*.28,20,w*.41,h*.28,w*.87);
  light.addColorStop(0,'#63453e');light.addColorStop(.46,'#2e2527');light.addColorStop(1,'#100e15');
  c.fillStyle=light;c.fillRect(0,0,w,h);
  for(let i=0;i<5000;i++){
    c.fillStyle=i%4?'#140a1b21':'#f9d89917';
    c.fillRect(rnd()*w,rnd()*h,1+rnd()*3,rnd()*7);
  }
  c.strokeStyle='#987255';c.lineWidth=4;
  c.strokeRect(7,7,w-14,h-14);c.strokeRect(16,16,w-32,h-32);
  c.fillStyle='#e0bd84';c.font='bold 23px Georgia';c.textAlign='center';
  c.fillText('S A G I S A W A    XI',w/2,54);
  c.strokeStyle='#b48757';c.lineWidth=1.55;
  for(const r of [126,139,145,153]){c.beginPath();c.arc(w/2,h*.482,r,0,tau);c.stroke();}
  c.fillStyle='#121120';c.beginPath();c.arc(w/2,h*.482,124,0,tau);c.fill();
  for(let a=0;a<72;a++){
    c.save();c.translate(w/2,h*.482);c.rotate(a*tau/72);
    c.fillStyle='#e4b16d';c.fillRect(-1,-138,1.8,a%3?4:9);c.restore();
  }
  ornament(c,w/2,h*.482,114,8,'#251d2a','#754637');
  for(const s of [-1,1])for(const t of [-1,1]){
    ornament(c,w/2+156*s,h*.482+151*t,18,4,'#ae7051','#ddaf6e');
  }
  c.fillStyle='#cfac6c';c.font='600 27px Georgia';
  c.fillText(['A V E','L U X','M A N U S'][kind],w/2,h-76);
  c.fillStyle='#11121b';c.fillRect(48,h-64,w-96,41);
  for(let j=0;j<5;j++){
    c.beginPath();c.arc(91+j*50,h-44,12,0,tau);c.stroke();
  }
}
export function contact(c,w,h){
  const color=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
  color.addColorStop(0,'#07040bd6');color.addColorStop(.33,'#04010b82');color.addColorStop(1,'#02010800');
  c.fillStyle=color;c.fillRect(0,0,w,h);
}
export function spill(c,w,h){
  const g=c.createRadialGradient(w*.5,h*.5,4,w*.5,h*.5,w*.5);
  g.addColorStop(0,'#f4dfae69');g.addColorStop(.55,'#7d283620');g.addColorStop(1,'#19122900');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  c.globalAlpha=.29;
  ornament(c,w/2,h/2,w*.39,9,'#b99550','#f9c985');
  ornament(c,w/2,h/2,w*.28,6,'#80a7ad','#83c9d8');
}
