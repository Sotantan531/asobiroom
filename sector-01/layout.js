const levels = {
  easy: { name: 'やさしい', farSpeed: 2.9, accelStart: 3, accelFull: 10, count: 4, fog: 16 },
  normal: { name: 'ふつう', farSpeed: 3.5, accelStart: 2, accelFull: 8, count: 6, fog: 11 },
  hard: { name: 'むずかしい', farSpeed: 4.15, accelStart: 1.25, accelFull: 6.5, count: 8, fog: 5.3 },
};

// Compass north is +Z (top). Vary the width and depth of the cells
// where we need sightlines through an arch or a narrower avenue. All authoring
// coordinates below use the original drawing scale, converted just once.
const mapScale = 0.99,
  baseDepth = 41.08,
  gardenSize = 46 * mapScale,
  gardenDepth = baseDepth * mapScale;

const X = [
    0.5, 2.35, 4.2, 6.1, 7.9, 9.8, 11.65, 13.4, 15.3, 16.9, 19.1, 21.2, 23, 24.8, 26.9, 28.57, 30.12, 32.4,
    34.2, 36.1, 38.1, 39.9, 41.8, 43.75, 45.9,
  ],
  Z = [
    0.5, 2.3, 4.1, 5.9, 7.7, 9.6, 11.6, 13.5, 15.6, 17.6, 19.8, 21.5, 23.2, 25.4, 27.1, 29, 30.9, 32.8, 34.7,
    36.6, 38.8, 40.9,
  ];

// The four arches around the fountain join the cloister to the rose chapel.
// 0–7 seal IDs (0, 1, 3, 5 on easy), A–C statues, a–j timed spike plates,
// S start, D detector. The border marks the existing masonry wall and gate.
const plan = [
  '+==+==+==+==+==+==+==+==+==+==+==+==+==+==+==+==+[]+==+==+==+==+==+==+==+',
  '#              |  |                    |           |                    #',
  '+  +--+--+  .  +  +--+  +--+  +--+--+  +  +--+  .  +  +--+--+--+  +--+  +',
  '#  |                 |     |        |  |              |  |     |        #',
  '+  +  +--+--+--+  .  +  +  +  +--+  +  +--+  +--+  +  +  +  +--+--+--+  +',
  '#     |   1    |     |  |  |     |h |     |        |        |        |  #',
  '+  +  +  +  +  +  +--+  +  +  +--+  +  +--+--+  .  +  +--+  +  +--+  +  +',
  '#  |  |  |  |     |        |  |     |        |        |           |7    #',
  '+--+  +  +--+--+  +  +--+--+  +  .  +--+--+  +--+--+  +  +--+  +  +  +--+',
  '#     |      A |  |           |6          |        |  |     |  |        #',
  '+  .  +--+--+  +  +--+--+  .  +--+  +--+  +  +--+  +  +  +  +  +  +  +  +',
  '#           |  |                 |        |j |     |  |  |  |     |  |  #',
  '+  +--+--+  +  +  .  +--+  +--+  +  +--+--+  +  +--+  +  +  +--+--+  +  +',
  '#  |     |  |c |     |              |        |  |        |   g          #',
  '+  +--+  +  +  +  +  +--+--+  +--+  +  +--+--+  +--+--+  +  +--+--+--+  +',
  '#  |              |  |     |  |   C    |              |              |  #',
  '+  +  +--+  +--+--+  +  .  +  +--+  .  +--+  +--+--+  +  +--+  +--+  +--+',
  '#                          |  |      3    |  |   e       |  |     |     #',
  '+--+  .  .  .  .  +--+--+  +  +  .  .  .  +  +  +--+  .  +  +--+--+  .  +',
  '#  |              |                          |  |                 |4    #',
  '+  +  .  .  .  .  +  +--+--+  .  .  .  .  .  +  +  +  +--+  .  .  +  +  +',
  '#   2             |   b    |                       |B    |        |  |  #',
  '+  +  .  .  .  .  +--+--+  +  +  .  .  .  +  +--+  +  .  +  .  .  +  +  +',
  '#  |                    |     |           |        |     |           |  #',
  '+  +  +--+  +--+--+--+  +  +--+--+  .  +--+  +--+--+  .  +  .  .  +--+  +',
  '#              |     |  |                    |                          #',
  '+  +--+--+--+  +  .  +  +  +  .  +  +--+--+  +  +  +  +  .  +--+  +--+--+',
  '#     |        |           |     |           |  |  |  |        |  |     #',
  '+  +--+--+  +--+  +--+--+  +  +  +--+--+--+--+  +  +  +--+  +  +  +  +  +',
  '#  |   a          |        |  |           |        |  |     |  |f |  |  #',
  '+  +  +--+--+--+  +  +--+--+  +--+--+  .  +--+--+--+  +  +--+  +  +  +  +',
  '#  |  |           |  |   d          |     |  |        |              |  #',
  '+--+  +--+  .  +  +  +  +--+--+--+  +  +--+  +--+  +--+--+  +--+--+--+  +',
  '#        |0    |                 |  |           |i |     |     |        #',
  '+  +  +  +  +--+--+--+--+  +  +  +  +--+--+  .  +  +  .  +--+  +  +--+--+',
  '#  |  |  |  |     |        |D |           |               5 |  |        #',
  '+  +  +  +  +  +  +  +--+--+  +--+--+--+  +  +  +  +--+--+  +  +  +  +  +',
  '#  |  |     |  |                       |  |  |  |  |     |     |  |  |  #',
  '+  +  +--+  +  +  +  +--+  .  .  +--+  +  +  +  +  +  .  +  +  +  +  +  +',
  '#  |           |  |  |      S    |     |     |  |        |  |        |  #',
  '+  +--+--+--+--+  +  +  +  .  .  +  .  +--+--+  +  +--+--+  +  +--+--+  +',
  '#                 |     |        |              |           |           #',
  '+==+==+==+==+==+==+==+==+==+==+==+==+==+==+==+==+==+==+==+==+==+==+==+==+',
];

const gardenProps = [];
function prop(kind, x, z, length, breadth, axis, extra = {}) {
  const dx = (axis === 'x' ? length : breadth) / 2,
    dz = (axis === 'x' ? breadth : length) / 2;
  gardenProps.push({ x, z, kind, axis, rect: [x - dx, z - dz, x + dx, z + dz], ...extra });
}

// Arches span open lanes. Only the upright stones block movement and appear
// on the compass. Each run goes from the smaller to the larger coordinate.
const postHalf = 0.22;
function arcade(arch, motif, axis, fixed, stops) {
  for (const u of stops) {
    const [x, z] = axis === 'x' ? [u, fixed] : [fixed, u];
    prop('pier', x, z, postHalf * 2, postHalf * 2, axis, { arch, motif });
  }
}
arcade('entry', 'thorn', 'x', 5.9, [16.9, 19.1]);
arcade('south', 'crown', 'x', 17.6, [21.2, 24.8]);
arcade('north', 'crown', 'x', 25.4, [21.2, 24.8]);
arcade('west', 'crown', 'z', 19.1, [19.8, 23.2]);
arcade('east', 'crown', 'z', 26.9, [19.8, 23.2]);
arcade('outer', 'cloister', 'z', 4.2, [17.6, 20.2, 22.8, 25.4]);
arcade('inner', 'cloister', 'z', 9.8, [17.6, 20.2, 22.8, 25.4]);
arcade('chapel', 'rose', 'x', 17.6, [37.2, 40.8]);

prop('fountain', 23, 21.5, 1.66, 1.66, 'x');
prop('obelisk', 39, 21.5, 0.7, 0.7, 'x');
for (const x of [5.6, 8.4]) for (const z of [19.55, 23.45]) prop('tomb', x, z, 0.85, 0.45, 'z');
prop('bench', 18, 0.94, 1.38, 0.44, 'x');
prop('bench', 41.35, 22.26, 1.38, 0.44, 'z');
prop('bench', 5.4, 24.94, 1.38, 0.44, 'x');
prop('plinth', 15.2, 5.42, 0.52, 0.52, 'x');
prop('plinth', 20.8, 5.42, 0.52, 0.52, 'x');
prop('plinth', 7.6, 40.2, 0.52, 0.52, 'x');
prop('plinth', 43.2, 7.2, 0.52, 0.52, 'x');
const propWalls = gardenProps.map((p) => p.rect.map((v) => v * mapScale));

// Combine contiguous boxwood strips into long hedges. A horizontal
// hedge owns the corner where two meet. Trim both ends at stone uprights.
const originalHedges = [];
const width = 0.38,
  half = width / 2;
const row = (j) => (Z.length - 1 - j) * 2;
const alongX = (i, j) => plan[row(j)][3 * i + 1] === '-';
const alongZ = (i, j) => plan[row(j) - 1]?.[3 * i] === '|';
function edge(i, j, horizontal) {
  const x = X[i],
    z = Z[j];
  // Stop at the inner face of the surrounding 36 cm masonry.
  if (i === 0 || j === 0 || i === X.length - 1 || j === Z.length - 1) return 0.18;
  if (gardenProps.some((p) => p.kind === 'pier' && p.x === x && p.z === z)) return postHalf;
  if (!horizontal && (alongX(i, j) || alongX(i - 1, j))) return half;
  return -half;
}
function runs(max, present, trim, add) {
  for (let i = 0; i < max; ) {
    if (!present(i)) {
      i++;
      continue;
    }
    const a = i++;
    while (i < max && present(i) && trim(i) < 0) i++;
    add(a, i);
  }
}
for (let j = 1; j < Z.length - 1; j++) {
  const trim = (i) => edge(i, j, true);
  runs(
    X.length - 1,
    (i) => alongX(i, j),
    trim,
    (a, b) => originalHedges.push([X[a] + trim(a), Z[j] - half, X[b] - trim(b), Z[j] + half]),
  );
}
for (let i = 1; i < X.length - 1; i++) {
  const trim = (j) => edge(i, j, false);
  runs(
    Z.length - 1,
    (j) => alongZ(i, j),
    trim,
    (a, b) => originalHedges.push([X[i] - half, Z[a] + trim(a), X[i] + half, Z[b] - trim(b)]),
  );
}
// The rose arch sits between grid lines. Run the hedge right up to the two piers.
originalHedges.push(
  [36.1 + half, 17.6 - half, 37.2 - postHalf, 17.6 + half],
  [40.8 + postHalf, 17.6 - half, 41.8 - half, 17.6 + half],
);
const baseWalls = [...originalHedges];

// Derive plates from their two actual hedge faces. Leave 1 cm on each
// side for the brass rim. This also keeps the player from sidestepping
// the warning by walking against the hedge.
const shardSites = [],
  hunterSites = [],
  detectorSites = [],
  trapSites = [];
let spawn;
for (let j = 0; j < Z.length - 1; j++)
  for (let i = 0; i < X.length - 1; i++) {
    const mark = plan[row(j) - 1][3 * i + 1];
    if (mark === ' ') continue;
    const x = ((X[i] + X[i + 1]) * mapScale) / 2,
      z = ((Z[j] + Z[j + 1]) * mapScale) / 2;
    // Stand back from the centre of the entry bay to see the arch crest.
    if (mark === 'S') spawn = { x, z: z - 0.7 * mapScale };
    else if (mark === 'D') detectorSites.push([x, z]);
    else if (mark >= '0' && mark <= '7') shardSites[Number(mark)] = [x, z];
    else if (mark >= 'A' && mark <= 'C') hunterSites[mark.charCodeAt(0) - 65] = [x, z];
    else if (mark >= 'a' && mark <= 'j') {
      const east = alongX(i, j) && alongX(i, j + 1),
        span = east ? Z[j + 1] - Z[j] : X[i + 1] - X[i],
        w = (span - width) * mapScale - 0.02;
      trapSites[mark.charCodeAt(0) - 97] = {
        x,
        z,
        halfX: east ? 0.46 : w / 2,
        halfZ: east ? w / 2 : 0.46,
        axis: east ? 'x' : 'z',
        width: w,
      };
    }
  }

const gateCenter = 31.256365,
  gateLeftX = gateCenter - 0.645,
  gateRightX = gateCenter + 0.645;
const gate = { x: gateCenter * mapScale, z: 40.0158 };
baseWalls.push(
  [0.32, 0.32, 45.98, 0.68],
  [0.32, 40.72, gateLeftX, 41.08],
  [gateRightX, 40.72, 45.98, 41.08],
  [0.32, 0.32, 0.68, 41.08],
  [45.72, 0.32, 46.08, 41.08],
);
const walls = baseWalls.map((rect) => rect.map((v) => v * mapScale));
const hedgeHeight = 1.58,
  outerHeight = 2.12;
const collisionWalls = [...walls, ...propWalls, [gateLeftX, 40.72, gateRightX, 41.08].map((v) => v * mapScale)],
  wallBins = new Map();
for (const rect of collisionWalls) {
  const [a, b, c, d] = rect;
  for (let x = Math.floor(a); x <= Math.floor(c); x++)
    for (let z = Math.floor(b); z <= Math.floor(d); z++) {
      const key = z * 64 + x;
      if (!wallBins.has(key)) wallBins.set(key, []);
      wallBins.get(key).push(rect);
    }
}
function fitsAt(x, z, r = 0.19) {
  if (
    x - r <= 0.68 * mapScale ||
    x + r >= 45.72 * mapScale ||
    z - r <= 0.68 * mapScale ||
    z + r >= 40.72 * mapScale
  )
    return false;
  for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++)
    for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++)
      for (const [a, b, c, d] of wallBins.get(j * 64 + i) || [])
        if (x + r >= a && x - r <= c && z + r >= b && z - r <= d) return false;
  return true;
}
const free = (x, z) => fitsAt(x, z, 0);
const walkSpeed = 2.4,
  dashSpeed = 4.5,
  dashDuration = 3,
  dashCooldown = 6;
const hearingRange = 14;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function enemySpeed(gap, level) {
  const spec = levels[level],
    f = Math.max(0, Math.min(1, (gap - spec.accelStart) / (spec.accelFull - spec.accelStart)));
  return walkSpeed + (spec.farSpeed - walkSpeed) * f * f * (3 - 2 * f);
}
function enemyFootVolume(gap) {
  const f = Math.max(0, 1 - Math.max(0, gap) / hearingRange);
  return 0.13 * Math.pow(f, 1.5);
}
function relativeSound(dx, dz, yaw) {
  return { right: dx * Math.cos(yaw) - dz * Math.sin(yaw), front: dx * Math.sin(yaw) + dz * Math.cos(yaw) };
}
function clearLine(a, b) {
  let d = Math.hypot(a.x - b.x, a.z - b.z);
  for (let j = 0.05; j < d; j += 0.09)
    if (!free(a.x + ((b.x - a.x) * j) / d, a.z + ((b.z - a.z) * j) / d)) return false;
  return true;
}

export {
  levels,
  mapScale,
  baseDepth,
  gardenSize,
  gardenDepth,
  originalHedges,
  baseWalls,
  gardenProps,
  propWalls,
  gateCenter,
  gateLeftX,
  gateRightX,
  gate,
  spawn,
  walls,
  hedgeHeight,
  outerHeight,
  collisionWalls,
  fitsAt,
  free,
  shardSites,
  hunterSites,
  detectorSites,
  trapSites,
  walkSpeed,
  dashSpeed,
  dashDuration,
  dashCooldown,
  hearingRange,
  enemySpeed,
  enemyFootVolume,
  relativeSound,
  distance,
  clearLine,
};
