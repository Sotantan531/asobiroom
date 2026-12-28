/**
 * Independent geometric check on 120 Hz playback samples. Run from yacht
 * with node test/physics-contact.ts [throws=500]. Uses no Rapier queries.
 */
import { Vector3, Quaternion } from 'three'
import { initPhysics, simulate, SPEC, type Pose } from '../src/physics.ts'
import assert from 'node:assert/strict'
const N = Number(process.argv[2] ?? 500)
assert(Number.isSafeInteger(N) && N > 0)
const die = () => ({ p: new Vector3(), axes: [new Vector3(), new Vector3(), new Vector3()] })
type Box = ReturnType<typeof die>
const q = new Quaternion(),
  v = new Vector3(),
  gap = new Vector3(),
  axis = new Vector3()
function read(box: Box, d: Pose) {
  box.p.copy(d.position)
  q.copy(d.rotation).normalize()
  for (let i = 0; i < 3; i++) box.axes[i].set(0, 0, 0).setComponent(i, 1).applyQuaternion(q)
}
// A rounded cube's support along unit normal n is that of its core plus
// the radius of its Minkowski ball. No artificial skin in the visible model.
function support(box: Box, n: Vector3) {
  const a = box.axes
  return (
    SPEC.bevel +
    (SPEC.half - SPEC.bevel) * (Math.abs(n.dot(a[0])) + Math.abs(n.dot(a[1])) + Math.abs(n.dot(a[2])))
  )
}
function pairBound(a: Box, b: Box) {
  gap.subVectors(a.p, b.p)
  const overlap = (n: Vector3) => support(a, n) + support(b, n) - Math.abs(gap.dot(n))
  let depth = overlap(axis.copy(gap).normalize())
  for (const u of a.axes) {
    if (depth <= 0) return 0
    depth = Math.min(depth, overlap(u))
    for (const w of b.axes) {
      axis.crossVectors(u, w)
      if (axis.lengthSq() > 1e-12) depth = Math.min(depth, overlap(axis.normalize()))
    }
  }
  for (const w of b.axes) depth = Math.min(depth, overlap(w))
  // The axes give an upper bound on the minimum translation needed to
  // separate rounded boxes. Near a corner the true overlap can be smaller.
  return Math.max(0, depth)
}
await initPhysics()
const Y = new Vector3(0, 1, 0)
const boxes = Array.from({ length: 5 }, die)
const upperDiameter = 2 * (Math.sqrt(3) * (SPEC.half - SPEC.bevel) + SPEC.bevel)
let minY = Infinity,
  minDistance = Infinity,
  worstFloor = 0,
  worstPair = 0,
  aboveFloor = 0,
  abovePair = 0
let releaseY = 0,
  drop = 0,
  drift = 0,
  exitTime = 0,
  exitCount = 0,
  samples = 0
for (let i = 0; i < N; i++) {
  const seed = (0x71ceadf9 + (i + 1) * 0x9e3779b9) >>> 0
  const { frames } = simulate(seed, 5, (i % 5) / 4)
  const release: (Vector3 | undefined)[] = Array(5)
  const entered = Array(5).fill(false)
  for (const { cup, dice, time } of frames) {
    const cupUp = v.set(0, 1, 0).applyQuaternion(q.copy(cup.rotation))
    for (let k = 0; k < 5; k++) {
      samples++
      const b = boxes[k]
      read(b, dice[k])
      if (!release[k] && gap.subVectors(b.p, cup.position).dot(cupUp) > SPEC.cupHeight) {
        release[k] = b.p.clone()
        releaseY += b.p.y
        exitTime += time
        exitCount++
      }
      if (release[k] && !entered[k] && b.p.y < 0.042) {
        const from = release[k]!
        drop += from.y - b.p.y
        drift += Math.hypot(from.x - b.p.x, from.z - b.p.z)
        entered[k] = true
      }
      if (Math.abs(b.p.x) < SPEC.width / 2 && Math.abs(b.p.z) < SPEC.depth / 2) {
        minY = Math.min(minY, b.p.y)
        const depth = support(b, Y) - b.p.y
        worstFloor = Math.max(worstFloor, depth)
        if (depth > 0.001) aboveFloor++
      }
      for (let j = 0; j < k; j++) {
        const d = b.p.distanceTo(boxes[j].p)
        minDistance = Math.min(minDistance, d)
        if (d > upperDiameter) continue
        const depth = pairBound(b, boxes[j])
        worstPair = Math.max(worstPair, depth)
        if (depth > 0.001) abovePair++
      }
    }
  }
}
console.log(
  JSON.stringify(
    {
      throws: N,
      samples,
      exitCount,
      meanExitY: releaseY / exitCount,
      meanExitTime: exitTime / exitCount,
      meanDrop: drop / exitCount,
      meanDrift: drift / exitCount,
      minY,
      minDistance,
      worstFloor,
      worstPair,
      aboveFloor,
      abovePair,
    },
    null,
    2,
  ),
)
assert.equal(exitCount, N * 5)
assert(minDistance > 0.017 && minY > 0.007)
