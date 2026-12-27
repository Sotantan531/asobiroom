import {corner,radius,wall} from './flight.js';
import {lawn,scoreboard,stands} from './turf.js';
import {dice} from './clubs.js';

export const skies=[
  {sky:'#228be5',air:'#b7e4ff',fog:'#aad9ff',haze:'#e9edee',sun:'#ffebbe',a:1.76,b:2.4},
  {sky:'#575ab1',air:'#ff9887',fog:'#ffb389',haze:'#ffcf8c',sun:'#ffbe83',a:2.18,b:2.37},
  {sky:'#06113d',air:'#254aa3',fog:'#162b61',haze:'#4a5598',sun:'#c8eaff',a:1.86,b:2.31}
];
export function venue(T,root,kit,quality){
  const {batch,disc,box,place}=kit;
  const rand=dice(99,624);
  const map=(canvas,wrap=false)=>{
    const m=new T.CanvasTexture(canvas);
    m.colorSpace=T.SRGBColorSpace;
    m.anisotropy=quality>1?4:2;
    if(wrap)m.wrapS=m.wrapT=T.RepeatWrapping;
    return m;
  };
  const plaza=new T.Mesh(new T.PlaneGeometry(660,660),new T.MeshLambertMaterial({color:'#597e80'}));
  plaza.rotation.x=-Math.PI/2;plaza.position.y=-.54;root.add(plaza);
  const soil=map(lawn(quality===1?1152:quality>=3?3072:2048));
  const pitch=new T.Mesh(new T.PlaneGeometry(256,160),new T.MeshLambertMaterial({map:soil}));
  pitch.rotation.x=-Math.PI/2;pitch.position.z=-56;
  pitch.receiveShadow=true;root.add(pitch);
  const board=scoreboard(),lamp=map(board.board);
  const billboard=new T.Mesh(new T.PlaneGeometry(28.5,12.55),new T.MeshBasicMaterial({map:lamp}));
  billboard.position.set(0,14.67,-126.55);
  root.add(billboard);
  const box2=(color,x,y,z,w,h,d)=>box(color,x,y,-z,w,h,d);
  const post=(color,x,y,z,r,h)=>disc(color,x,y,-z,r,h,10);
  const bright='!#e1f6ff',dark='#16314c',silver='#a2b1b9';
  const points=[[-7,-11],[-14,-7],[-68,49]];
  for(let i=-18;i<=18;i++){
    const a=i*Math.PI/72;
    points.push([Math.sin(a)*radius(a),Math.cos(a)*radius(a)]);
  }
  points.push([68,49],[14,-7],[7,-11],points[0]);
  let length=0;
  const sections=[];
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[xx,zz]=points[i],w=Math.hypot(xx-x,zz-z);
    const a=Math.atan2(zz-z,xx-x);
    sections.push({x:(x+xx)/2,z:(z+zz)/2,w,a});
    length+=w;
  }
  const crowd=map(stands(),true);
  const terraceMat=new T.MeshBasicMaterial({map:crowd,side:T.DoubleSide});
  const offset=([x,z],height,dr)=>{
    const q=1+dr/Math.hypot(x,z-42);
    return [x*q,height,-42-(z-42)*q];
  };
  for(const [start,end,tier,tall] of [[1,17,3.7,8.4],[17.55,28,14.34,6.5]]){
    const v=[],uv=[],index=[];
    let u=0;
    for(let i=0;i<points.length;i++){
      v.push(...offset(points[i],tier,start),...offset(points[i],tier+tall,end));
      uv.push(u,0,u,tall*.3);
      if(i){
        const j=2*i;index.push(j-2,j-1,j,j,j-1,j+1);
      }
      if(i<sections.length)u+=sections[i].w*14/length;
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(v,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setIndex(index);
    root.add(new T.Mesh(geometry,terraceMat));
  }
  batch(root,0,0,0,()=>{
    const w=.477;
    for(const [x,z] of [[0,0],[corner,corner],[-corner,corner],[0,2*corner]]){
      box('#fbf6e2',x,x===0&&!z?.006:.049,-z,w,x===0&&!z?.012:.091,w,Math.PI/4);
    }
    disc('#cc8656',0,.088,-18.44,2.52,.21,30);
    disc('#dc9f6b',0,.206,-18.44,1.84,.084,30);
    box2('#ffead7',0,.251,18.44,.79,.04,.28);
    for(const [i,s] of sections.entries()){
      place(s.x,0,-s.z,s.a,1,()=>{
        const paint=i%3===0?'#0c5461':'#0c4654';
        box(paint,0,wall/2,0,s.w+.37,wall,.58);
        box('#ffbd4e',0,wall,0,s.w+.37,.14,.63);
        box('#2c4f63',0,3.13,-.57,s.w+.81,.59,1.94);
        if(s.w>8)for(let j=1;j<s.w-2;j+=3.12)box('#e4ecd9',j-s.w/2+1.2,1.43,.31,1.65,.42,.05);
      });
    }
    for(let tier=0;tier<2;tier++)for(let i=1;i<points.length;i++){
      const previous=offset(points[i-1],0,tier?28:17),next=offset(points[i],0,tier?28:17);
      const dx=next[0]-previous[0],dz=next[2]-previous[2];
      const long=Math.hypot(dx,dz)+.68,theta=Math.atan2(-dz,dx),y=tier?20.56:13;
      const x=(next[0]+previous[0])*.5,z=(next[2]+previous[2])*.5;
      box(dark,x,y,z,long,tier?1.32:2.48,.88,theta);
      box(tier?bright:'#fce492',x,y+.5,z,long,.125,1,theta);
      if(tier)box('#1e3e57',x,9.68,z,long,21.09,1.84,theta);
      if(tier&&i%3===2){
        post(silver,x,22.27,-z,.093,5.6);
        box(i%2?'#dc4a52':'#2272b4',x+1.5,24.3,z,3.1,1.46,.12);
      }
    }
    for(const sign of [-1,1]){
      const foul=98*Math.SQRT1_2;
      post('#ffe550',sign*foul,9,foul,.185,18);
      box2('#ffd154',sign*(foul-.51),11,foul,.86,10,.2);
      box2(dark,sign*10,7.3,127.8,.83,14.6,1);
      for(const [x,z,a] of [[47,136,.52],[88,66,1.16],[40,0,1.98]]){
        place(sign*x,0,-z,-a*sign,1,()=>{
          for(const q of [-1,1]){
            disc(silver,q*1.7,18.3,0,.32,35.4,8);
            for(let i=0;i<11;i++)box('#73859d',0,i*3+3,0,.15,4.5,.17,0,q*.84);
          }
          box(dark,0,37.5,.17,15.4,6.04,1.1);
          for(let n=0;n<9;n++)for(let h=0;h<3;h++)
            box(bright,(n-4)*1.6,35.88+h*1.61,.91,1.25,1.24,.46);
        });
      }
    }
    box2('#112333',0,14.26,127.86,30,14.87,2.35);
    box2('!#ffd369',0,20.95,126.54,29,.15,.33);
    for(let i=-20;i<=20;i++){
      const x=i*9+(rand()-.5)*4,h=19+rand()**1.9*35,z=161+rand()*29;
      const color=['#6c8baa','#7796b0','#b9b0b5','#597b96'][i+20&3];
      box2(color,x,h*.5,z,7.7,h,7.6);
      for(let j=16;j<h-1;j+=4.45){
        box2(rand()>.67?'!#ffe0a0':'#254b72',x,j,z-3.86,5.88,.9,.12);
      }
    }
  });
  const skyG=new T.SphereGeometry(331,36,26);
  const pos=skyG.attributes.position,col=new T.Float32BufferAttribute(new Float32Array(3*pos.count),3);
  skyG.setAttribute('color',col);
  const dome=new T.Mesh(skyG,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false,depthWrite:false}));
  root.add(dome);
  let hour=-1;
  function light(i){
    if(i===hour)return;
    hour=i;
    const ink=skies[i];
    const top=new T.Color(ink.sky),bottom=new T.Color(ink.air),low=new T.Color(ink.haze),color=new T.Color();
    for(let k=0;k<pos.count;k++){
      const y=pos.getY(k)/331;
      if(y<.22)color.copy(low).lerp(bottom,Math.max(0,y/.22));
      else color.copy(bottom).lerp(top,Math.min(1,(y-.22)/.58));
      col.setXYZ(k,color.r,color.g,color.b);
    }
    col.needsUpdate=true;
  }
  function write(ids,score,inning,outs,bases){
    if(board.update(ids,score,inning,outs,bases))lamp.needsUpdate=true;
  }
  return {light,write};
}
