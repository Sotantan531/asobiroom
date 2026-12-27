import {cutout} from './paper.js';

const labels=['自動','省電力','標準','高画質','最高画質'];
const scale=[1.52,1,1.42,1.93,2.5],frames=[60,30,60,60,120];
export function projection(place,label,media,isIdle){
  let quality=0,level=0,serial=0,canvas,engine;
  let low=false,flat=true,dpr=1,failed=false,visited=false;
  let old,request=null,mark=-1,drawn=-1,cost=0,samples=0,higher=0,stamp='';
  const disabled=()=>failed||quality===1;
  const badge=()=>label(labels[quality]+(flat?'・2D':'・3D'));
  function draw(state,must=false){
    old=state;
    const now=performance.now(),elapsed=now-drawn;
    if(!engine||document.hidden)return;
    const signature=state.phase+(state.marks?.join(',')??'');
    if(!must&&stamp===signature&&(media.matches||
      elapsed+1<1000/Math.min(state.menu?30:120,frames[quality])))return;
    const w=place.clientWidth,h=place.clientHeight;
    if(!w||!h)return;
    if(!quality&&!flat&&mark>0&&now-mark<440&&drawn===mark&&stamp===signature){
      const target=state.menu?48:28;
      cost+=Math.min(400,elapsed);
      if(++samples>=14){
        const mean=cost/samples;
        if(mean>target&&dpr>.82)dpr=Math.max(.82,dpr-.22);
        else if(mean<target*.68&&dpr<Math.min(scale[0],devicePixelRatio)&&++higher>=3){dpr+=.0625;higher=0;}
        if(mean>115&&!state.menu&&dpr<=.84){failed=true;replace();return;}
        samples=0;cost=0;
      }
    }
    const resolution=Math.min(dpr,devicePixelRatio,Math.sqrt((flat?2200000:3750000)/(w*h)));
    try{engine.draw({...state,reduced:media.matches},w,h,resolution);}
    catch(err){
      if(flat)throw err;
      failed=true;replace();return;
    }
    stamp=signature;
    mark=drawn=now;
  }
  function connect(make,mode){
    const node=document.createElement('canvas');
    node.setAttribute('aria-hidden','true');
    low=quality===0||quality===2;
    const formed=make(node,level,low,()=>{
      if(node!==canvas)return;
      failed=true;replace();
    });
    engine?.dispose();
    engine=formed;
    canvas=node;
    flat=mode;
    visited=true;
    samples=cost=higher=0;
    mark=drawn=-1;dpr=scale[quality];
    place.replaceChildren(node);badge();
    if(old)draw(old,true);
  }
  function replace(){
    const n=++serial;
    request=null;
    connect(cutout,true);
    if(disabled())return;
    import('./depot.js').then(({make})=>{
      if(serial!==n)return;
      request=()=>{
        request=null;
        if(n!==serial)return;
        try{connect(make,false);}
        catch{failed=true;connect(cutout,true);}
      };
      // Compiling a renderer between the bell and the shot would corrupt
      // a timing sample. Leave the fallback in place until a safe point.
      if(isIdle())request();
    }).catch(()=>{if(n===serial)failed=true;});
  }
  const resize=new ResizeObserver(()=>{if(engine&&old)draw(old,true);});
  resize.observe(place);
  return {
    set(i,n=quality){
      const change=n!==quality||level!==i||!engine;
      if(quality!==n)failed=false;
      level=i;quality=n;
      if(change)replace();else request?.();
    },
    idle(){if(isIdle())request?.();},
    get quality(){return quality;},
    get canvas(){return canvas;},
    get flat(){return flat;},
    draw,
    release(){
      serial++;request=null;
      engine?.dispose();engine=null;
      if(visited)place.replaceChildren();
      canvas=old=null;
    }
  };
}
