// Crystalline guardians are assembled from cut facets. The eye, ear, fin,
// crest, wing and orbit vary by chapter. Colors are all chapter constants.
export function guardian(w,hue){
  const paint=(light,delta=0)=>'hsl('+((hue+delta+360)%360)+' 87% '+light+'%)';
  const facet=(p,l,d=0)=>'<polygon points="'+p+'" fill="'+paint(l,d)+'"/>';
  const wing=w%4,ear=w%3,crown=Math.floor(w/3);
  let side='';
  const end=[119,99,112,95][wing];
  const top=[-42,-62,-16,-54][wing];
  const inner=[20,34,18,32][wing];
  for(let i=0;i<5;i++){
    const x=end-i*(wing===2?10:13);
    const y=top+18*i;
    const p=inner+i*4,q=8+i*5;
    const corner=x-18-(w%2)*9;
    const s=(a,b)=>a+','+b+' ';
    side+=facet(s(p,q)+s(x,y)+s(corner,y+25),34+i*3,30)
      +facet(s(p,q)+s(x,y)+s(corner,y+8),61+i*4,-12)
      +facet(s(corner,y+8)+s(x,y)+s(corner,y+25),84,-17)
      +facet(s(p,q)+s(corner,y+14)+s(p+8,q+10),47+i*3,10);
  }
  const horn=ear===0?'19,-24 50,-61 44,-9':ear===1?'14,-18 80,-33 33,0':'11,-20 29,-63 37,2';
  const earTop=ear===0?'50,-61 36,-26 44,-9':ear===1?'80,-33 34,-14 33,0':'29,-63 23,-21 37,2';
  let head=facet(horn,69,22)+facet(earTop,30,26)
    +facet('0,-40 25,-28 40,3 11,12',78,-12)
    +facet('0,-40 17,-10 11,12 0,0',96)
    +facet('40,3 25,32 8,25 11,12',48,35)
    +facet('40,3 11,12 32,5',97)
    +facet('26,32 0,43 0,22 11,12',65,12)
    +facet('10,11 39,-6 31,13 14,21 2,18',13,43)
    +facet('5,22 28,30 0,52',32,59)
    +facet('0,26 9,22 16,35 0,45',87,-11)
    +facet('0,45 16,35 0,55',46,25)
    +'<path d="M14 11 31 3Q24 22 14 11Z" fill="#fff8b2"/><path d="M22 7l-2 7-2-5Z" fill="#2e0e53"/>';
  for(let i=0;i<crown;i++)head+=facet((8+i*8)+',-25 '+(12+i*9)+','+(-64+i*7)+' '+(21+i*6)+',-22',85,-30);
  const both=part=>'<g>'+part+'</g><g transform="scale(-1,1)">'+part+'</g>';
  const ring=(r,style)=>'<circle r="'+r+'" fill="none" stroke="'+paint(77)+'" '+style+'/>';
  const glints=Array.from({length:9},(_,i)=>'<path transform="rotate('+(40*i+w*17)+') translate(0,'+(64+i%3*6)+')" d="M0 -4L1 -1 4 0 1 1 0 4-1 1-4 0-1-1Z" fill="#ffefa6"/>').join('');
  return '<svg viewBox="-130 -80 260 160" aria-hidden="true" class="c-guardian">'+
    '<g opacity=".63">'+ring(66,'stroke-width=".8"')+ring(70,'stroke-width="3" stroke-dasharray="1.4 5"')+
    ring(58,'stroke-width=".6" stroke-dasharray="16 7"')+glints+'</g><g class="c-wings">'+both(side)+'</g>'+
    '<g stroke="#fbfaff" stroke-opacity=".2" stroke-width=".55">'+both(head)+
    facet('0,-54 10,-26 0,-6 -10,-26',52,105)+facet('0,-53 0,-25 -10,-26',87,-60)+
    facet('10,-26 0,-6 0,-25',78,50)+facet('0,-39 5,-26 0,-19 -5,-26',96)+'</g></svg>';
}
export function galaxy(canvas,index,hue){
  const c=canvas.getContext('2d');
  if(!c)return;
  let seed=187+index;
  const r=()=>((seed=Math.imul(seed,48271)>>>0)/4294967296);
  const {width:w,height:h}=canvas;
  c.clearRect(0,0,w,h);
  for(let i=0;i<18;i++){
    const a=r()*6.28,R=r()*w*.32,x=w*.58+Math.cos(a)*R,y=h*.38+Math.sin(a)*R*.38-Math.cos(a)*R*.35;
    const cloud=c.createRadialGradient(x,y,0,x,y,w*.28);
    cloud.addColorStop(0,'hsla('+((hue+65*r())%360)+',80%,51%,.16)');
    cloud.addColorStop(1,'rgba(10,9,44,0)');
    c.fillStyle=cloud;c.fillRect(0,0,w,h);
  }
  for(let i=0;i<710;i++){
    const size=.6+2*r()**6,x=r()*w,y=r()*h;
    c.fillStyle='rgba(227,246,255,'+(.15+.7*r())+')';
    c.beginPath();c.arc(x,y,size,0,Math.PI*2);c.fill();
    if(i%37===0){c.fillRect(x-.6,y-7,1.2,14);c.fillRect(x-6,y-.6,12,1.2);}
  }
  const x=w*.87,y=h*.8,R=w*.17;
  const orb=c.createRadialGradient(x-R*.3,y-R*.7,R*.05,x,y,R*1.1);
  orb.addColorStop(0,'hsl('+hue+' 80% 76%)');
  orb.addColorStop(.57,'hsl('+hue+' 65% 39%)');
  orb.addColorStop(1,'#161932');
  c.fillStyle=orb;c.beginPath();c.arc(x,y,R,0,6.29);c.fill();
  c.strokeStyle='#a2c0ef58';c.lineWidth=8;
  c.beginPath();c.ellipse(x,y,R*1.62,R*.23,-.38,-.65,3.8);c.stroke();
}
