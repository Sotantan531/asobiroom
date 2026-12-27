import {acoustics} from '../sector-common/spatial.js';
import {dist} from './mission.js';

export function acoustics11(api){
  const fx=acoustics(.58);
  let echo=0;
  const timers=new Set();
  const enabled=()=>api.prefs.sound&&(api.prefs.spatial||api.state==='inspect'||api.state==='operator');
  function begin() {
    if(api.prefs.sound)fx.start(false);
  }
  function hear(name,number=0){
    if(!api.prefs.sound)return;
    if(api.state==='operator')begin();
    if(name==='pulses'){
      for(const t of timers)clearTimeout(t);
      timers.clear();
      for(let i=0;i<number;i++){
        const timer=setTimeout(()=>{
          timers.delete(timer);
          if(!document.hidden&&enabled())fx.play('knock',null,.45,false,1.4);
        },i*375);
        timers.add(timer);
      }
    }else fx.play(name,null,name==='relay'?.4:.28);
  }
  function frame(run){
    if(!enabled())return;
    const {player:p,time:t}=api;
    fx.listen({x:p.x,y:1.64,z:p.z,yaw:-api.yaw,pitch:api.pitch});
    for(const e of api.enemies){
      const distance=dist(p,e);
      if(distance>=17||!e.moving||t<(e.nextTap||0))continue;
      e.nextTap=t+(e.type==='block'?.51:.398);
      const wall=!api.map.line(p,e,.06);
      fx.play(e.type==='block'?'creak':'heavy',e,wall?.26:.46,wall,1+e.id*.061);
    }
    const site=run?.sites[run.index];
    if(!site||t<echo||site.on||dist(p,site)>13)return;
    echo=t+2.51;
    const kind=site.phenomenon;
    fx.play(['knock','water','hiss'][kind],{...site,y:1.49},.43,!api.map.line(p,site,.04),.81+kind*.08);
  }
  function close(){
    for(const t of timers)clearTimeout(t);
    timers.clear();echo=0;fx.close();
  }
  return {begin,hear,frame,close,pause:fx.pause,resume:fx.resume};
}
