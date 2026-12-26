/**
 * Close inputs and decisions can straddle genres. E.g. guarding a goal and
 * returning a serve, or escaping the shark and jumping the lava bar. Keep
 * space between them even when the game titles, genres and regions differ.
 * An event can belong to several groups.
 */
export const patterns = [
  [1, 7, 31, 45], // stop just in time
  [2, 30, 63], // maintain momentum or recover
  [3, 8, 18, 35, 50], // read an obstacle, clear it or duck
  [4, 22, 32, 59], // recall a route
  [5, 29, 53, 62], // intercept moving targets
  [6, 27, 42, 43, 67], // line up a shot
  [9, 12, 26, 39], // keep your footing
  [10, 16, 34, 57, 66], // detour to recover or risk carrying more
  [11, 24, 25, 44, 62], // follow a visual clue
  [13, 19, 54], // choose a launch
  [14, 28, 45, 54], // risk breaking or overheating
  [15, 33, 49], // commit without seeing a rival's choice
  [17, 18, 30, 36, 50], // chase a racing line
  [20, 21, 37, 38, 44, 47], // find a safe landing
  [23, 41, 55, 61], // chase, steal or pass
  [40, 52, 69], // build a sequence of colours
  [46, 48, 58], // solve with few moves
  [51, 65], // strike in a narrow window
  [56, 64, 70], // return a ball or puck
  [60, 68], // steer in the air
];
const related = new Map<number, Set<number>>();
for (const pattern of patterns) {
  for (const id of pattern) {
    if (!related.has(id)) related.set(id, new Set());
    for (const other of pattern) related.get(id)!.add(other);
  }
}
export const similar = (a: number, b: number) => related.get(a)?.has(b) === true;
