// Interchangeable physical wall panels. The planet and its illumination
// are generated per scene and reused on all three sightlines. No downloads.
import {random} from './catalog.js';
const tau=2*Math.PI;
const navy=0x0f233b,gun=0x314460,steel=0x809bb6,ivory=0xf9edc4,amber=0xffa830;
const saturate=x=>Math.max(0,Math.min(1,x));
const lerp=(a,b,t)=>a+(b-a)*t;
function viewport(T,setting){
  const mars=setting===1,rand=random(514,setting);
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=392;
  const c=canvas.getContext('2d');
  const top=c.createLinearGradient(0,0,0,canvas.height);
  top.addColorStop(0,'#050c20');top.addColorStop(1,'#2f355b');
  c.fillStyle=top;c.fillRect(0,0,768,392);
  for(let i=0;i<315;i++){
    c.fillStyle='rgba(230,239,255,'+(.34+.66*rand())+')';
    c.beginPath();c.arc(rand()*768,rand()*392,rand()**3*2.1+.65,0,tau);c.fill();
  }
  const R=173,X=405,Y=207,N=R*2;
  const rim=c.createRadialGradient(X,Y,R-4,X,Y,R*1.4);
  rim.addColorStop(0,mars?'#ffc681':'#bed6ff');
  rim.addColorStop(.075,mars?'#ff89634f':'#5196ff70');
  rim.addColorStop(1,'#22487600');
  c.fillStyle=rim;c.fillRect(0,0,768,392);
  const relief=new Float32Array(256*256);
  for(let j=0;j<relief.length;j++)relief[j]=rand()-.5;
  const noise=(u,v)=>{
    const i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j;
    const sample=(x,y)=>relief[256*(y&255)+(x&255)];
    return lerp(lerp(sample(i,j),sample(i+1,j),f),lerp(sample(i,j+1),sample(i+1,j+1),f),g);
  };
  const img=c.getImageData(X-R,Y-R,N,N);
  for(let j=0;j<N;j++){
    const y=(j-R)/R;
    for(let i=0;i<N;i++){
      const x=(i-R)/R;
      if(x*x+y*y>1)continue;
      const z=Math.sqrt(1-x*x-y*y);
      const sun=saturate(.56*z-.64*y-.55*x);
      const u=Math.atan2(z,x)*6,v=Math.asin(y)*8;
      const n=noise(u,v)+.5*noise(u*3,v*3)+.32*noise(u*7,v*7)+.22*noise(u*19,v*19);
      const t=saturate(.64+n*.52);
      const light=.071+.93*Math.sqrt(sun);
      const edge=(1-z)**5;
      const rock=mars?[lerp(135,254,t),lerp(39,143,t),lerp(44,84,t)]:
        [lerp(110,234,t),lerp(124,225,t),lerp(164,250,t)];
      for(let k=0;k<3;k++){
        const frost=mars?saturate((Math.abs(y)-.84+.052*n)*16):0;
        img.data[4*(j*N+i)+k]=[4,9,23][k]+light*lerp(rock[k],219,frost)+edge*[67,87,148][k];
      }
    }
  }
  c.putImageData(img,X-R,Y-R);
  if(!mars){
    for(let i=0;i<75;i++){
      const a=tau*rand(),d=Math.sqrt(rand())*.87;
      const x=X+R*Math.sin(a)*d,y=Y+R*Math.cos(a)*d,size=1+rand()**3*17;
      const rim=c.createLinearGradient(x-size,y-size,x+size,y+size);
      rim.addColorStop(0,'#0812269d');rim.addColorStop(.72,'#38496d25');rim.addColorStop(1,'#eff6ff8d');
      c.fillStyle=rim;c.beginPath();c.ellipse(x,y,size,size*(1-.5*d),a,0,tau);c.fill();
    }
  }
  c.strokeStyle='#c9ecff63';c.lineWidth=2;
  for(let j=0;j<3;j++){
    c.strokeRect(29+12*j,30+12*j,710-24*j,333-24*j);
  }
  c.fillStyle='#eff4ff';c.font='900 29px system-ui';
  c.fillText(mars?'MARS':'LUNA',79,109);
  c.font='800 23px system-ui';c.fillText(mars?'3.71 m/s²':'1.62 m/s²',79,140);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map:texture,toneMapped:false});
}
export function scenery(T,Batch,stage,s,color,finish){
  if(!s.moon&&!s.ice&&!s.quake&&!s.slide)return ()=>{};
  const panels=[];
  const pane=s.moon?viewport(T,s.moon):null;
  const rand=random(s.seed,32);
  const radius=s.moon?10.74:8.76;
  for(let i=0;i<3;i++){
    const a=i*tau/3;
    const root=new T.Group(),b=new Batch(),l=new Batch();
    root.position.set(-radius*Math.sin(a),0,-radius*Math.cos(a));root.rotation.y=a;
    stage.scene.add(root);panels.push(root);
    if(s.moon){
      const view=new T.Mesh(new T.PlaneGeometry(6,3.06),pane);
      view.position.set(0,6.1,.244);root.add(view);
      b.box(navy,[0,6.1,0],[6.45,3.5,.45]);
      for(const side of [-1,1]){
        b.box(steel,[side*3.11,6.1,.24],[.155,3.38,.11]);
        b.box(gun,[0,6.1+side*1.61,.235],[6.31,.154,.15]);
        l.box(color,[0,6.1+side*1.61,.316],[5.54,.042,.019]);
        for(let j=0;j<6;j++)b.box(navy,[side*3.11,4.74+j*.54,.301],[.084,.09,.011]);
      }
    }else if(s.ice){
      b.box(gun,[0,.32,0],[4.67,.84,1.55]);
      b.box(steel,[0,.77,0],[4.92,.16,1.83]);
      l.box(color,[0,.43,.79],[4.21,.09,.023]);
      for(let j=0;j<19;j++){
        const h=1.14+2.27*rand(),w=.093+.193*rand(),angle=(rand()-.5)*.86;
        const x=4.12*(rand()-.5),z=.91*(rand()-.5);
        b.lathe([0xb6f4ff,0x498fc4,0x9ad6ec][j%3],[x,.77,z],[[w,0],[w*.84,h*.72],[0,h]],5,[0,x,angle]);
      }
      for(let j=0;j<14;j++)b.box(navy,[(j-6.5)*.332,.19,.783],[.182,.26,.06]);
    }else{
      // Instrumented hydraulic jacks with the actual axis of the test.
      b.box(gun,[0,.36,0],[4.76,.9,1.31]);
      for(const side of [-1,1]){
        b.lathe(steel,[side*1.72,.74,0],[[.39,0],[.39,.16],[.186,.22],[.186,2.56]],12);
        b.lathe(amber,[side*1.72,.74,0],[[.258,.12],[.285,.22],[.285,1.36],[.251,1.4]],12);
        for(let j=0;j<5;j++)b.lathe(navy,[side*1.72,1+j*.225,0],[[.291,0],[.291,.08]],12);
        l.box(color,[side*1.72,.587,.658],[.93,.1,.05]);
      }
      b.box(navy,[0,3.14,0],[4.42,.64,.68]);
      for(let j=0;j<9;j++)b.box(amber,[(j-4)*.414,3.14,.359],[.219,.538,.08],[0,0,.53]);
      for(let j=0;j<6;j++)l.box(ivory,[(j-2.5)*.344,.456,.661],[.123,.12,.043]);
    }
    finish(T,b,root,false,true);
    finish(T,l,root,true,true);
  }
  return (camera,fp)=>{
    for(const g of panels)g.visible=fp||g.position.x*camera.position.x+g.position.z*camera.position.z<0;
  };
}
