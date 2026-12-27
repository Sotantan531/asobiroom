import {mini} from './mini.js';

export function view(container,settings){
  let stage=null,canvas,live=true,frame=null,revision=0;
  const observer=new ResizeObserver(()=>redraw());
  observer.observe(container);
  function create(){
    canvas=document.createElement('canvas');
    canvas.setAttribute('role','img');
    canvas.id='spireCanvas';
    canvas.setAttribute('aria-label','逆さの塔。道の封印、装備、戦いを表示');
    container.replaceChildren(canvas);
  }
  function render(data,ani=false){
    frame=data;
    if(!stage||!live||!data||!container.clientWidth||!container.clientHeight)return;
    try{stage.draw(frame,container.clientWidth,container.clientHeight,ani);}
    catch(error){
      if(canvas.dataset.engine==='canvas')throw error;
      backup();return;
    }
    canvas.dataset.ready='1';
  }
  const redraw=()=>render(frame);
  function backup(){
    if(!live)return;
    stage?.dispose();stage=null;
    create();
    stage=mini(canvas,settings);canvas.dataset.engine='canvas';
    redraw();
  }
  let delay=0;
  async function open(){
    const token=++revision;
    try{
      create();
      const requestCanvas=canvas;
      const gl=canvas.getContext('webgl2',{alpha:false,powerPreference:'low-power',antialias:true});
      if(!gl)return backup();
      canvas.dataset.engine='webgl';
      const module=import('./scene.js');
      delay=setTimeout(()=>{if(live&&revision===token&&!stage)backup();},1150);
      const {scene3D}=await module;
      if(!live||revision!==token)return;
      clearTimeout(delay);
      if(canvas!==requestCanvas){
        stage?.dispose();stage=null;
        canvas=requestCanvas;
        container.replaceChildren(canvas);
      }
      canvas.addEventListener('webglcontextlost',event=>{
        event.preventDefault();
        if(token===revision&&live)backup();
      },{once:true});
      stage=scene3D(canvas,gl,settings);
      canvas.dataset.engine='webgl';
      redraw();
    }catch{
      clearTimeout(delay);
      if(live&&token===revision)backup();
    }
  }
  open();
  return {
    render,redraw,
    ready:()=>!!stage,
    door(event){
      if(!stage||frame?.kind!=='gates')return -1;
      const rect=canvas.getBoundingClientRect();
      return stage.pick((event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height,frame);
    },
    copy(ctx,x,y,w,h){
      if(!stage||!frame)return false;
      // Frame the photograph at the requested aspect, including wide cards.
      // Read the drawing buffer immediately and restore the live camera.
      try{
        stage.draw(frame,w,h,false,true);
        ctx.drawImage(canvas,x,y,w,h);
        return true;
      }finally{redraw();}
    },
    dispose(){
      live=false;clearTimeout(delay);
      revision++;
      observer.disconnect();
      stage?.dispose();
      if(canvas?.dataset.engine==='webgl')canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
      container.replaceChildren();stage=frame=canvas=null;
    }
  };
}
