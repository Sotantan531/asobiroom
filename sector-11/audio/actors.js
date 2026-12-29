const radius = 14; // garden hearing distance
const surfaces = {
  stone:  { pace:1,    contact:1,   scratch:1,   high:4550 },
  wet:    { pace:1.06, contact:.96, scratch:.88, high:5270 },
  stairs: { pace:.96,  contact:1.1, scratch:.91, high:5120 },
  wood:   { pace:.89,  contact:1,   scratch:.77, high:3020 },
  carpet: { pace:.92,  contact:.69, scratch:.48, high:2010 },
};
const vary = span => 1 + (Math.random() * 2 - 1) * span;
const order = (last, count) => (last + 1 + Math.floor(Math.random()*(count-1))) % count;

export function actors(ctx, play) {
  const scraping = new Map(), impact = new Map();
  let nextBreath = 0, nextPulse = 0, foot = 0;
  let shoe = -1, stone = -1, lastRest = -1;
  function reset() {
    nextBreath = nextPulse = foot = 0;
    lastRest = -1;
    for (const v of [...scraping.values(), ...impact.values()]) v.stop();
    scraping.clear();
    impact.clear();
  }

  function stop(id) {
    scraping.get(id)?.stop(.007);
    impact.get(id)?.stop(.012);
    scraping.delete(id);
    impact.delete(id);
  }

  function move(h, p) {
    const id = h.id;
    const gap = Math.hypot(h.x-p.x,h.y-p.y,h.z-p.z);
    if (h.frozen || h.speed <= .01 || gap > radius+.5) {
      if (scraping.has(id)) stop(id);
      return;
    }
    const floor = surfaces[h.material] || surfaces.stone;
    const pressure = Math.min(1.38, h.speed / 2.4);
    const pace = (.81 + pressure*.18) * floor.pace;
    const gain = .053 * floor.scratch * pressure * (gap < 2.8 ? 1.23 : 1);
    if (!scraping.has(id)) {
      scraping.set(id, play('drag',0,{
        loop:true,point:h,height:.28,radius,stone:true,rate:pace,cutoff:floor.high,
        offset:(id*.61 + Math.random()*.18),
      }));
    }
    const voice = scraping.get(id);
    voice.level = gain;
    voice.cutoff = floor.high;
    if (Math.abs(voice.source.playbackRate.value-pace) > .015) {
      voice.source.playbackRate.setTargetAtTime(pace, ctx.currentTime,.048);
    }
  }
  function event(kind,data,s) {
    switch (kind) {
      case 'stoneFoot': {
        const p = s.player;
        if (Math.hypot(data.x-p.x,data.y-p.y,data.z-p.z) > radius) return;
        const floor = surfaces[data.material] || surfaces.stone;
        stone = order(stone,6);
        impact.get(data.id)?.stop();
        const step = play('stone'+stone,.141 * floor.contact,{
          point:data, height:.31, radius, stone:true, cutoff:floor.high, rate:vary(.07)*floor.pace,
        });
        impact.set(data.id, step);
        break;
      }
      case 'freeze':
        stop(data.id);
        if (s.time - lastRest > .12) {
          lastRest = s.time;
          play('settle',.041,{point:data,height:.42,radius:10,stone:true,rate:vary(.09)*.91});
        }
        break;
      case 'step': {
        shoe = order(shoe,3);
        const m = surfaces[data.material] ? data.material : 'stone';
        const pressure = s.fast ? .108 : .075;
        play(m+'-'+shoe,pressure * surfaces[m].contact * vary(.08),{
          pan:(foot++ % 2 ? .13 : -.13), rate:vary(.055)*(s.fast ? 1.13 : 1),
        });
        break;
      }
      case 'dash':
        play('curtain',.035,{rate:1.68,roomSend:false});
        nextBreath = s.time + .16;
        break;
      case 'recharged':
        nextBreath = s.time + 4;
        break;
    }
  }
  function update(s) {
    for (const h of s.hunters) move(h,s.player);
    const exertion = s.fast ? Math.max(.52,1-s.stamina) : 1-s.stamina;
    if (exertion > .16 && s.time >= nextPulse) {
      play('heartbeat',exertion*.041,{rate:.98 + exertion*.21,roomSend:false});
      nextPulse = s.time + .96 - exertion*.48;
    }
    if (s.time >= nextBreath) {
      nextBreath = s.time + (exertion > .08 ? 2.85 - exertion : 4.6 + Math.random()*1.2);
      play('breath',.005 + exertion*.042,{
        rate:vary(.06) * (.91+exertion*.45), roomSend:false,
      });
    }
  }
  return { event, update, reset };
}
