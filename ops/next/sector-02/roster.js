// Extra campaign only. The original dial, input clock, cooldowns, retreat,
// jumpscare and ending are still driven by sector-02/rules.js.
export const nights = [
  {title:'階上の影',note:'床を鳴らすのは一人。天井から来る物音には、光を使わない。',pace:1.36},
  {title:'二人目の客',note:'重い靴と、二度鳴る杖の音。二人は別々の廊下から来る。',pace:1.87},
  {title:'水底の交換台',note:'床下から偽の足音。漏電で照明が消える。非常用の蓄電池は一度だけ。',pace:1.59},
  {title:'見返す目',note:'カメラを長く見ると、白い仮面の客がこちらに気づく。',pace:1.52},
  {title:'最後の通話',note:'二人の客が足並みをそろえる夜。接近を放置せず、充電の時間も確保しよう。',pace:1.38},
];
export const validNight=n=>Number.isInteger(n) && n>=1 && n<=nights.length;
const station=['玄関','左廊下','右廊下'];
const channel=side=>station[side<0?1:side>0?2:0];
const sound=(kind,side,stage,point)=>({kind,side,stage,point});
export const stageNames=['遠く','廊下','接近','柱の前'];

export function roster(s,night,api) {
  const {random,emit,caught,levels,scale,distances,retreatLength,flashTime}=api;
  const spec=nights[night-1],level=levels[s.level];
  const duty=s.duty={
    night,power:100,reserve:true,fault:0,monitor:0,viewAge:0,repels:0,photos:0,visitor:0,
    timeline:[],alarms:0,
  };
  const between=([lo,hi])=>lo+(hi-lo)*random();
  let nextFalse=night===1?3.25:2.3;
  let failure=night<3?Infinity:between([5.5,9.5]);
  let nextGroan=between([3.3,6.8]),nextPace=12;
  let lastFlash=-Infinity;
  function remember(message) {
    duty.timeline.push({time:s.time,text:message});
    if(duty.timeline.length>58)duty.timeline.shift();
  }
  function interval(actor) {
    const quick=actor.visitor && actor.stage>=2 ? .82 : 1;
    const base=between(level.interval)*scale(s.level,s.peakProgress)*spec.pace;
    return Math.max(.92,base*quick);
  }
  function actor(visitor,side,wait) {
    const e={side,visitor,stage:1,distance:distances[0],remaining:0,delay:wait,reveal:0,retreat:null,cadence:.4};
    e.remaining=interval(e);
    return e;
  }
  const left=random()<.5?-1:1;
  s.enemies=[actor(0,left,0)];
  if(night>=2)s.enemies.push(actor(1,-left,night===2?3.8:night===5 ? .36 : 1.58));
  const occupant=side=>s.enemies.find(e=>e.side===side && e.delay<=0 && !e.retreat);
  function ear(e) {
    const kind=e.visitor?'cane':'boot';
    emit('acoustic',sound(kind,e.side,e.stage,{x:e.side*e.distance*.69,y:.11,z:-.43}));
    if(e.stage===3)emit('acoustic',sound('breath',e.side,3,{x:e.side*2.84,y:1.7,z:-.12}));
  }
  function decoy() {
    const side=random()<.5?-1:1;
    const choice=night<3?'above':random()<.37?'below':random()<.42?'behind':'above';
    const origin=choice==='below'?{x:side*1.7,y:-1.89,z:-1.65}:choice==='behind'?
      {x:side*.95,y:1.58,z:3.33}:{x:side*2.08,y:4.71,z:-.96};
    emit('acoustic',sound(choice,side,1,origin));
    remember(({above:'天井',behind:'背後',below:'床下'})[choice]+'の反響　偽の気配');
  }
  function recordExposure() {
    const e=occupant(duty.monitor);
    if(!e || duty.viewAge<.31 || e.stage===4) return;
    const bit=1<<e.visitor;
    if(!(duty.photos&bit)) {
      duty.photos|=bit;
      remember('撮影　'+channel(e.side)+'の'+(e.visitor?'白い仮面':'屋敷の主'));
      emit('night-note',e.visitor?'白い仮面を撮影':'屋敷の主を撮影');
    }
  }
  function dropMonitor() {
    if(duty.monitor) {
      duty.monitor=0;duty.viewAge=0;
      emit('monitor',0);
    }
  }
  function camera() {
    if(s.phase!=='play'||s.charging) return;
    if(duty.monitor){dropMonitor();return;}
    if(!s.look){emit('night-note','左右の廊下を選んでから監視');return;}
    if(duty.fault>0 || duty.power<4) {
      emit('night-note',duty.fault>0?'停電中　非常電源か復旧を待つ':'電力不足　長押しで発電');
      return;
    }
    duty.power-=3;duty.monitor=s.look;duty.viewAge=0;
    emit('monitor',s.look);
  }
  function backup() {
    if(s.phase!=='play' || !duty.reserve || s.charging) return;
    if(duty.power>80 && duty.fault<=0){emit('night-note','電力が80%以下または停電時に使える');return;}
    duty.fault=0;duty.reserve=false;
    duty.power=Math.min(100,duty.power+54);
    remember('非常電源を投入');
    emit('restore');
  }
  function caughtBy(e,cause) {
    duty.visitor=e.visitor;
    remember(channel(e.side)+'で'+(e.visitor?'白い仮面':'屋敷の主')+'が柱に到達');
    dropMonitor();
    caught(cause);
  }
  function flash() {
    const e=occupant(s.look);
    dropMonitor();
    lastFlash=s.time;
    duty.power=Math.max(0,duty.power-5.3);
    if(!e) {
      s.flashTime=flashTime;
      remember('空振り　'+channel(s.look));
      emit('flash',s.look);
      return true;
    }
    if(e.stage===distances.length) {
      caughtBy(e,'flash');
      return true;
    }
    s.flashTime=flashTime;
    e.reveal=e.distance;
    e.retreat={age:0,from:e.distance,to:Math.max(e.distance+4,distances[Math.max(0,e.stage-2)])};
    e.stage=Math.max(1,e.stage-1);
    e.distance=distances[e.stage-1];e.remaining=interval(e);
    duty.repels++;remember('撃退　'+channel(e.side)+'の'+(e.visitor?'白い仮面':'屋敷の主'));
    emit('repel',s.look);
    return true;
  }
  function miss() {
    const nearest=s.enemies.filter(e=>e.delay<=0 && !e.retreat).sort((a,b)=>a.distance-b.distance)[0];
    if(nearest) {
      nearest.remaining=Math.max(Math.min(.33,nearest.remaining),nearest.remaining-level.missRush*level.interval[1]);
      ear(nearest);
    }
    remember(nearest?'解錠ミス　'+channel(nearest.side)+'に金属音が響く':'解錠ミス');
    emit('miss',{noticed:!!nearest});
  }
  function power(dt) {
    const flowing=duty.fault<=0;
    // Two lanes can outpace the classic 4 s / two-cell crank on hard.
    // The live switchboard assists it. A blackout disables that assistance.
    if(night>=2 && s.charging && flowing && duty.power>0) {
      s.energy=Math.min(level.capacity,s.energy+dt*.46);
    }
    // The flash cell stays available during a grid failure. Turning the
    // existing hand-crank restores both, but the player cannot fire or unlock.
    duty.power=Math.max(0,Math.min(100,duty.power+dt*(s.charging?10.1:duty.monitor?-6.5:flowing?-.62:0)));
    if(duty.monitor) {
      duty.viewAge+=dt;
      if(duty.power<=0 || duty.fault>0 || duty.viewAge>=3.8)dropMonitor();
      else recordExposure();
    }
    if(duty.fault>0) {
      duty.fault=Math.max(0,duty.fault-dt*(s.charging?2.1:1));
      if(!duty.fault)emit('relay-on');
    } else if(s.time>=failure && s.time-lastFlash>.6) {
      failure=s.time+between([9.9,14.7]);
      duty.fault=night===5?4.15:3.22;
      duty.power=Math.max(0,duty.power-7.5);
      dropMonitor();duty.alarms++;
      remember('廊下の照明が消える');
      emit('relay-off');
    }
  }
  function step(dt) {
    power(dt);
    if(s.time>=nextFalse) {
      nextFalse=s.time+between(night>2?[2.41,4.3]:[4.7,7.9]);
      decoy();
    }
    if(s.time>=nextGroan) {
      nextGroan=s.time+between([5.3,9.2]);
      emit('acoustic',sound('own',0,1,{x:0,y:1.46,z:-.2}));
    }
    if(night===5 && s.time>nextPace) {
      nextPace=s.time+13;
      for(const e of s.enemies) if(!e.retreat && e.stage<3) e.remaining=Math.min(e.remaining,1.4);
      remember('二つの足音が重なる');
      emit('duet');
    }
    for(const e of s.enemies) {
      if(e.delay>0){e.delay-=dt;continue;}
      if(e.retreat) {
        e.retreat.age+=dt;
        if(e.retreat.age<retreatLength)continue;
        e.retreat=null;
        if(s.enemies.length===1)e.side=random()<.5?-1:1;
        e.stage=1;e.distance=distances[0];e.remaining=interval(e);e.cadence=.29;
        e.delay=night>=4 ? .34 : .84;
        continue;
      }
      const stared=night>=4 && e.visitor && duty.monitor===e.side && duty.viewAge>1.4;
      e.remaining-=dt*(stared?1.58:1);
      e.cadence-=dt;
      if(e.remaining<=0) {
        if(e.stage===distances.length) {
          caughtBy(e,'approach');
          return;
        }
        e.stage++;
        e.distance=distances[e.stage-1];e.remaining=interval(e);
        remember(channel(e.side)+'　'+(e.visitor?'杖':'靴')+'　'+stageNames[e.stage-1]);
        e.cadence=0;
      }
      if(e.cadence<=0) {
        ear(e);
        e.cadence=between(e.visitor?[.83,1.39]:[1.05,1.84]);
      }
    }
  }
  return {step,camera,backup,flash,miss,dropMonitor};
}
