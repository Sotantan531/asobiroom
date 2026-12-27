const key='asobiroom.dev.trick-shot.controls.v1';
const $=id=>document.getElementById(id);
const scales=[.8,.9,1,1.1,1.2];
const choices={tsLeft:false,tsReduce:false,tsContrast:false,tsVibe:false};
const digits=[.1,.5,1,5];
const fresh=()=>({v:1,sensitivity:1,angle:.5,power:.1,...choices});
const valid=data=>data&&Object.keys(data).sort().join(' ')===Object.keys(fresh()).sort().join(' ')&&
  data.v===1&&scales.includes(data.sensitivity)&&digits.includes(data.angle)&&[.1,1,5].includes(data.power)&&
  Object.keys(choices).every(k=>typeof data[k]==='boolean');

export function settings(api){
  let original,warning=false;
  const {tune}=api.controls;
  function protect(){
    warning=true;
    $('tsLocalOnly').hidden=false;
  }
  function load(){
    try{
      original=localStorage.getItem(key);
      if(original==null)return fresh();
      const data=JSON.parse(original);
      if(valid(data))return data;
    }catch{}
    protect();
    return fresh();
  }
  const data=load();
  function refresh(){
    for(const id of ['tsLeft','tsReduce','tsContrast'])$('app').classList.toggle(id,data[id]);
    tune.sensitivity=data.sensitivity;
    tune.angle=data.angle;
    tune.power=data.power;
  }
  function save(){
    if(warning)return;
    try{
      if(localStorage.getItem(key)!==original)return protect();
      const raw=JSON.stringify(data);
      localStorage.setItem(key,raw);
      original=raw;
    }catch{protect();}
  }
  const supported=typeof navigator.vibrate==='function';
  $('tsVibe').parentElement.hidden=!supported;
  for(const id of Object.keys(choices)){
    $(id).checked=data[id];
    $(id).onchange=e=>{
      data[id]=e.target.checked;
      if(id==='tsVibe'&&data[id]&&supported)navigator.vibrate(15);
      refresh();save();
    };
  }
  const picker=$('tsScale');
  picker.value=String(data.sensitivity);
  picker.onchange=()=>{
    if(scales.includes(Number(picker.value)))data.sensitivity=Number(picker.value);
    refresh();save();
  };
  refresh();
  return {
    changed(){
      data.angle=tune.angle;data.power=tune.power;
      save();
    },
    buzz(kind){
      if(!supported||!data.tsVibe||document.hidden||api.time.paused||api.page!=='play')return;
      if(kind==='hook')navigator.vibrate(12);
      if(kind==='clear'||kind==='rack')navigator.vibrate([12,30,20]);
    }
  };
}
