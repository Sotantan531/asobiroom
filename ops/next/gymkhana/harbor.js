import {scenery} from './scenery.js';
import {saloon} from './car.js';
import {clamp,inset} from './port.js';

function marks(THREE,world,keep){
  const cap=180;
  const matrix=new THREE.Object3D();
  const strip=keep(new THREE.InstancedMesh(keep(new THREE.BoxGeometry(1,1,1)),
    keep(new THREE.MeshBasicMaterial({color:0x0b1017,transparent:true,opacity:.6,depthWrite:false})),cap));
  strip.frustumCulled=false;
  strip.count=0;
  world.add(strip);
  let cursor=0,last=null;
  const rear=(s,a)=>[s.x+a*Math.cos(s.heading)-1.27*Math.sin(s.heading),
    s.z-a*Math.sin(s.heading)-1.27*Math.cos(s.heading)];
  return (s,enabled)=>{
    if(!enabled||last&&last.tick>s.tick)cursor=strip.count=0;
    if(!enabled||!s.drift||!last||last.tick>=s.tick||s.tick-last.tick>32){
      last=s;return;
    }
    if(Math.hypot(s.x-last.x,s.z-last.z)<.2)return;
    for(const side of [-1,1]){
      const [x,z]=rear(s,side),[a,b]=rear(last,side);
      const d=Math.hypot(x-a,z-b);
      matrix.position.set((a+x)*.5,.055,(b+z)*.5);
      matrix.scale.set(.29,.012,d+.075);
      matrix.rotation.set(0,Math.atan2(x-a,z-b),0);
      matrix.updateMatrix();
      strip.setMatrixAt(cursor%cap,matrix.matrix);cursor++;
    }
    strip.count=Math.min(cap,cursor);strip.instanceMatrix.needsUpdate=true;
    last=s;
  };
}
export function harbour(base,spec,paint){
  const {THREE,renderer}=base;
  const held=new Set();
  function keep(x){held.add(x);return x;}
  const world=new THREE.Scene();
  const scene=scenery(THREE,world,spec,keep);
  const own=saloon(base,world,paint,false,keep);
  const rival=saloon(base,world,paint,true,keep);
  const skids=marks(THREE,world,keep);
  const camera=new THREE.PerspectiveCamera(59,1,.16,scene.cameraRange);
  const canvas=renderer.domElement;
  const light=new THREE.DirectionalLight(0xffeebe,1.44);
  light.position.set(-3,5,-6);world.add(light);
  const slow=matchMedia('(prefers-reduced-motion: reduce)');
  let width=0,height=0,dpr=0;
  function resize(w,h,r){
    if(width===w&&height===h&&dpr===r)return;
    width=w;height=h;dpr=r;
    // WebGLRenderer rounds the viewport but floors the drawing buffer.
    // Align to physical pixels even at a fractional adaptive resolution.
    renderer.setDrawingBufferSize(Math.max(1,Math.round(w*r)),Math.max(1,Math.round(h*r)),1);
    canvas.style.width=canvas.style.height='100%';
    camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  function view(s,{mode,angle=0,show=0}){
    const tall=width<height*.89;
    const fov=tall?67:height<430?57:51;
    let lens=fov;
    const {x,z,heading:h}=s;
    let shiftX=0,shiftY=0;
    if(mode==='garage'){
      const a=.91+angle;
      const window=inset(width,height);
      lens=window.side?36:42;
      const radius=Math.max(7,.58+2.78*height/(width*window.portion*Math.tan(lens*Math.PI/360)));
      camera.position.set(x+Math.sin(a)*radius,.94+radius*(.226+.022*Math.cos(a*2)),z+Math.cos(a)*radius);
      camera.lookAt(x,.94,z);
      shiftX=.5-window.x;
      shiftY=.5-window.y;
    }else if(mode==='print'){
      lens=35;
      const radius=height/width<.31?7.75:Math.max(7.23,10.65*height/width);
      camera.position.set(x+Math.sin(angle)*radius,2.67,z-Math.cos(angle)*radius);
      camera.lookAt(x,1.062,z);
      shiftY=-.047;
    }else if(mode==='orbit'){
      const radius=Math.max(7.5,7.75*height/width);
      camera.position.set(x+Math.sin(angle)*radius,.95+.21*radius,z-radius*Math.cos(angle));
      camera.lookAt(x,1,z);
      lens=tall?51:43;
      shiftY=tall?.2:0;
    }else if(show===1){
      const alt=clamp(43*height/width,33,72);
      camera.position.set(x,alt,z-13);
      camera.lookAt(x,0,z+12);lens=tall?67:49;
    }else if(show===2){
      const a=h;
      camera.position.set(x+Math.sin(a)*1.29,1.99,z+Math.cos(a)*1.29);
      camera.lookAt(x+Math.sin(a)*29,.27,z+Math.cos(a)*29);lens=tall?81:71;
    }else{
      const heading=slow.matches?0:clamp(h*.38,-.71,.71);
      const distance=tall?10.7:9.6;
      camera.position.set(x-distance*Math.sin(heading),tall?6.42:5.3,z-distance*Math.cos(heading));
      camera.lookAt(x+Math.sin(heading)*6.1,0,z+6.1*Math.cos(heading));
      shiftY=height<466?.041:tall?.092:.04;
    }
    if(mode==='result')shiftX=width>830?-.18:0;
    camera.fov=lens;
    camera.setViewOffset(width,height,Math.round(shiftX*width),Math.round(shiftY*height),width,height);
  }
  function render(s,opts){
    scene.move(s,opts.hint&&opts.mode!=='garage');
    own.move(s);
    const other=opts.ghost;
    rival.move(other&&Math.hypot(other.x-s.x,other.z-s.z)>.86?other:null);
    skids(s,opts.traces);
    view(s,opts);scene.cull(camera);
    renderer.render(world,camera);
  }
  return {resize,canvas,render,setQuality:scene.setQuality,reveal(){canvas.hidden=false;},dispose(){
    world.clear();
    for(const x of held)x.dispose();
    held.clear();renderer.renderLists.dispose();
  }};
}
