import {mini} from './mini.js';

export function view(container,settings){
  let stage=null,canvas,live=true,frame=null,revision=0;
  const observer=new ResizeObserver(()=>redraw());
  observer.observe(container);
  function create(){
    canvas=document.createElement('canvas');
    canvas.setAttribute('role','img');
    canvas.id='waveField';
    canvas.setAttribute('aria-label','青波球場。投球、打球の軌道、走者と守備位置を表示');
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
    stage=mini(canvas);canvas.dataset.engine='canvas';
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
      const module=import('./arena.js');
      delay=setTimeout(()=>{if(live&&revision===token&&!stage)backup();},1150);
      const {arena}=await module;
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
      stage=arena(canvas,gl,settings);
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
    copy(ctx,x,y,w,h){
      if(!stage||!frame)return false;
      redraw();
      const scale=Math.max(w/canvas.width,h/canvas.height);
      ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
      ctx.drawImage(canvas,x+(w-canvas.width*scale)/2,y+(h-canvas.height*scale)/2,
        canvas.width*scale,canvas.height*scale);
      ctx.restore();return true;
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
