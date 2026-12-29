// Radii in metres. The turned oak spindles share a six-sided silhouette
// with the straight flights at distance. The narrowest part of a close
// carved shaft is smaller, and must also leave the sliver beside it open.
export const plainSpindle = [[0,.033],[1.06,.033]];
export const carvedSpindle = [[0,.052],[.226,.05],[.256,.063],[.324,.051],[.411,.026],
  [.68,.036],[.714,.054],[.759,.051],[.85,.037],[1.07,.044]];
export const stairNewel = [[0,.109],[.126,.103],[.144,.082],[.311,.084],
  [.346,.062],[.918,.063],[.967,.084],[1.014,.074],[1.07,.095],[1.102,.083]];
export const rails = [.069,.938,1.007];
export const railGauge = (level, spiral) => (spiral ? .059 : .044) * (level === .938 ? .45 : 1);
export const railFacets = spiral => spiral ? 9 : 7;
export const shaftCount = length => Math.ceil(length / .51);
