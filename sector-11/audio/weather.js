import { sound } from './wave.js';

export function wind(side) {
  const f = sound('wind'+side,5.44);
  const gust = t => .62 + .21 * Math.sin(t * 1.93 + side) + .16 * Math.sin(3.11*t + .5);
  f.band(0,5.44,29,106,1.1,.014,0,gust);
  f.band(0,5.44,96,410,.19,.014,0,gust);
  f.band(0,5.44,460,1360,.033,.014,0,gust);
  return f.finish(true);
}

export function rain(side) {
  const f = sound('rain'+side,4.016);
  f.band(0,4.016,130,490,.32,.014,0);
  f.band(0,4.016,510,3660,.123,.014,0);
  f.band(0,4.016,2400,8400,.061,.014,0);
  // Fine, uneven taps against glass stand out from the distant wash.
  for (let i = 0; i < 850; i++) {
    const at = f.rand() * 4;
    const amp = f.rand() ** 5;
    f.mode(at,1170 + 2490 * f.rand(),amp*.094,.005);
    f.band(at,.017,880,6400,.15*amp,.0008,.003);
  }
  return f.finish(true);
}

// A gust through a slit window and rain against individual leaded panes
// are localized events. Keep their transients separate from the loops.
export function gust() {
  const f = sound('gust',3.42);
  const force = t => Math.min(1,t/.68) * (.78 + .15 * Math.sin(t*3.7) + .06*Math.sin(t*9.1));
  f.band(0,3.41,45,176,1.2,.49,.69,force);
  f.band(.18,3.18,161,596,.42,.63,.47,force);
  f.band(.35,2.64,522,1740,.12,.58,.38,force);
  f.band(1.23,1.95,113,455,.25,.22,.27,force);
  return f.finish();
}

export function shower() {
  const f = sound('shower',2.23);
  f.band(.005,2.2,1080,5700,.12,.44,.44);
  for(let i=0; i<132; i++){
    const at = .014 + f.rand()*1.96, pressure = f.rand()**2 * Math.sin(Math.PI * at / 2.0);
    const hz = 687 + Math.floor(f.rand()*4)*118;
    f.band(at,.046,1670,8030,.5*pressure,.0007,.004);
    f.mode(at,hz,.13*pressure,.031,7);
    f.mode(at,hz*2.18,.073*pressure,.015);
  }
  return f.finish();
}

export function thunder() {
  const f = sound('thunder',5.45);
  f.band(.029,1.3,37,430,1.64,.013,.17);
  f.band(.008,.64,160,1270,.47,.02,.096);
  f.band(.011,.21,650,6300,.22,.009,.044);
  for (let i = 0; i < 22; i++) {
    const at = .044 + f.rand() ** 1.7 * 3.25;
    const level = (1 - at / 4.1) * (.3 + f.rand());
    f.band(at,1.83,23,88 + f.rand()*110,.99*level,.035,.29);
    f.band(at,.64,160,580,.17*level,.026,.12);
  }
  return f.finish();
}

export function rumble() {
  const f = sound('rumble',2.51);
  f.band(0,2.48,21,87,1.3,.19,.79);
  f.band(.044,2.22,62,195,.27,.038,.68);
  for (let i = 0; i < 19; i++) f.mode(.15 + f.rand()*1.62,49 + f.rand()*17,.095,.21,5,.04);
  return f.finish();
}

export function drip() {
  const f = sound('drip',.46);
  f.band(0,.045,720,5600,.59,.0007,.005);
  f.sweep(.004,.069,u => 716 + 472*u,u => .48*Math.min(u*22,1)*Math.exp(-u*4));
  f.sweep(.018,.059,u => 1419 + 901*u,u => .123*Math.min(u*22,1)*Math.exp(-u*4));
  f.mode(.11,2860,.1,.014);
  f.mode(.165,1860,.08,.016);
  return f.finish();
}

export function grains(id) {
  const f = sound(id,1.86);
  const candle = id === 'candle';
  for (let i = 0; i < (candle ? 49 : 95); i++) {
    const at = f.rand()*1.65, amp = f.rand()**3;
    f.band(at,.093,1250,9200,.45*amp,.0009,.005);
    f.mode(at,430 + f.rand()*2100,.075*amp,.015);
    if (!candle && i%4 === 0) f.mode(at,204 + f.rand()*316,.071*amp,.022);
  }
  if (candle) f.band(.64,.97,190,1450,.13,.034,.24);
  else f.band(0,1.82,530,6150,.052,.42,.49);
  return f.finish();
}

export function paper(id) {
  const book = id === 'book', cloth = id === 'curtain';
  const f = sound(id, cloth ? 1.17 : .67);
  const l = cloth ? .99 : .45;
  f.band(0,l,182,cloth ? 1210 : 4400,.48,l*.38,l*.18);
  f.band(.046,l,820,cloth ? 2700 : 8900,.22,l*.35,l*.22);
  if (book) {
    f.mode(.28,110,.47,.06,78);
    f.mode(.291,247,.15,.038);
    f.band(.274,.21,50,779,1.08,.004,.041);
    f.band(.281,.18,680,4700,.38,.001,.019);
    f.band(.392,.26,310,5100,.27,.014,.052);
  } else if (!cloth) {
    for (let i = 0; i < 49; i++) f.band(.063+f.rand()*.26,.044,930,6820,.21,.002,.007);
    f.band(.316,.23,320,2650,.52,.001,.016);
  }
  return f.finish();
}
