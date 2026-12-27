import {arc,cell,crosses,gap,heading,line,move,pitch,route} from './corridor.js';

const pos = p => ({x:p.x,z:p.z});
const patrol = [[5,1],[1,1],[3,5],[6,6],[9,5],[11,9],[7,9],[1,9],[1,5],[6,3],[9,1],[11,3]]
  .map(([c,r])=>cell(c,r));
const centre = p => cell(Math.round(p.x/pitch),Math.round(p.z/pitch));
const facing = (observer,target,angle) => Math.abs(arc(observer.yaw,heading(observer,target))) < angle;

export function inspector(g,emit,roll) {
  const hard = g.mode === 'red';
  const h = g.enemy = {
    ...cell(5,3),yaw:0,walk:0,mode:'patrol',target:patrol[0],alert:0,visible:false,velocity:0
  };
  let marker=0, path=[], nextPlan=0, nextCheck=0, lastSeen=-Infinity;
  let soundUntil=0, strength=0, checkSlot=null, searchUntil=0, turns=0, foot=0;
  const suspicion = new Map(); // observations, independent of the player's actual visits
  function setTarget(mode,p) {
    if (h.mode !== mode || gap(h.target,p)>1.5) { path=[];nextPlan=0; }
    h.mode=mode;h.target=pos(p);
  }
  function hear(point,range,force=false) {
    if (g.mode==='tour' || (h.mode==='pursue' && g.time-lastSeen<.82)) return false;
    const attenuate=line(g,h,point,0,true) ? 1 : .63;
    const doors=g.doors.reduce((v,d)=>crosses(d,h,point,.22)?v*.72:v,1);
    const reach=range*(hard?1.28:1)*attenuate*doors;
    const relative=1-gap(h,point)/reach;
    if (!force && (relative<0 || (g.time<soundUntil && relative<strength*.9))) return false;
    if (h.mode==='inspect' && checkSlot && !force) return false;
    soundUntil=g.time+1.3;strength=relative;
    setTarget('listen',point);
    return true;
  }
  function sawLocker(slot) {
    if (g.mode==='tour') return;
    const witness=gap(h,g.player)<12 && facing(h,g.player,1.18) && line(g,h,g.player);
    if (witness || (h.mode==='pursue' && g.time-lastSeen<1.35)) {
      suspicion.set(slot,2);
      inspect(slot);
      emit('warn','隠れるところを見られた。すぐに出て逃げよう');
    } else if (gap(h,slot)<7.3 && line(g,h,slot,0,true)) {
      suspicion.set(slot,Math.min(2,(suspicion.get(slot)||0)+1));
      hear(centre(slot),7);
    }
  }
  function inspect(slot) {
    checkSlot=slot;
    setTarget('inspect',centre(slot));
  }
  function look(dt) {
    const p=g.player, d=gap(h,p), unobstructed=!g.hidden && d<17 && line(g,h,p);
    const near=d<1.65, cone=facing(h,p,hard?1.17:1.02);
    const beam=unobstructed && g.light && facing(p,h,.51) && Math.abs(p.pitch)<.57;
    // A lamp in the inspector's eyes is more conspicuous than a body. A
    // flashlight behind it can cause an investigation but isn't direct sight.
    const bright=g.light || g.running || g.armed;
    h.visible=unobstructed && (near || (cone && d<(beam?16:bright?11.8:6.6)));
    if (h.visible) {
      const rate=(near?4:beam?3.4:bright?1.48:1.05)*(hard?1.52:1);
      h.alert=Math.min(1,h.alert+dt*rate);
      if (h.alert>=1 || (h.mode==='pursue' && g.time-lastSeen<2)) {
        if (h.mode!=='pursue') {
          g.chases++;
          emit('chase',pos(h));
        }
        checkSlot=null; lastSeen=g.time;
        setTarget('pursue',p);
      }
    } else {
      h.alert=Math.max(0,h.alert-dt*.52);
      if (beam && !cone && g.time>nextCheck && d<8 && h.mode==='patrol') {
        nextCheck=g.time+2;
        setTarget('listen',p);
      }
    }
    if (unobstructed && d<.94 && !g.hidden) g.outcome='caught';
  }
  function walkNext() {
    marker=(marker+1)%patrol.length;
    setTarget('patrol',patrol[marker]);
  }
  function arrive() {
    switch(h.mode) {
      case 'patrol': walkNext();break;
      case 'inspect':
        if(g.hidden===checkSlot && gap(h,checkSlot)<=1.76) g.outcome='caught';
        if(checkSlot) suspicion.set(checkSlot,Math.min(2,(suspicion.get(checkSlot)||0)+.7));
        checkSlot=null;
        walkNext();
        break;
      case 'pursue':
        if (h.visible) return;
        // Fall through after reaching the last confirmed sighting.
      case 'listen': {
        searchUntil=g.time+(hard?9:5.1);
        turns=0;
        setTarget('search',centre(h.target));
        break;
      }
      case 'search': {
        if (g.time>searchUntil || turns>3) { walkNext();break; }
        const q=g.objects.filter(v=>v.kind==='locker' && gap(v,h)<6.1 && line(g,h,v,0,true))
          .sort((a,b)=>(suspicion.get(b)||0)-(suspicion.get(a)||0))[0];
        if(q && roll() < (hard?.35:.1)+.39*(suspicion.get(q)||0)) {
          inspect(q);break;
        }
        const nearby=patrol.filter(p=>gap(h,p)>2 && gap(h,p)<10.4);
        if(nearby.length) setTarget('search',nearby[Math.floor(roll()*nearby.length)]);
        else walkNext();
        turns++;
        break;
      }
    }
  }
  function update(dt) {
    if(g.mode==='tour') return;
    look(dt);
    if(g.outcome) return;
    if(gap(h,h.target)<.38) arrive();
    let next=h.target;
    if(!line(g,h,next,.31,true)) {
      if(g.time>=nextPlan || !path.length) {
        path=route(h,next);
        nextPlan=g.time+.65;
      }
      while(path.length>1 && line(g,h,path[1],.32,true)) path.shift();
      next=path[0]||h.target;
    }
    // The inspector must open a closed door, giving the player a warning.
    for (const d of g.doors) if(gap(h,d)<2.15 && crosses(d,h,next,.38) && d.until<=g.time) {
      d.until=g.time+3.4; emit('door',d);
    }
    const delta=arc(heading(h,next),h.yaw);
    h.yaw+=Math.max(-dt*4.5,Math.min(dt*4.5,delta));
    const chase=h.mode==='pursue';
    const speed=(chase?(hard?3.95:3.42):h.mode==='listen'?2.45:h.mode==='patrol'?1.39:1.86)*(hard&&!chase?1.16:1);
    const step=Math.min(gap(h,next),dt*speed)*(Math.abs(delta)>1.23?.17:1);
    const dir=heading(h,next);
    const walked=move(g,h,Math.sin(dir)*step,-Math.cos(dir)*step,.305);
    h.velocity=walked/dt;
    h.walk+=walked;
    if(walked<step*.2 && Math.abs(delta)<.4) {
      // A sound may have originated right against an impassable fixture.
      // Recover toward the tile centre instead of walking through the prop.
      if (gap(h,h.target)<1.4 && !h.visible) arrive();
      else if(!g.doors.some(d=>gap(h,d)<2.15 && d.aperture<1.3)) {
        path=route(h,h.target);nextPlan=g.time+.6;
      }
    }
    foot-=walked;
    if(foot<0) {
      foot=.79;
      if(gap(h,g.player)<18) emit('heavy',pos(h));
    }
  }
  return {update,hear,sawLocker};
}
