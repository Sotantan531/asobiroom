// Synchronize all moving machinery to simulation events. There is no
// repeating musical bed, generated melody or vocal performance here.
const range = (rate, span = .055) => rate * (1 + (Math.random()-.5)*2*span);
const distant = {radius:160, rolloff:.011, wall:.76, cutoff:4800};
const resonant = {radius:74, rolloff:.039, wall:.58, cutoff:6200};
const ambient = {
  thunder:['thunder',.32,.94,distant],
  rain:['shower',.082,.97,resonant],
  drip:['drip',.085,1.04],
  creak:['hinge',.069,.7],
  chain:['chain',.071,.89],
  pebble:['relic',.056,.93],
  book:['book',.109,.87],
  page:['page',.071,1.13],
  dust:['dust',.056,.89],
  tremor:['rumble',.058,.86,resonant],
  wind:['gust',.061,1.06,resonant],
  candle:['candle',.042,1.12],
  bell:['bell',.078,.83,distant],
  machine:['ratchet',.09,.66],
  curtain:['curtain',.072,.76],
  chandelier:['chain',.044,.71],
};

function doorKnob(door, fallback) {
  if (!door) return fallback;
  const angle = door.rot + door.angle;
  return {
    x:door.x + .83 * door.w * Math.cos(angle),
    y:door.y + 1.06,
    z:door.z - .83 * door.w * Math.sin(angle),
  };
}

export function cues(play, organ, map) {
  const tower = map?.events?.find(location => location.kind === 'bell');
  // From the dial the eastern gear train is on the listener's right.
  // The chain noise follows the train to the actual gate. The low
  // vibration stays at the dial and is kept below the nearby footsteps.
  const winding = map?.props?.find(p=>p.id==='gears'&&p.moving==='seal'&&p.x>0);
  const grate = map?.gates?.find(g=>g.id==='escapeGate');
  let nextToll = Infinity;
  function toll(s, gain, rate = 1, delay = 0) {
    const bell = tower || s?.sites.find(site => site.type === 'bell');
    play('bell',gain,{...distant,point:s ? bell : null,height:tower ? 0 : 2.8,rate,delay});
  }
  function reset() { nextToll = Infinity; }
  function update(s) {
    if (s.time < nextToll || !s.escape) return;
    toll(s,.232,range(.87,.009));
    nextToll = s.time + 2.25;
  }
  function event(kind, data, s) {
    const point = data && Number.isFinite(data.x) ? data : undefined;
    switch (kind) {
      case 'hinge':
        play('entrance',.132,{point,height:2.4,...resonant});
        break;
      case 'impact':
        play('slam',.29,{point,height:1.1,rate:.68,...resonant});
        break;
      case 'chain':
        play('chain',.115,{point,height:1.9,rate:.79,...resonant});
        break;
      case 'stone':
        play('stone',.109,{point,height:.32,rate:.92,...distant});
        break;
      case 'door': {
        const knob = doorKnob(s.doors?.find(door => door.id === data.id),point);
        play('latch',.101,{point:knob,rate:range(.91)});
        play('hinge',data.action === 'peek' ? .06 : .101,{
          point,height:.28,rate:range(data.action === 'peek' ? 1.57 : .97),delay:.041,
        });
        break;
      }
      case 'unlock':
        play('key',.093,{point,height:1.08,rate:.83});
        break;
      case 'locked':
        play('latch',.084,{point,height:1,rate:.68});
        break;
      case 'slam':
        play('slam',.161,{point,height:1,rate:range(1.09)});
        break;
      case 'gate':
        play('ratchet',.113,{point,height:1.8,rate:.72,...resonant});
        if (data.bars) play('chain',.105,{point,height:1.4,rate:.78,...resonant,delay:.21});
        if (data.style === 'exit') play('slam',.186,{point,height:1.2,rate:.57,...distant,delay:3.43});
        break;
      case 'key':
      case 'gear':
        play('key',.111,{point,rate:kind === 'key' ? 1.18 : .59});
        break;
      case 'lever':
        play('latch',.137,{point,rate:.76});
        play('ratchet',.133,{point,rate:.92,delay:.114});
        break;
      case 'altar':
        play('relic',.108,{point,rate:.79});
        play('rumble',.109,{point,rate:.84,delay:.13});
        play('chain',.102,{point,rate:.68,delay:.25});
        play('stone',.146,{point,rate:.42,delay:.47});
        play('dust',.087,{point,height:4,rate:.8,delay:.39});
        break;
      case 'shard':
        play('relic',.104,{point,rate:range(1.06)});
        toll(s,.139,.71,.21);
        if (s.found === 5) {
          const source = organ || s.sites.find(site => site.type === 'altar');
          play('pipes',.135,{point:source,...distant, delay:1.1});
        }
        break;
      case 'dial':
        play('stone',.101,{point,rate:1.57});
        play('latch',.08,{point,rate:.72,delay:.32});
        break;
      case 'bell':
        play('chain',.09,{point,rate:1.12});
        toll(s,.198,.92,.27);
        break;
      case 'escape':
        play('rumble',.128,{point,rate:.76});
        play('dust',.082,{point,height:2.4,delay:.13});
        play('chain',.133,{point:winding??point,height:1.81,rate:.82,delay:.16,...resonant});
        play('ratchet',.166,{point:grate??point,height:1.6,rate:.63,delay:.64,...resonant});
        nextToll = s.time + 2.18;
        break;
      case 'secret':
        play('hinge',.085,{point,rate:.67});
        play('latch',.098,{point,rate:.57});
        break;
      case 'sign':
      case 'record':
        play('page',.07,{point,rate:range(1)});
        break;
      case 'ambient': {
        const descriptor = ambient[data.kind];
        if (!descriptor) break;
        const [name, level, speed, space] = descriptor;
        const source = data.kind === 'bell' && tower ? tower : point;
        play(name,level,{point:source,...space,rate:range(speed,.083)});
        break;
      }
    }
  }
  return { event, toll, reset, update };
}
