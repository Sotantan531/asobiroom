// Separate the presentation budget from the fixed simulation tick.
export const profiles={
  auto:    {name:'自動',     fps:120,pixels:985000,dpr:1.54,shadow:512},
  eco:     {name:'省電力',   fps:30,pixels:415000,dpr:1,shadow:0},
  standard:{name:'標準',     fps:60,pixels:1050000,dpr:1.55,shadow:512},
  high:    {name:'高画質',   fps:60,pixels:2150000,dpr:2,shadow:1024},
  ultra:   {name:'最高画質', fps:120,pixels:3800000,dpr:2.5,shadow:1536},
};
export const validQuality=key=>typeof key==='string'&&Object.hasOwn(profiles,key);

export function cadence(mode){
  const budget=1000/profiles[mode].fps;
  let at=0;
  function ready(t){
    if(at&&t<at-1)return false;
    at=at&&t<at+budget?at+budget:t+budget;
    return true;
  }
  return {ready,reset(){at=0;}};
}

export function output(mode) {
  const {pixels,dpr}=profiles[mode];
  let previous=-1,base=1,ratio=1,minimum=1,cost=0,frames=0,slow=0;
  function size(w,h,device){
    base=Math.min(Math.max(.01,device||1),dpr,Math.sqrt(pixels/(w*h)));
    minimum=Math.min(base,Math.max(Math.min(base*.65,.85),Math.min(w,h)<565?.69:.52));
    ratio=base;previous=-1;cost=frames=slow=0;
    return ratio;
  }
  function update(t) {
    const last=previous,elapsed=t-last;
    previous=t;
    if(mode!=='auto'||last<=0||elapsed<=0||elapsed>3500){
      if(elapsed>3500)cost=frames=slow=0;
      return ratio;
    }
    slow=elapsed>=155?slow+1:0;
    frames++;cost+=elapsed;
    if(slow>=4){
      ratio=Math.max(minimum,ratio*.78);cost=frames=slow=0;
    }else if(frames>=80){
      const ms=cost/frames;
      if(ms>25)ratio=Math.max(minimum,ratio*.88);
      if(ms<18)ratio=Math.min(base,ratio*1.08);
      frames=cost=slow=0;
    }
    return ratio;
  }
  return {size,update};
}
