import {gantry} from './grandstand.js?v=stadium1228a';
// Field-specific lighting and broadcast effects. Halo anchors are actual
// floodlights. No extra texture request, offscreen render or shadow maps.
import {randomFor} from './mound.js?v=stadium1228a';
import {clamp} from '../../homerun/atbat.js?v=stadium1228a';
export function dress(kit){
  // Oiled white ash grain follows the bat, including in the reverse angle.
  const ash=kit.bat.children[0].material;
  ash.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 batPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nbatPoint=position;');
    s.fragmentShader='varying vec3 batPoint;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if (batPoint.y > .103 && vColor.r > .5 && vColor.g > .27) {
        float u=batPoint.y*12.;
        float grain=batPoint.x*515.+batPoint.z*146.+u*1.3+1.65*sin(u*1.37+batPoint.x*33.);
        diffuseColor.rgb *= .93+.075*sin(grain)+.06*cos(grain*1.92+.9*sin(u));
        float decal=1.-smoothstep(.003,.004,abs(abs(batPoint.y-.642)-.047));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.10,.18),decal*.32);
      }
    `);
  };
  // Stitch and moulding microstructure on the close portrait and replay.
  const helmet=kit.batter.userData.head.children.find(o=>o.isMesh&&o.material.metalness>.1);
  if(helmet){
    helmet.material.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        float rim=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.);
        vec3 reflected=reflect(-normalize(vViewPosition),normal);
        float band=exp(-pow(abs(reflected.y-.28)*37.,2.));
        float bulb=pow(max(cos(reflected.x*140.),0.),2.);
        outgoingLight+=(vec3(.42,.68,1.)*.43*rim+vec3(.92,.94,1.)*band*(.16+.4*bulb));
        #include <opaque_fragment>
      `);
    };
  }
}
export function dressFace(head,round){
  // Warm shadow beneath the bill, tighter collar, catchlights on each iris.
  for(const s of [-1,1]){
    head.add(round,0xf5e6ca,[s*.045,.165,.109],[0,s*.29,0],[.019,.015,.005]);
    head.add(round,0x623729,[s*.043,.164,.118],[0,s*.29,0],[.0097,.0108,.0036]);
    head.add(round,0x211c22,[s*.043,.166,.121],[0,s*.29,0],[.0067,.008,.0027]);
    head.add(round,0xfff4ed,[s*.04,.171,.1235],[0,s*.29,0],[.003,.0032,.0012]);
  }
}
export function skyColor(T,G,light,sun,scene,id,dim,rows){
  scene.background.setHex(0x142853);
  scene.fog.color.setHex(id==='bay'?0xa35d78:0x476a94);
  light.color.setHex(0xbdceff);light.intensity=1.35;
  light.groundColor.setHex(0x8889b7);
  sun.color.setHex(0xfff1dc);sun.intensity=2.15;
  sun.position.set(-42,47,38);
  // Towers are outside the playable arc. Roof lamps for the indoor park.
  const lamps=[];
  if(id==='dome'){
    lamps.push(...gantry(T,G));
  }else{
    for(const side of [-1,1]){
      for(const a of [.179,.31,.63]){
        const radius=dim.center-(dim.center-(side<0?dim.left:dim.right))*Math.pow(a/(Math.PI/4),1.4)+8+rows*1.5;
        lamps.push([Math.sin(a)*radius*side,20.8+rows*.8,-Math.cos(a)*radius,19.5]);
      }
      lamps.push([85*side,35,-65,12.5]);
    }
  }
  // Back-lit aisle panels occupy the outer lip of each deck.
  const n=42,desks=new T.InstancedMesh(new T.BoxGeometry(2.25,.14,.125),
    new T.MeshBasicMaterial({toneMapped:false}),n);
  const anchor=new T.Object3D(),tint=new T.Color();
  for(let i=0;i<n;i++){
    const a=(i+.5-n*.5)*Math.PI/(2*n);
    const radius=dim.center-(dim.center-(a<0?dim.left:dim.right))*Math.pow(Math.abs(a)/(Math.PI/4),1.4)+4.65;
    anchor.position.set(Math.sin(a)*radius,1.97,-Math.cos(a)*radius);
    anchor.rotation.y=-a;anchor.updateMatrix();
    desks.setMatrixAt(i,anchor.matrix);
    desks.setColorAt(i,tint.setHex((Math.floor(i/3)+1)%2?0x61f5de:0xffb04d));
  }
  G.add(desks);
  return lamps;
}
export class Airshow{
  constructor(T,canvas){
    this.c=canvas;this.ctx=canvas.getContext('2d');
    this.m=new T.Matrix4();this.p=new T.Vector4();
    this.halo=document.createElement('canvas');
    this.halo.width=this.halo.height=192;
    const c=this.halo.getContext('2d'),g=c.createRadialGradient(96,96,0,96,96,96);
    for(const [i,color] of [[0,'#fffef7e6'],[.17,'#e3f5ff98'],[.35,'#b5deff36'],[.58,'#8bccff16'],[1,'#62a9ff00']])g.addColorStop(i,color);
    c.fillStyle=g;c.fillRect(0,0,192,192);
    const rng=randomFor(84,7);
    this.bits=Array.from({length:28},()=>[rng()-.5,rng()-.5,rng(),rng()]);
  }
  resize(w,h){
    this.w=w;this.h=h;this.last='';
    this.r=Math.min(1.45,window.devicePixelRatio||1,1440/w,1440/h);
    this.c.width=Math.round(w*this.r);this.c.height=Math.round(h*this.r);
    this.ctx.setTransform(this.r,0,0,this.r,0,0);
  }
  mark(x,y,z){
    const p=this.p.set(x,y,z,1).applyMatrix4(this.m);
    if(p.w<.21||p.z>=p.w||Math.abs(p.x)>p.w*1.32||Math.abs(p.y)>p.w*1.32)return;
    p.x=(1+p.x/p.w)*.5*this.w;p.y=(1-p.y/p.w)*.5*this.h;
    return p;
  }
  // Short-lived streaks radiate from the ball in screen space. Firework
  // embers follow ballistic arcs above the stands and keep the centre clear.
  accents(f){
    const c=this.ctx;
    c.save();
    c.lineCap='round';
    c.globalCompositeOperation='lighter';
    if(f.spark&&f.age<.235){
      const p=this.mark(f.pos.x,f.pos.y,f.pos.z);
      if(p){
        const q=f.age/.235,scale=Math.min(this.w,this.h)*.19;
        c.globalAlpha=(1-q)*.78;
        for(const [x,z,h,tint] of this.bits){
          const a=(x+.5)*Math.PI*2;
          const dx=Math.cos(a)*scale,dy=Math.sin(a)*scale*.74;
          const r=(.15+q*.75)*(.55+h);
          c.lineWidth=1+tint*1.6;
          c.strokeStyle=tint<.5?'#ffae22':'#fff5a6';
          c.beginPath();c.moveTo(p.x+dx*r,p.y+dy*r);
          c.lineTo(p.x+dx*(r+.24*(1-q)),p.y+dy*(r+.24*(1-q)));c.stroke();
        }
      }
    }
    if(f.burstAt!=null){
      const radius=Math.min(this.w*.19,this.h*.24);
      for(let k=0;k<3;k++){
        const t=f.age-f.burstAt-k*.27;
        if(t<0||t>1.3)continue;
        const cx=this.w*[.19,.8,.28][k],cy=this.h*[.28,.23,.18][k];
        const v=radius*2.3*Math.exp(-2.3*t),r=radius-v/2.3;
        for(const [x,z,h,tint] of this.bits){
          const angle=2*Math.PI*x,dx=Math.cos(angle)*(.7+tint*.41),dy=Math.sin(angle)*(.7+tint*.41);
          const px=cx+dx*r,py=cy+dy*r+radius*t*t*.46;
          c.globalAlpha=clamp(1.3-t,0,1)*(.78+.22*Math.sin(t*24+z*9));
          c.strokeStyle=h>.65?'#fff9d1':k===1?'#47eaff':'#ffae23';
          c.lineWidth=1.3+tint*1.4;
          c.beginPath();c.moveTo(px,py);
          c.lineTo(px-dx*v*.083,py-(dy*v+radius*t)*.083);c.stroke();
        }
      }
    }
    c.restore();
  }
  draw(park,camera,flight,low){
    const lamps=park.lamps;
    const dirt=!low&&flight?.landed&&!flight.stadiumHit&&!flight.out&&flight.age-flight.landAge<.75;
    const fx=!low&&flight&&((flight.spark&&flight.age<.235)||(flight.burstAt!=null&&flight.age-flight.burstAt<1.9));
    if(!fx&&!dirt&&(!lamps||camera.position.z===5.5)&&this.last===park)return;
    const ctx=this.ctx;
    ctx.clearRect(0,0,this.w,this.h);
    this.last=!fx&&!dirt&&(!lamps||camera.position.z===5.5)?park:null;
    if(!lamps&&!dirt&&!fx)return;
    this.m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const scale=this.h*camera.projectionMatrix.elements[5]/2;
    if(lamps){
      ctx.globalCompositeOperation='lighter';
      for(const [x,y,z,width] of lamps){
        const p=this.mark(x,y,z);
        if(!p)continue;
        const r=Math.min(this.h*.24,scale*width/p.w);
        ctx.globalAlpha=low?.37:.59;
        ctx.drawImage(this.halo,p.x-r,p.y-r,r*2,r*2);
        ctx.globalAlpha=low?.4:.75;
        ctx.drawImage(this.halo,p.x-r*1.7,p.y-r*.09,r*3.4,r*.18);
      }
      ctx.globalCompositeOperation='source-over';
    }
    if(fx)this.accents(flight);
    if(dirt){
      const t=flight.age-flight.landAge,root=flight.landing||flight.pos;
      const grass=Math.hypot(root.x,root.z)>39;
      for(const [x,z,h,tint] of this.bits){
        const y=(2+h*1.7)*t-4.905*t*t;
        if(y<0)continue;
        const p=this.mark(root.x+x*t*3,y,root.z+z*t*2.8);
        if(!p)continue;
        const size=clamp(.035*scale/p.w,1,5);
        ctx.globalAlpha=.76-t;
        ctx.fillStyle=grass?tint>.4?'#85bf5e':'#487b34':tint>.6?'#e7b991':'#ac6840';
        ctx.fillRect(p.x,p.y,size,grass?2.1*size:size);
      }
    }
    ctx.globalAlpha=1;
  }
}
export function pennants(material,wind){
  if(!wind||!Math.hypot(wind.x,wind.z))return;
  const beat={value:0};
  material.onBeforeCompile=s=>{
    s.uniforms.beat=beat;
    s.uniforms.breeze={value:[wind.x,wind.z]};
    s.vertexShader='uniform float beat;uniform vec2 breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float a=atan(position.x,-position.z);
      float pole=floor(a/.06544985+.5)*.06544985;
      vec2 tangent=vec2(cos(pole),sin(pole));
      float u=clamp(dot(position.xz,tangent),0.,2.71);
      vec2 flow=normalize(breeze);
      float wave=sin(beat-2.*u+pole*23.);
      transformed.xz+=u*(flow-tangent)+vec2(flow.y,-flow.x)*wave*u*.09;
      transformed.y+=u*(.034*wave-.08/length(breeze));
    `);
  };
  material.userData.beat=beat;
  return beat;
}
