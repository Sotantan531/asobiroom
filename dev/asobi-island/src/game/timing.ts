import type { Stage, Travel } from './state';
export function moveDuration(m: Travel) {
  if (m.to === m.from) return 0.35;
  switch (m.via) {
    case 'step':
      return Math.max(
        0.51,
        Math.abs(m.to - m.from) * 0.39 + ((m.from < 45 && m.to >= 45) || (m.from <= 45 && m.to > 45) ? 0.7 : 0),
      );
    case 'dolphin':
      return 3.7;
    case 'portal':
      return 1.6;
    case 'vine':
      return 1.9;
    case 'cart':
      return 2.1;
    case 'spring':
      return 2.2;
    case 'fall':
      return 1.9;
    case 'slip':
      return 1.25;
    default:
      return Math.min(2.25, 0.72 + 0.22 * Math.abs(m.to - m.from));
  }
}
export function holdTime(st: Stage) {
  switch (st.type) {
    case 'tour':
      return 8;
    case 'draw':
      return 3.45;
    case 'travel':
      return Math.max(...st.moves.map(moveDuration)) + 0.32;
    case 'dice':
      return st.toss.extra ? 4.9 : 2.85;
    case 'treasure':
      return 7;
    case 'notice':
      return st.tone === 'bad' ? 2.55 : 2.14;
    case 'brief':
      return 5;
    case 'podium':
      return 3.8;
    case 'turn':
      return 1.24;
    default:
      return 1.74;
  }
}
