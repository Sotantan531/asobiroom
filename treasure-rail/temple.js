import * as T from '../billiards/vendor/three.module.min.js'
import { jewel, bay, guardian, portal, frame, treasury, lid, pit } from './temple-geometry.js'
import { gilt, lightSheets, sheets, dust } from './temple-material.js'

const ease = (u) => T.MathUtils.smoothstep(u, 0, 1)
const sides = [-1, 1]

// All coordinates are local to the gate. The rail is at Y=0, walking towards
// negative Z. PROGRESS is independent of the controller's score and answer.
export function createTemple() {
  const group = new T.Group()
  group.name = '太陽の扉'
  const uniforms = {
    inverseTemple: { value: new T.Matrix4() },
    templeWorld: { value: group.matrixWorld },
    clock: { value: 0 },
    ride: { value: 0 },
    door: { value: 0 },
    strike: { value: 0 },
    drop: { value: 0 },
    stone: { value: null },
  }
  const stone = gilt(uniforms)
  const light = lightSheets(uniforms)
  const geometries = new Set()
  const motes = dust(uniforms)
  group.add(motes)
  const mesh = (g, x = 0, y = 0, z = 0, m = stone) => {
    const o = new T.Mesh(g, m)
    o.position.set(x, y, z)
    group.add(o)
    geometries.add(g)
    return o
  }
  const near = bay(true),
    far = bay(false),
    trap = bay(true, true)
  const fire = sheets(),
    hoard = treasury(false)
  const span = []
  for (let z = 124; z >= -116; z -= 8) {
    const pitBay = z === 4 || z === 12
    span.push({
      z,
      hall: mesh(pitBay ? trap : near, 0, 0, z),
      pitBay,
      fx: mesh(fire, 0, 0, z, light),
      guards: [],
      loot: z < -6 && z > -106 ? mesh(hoard, 0, 0, z - 0.407) : null,
    })
  }
  const surround = mesh(frame())
  const leaves = sides.map((side) => mesh(portal(side), 5 * side))
  const glow = mesh(sheets(true), 0, 0, 0, light)
  const cellar = mesh(pit())
  const gem = mesh(jewel(), 0, 3.8, -110.36)
  const altar = mesh(treasury(true), 0, 0, -110)
  const cover = mesh(lid(), 0, 2.395, -112.77)
  let disposed = false
  const detail = guardian().then(([g, lod]) => {
    if (disposed) {
      g.dispose()
      lod.dispose()
      return
    }
    geometries.add(lod)
    for (const section of span) {
      if (section.z < 0) continue
      for (const side of sides) {
        const beast = mesh(g, side * 5.06, 0.61, section.z + 2.58)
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

  function update({ s, time, phase, age, reduced }) {
    if (s < -40) phase = 'APPROACH'
    const won = phase === 'TRANSITION' || phase === 'FINISH' || s > 0
    const opening = won ? 1 : phase === 'CORRECT' ? ease((age - 0.04) / 0.563) : 0
    const stroke =
      phase === 'SUSPENSE'
        ? ease((age - 1.98) * 2.38)
        : phase === 'CORRECT' || phase === 'WRONG'
          ? 1 - ease(age * 2.98)
          : 0
    const drop = phase === 'WRONG' ? age : 0
    const passed = s > 1
    group.updateWorldMatrix(true, false)
    uniforms.inverseTemple.value.copy(group.matrixWorld).invert()
    uniforms.clock.value = time
    uniforms.ride.value = s
    uniforms.door.value = opening
    uniforms.strike.value = stroke
    uniforms.drop.value = drop
    for (const cell of span) {
      const ahead = -cell.z - s
      cell.hall.visible = ahead > -6 && (cell.z > 0 || (opening > 0 && ahead < 131))
      cell.hall.geometry = cell.pitBay ? trap : ahead < 21 ? near : far
      cell.fx.visible = cell.hall.visible && ahead < 50 && drop < 0.714
      if (cell.loot) cell.loot.visible = cell.hall.visible && ahead < 42
      for (const o of cell.guards) {
        o.visible = cell.hall.visible && ahead < 49
        o.geometry = ahead < 12 ? o.userData.near : o.userData.far
      }
    }
    surround.visible = s < 2
    for (const [i, o] of leaves.entries()) {
      o.visible = s < 6
      const angle = opening * 1.48 + stroke * 0.013
      // Recess the pin slightly on opening so that the raised solar relief
      // clears its opposite half before the leaves can rotate fully inward.
      o.position.x = sides[i] * (5 + Math.min(0.317, 1.462 * Math.sin(angle)))
      o.rotation.y = -sides[i] * angle
      o.position.y = stroke * (reduced ? 0.018 : 0.039 + 0.011 * Math.sin(time * 44))
    }
    glow.visible = !passed && (stroke > 0 || opening > 0)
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
    stone.dispose()
    light.dispose()
  }

  return { group, ready, update, dispose }
}
