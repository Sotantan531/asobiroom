import * as T from '/dev/refresh/billiards/vendor/three.module.min.js';
import {island} from './island.js';

// When WebGL 2 is unavailable, project the same town with the same camera.
// This path draws on demand and avoids allocating an animation loop.
function software(canvas){
  const ctx=canvas.getContext('2d');
  const p=new T.Vector3(),sun=new T.Vector3(-.66,.83,.736).normalize();
  const normal=new T.Matrix3(),mvp=new T.Matrix4(),vp=new T.Matrix4();
  const color=new T.Color();
  const w=()=>canvas.width/2,h=()=>canvas.height/2;
  function draw(scene,camera,sky){
    const faces=[];
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    scene.traverse(node=>{
      if(!node.isMesh||node.material.transparent||!node.geometry.attributes.color)return;
      normal.getNormalMatrix(node.matrixWorld);
      mvp.multiplyMatrices(vp,node.matrixWorld);
      const {position:pos,normal:n,color:rgb}=node.geometry.attributes;
      const lamp=node.material.isMeshBasicMaterial;
      const tint=sky==='night'?new T.Color('#7793cc'):sky==='sunset'?new T.Color('#ffe0c2'):new T.Color('white');
      for(let i=0;i<pos.count;i+=3){
        p.fromBufferAttribute(pos,i).applyMatrix4(mvp);
        const a=p.x,b=p.y,c=p.z;
        p.fromBufferAttribute(pos,i+1).applyMatrix4(mvp);
        const d=p.x,e=p.y,f=p.z;
        p.fromBufferAttribute(pos,i+2).applyMatrix4(mvp);
        if((d-a)*(p.y-b)-(e-b)*(p.x-a)<=0)continue;
        const face=[(p.z+c+f)/3,(a+1)*w(),(1-b)*h(),(d+1)*w(),(1-e)*h(),(p.x+1)*w(),(1-p.y)*h()];
        color.fromBufferAttribute(rgb,i);
        if(!lamp){
          const level=p.fromBufferAttribute(n,i).applyNormalMatrix(normal).dot(sun);
          color.multiply(tint).multiplyScalar(.625+.564*Math.max(0,level));
        }
        face.push('#'+color.getHexString());
        faces.push(face);
      }
    });
    faces.sort((a,b)=>b[0]-a[0]);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.lineJoin='round';ctx.lineWidth=.64;
    for(const [,ax,ay,bx,by,cx,cy,fill] of faces){
      ctx.beginPath();
      ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.lineTo(cx,cy);ctx.closePath();
      ctx.fillStyle=ctx.strokeStyle=fill;
      ctx.stroke();ctx.fill();
    }
  }
  return {draw};
}
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
const styles={
  sun:['#fff9e2','#a1c3d4',1.967,'#ffe5b0',2.69],
  sunset:['#ffe7c8','#9b89bc',1.89,'#ffb178',3.47],
  night:['#a1caf6','#9679b5',1.15,'#79a1ff',1.48]
};
const initialYaw=.47,initialPitch=.498;
export function viewer(slot,clock,settings,inspect){
  let canvas,gl,cpu,world,raf,dirty=true,drag=null,second=null;
  let stopped=true,low=0,clockAt=0,last=0,ratio=1,target=30,focus=null;
  let w=0,h=0,sky='sun',yaw=initialYaw,pitch=initialPitch,zoom=1;
  let content=null,celebrate=false;
  const scene=new T.Scene();
  const ambient=new T.HemisphereLight();
  const lamp=new T.DirectionalLight();
  lamp.position.set(-4.5,7.2,6.7);
  Object.assign(lamp.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.5,far:22});
  lamp.shadow.camera.updateProjectionMatrix();
  lamp.shadow.normalBias=.017;lamp.shadow.bias=-.00041;
  scene.add(ambient,lamp,lamp.target);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,80);
  const zero=new T.Vector3(0,.931,-.056);
  const center=new T.Vector3();
  const abort=new AbortController();
  const on=(element,name,fn,opt)=>element.addEventListener(name,fn,{...opt,signal:abort.signal});
  const resize=new ResizeObserver(request);
  resize.observe(slot);

  function install(){
    canvas=document.createElement('canvas');
    canvas.id='portWorld';canvas.tabIndex=0;
    canvas.setAttribute('aria-label','灯台通りの立体模型。ドラッグまたは矢印で回転。拡大は＋、縮小は−。');
    slot.replaceChildren(canvas);
    if(!cpu)try{
      const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
      if(context){
        gl=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
        gl.setClearColor(0x000000,0);
        gl.shadowMap.type=T.PCFShadowMap;
        gl.shadowMap.autoUpdate=false;
        on(canvas,'webglcontextlost',e=>{
          e.preventDefault();
          if(!gl)return;
          gl.dispose();gl=null;cpu=true;
          drag=second=null;
          install();w=0;
          if(!stopped)request();
        });
      }
    }catch{
      canvas=document.createElement('canvas');
      canvas.id='portWorld';canvas.tabIndex=0;
      slot.replaceChildren(canvas);
    }
    if(!gl)cpu=software(canvas);
    canvas.dataset.engine=gl?'webgl':'canvas';
    const point=e=>({x:e.clientX,y:e.clientY,id:e.pointerId});
    on(canvas,'pointerdown',e=>{
      if(e.button!==0)return;
      canvas.setPointerCapture(e.pointerId);
      if(!drag)drag={...point(e),yaw,pitch,moved:false};
      else{
        second={...point(e),zoom,start:Math.hypot(drag.x-e.clientX,drag.y-e.clientY)};
        drag.moved=true;
      }
    });
    on(canvas,'pointermove',e=>{
      if(!drag)return;
      if(second){
        if(e.pointerId===second.id)adjust(second.zoom*Math.hypot(e.clientX-drag.x,e.clientY-drag.y)/Math.max(4,second.start));
        return;
      }
      if(drag.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.hypot(dx,dy)<4&&!drag.moved)return;
      drag.moved=true;
      yaw=drag.yaw-dx*.012;pitch=clamp(drag.pitch+dy*.008,.244,1.328);
      request();
    });
    on(canvas,'pointerup',e=>{
      if(!drag)return;
      if(!drag.moved&&drag.id===e.pointerId&&world){
        const rect=canvas.getBoundingClientRect();
        const x=e.clientX-rect.left,y=e.clientY-rect.top;
        let best=Infinity,which=-1;
        world.anchors.forEach((anchor,i)=>{
          const p=anchor.clone().project(camera);
          const d=Math.hypot(x-(1+p.x)*rect.width/2,y-(1-p.y)*rect.height/2);
          if(d<best){best=d;which=i;}
        });
        if(best<.25*Math.min(w,h))spot(which);
      }
      drag=second=null;
    });
    on(canvas,'pointercancel',()=>{drag=second=null;});
    on(canvas,'keydown',e=>{
      if(e.key==='Home')reset();
      else if(e.key==='ArrowLeft'||e.key==='ArrowRight')turn(e.key==='ArrowLeft'?-.242:.242);
      else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
        pitch=clamp(pitch+(e.key==='ArrowUp'?.132:-.132),.244,1.328);request();
      }else if(e.key==='+'||e.key==='='||e.key==='-')adjust(zoom+(e.key==='-'?-.265:.265));
      else return;
      e.preventDefault();
    });
  }

  function frame(){
    const liveWidth=slot.clientWidth,liveHeight=slot.clientHeight;
    if(!liveWidth||!liveHeight||!world)return;
    const cw=Math.round(liveWidth*ratio),ch=Math.round(liveHeight*ratio);
    if(w!==liveWidth||h!==liveHeight||canvas.width!==cw||canvas.height!==ch){
      w=liveWidth;h=liveHeight;
      if(gl)gl.setSize(cw,ch,false);
      else{canvas.width=cw;canvas.height=ch;}
    }
    const span=Math.max(3.478,4.908*h/w)/zoom;
    Object.assign(camera,{left:-span*w/h,right:span*w/h,top:span,bottom:-span});
    camera.updateProjectionMatrix();
    center.copy(zero);
    if(focus!==null)center.lerp(world.anchors[focus],.82);
    const dist=17*Math.cos(pitch);
    camera.position.set(center.x+dist*Math.sin(yaw),center.y+17*Math.sin(pitch),center.z+dist*Math.cos(yaw));
    camera.lookAt(center);
    if(gl)gl.render(scene,camera);
    else cpu.draw(scene,camera,sky);
  }
  function run(){
    raf=0;
    if(stopped||!world||document.hidden||clock.paused)return;
    const now=clock.performance.now(),delta=now-last;
    if(dirty||delta>=1000/target-1){
      if(last&&target>=30&&!dirty&&delta>1000/target*2.7){
        if(++low===7&&ratio>1){ratio=Math.max(1,ratio*.79);low=0;}
      }else low=Math.max(0,low-1);
      world.move(settings.calm||settings.still?0:(now-clockAt)/1000);
      frame();last=now;dirty=false;
      canvas.dataset.ready='1';
    }
    if(gl&&!settings.calm&&!settings.still)raf=clock.requestAnimationFrame(run);
  }
  function request(){
    dirty=true;
    if(!stopped&&!raf)raf=clock.requestAnimationFrame(run);
  }
  function open(c,phase,lit=false){
    world?.dispose();
    content=c;sky=phase;celebrate=lit;
    if(!canvas)install();
    const setting=settings.quality|0;
    const limit=[1.69,1,1.38,2,2.45][setting]||1.45;
    ratio=Math.min(Math.max(1,devicePixelRatio||1),cpu?1.26:limit);
    target=[40,30,60,60,120][setting]||30;
    const details=gl&&setting!==1&&slot.clientWidth*slot.clientHeight>48000;
    if(gl){
      gl.shadowMap.enabled=lamp.castShadow=!!details;
      const res=setting>=3?1024:512;
      if(lamp.shadow.mapSize.x!==res){
        lamp.shadow.map?.dispose();lamp.shadow.map=null;lamp.shadow.mapSize.set(res,res);
      }
      gl.shadowMap.needsUpdate=true;
    }
    const [top,bottom,base,sun,direct]=styles[sky]||styles.sun;
    ambient.color.set(top);ambient.groundColor.set(bottom);ambient.intensity=base;
    lamp.color.set(sun);lamp.intensity=direct;
    world=island(T,scene,c,sky,lit,settings);
    clockAt=clock.performance.now();last=0;
    delete canvas.dataset.ready;
    stopped=false;request();
  }
  function hide(){
    stopped=true;
    clock.cancelAnimationFrame(raf);raf=0;
    drag=second=focus=null;world?.dispose();world=null;
    gl?.renderLists.dispose();
    if(gl)gl.setSize(2,2,false);
    else if(canvas)canvas.width=canvas.height=2;
  }
  function turn(by){yaw+=by;request();}
  function adjust(n){zoom=clamp(n,.82,2.31);request();}
  function spot(i){
    if(!world)return;
    focus=i;zoom=1.62;
    yaw=[.43,.24,-.49][i];
    pitch=.444;
    request();inspect(i);
  }
  function reset(){focus=null;zoom=1;pitch=initialPitch;yaw=initialYaw;request();}
  on(document,'asobi:resume',request);
  on(document,'visibilitychange',request);
  return {
    open,hide,spot,reset,turn,zoom:by=>adjust(zoom+by),
    change:phase=>{if(content&&world)open(content,phase,celebrate);},
    copy(ctx,x,y,w,h){
      if(!world)return;
      frame();
      const k=Math.min(w/canvas.width,h/canvas.height);
      const iw=canvas.width*k,ih=canvas.height*k;
      ctx.drawImage(canvas,x+(w-iw)*.5,y+(h-ih)*.5,iw,ih);
    },
    dispose(){
      hide();resize.disconnect();abort.abort();
      lamp.shadow.dispose();gl?.dispose();gl?.forceContextLoss();
      slot.replaceChildren();
    }
  };
}
