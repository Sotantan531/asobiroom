/* Only inserted into an offline frame of the DEV chamber, no deployed hooks. */
window.xiFilm={
  order(seed) {
    prefs.level='easy'
    start({level:'easy',role:'solo',seed})
    playerUpdate(1/60)
  },
  sample(){
    const run=xi.report()
    const s=switches[run.index]
    const nearest=enemies.reduce((a,b)=>dist(a,p)<dist(b,p)?a:b)
    return {state,clock,x:p.x,z:p.z,yaw,scanUntil,probe:run.index,near:dist(nearest,p),id:nearest.id,
      site:s&&{room:s.zone,d:dist(p,s),mark:s.mark,tool:s.phenomenon,dial:s.frequency,amount:s.reading}}
  },
  march(limit=3000,depth=0,dt=.06667){
    const key=(code,down=true)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
    const tap=code=>{key(code);key(code,false)}
    let steps=0
    for(;steps<limit&&state==='play';steps++){
      tap('KeyF')
      if(getTarget()){tap('KeyE');break}
      if(p.z<depth)break
      const hazard=traps.some(t=>t.mode>0&&!hitRect(p.x,p.z,.26,t)&&
        [.6,.87,1.13,1.4].some(d=>hitRect(p.x-Math.sin(yaw)*d,p.z-Math.cos(yaw)*d,.27,t)))
      const run=xi.report()
      const near=enemies.some(e=>e.type==='chase'&&dist(e,p)<5.7&&!enemyVisible(e))
      if(near&&run.cooldown<=clock)tap('KeyC')
      const rush=near&&run.shutter<=clock
      if(!hazard)key('KeyW')
      if(rush)key('ShiftLeft')
      playerUpdate(dt)
      if(rush)key('ShiftLeft',false)
      if(!hazard)key('KeyW',false)
    }
    return {...this.sample(),steps}
  },
  walk(ticks){
    for(let i=0;i<ticks&&state==='play';i++)playerUpdate(1/120)
    return this.sample()
  },
  paint(ticks){
    if(ticks)this.walk(ticks)
    renderXi();radarDraw();scanOverlay()
    return this.sample()
  }
};
