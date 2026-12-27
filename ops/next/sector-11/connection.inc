function renderXi() {
  cover?.move(camera.position,camera);
  xi?.draw();
  renderer.render(scene,camera);
}
const gameXI={
  T:THREE,scene,renderer,camera,staticRoot,lightPoints,templates,prefs,mapCanvas,world:canvas,cover,titleStatue,
  materials:{...M,chapelWood,chapelCloth},
  map:{rooms,free,clear,line,initial,nearCell,point,field,neighbors,spawn,gate,roomAt,grid,walls:wallSegs,colliders,heightAt},
  get player(){return p;},
  get yaw(){return yaw;},
  get pitch(){return pitch;},
  get time(){return clock;},
  get state(){return state;},
  get death(){return deathReason;},
  get field(){return playerField;},
  get enemies(){return enemies;},
  get traps(){return traps;},
  get sites(){return switches;},
  relative,begin:start,title:home,pause,updateGate,render:renderXi,notice:flashNotice,
  challenge(level){
    if(!menuLevel)menuLevel=prefs.level;
    prefs.level=level;
  },
  restore(pos,t){
    p={x:pos.x,z:pos.z};
    clock=t;
    navClock=-1;
  },
  turn(a){
    yaw=a;pitch=0;
    camera.rotation.set(pitch,yaw,0,'YXZ');
  },
  hold(){
    state='inspect';
    musicStop();releaseLock();resetInputs();
  },
  release(){
    if(state!=='inspect')return;
    state='play';audioInit();last=performance.now();
    if(matchMedia('(pointer:fine)').matches)requestLock();
  },
  observe(){
    state='operator';
    musicStop();releaseLock();resetInputs();hideModal();
    $('#menu').hidden=true;$('#hud').hidden=true;
  }
};
if(watch){
  try{xi=watch.attach(gameXI);}
  catch(error){console.warn('残響調査を初期化できません。',error);}
}
if(!xi){
  $('#xi-file').hidden=true;
  $('#xi-survey').textContent='調査を再読込';
  $('#xi-survey').disabled=false;
  $('#xi-survey').onclick=()=>location.reload();
}
