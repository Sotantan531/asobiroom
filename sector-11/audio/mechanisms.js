import { sound } from './wave.js';

// Inharmonic modes of one cast bell. The two close frequencies in each
// mode create the wavering after-ring of a slightly asymmetric casting.
export function bell() {
  const {mode, band, rand, finish} = sound('bell',6.3);
  const partials = [
    [.502,.29,1.92], [1,.47,1.58], [1.196,.31,1.19], [1.521,.13,.96],
    [2.006,.52,1.32], [2.543,.16,.73], [2.997,.17,.6], [3.926,.082,.43],
    [4.203,.057,.31], [5.106,.11,.23], [6.055,.07,.17], [7.82,.085,.11],
    [9.1,.06,.094], [12.64,.051,.051], [15.88,.036,.049],
  ];
  for (const [ratio, strength, decay] of partials) {
    const hz = 156.4 * ratio;
    const at = .007 + rand() * .013;
    mode(at,hz,strength,decay,0,.012);
    mode(at+.003,hz * 1.0029 + .37,strength * .49,decay * .93,0,.012);
  }
  band(0,.32,65,290,1.4,.006,.06);
  band(.008,.18,1450,6400,.38,.002,.02);
  return finish();
}

export function pipes() {
  // One isolated chord for the fifth fragment. Pipes open simultaneously.
  // Air at the mouths arrives before the sustained ranks speak.
  const {band,sweep,rand,finish} = sound('organ',2.55);
  band(0,.74,790,3350,.12,.064,.116);
  band(0,2.46,52,230,.29,.15,.8);
  for (const hz of [65.5,98.25,139.13,194.84,314.7]) {
    const swell = .052 + rand() * .058;
    for (const [partial,level] of [[1,.76],[2,.20],[3,.17],[4,.065],[6,.024]]) {
      const drift = rand() * .001;
      const pitch = hz * partial * (1 + drift);
      sweep(0,2.49,
        u => pitch * (1-.009 * Math.exp(-43*u) + .00053 * Math.sin(39.1*u)),
        u => level * Math.min(1,u/swell) * Math.exp(-Math.max(0, u-.62)*15));
    }
  }
  return finish();
}

function metal(f, at, base, amount, decay = .086) {
  for (const [ratio, amplitude] of [[1,.62],[1.91,.27],[2.78,.22],[4.33,.24],[5.04,.17]]) {
    f.mode(at,base*ratio,amount * amplitude,decay / Math.sqrt(ratio),0,.0004);
  }
  f.band(at,.09,700,8300,amount,.0009,.012);
}

export function chain() {
  const f = sound('chain',1.5);
  for (let i = 0; i < 16; i++) {
    const at = .067*i + f.rand()*.036 + .008;
    const level = .26 + f.rand() * .52;
    metal(f,at,698 + f.rand()*410,level);
    metal(f,at + .011,1310 + f.rand()*280,.38 * level,.039);
    f.mode(at,247,.12,.03);
  }
  f.band(0,1.2,93,2600,.29,.043,1.65);
  f.mode(1.12,123,.39,.054,54);
  metal(f,1.14,525,.62,.09);
  return f.finish();
}

export function latch(key) {
  const f = sound(key ? 'key' : 'latch',.65);
  if (key) {
    metal(f,.004,1328,.29,.17);
    metal(f,.079,890,.47,.091);
    metal(f,.114,1084,.29,.102);
    metal(f,.174,1553,.17,.16);
  } else {
    metal(f,.001,352,.72);
    metal(f,.084,665,.67);
    f.band(.004,.13,80,1450,.72,.004,.018);
    f.mode(.086,142,.41,.025,38);
  }
  return f.finish();
}

export function hinge(heavy) {
  const duration = heavy ? 1.58 : .87;
  const f = sound('hinge'+heavy,duration);
  const low = heavy ? 67 : 154;
  f.mode(.003,120,.14,.063,23);
  f.band(.003,.16,65,1330,.28,.006,.021);
  f.band(.02,duration-.02,53,470,.24,.126,.52);
  // Irregular stick-slip as a rusted bearing turns.
  for (const [start, len, pitch, gain] of [[.012,.45,.94,.19],[.28,.52,1.21,.15],[.74,.22,.83,.13]]) {
    const base = low * pitch;
    for (const [ratio, amp] of [[1,1],[1.97,.32],[3.06,.44],[5.93,.113]]) {
      f.sweep(start*duration,len*duration,
        t => ratio * base * (1 + .18 * Math.sin(5*t) + .03 * Math.sin(47*t) + .012*f.noise()),
        t => gain * amp * Math.sin(Math.PI*t) ** 2 * (.71+.19*Math.sin(89*t)+.11*Math.sin(129*t)));
    }
    f.band(start*duration,len*duration,440,2740,.081,.033,.17);
  }
  return f.finish();
}

export function slam() {
  const f = sound('slam',1.12);
  f.band(0,.19,720,5100,.69,.001,.018);
  f.band(.009,.56,52,385,1.37,.004,.085);
  f.mode(.008,69,.52,.13,36);
  f.mode(.011,119,.29,.086,64);
  f.mode(.019,238,.14,.064,23);
  metal(f,.053,481,.28,.067);
  f.mode(.093,84,.24,.066,18);
  f.band(.093,.4,110,900,.39,.008,.061);
  metal(f,.232,377,.13,.046);
  return f.finish();
}

export function ratchet() {
  const f = sound('ratchet',1.33);
  f.mode(.002,135,.42,.042,35);
  f.band(0,.2,70,1530,.7,.003,.032);
  for (let i = 0; i < 9; i++) {
    const at = .021 + i*.105 + f.rand() * .006;
    const power = 1 + .14*f.noise();
    f.mode(at,82,.24*power,.036,34);
    f.band(at,.107,30,285,.37,.002,.063);
    f.band(at+.041,.1,170,1940,.17,.014,.017);
    metal(f,at+.052,305+f.rand()*120,.21,.052);
  }
  f.mode(.993,66,.38,.097,57);
  metal(f,1.002,524,.36,.102);
  return f.finish();
}

export function relic() {
  const f = sound('relic',.48);
  for (const [at, power] of [[.004,.78],[.081,.93],[.178,.27]]) {
    f.mode(at,328,power*.41,.024);
    f.mode(at,579,power*.22,.042);
    f.mode(at,1560,power*.14,.016);
    f.band(at,.095,130,5700,power,.0006,.014);
  }
  return f.finish();
}
