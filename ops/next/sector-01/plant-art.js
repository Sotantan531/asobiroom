// Original texture plates. Tile grout, crazing, tide marks and chipped
// enamel are painted once. No data URLs, fetched images or per-frame Canvas.
export function surfaces(T) {
  let seed=607152;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
  function plate(paint,w=512,h=w) {
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const c=canvas.getContext('2d',{willReadFrequently:true});
    paint(c,w,h);
    const tex=new T.CanvasTexture(canvas);
    tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.anisotropy=4;
    return tex;
  }
  function stroke(c,x,y,x2,y2,width,color) {
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();
  }
  function grain(c,w,h,strength=27) {
    const img=c.getImageData(0,0,w,h);
    for(let i=0;i<img.data.length;i+=4) {
      const n=(rand()-.5)*strength;
      for(let j=0;j<3;j++) img.data[i+j]+=n;
    }
    c.putImageData(img,0,0);
  }
  function cracks(c,x,y,length,count) {
    let a=rand()*6.28;
    for(let i=0;i<length;i++) {
      a+=rand()-.49;
      const x1=x+Math.cos(a)*4,y1=y+Math.sin(a)*4;
      stroke(c,x+.67,y+.54,x1+.67,y1+.54,1,'#fffde83d');
      stroke(c,x,y,x1,y1,count*.44,'#26190ed1');
      if(rand()<.083 && count>1) cracks(c,x,y,11,count-1);
      x=x1;y=y1;
    }
  }
  function mottled(c,w,h,count,scale) {
    for(let j=0;j<count;j++) {
      const x=w*rand(),y=h*rand(),r=(rand()**3+.09)*scale;
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,rand()<.7?'#140c0440':'#f8eec92d');
      g.addColorStop(1,'#54361400');
      c.fillStyle=g;
      c.fillRect(x-r,y-r,r*2,r*2);
    }
  }
  function drip(c,x,y,height,rust=false) {
    const width=5+rand()*14;
    for(let j=0;j<50;j++) {
      const u=rand()-.5;
      const xx=x+u*width,h=height*(1.24-Math.abs(u))*rand();
      stroke(c,xx,y,xx+1+rand()*3,y+h,rand()*1.6,rust?'#73320e42':'#2e281730');
    }
  }
  function tiles(c,count,top,w,base) {
    const n=w/count;
    c.fillStyle='#4a514a';c.fillRect(0,top,w,w-top);
    for(let x=0;x<w;x+=n) for(let y=top;y<w;y+=n) {
      c.fillStyle=base[Math.floor(rand()*base.length)];
      c.fillRect(x+1,y+1,n-2,n-2);
      stroke(c,x+1,y+1,x+n-1,y+1,1,'#fffced86');
      stroke(c,x+1,y+n-2,x+n-1,y+n-2,2,'#131e196b');
      if(rand()<.055) cracks(c,x+rand()*n,y+rand()*n,11,1);
    }
  }
  const wall=plate((c,w,h)=>{
    c.fillStyle='#9c9d8e';c.fillRect(0,0,w,h);
    for (let x=25;x<w;x+=152) {
      stroke(c,x,0,x,h,1.6,'#1610065e');
      stroke(c,x+1,0,x+1,h,.6,'#fff5d890');
      for(let y=42;y<270;y+=160) {
        c.fillStyle='#5a5444';c.beginPath();c.arc(x+13,y,3,0,Math.PI*2);c.fill();
        drip(c,x+13,y,48,true);
      }
    }
    tiles(c,12,279,w,['#497a75','#45706b','#4f7470','#537e79','#476965']);
    c.fillStyle='#343e36';c.fillRect(0,255,w,24);
    c.fillStyle='#c3a75e';c.fillRect(0,261,w,9);
    for(let i=0;i<26;i++) drip(c,w*rand(),rand()*31,255*rand(),i%4===1);
    for(let i=0;i<17;i++) drip(c,w*rand(),256+rand()*9,163*rand());
    for(let j=0;j<7;j++) cracks(c,w*rand(),h*rand(),17+rand()*33,2);
    mottled(c,w,h,730,55);
    const g=c.createLinearGradient(0,0,0,h);
    for(const [t,color] of [[0,'#1b140bd5'],[.18,'#37251610'],[.62,'#170d0200'],[.88,'#1425194a'],[1,'#0b1513e8']])g.addColorStop(t,color);
    c.fillStyle=g;c.fillRect(0,0,w,h);grain(c,w,h,29);
  });
  const pavement=plate((c,w,h)=>{
    tiles(c,6,0,w,['#77796e','#797a70','#808077','#797f79']);
    for(let j=0;j<8;j++) cracks(c,w*rand(),h*rand(),28+rand()*48,2);
    mottled(c,w,h,935,67);
    for(let x=0;x<2;x++) {
      c.fillStyle='#b99855b5';c.fillRect(58+x*391,0,7,h);
    }
    grain(c,w,h,22);
  });
  const oxide=plate((c,w,h)=>{
    c.fillStyle='#b4afa1';c.fillRect(0,0,w,h);
    for(let j=0;j<29;j++) {
      const x=w*rand(),y=h*rand(),r=rand()*22;
      for(let k=0;k<95;k++){
        c.fillStyle=rand()<.63?'#82351649':'#48230868';
        const dx=rand()-.5,dy=rand()-.5;
        c.fillRect(x+dx*r*1.5,y+dy*r*2,1+5*rand(),1+rand()*(11-6*Math.abs(dx)));
      }
      drip(c,x,y,r*4,true);
    }
    mottled(c,w,h,280,39);grain(c,w,h,50);
  },256);
  const slab=plate((c,w,h)=>{
    c.fillStyle='#808479';c.fillRect(0,0,w,h);
    for(let y=1;y<h;y+=64) {
      stroke(c,0,y,w,y,2,'#39281480');
      stroke(c,0,y+1,w,y+1,1,'#ece3d29e');
    }
    mottled(c,w,h,280,32);grain(c,w,h,43);
  },256);
  const hazard=plate((c,w,h)=>{
    c.fillStyle='#241e12';c.fillRect(0,0,w,h);
    for(let x=-w;x<w*2;x+=36) stroke(c,x,h,x+42,0,18,'#ddb054');
    grain(c,w,h,50);
  },256,64);
  const wool=plate((c,w,h)=>{
    c.fillStyle='#9e9482';c.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=4) stroke(c,x,0,x+1,h,1,'#58432b67');
    for(let y=0;y<h;y+=5) stroke(c,0,y,w,y+.5,.65,'#211a15ae');
    mottled(c,w,h,159,35);grain(c,w,h,38);
  },256);
  const decalCache=new Map();
  function sign(primary,tag,shade='#f6d18a') {
    const name=primary+'|'+tag+shade;
    if(decalCache.has(name)) return decalCache.get(name);
    const map=plate((c,w,h)=>{
      c.fillStyle='#162b31';c.fillRect(0,0,w,h);
      c.strokeStyle=shade;c.lineWidth=3;c.strokeRect(5,5,w-10,h-10);
      c.fillStyle=shade;c.fillRect(11,10,7,h-20);
      c.textAlign='center';c.textBaseline='middle';c.font='bold 57px sans-serif';
      c.fillText(primary,w/2,51,w-52);
      c.font='bold 22px monospace';c.fillText(tag,w/2,99,w-35);
      for(const x of [23,w-18]) for(const y of [16,h-16]) {
        c.fillStyle='#888979';c.beginPath();c.arc(x,y,3,0,Math.PI*2);c.fill();
      }
      grain(c,w,h,22);
    },512,128);
    const m=new T.MeshBasicMaterial({map,color:0xc3c7b4,toneMapped:false});
    decalCache.set(name,m);return m;
  }
  const std=(map,color,metalness,roughness)=>new T.MeshStandardMaterial({map,color,metalness,roughness});
  const wallMat=std(wall,0xffffff,.17,.67);
  const roof=std(slab,0xced5c5,.08,.76);
  const floor=std(pavement,0x9aa8ad,.32,.35);
  const stripe=std(hazard,0xeee4c4,.12,.63);
  const iron=std(oxide,0xd5d2c6,.48,.51);
  const steel=std(null,0x909f9f,.72,.32);
  const fabric=std(wool,0xfff2d6,.07,.84);
  const black=std(null,0x30373a,.25,.56);
  const oxideRed=std(oxide,0xba522c,.44,.43);
  const bronze=std(oxide,0xe6b76a,.59,.34);
  const brass=std(null,0xdb9c49,.67,.29);
  const warm=new T.MeshBasicMaterial({color:0xffab56,toneMapped:false});
  const tube=new T.MeshBasicMaterial({color:0xc3ebea,toneMapped:false});
  const green=new T.MeshBasicMaterial({color:0x7bfff2,toneMapped:false});
  const red=new T.MeshBasicMaterial({color:0xff5443,toneMapped:false});
  return {wall:wallMat,roof,floor,stripe,iron,steel,fabric,black,oxideRed,bronze,brass,warm,tube,green,red,sign};
}
