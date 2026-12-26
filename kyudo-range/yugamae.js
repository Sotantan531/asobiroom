// Elapsed seconds since the shaft was seated and the glove returned to
// the hip. Preserve the two hand contacts while the elbows open, then turn
// the head without steering the shoulders, bow or arrow with it.
import { smooth } from './engine.js?v=kyudo20261227';

export const YUGAMAE = 7.05;
const TENOUCHI = 2.7, MONOMI = 4.95;
const over = (t,a,b) => smooth((t-a)/(b-a));

export function readyCue(t, side) {
  if (t < TENOUCHI) return ['取り懸け','TORIKAKE', t < 1.42
    ? '筈のすぐ下で、弽の親指の弦枕に弦を掛ける。'
    : '親指に中指を掛け、人差し指を軽く添える。'];
  if (t < MONOMI) return ['手の内','TENOUCHI', side
    ? '弓手を斜めに押し開きながら、握りを整える。'
    : '親指の根元を握りに当て、小指を締めて両肘を張る。'];
  return ['物見','MONOMI','肩を動かさず顔を的へ向け、目付けを定める。'];
}

export function yugamae(t, side) {
  const hook = over(t,0,1.42);
  const open = over(t,0.02,0.86);
  const middle = over(t,1.47,2.05), index = over(t,2.07,2.57);
  const seat = over(t,2.75,3.42), close = over(t,3.38,4.24);
  const set = side ? over(t,2.72,4.82) : over(t,3.15,4.76);
  return {
    hook, set, turn:over(t,MONOMI,6.58),
    hands:{
      groove: over(t,0.38,1.36),
      // Each target is relative to the closed hand. The bare ring and
      // little fingers retain the other arrow throughout torikake.
      spread: open - middle, index: middle - index,
      softGrip: over(t,0.12,1.38) * (1-close),
      fit: seat * (1-close),
      glance: 0.55 * open * (1-over(t,3.75,4.87)),
    },
  };
}
