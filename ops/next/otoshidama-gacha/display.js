import {T,model,envelope,dispose} from '../../otoshidama-gacha/models.js?v=20261220b';
import {hardware} from '../../otoshidama-gacha/showcase.js?v=20261220b';
import {PaperStage} from '../../otoshidama-gacha/paper-stage.js?v=20261220';
import {sequence} from '../core/vault.js';
import {building,palettes} from './booth.js';
import {createBaker} from './bake.js';

const limit=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
function fit(prize,width,height,depth){
  const box=new T.Box3().setFromObject(prize),s=box.getSize(new T.Vector3());
  const scale=Math.min(width/s.x,height/s.y,depth/s.z);
  const base=new T.Group();
  if(!Number.isFinite(scale)||scale<=0)throw Error('Empty prize');
  prize.position.sub(box.getCenter(new T.Vector3()));
  base.add(prize);base.scale.setScalar(scale);
  return {base,lift:s.y*scale/2};
}
function release(object){
  object.removeFromParent();dispose(object);object.clear();
}
function makeDriver(){
  try{return hardware(document.createElement('canvas'));}
  catch{return software();}
}
const software=()=>({renderer:new PaperStage(T,document.createElement('canvas')),envMap:null});
export function display(host,items,clock,reduce,lost){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.05,70);
  const key=new T.DirectionalLight('#fff3d3',2.34);
  key.position.set(4,6,5);
  const rim=new T.DirectionalLight('#ffdfb0',1.96);
  rim.position.set(-4,2,-2);
  scene.add(key,rim,new T.HemisphereLight('#ffecc7','#926874',1.55));
  let {renderer,envMap}=makeDriver(),canvas;
  let booth,tone=-1,slots=[],objects=[],focus=null,ribbon=null;
  let pitch=.048,angle=.085,drag=null,choice=-1,w=0,h=0,af=0,animation=null,closed=false;
  const observer=new ResizeObserver(size);
  function attach(){
    scene.environment=envMap?.texture||null;
    canvas=renderer.domElement;
    canvas.setAttribute('aria-label','福の市の飾り棚。左右にドラッグして回転');
    canvas.dataset.driver=renderer.isWebGLRenderer?'gl':'paper';
    canvas.addEventListener('webglcontextlost',recover);
    host.prepend(canvas);
    canvas.onpointerdown=e=>{
      if(drag||e.button!==0||animation)return;
      canvas.setPointerCapture(e.pointerId);
      drag={x:e.clientX,y:e.clientY,id:e.pointerId,angle,pitch};
    };
    canvas.onpointermove=e=>{
      if(e.pointerId!==drag?.id)return;
      angle=drag.angle-(e.clientX-drag.x)*.0048;
      if(!focus)angle=limit(angle,-.74,.74);
      pitch=limit(drag.pitch+(e.clientY-drag.y)*.003,focus?-1:-.14,focus?1:.34);
      request();
    };
    canvas.onlostpointercapture=()=>{drag=null;};
  }
  function recover(e){
    e.preventDefault();
    if(closed)return;
    canvas.removeEventListener('webglcontextlost',recover);canvas.remove();
    renderer.dispose();envMap?.dispose();drag=null;
    ({renderer,envMap}=software());attach();size();
  }
  function size(){
    if(closed||!host.isConnected)return;
    w=Math.max(1,host.clientWidth);h=Math.max(1,host.clientHeight);
    if(renderer.isWebGLRenderer)renderer.setPixelRatio(Math.min(devicePixelRatio,1.75,Math.sqrt(1600000/(w*h))));
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();request();
  }
  function request(){
    if(!af&&!closed&&!document.hidden)af=clock.requestAnimationFrame(frame);
  }
  function draw(){
    const span=focus?Math.max(4.05,4.15/camera.aspect):Math.max(7.2,9.92/camera.aspect);
    const d=span/(2*Math.tan(Math.PI/10))+.78;
    const y=focus?2.93:2.84,z=focus?4.65:0;
    camera.position.set(d*Math.sin(angle)*Math.cos(pitch),y+Math.sin(pitch)*d,z+d*Math.cos(angle)*Math.cos(pitch));
    camera.lookAt(0,y,z);
    renderer.render(scene,camera);
  }
  function frame(){
    af=0;if(closed||document.hidden)return;
    try{
      if(animation){
        const n=limit((clock.performance.now()-animation.began)/1660);
        reveal(reduce.matches?1:n);
        if(animation)request();
      }
      if(w&&h)draw();
    }catch{lost();close();}
  }
  function turn(delta=0){
    if(animation)return;
    if(!delta){pitch=.048;angle=.085;}
    else angle=focus?angle+delta:limit(angle+delta,-.74,.74);
    request();
  }
  function prize(id,width,height,depth){
    const original=model(items[id-1]);
    return fit(original,width,height,depth);
  }
  function detail(id){
    if(animation)finish();
    if(focus){release(focus);focus=null;}
    turn();
    if(!id){request();return;}
    const {base}=prize(id,3.18,3.14,2.86);
    focus=base;focus.position.set(0,2.93,4.65);scene.add(focus);request();
  }
  function shelf(color,ids,drawer=false){
    detail(0);
    if(color!==tone){
      if(booth)release(booth);
      tone=color;slots=[];
      booth=building(T,tone,slots,sequence(931));
      createBaker(T)(booth);scene.add(booth);
      scene.background=new T.Color(palettes[tone][5]);
    }
    ids.forEach((id,i)=>{
      const bag=drawer&&i>2;
      const code=bag?-1:id;
      if(objects[i]?.code===code){objects[i].base.visible=true;return;}
      if(objects[i])release(objects[i].base);
      objects[i]=null;
      if(!code)return;
      const {base,lift}=bag?fit(envelope(),1.49,1.69,1.27):prize(code,1.7,1.75,1.37);
      const [x,y,z]=slots[i];
      base.position.set(x,y+lift,z+.12);base.rotation.y=-x*.042;
      objects[i]={code,base};scene.add(base);
    });
    request();
  }
  function reveal(p){
    const {bag,scale,start,sound}=animation;
    const lift=1-(1-limit(p*3.8))**3;
    const split=limit((p-.21)*4);
    const open=limit((p-.31)*4.6);
    const rise=limit((p-.44)*2.5);
    const up=1-(1-rise)**3;
    const fold=limit((p-.5)*3.7);
    const slide=1-fold*fold;
    ribbon.position.set(start.x*(1-lift),start.y*(1-lift)+lift*(2.9-2.8*fold),start.z*(1-lift)+lift*4.92);
    ribbon.rotation.z=.09*Math.sin(p*33)*Math.sin(Math.PI*open);
    ribbon.scale.setScalar(scale*(.41+.59*lift)*slide);
    ribbon.visible=fold<1;
    bag.userData.flap.rotation.x=-3.12*open;
    let sign=-1;
    for(const half of bag.userData.ribbon){
      half.position.set(sign*split*.87,-.005-split*split*.44,.13+.48*split);
      half.rotation.z=-sign*split*1.45;half.scale.setScalar(1-.55*split);
      half.visible=split<1;sign=1;
    }
    if(!sound.open&&open>0){sound.open=true;if(p<.55)sound.onOpen();}
    focus.visible=rise>0;
    focus.position.set(0,1.86+1.07*up+.69*Math.sin(Math.PI*rise),4.57+.12*up);
    focus.scale.setScalar(animation.itemScale*(.25+.75*up));
    focus.rotation.y=(1-up)*Math.PI*1.65;
    if(p>=1){
      release(ribbon);ribbon=null;
      const cb=animation.done;animation=null;cb();
    }
  }
  function open(which,id,onOpen,done){
    detail(id);angle=0;pitch=.023;
    const bag=envelope(),gift=fit(bag,2.58,2.87,1.96);
    choice=which+3;
    ribbon=gift.base;scene.add(ribbon);
    const start=objects[choice].base.position.clone();
    objects[choice].base.visible=false;
    animation={began:clock.performance.now(),itemScale:focus.scale.x,scale:ribbon.scale.x,
      sound:{onOpen},done,bag,start};
    reveal(0);request();
  }
  function finish(){
    if(!animation)return;
    reveal(1);request();
  }
  function photo(){
    if(!w||!h||closed||animation)return;
    const out=document.createElement('canvas');out.width=out.height=1200;
    const brush=out.getContext('2d');
    try{
      if(renderer.isWebGLRenderer)renderer.setPixelRatio(1);
      renderer.setSize(1200,1200,false);
      camera.aspect=1;camera.updateProjectionMatrix();draw();
      brush.drawImage(canvas,0,0,1200,1200);
      brush.fillStyle='#ffedbf';brush.textAlign='center';
      brush.font='bold 32px serif';brush.fillText('福 の 市　 /　お 年 玉 ガ チ ャ',600,85);
      brush.font='22px system-ui';brush.fillText('ASOBIROOM　・　ゲーム内の展示品',600,1140);
    }finally{size();}
    return out;
  }
  function visibility(){
    if(document.hidden){clock.cancelAnimationFrame(af);af=0;}
    else request();
  }
  function close(){
    if(closed)return;
    closed=true;animation=null;clock.cancelAnimationFrame(af);observer.disconnect();
    document.removeEventListener('visibilitychange',visibility);
    canvas.removeEventListener('webglcontextlost',recover);
    dispose(scene);scene.clear();envMap?.dispose();renderer.dispose();
    renderer.forceContextLoss?.();canvas.remove();
  }
  attach();observer.observe(host);document.addEventListener('visibilitychange',visibility);
  return {shelf,detail,turn,open,finish,photo,close,size};
}
