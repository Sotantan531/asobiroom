import {harbour} from './harbor.js';
import {overhead} from './overhead.js';
import {clamp} from './port.js';
import {cars} from './logbook.js';

// The renderer is shared with the original yard. A trial scene owns its
// instanced geometry, temporary textures and lamps, not the original car.
export async function openView(book,changed){
  const box=document.getElementById('stage');
  let base,renderer,scene,course,shade=-1;
  let w,h,dpr=1,step=1,checks=0,start=0,frames=0,quality=-1;
  let lost=false,last=null,choice=0,drawnFlat=false;
  const surface=document.createElement('canvas');
  // The renderer uses the same context we have just tested. On iOS
  // do not keep a second GPU surface alive while opening the garage.
  const context=surface.getContext('webgl2',{
    alpha:false,antialias:!matchMedia('(max-width:680px)').matches,
    powerPreference:'high-performance'
  });
  if(context){
    surface.dataset.yard='';surface.hidden=true;box.append(surface);
    try{
      base=await import('./endless.js');
      renderer=base.renderer;
      renderer.domElement.addEventListener('webglcontextlost',e=>{
        e.preventDefault();lost=true;
        if(!scene){
          base.garage();changed(true);return;
        }
        const spec=course,state=last;
        open(spec,true);if(state)paint(...state);
        changed(false);
      });
      renderer.domElement.addEventListener('webglcontextrestored',()=>{
        lost=false;
      });
    }catch{
      surface.remove();
    }
  }
  function resize(){
    if(!scene)return;
    w=box.clientWidth||innerWidth;h=box.clientHeight||innerHeight;
    const q=book().quality;
    if(quality!==q){step=1;quality=q;checks=start=frames=0;}
    // Cap the pixel budget first, then adapt in small steps to sustained
    // frame drops or headroom. No effect on controls or simulation ticks.
    const limit=[1.6,1,1.5,2,2.75][q];
    const area=[1820000,800000,2100000,3200000,5500000][q];
    const next=Math.max(.6,Math.min(devicePixelRatio||1,limit,Math.sqrt(area/(w*h)))*step);
    dpr=Math.round(next*100)/100;scene.setQuality?.(q);scene.resize(w,h,dpr);
  }
  function sample(now){
    const q=book().quality;
    if(!start||now-start>4100){start=now;frames=0;return;}
    frames++;
    const span=now-start;
    if(span<1450)return;
    const fps=1000*frames/span;
    frames=0;start=now;
    const cap=q===1?30:60;
    if(fps<cap*.72&&step>.7){
      // Allocation can be more expensive than drawing on some GPUs.
      // For a severe deficit make one adjustment, never three stalls.
      const next=fps<cap*.4?.7:Math.max(.7,Math.round((step-.1)*100)/100);
      if(step!==next){step=next;resize();}
      checks=0;
    }
    else if(fps>=cap*.95&&step<1){if(++checks>=3){step=Math.min(1,step+.05);checks=0;resize();}}
    else checks=0;
  }
  function close(){
    if(scene){scene.dispose();scene=null;}
    last=course=null;
  }
  function open(spec,force=false){
    const color=cars[book().color][2];
    const flat=!renderer||lost||choice===1;
    if(!force&&scene&&drawnFlat===flat&&shade===color&&course.mode===spec.mode&&
        course.seed===spec.seed&&course.code===spec.code)return;
    drawnFlat=flat;
    close();course=spec;shade=color;start=frames=checks=0;
    if(renderer)renderer.domElement.hidden=flat;
    if(flat)scene=overhead(box,spec,shade);
    else scene=harbour(base,spec,shade);
    resize();scene.reveal();
  }
  function paint(s,opt){
    if(!scene)return;
    last=[s,opt];
    scene.render(s,opt);
  }
  addEventListener('resize',()=>{
    if(!scene)return;
    resize();if(last)paint(...last);
  });
  function photo(width,height){
    if(!scene||!last)return;
    if(width&&height){
      // A temporary render of the same frame composes the whole car
      // for the chosen print size, including on a portrait phone.
      try{
        scene.resize(width,height,1);
        scene.render(last[0],{mode:'print',angle:last[1].angle||.81});
        const image=document.createElement('canvas');
        image.width=width;image.height=height;
        image.getContext('2d').drawImage(scene.canvas,0,0);
        return image;
      }finally{scene.resize(w,h,dpr);paint(...last);}
    }
    paint(...last);
    const canvas=document.createElement('canvas');
    const image=scene.canvas;
    const scale=Math.min(1,1500/Math.max(image.width,image.height));
    canvas.width=Math.round(image.width*scale);
    canvas.height=Math.round(image.height*scale);
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    return canvas;
  }
  return {open,paint,photo,sample,resize,base,stage:box,
    get available(){return !!renderer&&!lost;},
    get flat(){return !this.available||choice===1;},
    toggle(){
      choice=1-choice;
      if(course){const p=last;open(course,true);if(p)paint(...p);}
    },
    endless(reverse){
      if(!this.available)return;
      close();renderer.domElement.hidden=false;
      base.launch(reverse);
    },
    leave(){base?.garage();},
    destroy(){close();base?.dispose();}
  };
}
