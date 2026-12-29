import * as T from '../billiards/vendor/three.module.min.js'
import { jewel, bay, crossing, guardian, portal, frame, treasury, lid, pit } from './temple-geometry.js'
import { gilt, lightSheets, sheets, dust } from './temple-material.js'
import { forkX, forkShortening } from './course.js'
import { tuning, gate, legs } from './ride.mjs'

const ease = (u) => T.MathUtils.smoothstep(u, 0, 1)
const sides = [-1, 1]
const turnStart = gate - legs[4].fork

// Architecture is expressed in the approach frame or in one of the two
// parallel exit frames. Setting a route moves no walls, lamps or shadows.
export function createTemple() {
  const group = new T.Group()
  group.name = '太陽の扉'
  const uniforms = {
    clock: { value: 0 },
    ride: { value: 0 },
    door: { value: 0 },
    strike: { value: 0 },
    drop: { value: 0 },
    stone: { value: null },
    fork: { value: new T.Vector3(0, 24 + forkShortening, turnStart) },
  }
  const light = lightSheets(uniforms)
  const geometries = new Set()
  const motes = dust(uniforms)
  group.add(motes)
  const near = bay(true),
    far = bay(false),
    trap = bay(true, true)
  const fire = sheets(),
    hoard = treasury(false)
  const cells = []
  function area(side) {
    const node = new T.Group()
    if (side) node.position.set(forkX * side, 0, forkShortening)
    group.add(node)
    const inverseTemple = { value: new T.Matrix4() }
    const stone = gilt({ ...uniforms, inverseTemple, templeWorld: { value: node.matrixWorld } })
    const mesh = (g, x = 0, y = 0, z = 0, m = stone) => {
      const o = new T.Mesh(g, m)
      o.position.set(x, y, z)
      node.add(o)
      geometries.add(g)
      return o
    }
    const bays = []
    const bayAt = (z) => {
      const pitBay = z === 4 || z === 12
      const cell = {
        z,
        mesh,
        hall: mesh(pitBay ? trap : near, 0, 0, z),
        pitBay,
        fx: mesh(fire, 0, 0, z, light),
        guards: [],
        loot: z < -6 && z > -106 ? mesh(hoard, 0, 0, z - 0.407) : null,
      }
      cells.push(cell)
      bays.push(cell)
    }
    return { node, stone, mesh, side, bayAt, bays, inverseTemple }
  }
  const nave = area(0)
  for (let z = 260; z >= 76; z -= 8) nave.bayAt(z)
  const chamber = nave.mesh(crossing(forkX, forkShortening))
  const altarLamps = nave.mesh(fire, 0, 0, 24 + forkShortening - 1.16, light)
  const surround = frame(),
    panels = sides.map(portal)
  const exits = sides.map((side) => {
    const arm = area(side)
    for (const z of [4, 12, 20]) arm.bayAt(z)
    arm.frame = arm.mesh(surround)
    arm.leaves = panels.map((g, i) => arm.mesh(g, 5 * sides[i]))
    return arm
  })
  // The vault is invisible until the chosen portal opens. Only one copy
  // is needed, also when the user retries immediately on the opposite arm.
  const vault = area(1)
  for (let z = -4; z >= -116; z -= 8) vault.bayAt(z)
  const { mesh } = vault
  const glow = mesh(sheets(true), 0, 0, 0, light)
  const cellar = mesh(pit())
  const gem = mesh(jewel(), 0, 3.8, -110.36)
  const altar = mesh(treasury(true), 0, 0, -110)
  const cover = mesh(lid(), 0, 2.395, -112.77)
  const areas = [nave, ...exits, vault]
  let disposed = false
  const detail = guardian().then(([g, lod]) => {
    if (disposed) {
      g.dispose()
      lod.dispose()
      return
    }
    geometries.add(lod)
    for (const section of cells) {
      if (section.z < 0) continue
      for (const side of sides) {
        const beast = section.mesh(g, side * 5.06, 0.61, section.z + 2.58)
        beast.rotation.y = -side * 0.97
        beast.userData.near = g
        beast.userData.far = lod
        beast.visible = false
        section.guards.push(beast)
      }
    }
  })
  const tex = new T.TextureLoader()
    .loadAsync(new URL('./temple-stone.webp', import.meta.url).href)
    .then((map) => {
      if (disposed) return map.dispose()
      map.wrapS = map.wrapT = T.RepeatWrapping
      map.anisotropy = 2
      uniforms.stone.value = map
    })
  const ready = Promise.all([detail, tex])

  function update({ s, time, phase, age, reduced, forkSide = 0 }) {
    if (s < -40) phase = 'APPROACH'
    const won = phase === 'TRANSITION' || phase === 'FINISH' || s > 0
    const opening = won ? 1 : phase === 'CORRECT' ? ease((age - 0.04) / 0.563) : 0
    const stroke =
      phase === 'SUSPENSE'
        ? ease((age - tuning.suspense + 0.42) / 0.42)
        : phase === 'CORRECT' || phase === 'WRONG'
          ? 1 - ease(age * 2.98)
          : 0
    const drop = phase === 'WRONG' ? age : 0
    uniforms.clock.value = time
    uniforms.ride.value = s
    uniforms.door.value = opening
    uniforms.strike.value = stroke
    uniforms.drop.value = drop
    uniforms.fork.value.x = forkSide ? forkX : 0
    const turn = ease((s + turnStart) / tuning.turn)
    motes.position.set(forkX * forkSide * turn, 0, forkShortening * turn)
    vault.node.position.x = forkSide * forkX
    vault.node.visible = opening > 0 || stroke > 0 || drop > 0
    nave.node.visible = s < -19
    chamber.visible = s > -199
    altarLamps.visible = s > -79
    for (const arm of exits) {
      arm.node.visible = s > -134 && s < 6 && (s < -35 || arm.side === forkSide)
      if (!arm.node.visible) continue
      arm.frame.visible = s < 2
      for (const [i, o] of arm.leaves.entries()) {
        const angle = opening * 1.48 + stroke * 0.013
        // Recess the pin while the raised halves of the relief separate.
        o.position.x = sides[i] * (5 + Math.min(0.317, 1.462 * Math.sin(angle)))
        o.rotation.y = -sides[i] * angle
        o.position.y = stroke * (reduced ? 0.018 : 0.039 + 0.011 * Math.sin(time * 44))
      }
    }
    group.updateWorldMatrix(true, false)
    for (const a of areas) {
      if (!a.node.visible) continue
      a.node.updateWorldMatrix(false, false)
      a.inverseTemple.value.copy(a.node.matrixWorld).invert()
      for (const cell of a.bays) {
        const ahead = -cell.z - s
        cell.hall.visible = ahead > -6 && ahead < 128 && (cell.z > 0 || opening > 0)
        // Falling tiles outlive the original, stationary floor's bounds.
        if (cell.pitBay) cell.hall.frustumCulled = !drop
        cell.hall.geometry = cell.pitBay && ahead < 21 ? trap : ahead < 21 ? near : far
        cell.fx.visible = cell.hall.visible && ahead < 50 && drop < 0.714
        if (cell.loot) cell.loot.visible = cell.hall.visible && ahead < 42
        for (const o of cell.guards) {
          o.visible = cell.hall.visible && ahead < 49
          o.geometry = ahead < 12 ? o.userData.near : o.userData.far
        }
      }
    }
    glow.visible = s < 1 && (stroke > 0 || opening > 0)
    cellar.visible = drop > 0
    altar.visible = cover.visible = opening > 0
    const reveal = ease((s - 77) / 20)
    cover.rotation.x = -reveal * 1.482
    gem.visible = s > 76
    gem.position.y = 2.849 + reveal * (1.393 + 0.137 * Math.sin(time * 2.93))
    gem.rotation.y = time * 1.06
    gem.scale.setScalar(Math.max(0.0001, reveal))
  }
  function dispose() {
    disposed = true
    group.removeFromParent()
    group.clear()
    for (const g of geometries) g.dispose()
    motes.geometry.dispose()
    motes.material.dispose()
    uniforms.stone.value?.dispose()
    for (const a of areas) a.stone.dispose()
    light.dispose()
  }
  return { group, ready, update, dispose }
}
