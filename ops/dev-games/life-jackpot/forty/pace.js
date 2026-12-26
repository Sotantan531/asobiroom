// Durations at normal speed. Input duration never participates in the draw.
export const pace = {
  read: 4300,
  choice: 4200,
  ready: 1400,
  spin: 1250,
  release: 280,
  hit: 1850,
  jackpot: 2300,
  cut: 1880,
  memory: 1860,
  impact: 2300,
};
export const stopsAt = [0, 250, 520, 840, 1220, 1830];
export const suspense = (best) => (best >= 15 ? 860 : best >= 10 ? 440 : 0);
