/* Inserted by test-browser.py in a local HTML fixture only. */
const probe={
  render(){
    if(state==='menu')frame(25);
    else if(state==='play'){renderXi();radarDraw();scanOverlay();}
  },
  detail(){
    const run=xi?.report(),s=run&&switches[run.index];
    return {state,mode:run?.role||'classic',clock,x:p.x,z:p.z,yaw,step:run?.index,
      notes:run?.notes,misses:run?.misses,assist:run?.assist,resumed:run?.resumed,seed:run?.seed,
      alarm:run?.alarm,shutter:run?.shutter,cooldown:run?.cooldown,tally:count(),
      site:s&&{room:s.zone,d:dist(p,s),mark:s.mark,tool:s.phenomenon,dial:s.frequency,amount:s.reading},
      enemies:enemies.map(e=>({d:dist(p,e),type:e.type,moving:e.moving,seen:e.seen})),
      projection:renderer.info&&{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,...renderer.info.memory},
      death:deathReason,selected:!!getTarget()};
  },
  order(level,seed,role='solo'){
    prefs.level=level;
    start({level,seed,role});
    playerUpdate(1/60);
  },
  step(n=1,dt=1/30){
    for(let i=0;i<n&&state==='play';i++)playerUpdate(dt);
    return probe.detail();
  },
  time(t){clock=t;},
  advance(){
    const s=switches.find(q=>!q.on);
    if(!s){probe.warp(gate.x,gate.z-.91,PI);return;}
    if(s.stand)probe.warp(s.stand.x,s.stand.z,Math.atan2(s.normal.x,s.normal.z));
    else {
      const pos=point(nearCell(s.x+s.normal.x,s.z+s.normal.z));
      probe.warp(pos.x,pos.z,Math.atan2(pos.x-s.x,pos.z-s.z));
    }
    return probe.detail();
  },
  warp(x,z,a){
    if(!clear(x,z,.28))throw Error('blocked test position '+x+','+z);
    p={x,z};yaw=a;pitch=0;navClock=-1;
    camera.position.set(x,1.64,z);camera.rotation.set(pitch,yaw,0,'YXZ');
    lights(p);updateHUD();
  },
  near(){
    const spot={x:p.x,z:p.z-4.51},e=enemies[0];
    if(!clear(spot.x,spot.z,.36))throw Error('blocked target');
    e.x=spot.x;e.z=spot.z;e.model.position.set(e.x,0,e.z);updateHUD();
  },
  trap(){
    const t=traps.find(m=>m.kind!=='grate'&&clear(m.x,m.z,.28));
    const period=prefs.level==='easy'?10:prefs.level==='hard'?7.8:9;
    clock=(period*3-t.offset-.7)%period;
    probe.warp(t.x,t.z,0);playerUpdate(.05);
  },
  walk(){
    const key=(code,down=true)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}));
    const tap=code=>{key(code);key(code,false);};
    const dt=.06667;
    let turns=0,waiting=0,observations=0,metres=0;
    const from=clock;
    resetInputs();
    const previous=[p.x,p.z];
    let sprint=false,panic=0;
    for(let n=0;n<3000&&state==='play';n++) {
      tap('KeyF');
      const arrived=getTarget()||allOn&&dist(p,gate)<1.87;
      if(arrived)break;
      let wait=false;
      for(const t of traps) {
        const ahead=[.6,.87,1.13,1.4].some(d=>hitRect(p.x-Math.sin(yaw)*d,p.z-Math.cos(yaw)*d,.27,t));
        if(ahead&&t.mode>0&&!hitRect(p.x,p.z,.26,t)){wait=true;break;}
      }
      const nearest=enemies.filter(e=>e.type==='chase').sort((a,b)=>dist(a,p)-dist(b,p))[0];
      const threat=nearest&&dist(nearest,p)<5.7&&!enemyVisible(nearest);
      if(threat){
        const run=xi.report();
        if(run.cooldown<=clock){tap('KeyC');observations++;}
        else if(run.shutter<=clock)panic=clock+2.5;
      }
      if(wait)waiting++;
      const back=threat&&panic>clock&&dist(nearest,p)<3.1;
      const forward=back?'KeyS':'KeyW';
      if(back){
        const angle=yaw+PI;
        gameXI.turn(angle);turns++;
      }
      sprint=!back&&!wait&&panic>clock;
      if(sprint)key('ShiftLeft');
      if(!wait)key(forward);
      if(wait)previous[0]=-500;
      if(!wait&&n%30===0&&clock>from+4&&Math.hypot(previous[0]-p.x,previous[1]-p.z)<.041)break;
      if(!wait&&n%30===0){previous[0]=p.x;previous[1]=p.z;}
      const x=p.x,z=p.z;
      playerUpdate(dt);
      metres+=Math.hypot(p.x-x,p.z-z);
      if(sprint)key('ShiftLeft',false);
      if(!wait)key(forward,false);
    }
    resetInputs();
    if(state==='play'&&(getTarget()||allOn&&dist(p,gate)<1.87))tap('KeyE');
    return {...probe.detail(),wait:waiting,turns,metres,observations};
  },
  async mapTests(){
    const {mounts,navigation,sequence,levels}=await import('/sector-11/next/xi-tests/mission.js');
    const map=gameXI.map,options=mounts(map);
    let seeds=0,paths=0;
    for(const level of levels)for(let n=1;n<=600;n++){
      const sites=sequence(options,level,n);
      if(new Set(sites.map(s=>s.zone)).size!==sites.length||
         new Set(sites.map(s=>s.phenomenon)).size!==3)throw Error('bad seed '+level+'/'+n);
      seeds++;
    }
    for(const source of [spawn,...options.map(q=>q.stand)])for(const dest of [...options,gate]){
      const position={...source};
      const route=navigation(map);
      let stuck=0;
      while(dist(position,dest)>1.78||!line(position,dest,.025)){
        const goal=route(position,dest).target;
        const d=dist(position,goal);
        const speed=Math.min(1,.172/Math.max(.01,d));
        slide(position,speed*(goal.x-position.x),speed*(goal.z-position.z),.28);
        if(++stuck>1300)throw Error('navigation '+JSON.stringify({source,dest,position,goal}));
      }
      paths++;
    }
    return {seeds,paths,rooms:options.map(q=>q.zone)};
  },
};
window.fixture=probe;
