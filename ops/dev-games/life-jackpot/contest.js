// A contest rewards the following rolls only, up to the end of this life.
// Never inspect a reserved roll to set up the stage or its chance indicator.
import { STAGES, labels } from './catalog.js';
import { scoreBonus } from './routes.js';
import { markFrame } from './marking.js';

const atLeast = new Uint16Array(22);
for (let n = 0; n < 1000; ++n) atLeast[scoreBonus(n)]++;
for (let i = 19; i > 0; --i) atLeast[i] += atLeast[i + 1];
const clamp = (x) => Math.max(0, Math.min(1, x));

export function chances(base, target) {
  const need = target - base;
  return { need, percent: atLeast[Math.min(21, Math.max(1, need))] / 10 };
}

export function notice(state, index) {
  const { config, base, target, win, bonus } = state;
  const remaining = Math.min(3, STAGES.length - index - 1);
  const names = config.reward.map((i) => labels[i]).join('・');
  const reward = '次の' + remaining + '回、' + names + 'の金・虹率UP';
  const { need, percent } = chances(base, target);
  const rate = '突破率 ' + percent + '%';
  if (win == null) {
    const message =
      need > 20
        ? '最高の +20 でもあと' + (need - 20) + '点'
        : need <= 1
          ? 'どの出目でも突破！'
          : '+' + need + ' 以上で突破！';
    return {
      need,
      rate,
      banner: rate,
      message,
      reward: need > 20 ? '結果は人生の記録に残ります' : '成功で' + reward,
    };
  }
  const margin = bonus - need;
  return {
    need,
    rate,
    banner: win ? (margin === 0 ? 'ぴったり突破！' : '突破！') : 'あと' + -margin + '点',
    message: win ? config.win : config.lose,
    reward: win ? reward : '次の人生イベントへ進めます',
  };
}

// Retain the existing anticipation, spin and near-miss durations. The brief
// tally fits in the old judging interval and always ends on the saved score.
export function contestBeat(elapsed, bonus, need, fast = false, still = false) {
  const lead = fast ? 0 : 850;
  const spin = fast ? 250 : 2800;
  const close = Math.abs(bonus - need) <= 3;
  const hold = fast ? 0 : close ? 1100 : 600;
  const t = Math.max(0, elapsed - lead);
  if (elapsed < lead) return { phase: 'intro', action: 0, lead: elapsed / lead, count: 0, dial: null };
  const dial = markFrame(t, spin, bonus - 1, 0, still, 20);
  if (t < spin) return { phase: 'spin', action: t / spin, lead: 1, count: 0, dial };
  if (t >= spin + hold) return { phase: 'result', action: 1, lead: 1, count: bonus, dial };
  const u = (t - spin) / hold;
  // Give the last step room to breathe without adding any waiting time.
  const gate = bonus === 1 ? 0.6 : close ? 0.87 : 0.8;
  const tally = clamp(u / gate);
  const count = tally === 1 ? bonus : Math.min(bonus - 1, Math.floor((1 - (1 - tally) ** 1.3) * bonus));
  return { phase: 'count', action: 1, lead: 1, count, dial };
}

export const contestDial = {
  length: 20,
  face: (n) => '+' + (n + 1),
  grade: (n) => (n >= 14 ? 4 : n >= 9 ? 3 : n >= 6 ? 2 : n >= 3 ? 1 : 0),
};
