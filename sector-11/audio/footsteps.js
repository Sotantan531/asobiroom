import { random, sound } from './wave.js';

// The garden's six stone contacts, retaining the weight, grain, ticks and
// resonant frequencies from sector-01/audio.js buildStoneStep. Always render
// at 48 kHz and let Web Audio resample; use a seeded source for repeatability.
export function stoneFoot(variant) {
  const rate = 48000, out = new Float32Array(Math.ceil(rate * .37));
  const rand = random('stone' + variant), weight = .86 + variant * .045;
  let low = 0, mid = 0, prev = 0, gravel = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, n = rand() * 2 - 1;
    low += .045 * (n - low);
    mid += .24 * (n - mid);
    gravel = .89 * gravel + .11 * (rand() * 2 - 1);
    const attack = Math.min(1, t / .0025);
    const thump = Math.exp(-t * 35);
    const scrape = Math.exp(-Math.max(0, t - .045) * 14) * Math.min(1, t / .035);
    const grain = (mid - low) * (.6 + .4 * Math.sin(2 * Math.PI * (29 + variant * 3) * t));
    const ticks = (rand() < .004 ? rand() * 2 - 1 : 0) * Math.exp(-t * 16);
    const ring = (Math.sin(2 * Math.PI * (108 + variant * 7) * t) * .12 +
      Math.sin(2 * Math.PI * (182 + variant * 13) * t) * .06) * Math.exp(-t * 31);
    out[i] = attack * weight * (.82 * low * thump + .42 * (mid - prev) * Math.exp(-t * 65) +
      ring + .29 * grain * scrape + .1 * gravel * scrape + ticks * .28);
    prev = mid;
  }
  let peak = .001;
  for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]));
  for (let i = 0; i < out.length; i++) out[i] *= .78 / peak;
  return {rate, channels:[out]};
}

export function scrape(loop) {
  const duration = loop ? 2.13 : .94;
  const {rand,mode,band,finish} = sound('limestone',duration);
  const pressure = t => (.72 + .22 * Math.sin(19*t) + .09 * Math.sin(37*t) + .08 * Math.sin(127*t))
    * (loop ? 1 : Math.min(1, t * 10, (duration-t) * 4));
  band(0,duration,28,96,.75,.007,0,pressure);
  band(0,duration,150,1450,.37,.012,0,pressure);
  band(0,duration,1350,5900,.12,.015,0,pressure);
  for (let i = 0; i < duration * 310; i++) {
    const at = rand() * duration;
    const amp = pressure(at) * rand() ** 4;
    mode(at,300 + rand() * 2300,amp * .22,.001 + rand() * .004,0,.00015);
    if (i % 5 === 0) mode(at,75 + rand() * 68,amp * .31,.024);
  }
  if (!loop) {
    mode(.035,106,.16,.065,51);
    mode(.777,82,.22,.043,32);
    band(.75,.15,400,7100,.14,.001,.023);
  }
  return finish(loop);
}

export function fracture(crush) {
  const duration = crush ? 1.15 : .32;
  const {rand,mode,band,finish} = sound(crush ? 'crush' : 'settle', duration);
  band(0,.22,460,8300,.76,.001,.027);
  band(.014,.3,150,2600,.46,.003,.042);
  mode(.01,190,.26,.041);
  for (let i = 0; i < 22; i++) {
    const at = .006 + (rand() ** 2) * .24;
    mode(at,410 + rand() * 2200,rand() * .19,.009,0,.0004);
  }
  if (crush) {
    mode(.028,54,.58,.13,89);
    mode(.03,113,.22,.08,117);
    band(.048,1,30,250,1.08,.018,.19);
    band(.058,.53,250,3300,.46,.002,.085);
    mode(.11,61,.35,.11,19);
    band(.115,.58,240,2400,.22,.003,.125);
  }
  return finish();
}

// Surface pressure is split into a heel, weight transfer and toe release.
// The wet case adds small, rising droplet resonances, not a pitch-shifted shoe.
export function shoe(material, variant) {
  const {rand,band,mode,sweep,finish} = sound(material + variant, .41);
  const carpet = material === 'carpet', wood = material === 'wood';
  const toe = .075 + rand() * .039;
  const base = (wood ? 101 : carpet ? 82 : 118) + rand() * 15;
  mode(.006,base,.31,.032,42);
  mode(.004,base * 1.73,.096,.023,27);
  band(0,.184,40,carpet ? 195 : 380,.94,.006,.035);
  band(.005,.15,430,carpet ? 1100 : 5200,carpet ? .13 : .28,.001,.013);
  band(toe,.2,195,carpet ? 990 : 2350,carpet ? .31 : .37,.015,.038);
  mode(toe,base * 1.1,.16,.022,39);
  if (wood) {
    mode(.013,261+rand()*9,.13,.082);
    mode(.009,462+rand()*29,.09,.038);
    mode(.122,184,.06,.04,30);
  }
  if (material === 'stairs') {
    mode(.007,615,.17,.026);
    mode(.04,303,.12,.03);
    band(.03,.1,710,6800,.25,.002,.016);
  }
  if (material === 'wet') {
    band(.003,.21,1100,7500,.48,.006,.044);
    band(toe,.23,360,4900,.45,.022,.046);
    for (let i = 0; i < 37; i++) {
      const at = .04 + rand() ** 1.6 * .25, frequency = 620 + rand() * 3400;
      const amp = rand() * .095;
      sweep(at,.024 + rand() * .026,u => frequency * (1+.49*u),u => amp * Math.sin(Math.PI * u) ** 3);
    }
  }
  if (carpet) band(.035,.31,290,2700,.15,.06,.066);
  return finish();
}

export function breath() {
  const {band,finish} = sound('breath',1.82);
  // Filtered moving air only, without a voiced source.
  band(0,.72,150,620,.6,.28,.102);
  band(.11,.42,490,2240,.108,.14,.09);
  band(.73,1.08,95,475,.91,.17,.22);
  band(.82,.86,300,1220,.18,.14,.14);
  return finish();
}

export function heartbeat() {
  const {mode,band,finish} = sound('heartbeat',.54);
  mode(.006,56,.73,.052,29,.018);
  mode(.153,67,.46,.046,35,.01);
  band(0,.225,36,133,.95,.014,.046);
  band(.153,.26,48,170,.64,.01,.024);
  return finish();
}
