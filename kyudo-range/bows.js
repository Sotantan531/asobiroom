// The five bows and their finishes are original. Parameters tune this simulation,
// not measurements of a manufacturer's product. Units: kg, m, s, N, J and Hz.
// "kg" in the equipment room is the conventional kgf at the reference draw.
export const GRAVITY = 9.81;
export const BRACE = 0.155;
export const DRAW = 0.83;
export const POWER_STROKE = DRAW - BRACE;
export const MIN_KG = 10;
export const MAX_KG = 40;

// Moving limb mass is referred to the nock (an energy-equivalent mass).
// The remainder of the physical mass affects hold, damping and recovery.
// Glass at 13 kg with a 28 g shaft retains the published 50 m/s reference.
const referenceWork = 13 * GRAVITY * POWER_STROKE * (0.5 + 0.3 / 6);
const models = {
  shiranagi: {
    brand: '白凪',
    series: '汐音',
    material: 'グラスファイバー',
    color: '#e4dec7',
    accent: '#3c7277',
    note: 'なだらかな引き味。会の揺れが小さく、最初の一立に。',
    weightKg: 0.58,
    movingKg: 0.004,
    efficiency: (0.5 * (0.028 + 0.004) * 50 ** 2) / referenceWork,
    curve: 0.3,
    stiffness: 1,
    flex: 1,
    recoil: 0.92,
    damping: 14,
    frequency: 25,
    sway: 1,
    pull: 1,
    tone: 176,
  },
  sojin: {
    brand: '蒼迅',
    series: '疾風',
    material: 'カーボン',
    color: '#143650',
    accent: '#7cc2ce',
    note: '軽い弓体と鋭い矢勢。引き終わりは柔らかく、反動が手に残る。',
    weightKg: 0.48,
    movingKg: 0.0029,
    efficiency: 0.91,
    curve: 0.39,
    stiffness: 1.12,
    flex: 0.92,
    recoil: 1.18,
    damping: 11,
    frequency: 33,
    sway: 1.16,
    pull: 1.04,
    tone: 222,
  },
  genpo: {
    brand: '弦峰',
    series: '山吹',
    material: 'バンブーカーボン',
    color: '#a24628',
    accent: '#e5b25f',
    note: '竹芯の粘りとカーボンの戻り。矢勢を保ち、振動も早く収まる。',
    weightKg: 0.55,
    movingKg: 0.0035,
    efficiency: 0.895,
    curve: 0.35,
    stiffness: 1.05,
    flex: 0.97,
    recoil: 1.02,
    damping: 16,
    frequency: 29,
    sway: 1.08,
    pull: 1.06,
    tone: 197,
  },
  gengaku: {
    brand: '玄岳',
    series: '磐座',
    material: '竹・複合素材',
    color: '#222d29',
    accent: '#b59661',
    note: '重心が落ち着き、押し手への衝撃も控えめ。伸び合いには力が要る。',
    weightKg: 0.65,
    movingKg: 0.0049,
    efficiency: 0.878,
    curve: 0.24,
    stiffness: 1.08,
    flex: 0.95,
    recoil: 0.78,
    damping: 18,
    frequency: 23,
    sway: 0.87,
    pull: 1.14,
    tone: 164,
  },
  chikucho: {
    brand: '竹澄',
    series: '月影',
    material: '竹弓',
    color: '#bd9054',
    accent: '#783b2c',
    note: '節を生かした竹肌。引き出しはしなやかで、会の繊細な揺れも伝わる。',
    weightKg: 0.53,
    movingKg: 0.0043,
    efficiency: 0.856,
    curve: 0.2,
    stiffness: 0.92,
    flex: 1.12,
    recoil: 0.88,
    damping: 12,
    frequency: 21,
    sway: 1.09,
    pull: 0.89,
    tone: 255,
  },
};

export const MODELS = Object.freeze(
  Object.fromEntries(
    Object.entries(models).map(([id, spec]) => [
      id,
      // A competition is decided on the paper. No automatic score for a brand.
      Object.freeze({ id, name: spec.brand + ' ' + spec.series, bonus: 0, ...spec }),
    ]),
  ),
);
export const LEGACY_MODELS = Object.freeze({ glass: 'shiranagi', carbon: 'sojin', bamboo: 'chikucho' });
export const BOWS = Object.freeze({
  ...MODELS,
  ...Object.fromEntries(Object.entries(LEGACY_MODELS).map(([old, id]) => [old, MODELS[id]])),
});

export function bowFor(c = {}) {
  if (Object.hasOwn(MODELS, c.model)) return MODELS[c.model];
  return Object.hasOwn(BOWS, c.bow) ? BOWS[c.bow] : MODELS.shiranagi;
}
export function kgFor(c = {}) {
  const kg = Number(c.kg ?? c.weight);
  return Number.isFinite(kg) ? Math.min(MAX_KG, Math.max(MIN_KG, kg)) : 13;
}

// Fraction u of working travel. A positive curve loads earlier in the draw
// and flattens near kai. Work is the analytic integral of F over that travel,
// so a short release cannot deliver a full draw's stored energy.
export function drawLoad(c, draw = 1) {
  const spec = bowFor(c);
  const kg = kgFor(c);
  const u = Math.min(1, Math.max(0, draw));
  const force = kg * GRAVITY * u * (1 + spec.curve * (1 - u));
  const work = kg * GRAVITY * POWER_STROKE * u * u * (0.5 + spec.curve * (0.5 - u / 3));
  return { force, work };
}

export function launchStats(c, arrow, draw = 1) {
  const model = bowFor(c);
  const kg = kgFor(c);
  const effort = kg / 13;
  const { force, work } = drawLoad(c, draw);
  // More powerful staves carry more moving material. Lighter arrows reach
  // higher velocity but leave a larger fraction of work in the limbs.
  const movingKg = model.movingKg * Math.sqrt(effort);
  const speed = Math.sqrt((2 * work * model.efficiency) / (arrow.mass + movingKg));
  const kinetic = 0.5 * arrow.mass * speed * speed;
  const residual = work - kinetic;
  return {
    kg,
    model,
    force,
    work,
    speed,
    kinetic,
    residual,
    mass: arrow.mass,
    wind: arrow.wind,
    drag: arrow.drag,
    bonus: model.bonus,
    pull: model.pull * Math.pow(effort, 0.34),
    sway: model.sway * Math.pow(effort, 0.84),
    recoil: model.recoil * Math.sqrt(residual / (referenceWork - 35)),
    frequency: model.frequency * Math.pow(effort, 0.18),
    damping: model.damping,
  };
}

// The game keeps the same marked draw weight and working travel for both
// lengths. Extra material belongs to the limbs, not the grip or the horns.
const longModels=Object.fromEntries(Object.entries(MODELS).map(([k,m])=>[k,
  Object.freeze({...m,materialLength:2.27,beamId:k+'-nobi'})]));
export function visualBow(c={}) {
  const m=bowFor(c);
  return c.bowSize==='nobi'?longModels[m.id]:m;
}
export const STRINGS=Object.freeze({
  kise:{name:'黄瀬',finish:'黄・くすねなし',color:0xe8b432,radius:.00082,rough:.76},
  yuki:{name:'雪輪',finish:'白・ループ弦',color:0xfffef8,radius:.00094,rough:.58},
  kohaku:{name:'琥珀',finish:'茶・くすね厚塗り',color:0x844321,radius:.00104,rough:.34},
});
export function stringFor(c) {
  return Object.hasOwn(STRINGS,c?.bowString)?STRINGS[c.bowString]:STRINGS.kise;
}
