import * as T from '/dev/refresh/billiards/vendor/three.module.min.js';
import {blocked} from '/dev/sector-03/floor.js';
import {progress} from './patrol.js';

// Five hardware modules are unnecessary for the original shift. Load from
// DEV while reading the briefing, before consuming any play or time.
let tagBoard,disposeTree,sign,booth;
export async function prepareStudio(){
  if(booth)return;
  const [props,studio]=await Promise.all([import('./cassette.js'),import('./booth.js')]);
  ({tagBoard,disposeTree,sign}=props);
  booth=studio.booth;
}

export function shiftView(scene,renderer,camera,createMannequin) {
  let shift=null,display=null,signboard=null,tags=[],shadow=null,upper=null;
  const heading=new T.Vector3();
  function downstairs(s,t,prefs) {
    if(shift!==s.shift) {
      if(display)disposeTree(display);
      shift=s.shift;
      display=null;signboard=null;tags=[];
      if(shift) {
        display=new T.Group();scene.add(display);
        tags=shift.badges.map(b=>tagBoard(display,b));
        signboard=new T.Mesh(new T.PlaneGeometry(1.32,.45),
          sign('放 送 室','Ａ　Ｂ　Ｃ　／　Ｍ３','#133732','#b4ffe6'));
        signboard.position.set(0,2.003,-14.831);display.add(signboard);
      }
    }
    if(display) {
      for(const [i,b] of shift.badges.entries()) {
        const item=tags[i];
        item.visible=!b.picked;
        if(!item.visible)continue;
        item.rotation.y=Math.atan2(s.player.x-b.x,s.player.z-b.z);
      }
      signboard.material.color.setScalar(progress(s)===3?1:.41);
    }
    if(upper&&s.phase==='menu'){
      upper.dispose();upper=null;
    }
  }
  function underGlass(s,t,prefs) {
    // A ninth figure lives in the floor pass alone. Never include it in
    // collision, scores or the list of enemies. No flash or sudden cut.
    if(s.phase!=='play'||s.count<4||s.count>6||prefs.reduce)return;
    const p=s.player;
    if(p.pitch>.11||Math.sin(t*.59)<-.43)return;
    camera.getWorldDirection(heading);
    const x=p.x+2.41*heading.x-.34*heading.z,z=p.z+2.41*heading.z+.34*heading.x;
    if(blocked(x,z,.41))return;
    if(!shadow){shadow=createMannequin(2);scene.add(shadow.root);}
    shadow.root.visible=true;
    shadow.root.position.set(x,0,z);
    shadow.root.rotation.y=-p.yaw;
    shadow.update(t,0,0,0,-.19,.94);
  }
  function hide(){if(shadow)shadow.root.visible=false;}
  function upstairs(s,t,prefs,aspect) {
    if(!upper)upper=booth(renderer,createMannequin);
    upper.draw(camera,s,t,prefs,aspect);
  }
  function dispose(){
    if(shadow){scene.remove(shadow.root);shadow.dispose();}
    if(display)disposeTree(display);
    upper?.dispose();
  }
  return {downstairs,upstairs,underGlass,hide,dispose};
}
