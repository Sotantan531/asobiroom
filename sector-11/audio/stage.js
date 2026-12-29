import { rooms } from './acoustics.js';

// Listener coordinates are fixed at the origin in the Web Audio graph.
// Move each emitter into listener space once, including head pitch. Yaw 0
// faces -Z, positive yaw turns right, positive pitch looks up.
export function listenerPoint(p) {
  return {
    x:p.x, y:p.y + 1.62, z:p.z,
    left:Math.cos(p.yaw), turn:Math.sin(p.yaw),
    flat:Math.cos(p.pitch), lift:Math.sin(p.pitch),
  };
}
export function relative(ear, pos, height = 0) {
  const x = pos.x - ear.x, y = pos.y + height - ear.y, z = pos.z - ear.z;
  const forward = x*ear.turn - z*ear.left;
  return {
    x:x*ear.left + z*ear.turn,
    y:y*ear.flat - forward*ear.lift,
    z:-forward*ear.flat - y*ear.lift,
    gap:Math.hypot(x, y, z),
  };
}

export function stage(ctx, cache, blocked) {
  const master = ctx.createGain();
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -10;
  compressor.knee.value = 14;
  compressor.ratio.value = 5;
  compressor.attack.value = .004;
  compressor.release.value = .22;
  compressor.connect(master);
  master.connect(globalThis.AsobiRoom?.output?.(ctx, 'master') ?? ctx.destination);
  const track = globalThis.AsobiRoom?.output?.(ctx, 'effects', compressor) ?? compressor;
  const sends = ctx.createGain();
  const voices = new Set(), tails = new Map();
  let ear = listenerPoint({x:0,y:0,z:0,yaw:0,pitch:0});
  let space = '', lastUpdate = -1;

  function volume(value) {
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    if (ctx.state === 'running') master.gain.setTargetAtTime(value,now,.01);
    else master.gain.value = value;
  }

  // At a threshold the old space falls away as the next one emerges.
  // Keep at most two active convolvers, even on rapid turns in a doorway.
  function drop(name) {
    const t = tails.get(name);
    if (!t) return;
    sends.disconnect(t.conv);
    t.conv.disconnect();
    t.returnBus.disconnect();
    tails.delete(name);
  }
  function room(name) {
    if (name === space || !ctx.createConvolver) return;
    if (space) {
      const previous = tails.get(space);
      previous.end = ctx.currentTime + .54;
      previous.returnBus.gain.setTargetAtTime(0,ctx.currentTime,.094);
    }
    const immediate = !space;
    space = name;
    if (!tails.has(name)) {
      if (tails.size >= 2) {
        const oldest = [...tails.keys()].sort((a,b) => tails.get(a).end - tails.get(b).end);
        drop(oldest[0]);
      }
      const conv = ctx.createConvolver(), returnBus = ctx.createGain();
      conv.normalize = false;
      conv.buffer = cache.get('ir-' + name);
      returnBus.gain.value = immediate ? rooms[name].wet : 0;
      sends.connect(conv);
      conv.connect(returnBus).connect(track);
      tails.set(name,{conv,returnBus});
    }
    const current = tails.get(name);
    current.end = Infinity;
    current.returnBus.gain.setTargetAtTime(rooms[name].wet,ctx.currentTime,.089);
  }

  function move(v, now, first) {
    const p = relative(ear, v.point, v.height);
    if (now >= v.check) {
      // Sample just short of the emitter. This keeps a sound on the door
      // itself audible but still filters sounds from the other side.
      const inset = Math.min(.26, p.gap*.21) / Math.max(.001,p.gap);
      const y = v.point.y + v.height;
      v.occluded = p.gap > .65 && blocked?.(ear, {
        x:v.point.x + (ear.x-v.point.x)*inset,
        y:y + (ear.y-y)*inset,
        z:v.point.z + (ear.z-v.point.z)*inset,
      });
      v.check = now + .098;
    }
    const factor = Math.max(0,1 - p.gap / v.radius);
    const damping = v.occluded ? v.wall : 1;
    const loss = v.stone ? factor ** 1.5 : (factor ** .8) / (1 + p.gap*v.rolloff);
    const cutoff = v.occluded ? 680 + 700*v.wall : v.cutoff;
    // Avoid rapid pan jumps as a listener turns or crosses a door.
    function place(param, value) {
      if (first) param.value = value;
      else param.setTargetAtTime(value,now,.016);
    }
    place(v.gain.gain, v.level * loss * damping);
    place(v.lowpass.frequency, cutoff / (1 + p.gap*.022));
    if (v.spatial?.positionX) {
      place(v.spatial.positionX,p.x);
      place(v.spatial.positionY,p.y);
      place(v.spatial.positionZ,p.z);
    } else if (v.spatial?.setPosition) {
      v.spatial.setPosition(p.x,p.y,p.z);
    } else if (v.spatial?.pan) {
      place(v.spatial.pan, Math.max(-.97,Math.min(.97,p.x / Math.max(.25,p.gap))));
    }
  }
  function listen(p, force = false) {
    const now = ctx.currentTime;
    if (!force && now - lastUpdate < 1/60 - .001) return;
    lastUpdate = now;
    if (p) ear = listenerPoint(p);
    for (const v of voices) if (v.point && !v.ending) move(v, now, false);
    for (const [id,t] of tails) if (t.end < now) drop(id);
  }

  function release(v) {
    if (!voices.delete(v)) return;
    v.source.onended = null;
    v.source.disconnect();
    v.gain.disconnect();
    v.lowpass?.disconnect();
    v.spatial?.disconnect();
  }

  function spatial(pan, point) {
    if (point && ctx.createPanner) {
      try {
        const panner = ctx.createPanner();
        panner.panningModel = 'HRTF';
        panner.distanceModel = 'inverse';
        panner.refDistance = 1;
        panner.rolloffFactor = 0; // gain already includes 3D distance and occlusion
        return panner;
      } catch {}
    }
    if ((pan || point) && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      return panner;
    }
    return null;
  }
  function play(name, level, {
    rate = 1, delay = 0, offset = 0, duration, pan = 0, roomSend = true,
    point, height = 0, loop = false, radius = 35, rolloff = .09,
    stone = false, cutoff = 9200, wall = .41,
  } = {}) {
    if (voices.size >= 36) {
      const victim = [...voices].find(v => !v.source.loop);
      if (victim) { victim.source.stop(); release(victim); }
    }
    const now = ctx.currentTime, when = now + delay;
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = cache.get(name);
    source.playbackRate.value = rate;
    source.loop = loop;
    gain.gain.value = level;
    const lowpass = point || cutoff < 9000 ? ctx.createBiquadFilter() : null;
    if (lowpass) {
      lowpass.type = 'lowpass';
      lowpass.Q.value = -.5;
      lowpass.frequency.value = cutoff;
      source.connect(lowpass);
    }
    (lowpass || source).connect(gain);
    const field = spatial(pan, point);
    if (field) gain.connect(field);
    (field || gain).connect(track);
    if (roomSend) (field || gain).connect(sends);
    const v = {
      level, point, height, radius, rolloff, stone, cutoff, wall,
      source, gain, spatial:field, lowpass, check:0, ending:false,
      adjust(target, seconds) {
        v.level = target;
        if (!point && !v.ending) gain.gain.setTargetAtTime(target,ctx.currentTime,seconds);
      },
      stop(fade = .012) {
        if (v.ending || !voices.has(v)) return;
        v.ending = true;
        const at = ctx.currentTime;
        gain.gain.cancelScheduledValues(at);
        gain.gain.setTargetAtTime(0,at,fade);
        source.stop(at + fade*5);
      },
    };
    if (point) move(v,now,true);
    voices.add(v);
    source.onended = () => release(v);
    source.start(when,offset);
    if (duration) source.stop(when + duration);
    return v;
  }

  function silence() {
    for (const v of voices) {
      v.source.stop();
      release(v);
    }
    for (const name of tails.keys()) drop(name);
    space = '';
  }
  return {listen, room, play, volume, silence};
}
