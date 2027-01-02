import * as T from '../billiards/vendor/three.module.min.js'
import {
  jewel,
  bay,
  corridor,
  threshold,
  terminus,
  portico,
  crossing,
  screen,
  guardian,
  portal,
  frame,
  treasury,
  lid,
  pit,
} from './temple-geometry.js'
import { cell, manacle, portcullis } from './dungeon.js'
import { palaceDescent, palaceEaves, palaceHall } from './castle.js'
import { windfall } from './treasure.js'
import { gilt, lightSheets, sheets, dust } from './temple-material.js'
import { forkPose, forkAngle, shrine } from './course.js'
import { tuning, gate, legs, direction } from './ride.mjs'

const ease = (u) => T.MathUtils.smoothstep(u, 0, 1)
const sides = [-1, 1]
// The submerged passage overlaps the entrance to the nave. Align that join
// with complete eight-metre bays, measured back from the treasure gate.
const hallEntrance = 8 * Math.round((gate - shrine) / 8)
const turnStart = gate - legs[4].fork

const exitRun = gate - legs[4].straight
const entry = Math.ceil((turnStart + 4) / 8) * 8
const end = Math.floor((exitRun - 9) / 8) * 8
const sanctuary = 40
const treasure = 18
const sill = new T.Vector3(0, tuning.floors[4], 10)
const gateFrame = forkPose(turnStart)

// Map the exit local coordinates into the incoming track frame. The whole
// room including the doors, cellar and the far end of the vault uses the
// new bearing, relative to the accumulated heading from earlier answers.
function align(node, side) {
  node.rotation.y = -side * forkAngle
  node.position.set(side * gateFrame.x, 0, side ? gateFrame.z : 0)
}
export function createTemple() {
  const group = new T.Group()
  group.name = '太陽の扉'
  const uniforms = {
    winter: { value: 0 },
    clock: { value: 0 },
    woodland: { value: 0 },
    toneMappingExposure: { value: 1 },
    ride: { value: 0 },
    hallEntrance: { value: hallEntrance },
    door: { value: 0 },
    strike: { value: 0 },
    drop: { value: 0 },
    sill: { value: sill },
    grilleLift: { value: 0 },
    stone: { value: null },
    crystal: { value: null },
  }
  const light = lightSheets(uniforms)
  const geometries = new Set()
  const motes = dust(uniforms)
  group.add(motes)
  const near = bay(true),
    far = bay(false)
  const aisle = corridor(true),
    distantAisle = corridor(false),
    crystal = palaceHall(true),
    distantCrystal = palaceHall(false),
    lamps = sheets(false, false, true)
  geometries.add(crystal)
  geometries.add(distantCrystal)
  geometries.add(far)
  geometries.add(distantAisle)
  const fire = sheets(),
    hoard = treasury(false)
  const cells = []
  function area() {
    const node = new T.Group()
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
      const narrow = z > sanctuary
      const cell = {
        z,
        mesh,
        narrow,
        hall: mesh(narrow ? aisle : near, 0, 0, z),
        fx: mesh(narrow ? lamps : fire, 0, 0, z, light),
        guards: [],
        loot: z === -12 ? mesh(hoard, 0, 0, z - 0.407) : null,
      }
      cells.push(cell)
      bays.push(cell)
    }
    return { node, stone, mesh, bayAt, bays, inverseTemple }
  }
  const nave = area()
  for (let z = hallEntrance - 4; z > end; z -= 8) nave.bayAt(z)
  const facade = nave.mesh(portico(), 0, 0, hallEntrance)
  const castle = nave.mesh(palaceDescent(gate - hallEntrance), 0, 0, hallEntrance)
  castle.name = '氷の城の縦回廊'
  const torches = nave.mesh(sheets(false, true), 0, 0, hallEntrance, light)
  const sentinels = []
  const curtain = nave.mesh(terminus())
  // Build the alternate mouth under the loading screen. Only the
  // gallery for the current mode is ever submitted to the renderer.
  const galleries = [false, true].map((triple) => {
    const chamber = nave.mesh(
      crossing({ entry, start: turnStart, run: exitRun, end, turn: tuning.turn, pose: forkPose, triple }),
    )
    const { eaves, sconces } = chamber.geometry.userData
    const icicles = nave.mesh(palaceEaves(eaves))
    const torches = nave.mesh(sheets(false, false, false, sconces), 0, 0, 0, light)
    return { chamber, icicles, torches }
  })
  const lintel = screen(false),
    grille = screen(true)
  const screens = [-1, 0, 1].map((side) => {
    const jamb = nave.mesh(lintel)
    const panel = nave.mesh(grille)
    for (const part of [jamb, panel]) {
      align(part, side)
      part.translateZ(end)
    }
    return { side, jamb, panel }
  })
  // Neither the correct answer nor a hidden branch affects the screen.
  // There is only one detailed exit beyond it, including on a timeout,
  // in which case the unbroken original straight reaches the doors.
  const arm = area()
  for (let z = sanctuary + 4; z < end; z += 8) arm.bayAt(z)
  const chasm = arm.mesh(pit())
  const flames = arm.mesh(sheets('bridge'), 0, 0, 0, light)
  const jail = arm.mesh(cell(), 0, sill.y, sill.z)
  const cellLight = arm.mesh(sheets('cell'), 0, sill.y, sill.z, light)
  const grate = arm.mesh(portcullis(), 0, sill.y, sill.z - 0.19)
  grate.name = '地下牢の鉄格子'
  const cuffs = sides.map((side, i) =>
    arm.mesh(manacle(13 + i * 2), side * 1.78, sill.y + 3.59, sill.z + 1.644),
  )
  const keepers = []
  arm.mesh(threshold(), 0, 0, sanctuary)
  const surround = arm.mesh(frame())
  const leaves = sides.map((side) => arm.mesh(portal(side), side * 5))
  const vault = area()
  for (let z = -4; z >= -20; z -= 8) vault.bayAt(z)
  const { mesh } = vault
  const glow = mesh(sheets(true), 0, 0, 0, light)
  const gem = mesh(jewel(), 0, 3.8, -treasure - 0.36)
  const reward = windfall(vault.node, gem, treasure)
  const altar = mesh(treasury(true), 0, 0, -treasure)
  const cover = mesh(lid(), 0, 2.395, -treasure - 2.77)
  const areas = [nave, arm, vault]
  let disposed = false
  const detail = guardian().then(([g, lod]) => {
    if (disposed) {
      g.dispose()
      lod.dispose()
      return
    }
    geometries.add(lod)
    for (const side of sides) {
      const beast = nave.mesh(lod, side * 9.19, 1.455, hallEntrance + 6.52)
      beast.scale.setScalar(2.17)
      beast.rotation.y = -side * 0.49
      beast.userData.near = g
      beast.userData.far = lod
      sentinels.push(beast)
      const keeper = arm.mesh(g, side * 7.45, 1.296, 2.03)
      keeper.scale.setScalar(1.84)
      keeper.rotation.y = -side * 0.366
      keepers.push(keeper)
    }
    for (const section of cells) {
      if (section.z < 0) continue
      for (const side of sides) {
        const beast = section.mesh(g, side * 2.986, 0.549, section.z - 1.81)
        beast.scale.setScalar(0.508)
        beast.rotation.y = -side * 0.97
        beast.userData.near = g
        beast.userData.far = lod
        beast.visible = false
        section.guards.push(beast)
      }
    }
  })
  const texture = async (url, target) => {
    const map = await new T.TextureLoader().loadAsync(url)
    if (disposed) return map.dispose()
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = 2
    target.value = map
  }
  const ready = Promise.all([
    detail,
    texture(new URL('./temple-stone.webp', import.meta.url).href, uniforms.stone),
    texture(new URL('./crystal.webp', import.meta.url).href, uniforms.crystal),
  ])

  function update({ s, time, phase, age, reduced, comfort, ice, forkSide = 0, triple = false }) {
    uniforms.winter.value = ice ? 1 : 0
    if (s < -40) phase = 'APPROACH'
    const won = phase === 'FINISH' || s > 0
    const opening = won ? 1 : phase === 'VAULT' ? ease((age - 0.04) / 0.563) : 0
    const stroke =
      phase === 'ARRIVAL'
        ? ease((age - tuning.arrival + 0.55) / 0.55)
        : phase === 'VAULT'
          ? 1 - ease(age * 2.98)
          : 0
    const drop = phase === 'WRONG' ? age : 0
    uniforms.clock.value = time
    uniforms.ride.value = s
    uniforms.door.value = opening
    uniforms.strike.value = stroke
    uniforms.drop.value = drop
    const branched = !!forkSide
    const turn = direction(forkSide)
    const progress = s + exitRun
    const advance = s + turnStart
    align(arm.node, turn)
    align(vault.node, turn)
    const path = forkPose(advance)
    const theta = turn * path.yaw
    motes.visible = -s - hallEntrance < 9
    motes.rotation.y = -theta
    motes.position.set(turn * path.x - s * Math.sin(theta), 0, turn ? path.z + s * (Math.cos(theta) - 1) : 0)
    const outside = -s - hallEntrance
    castle.visible = !!ice && outside > -3
    facade.visible = !ice && outside > -3
    torches.visible = facade.visible && outside < 70
    for (const beast of sentinels) {
      beast.visible = !ice && outside > 2
      beast.geometry = outside > 44 ? beast.userData.far : beast.userData.near
    }
    // On a timeout keep the dark vanishing point until the entire
    // straight can be drawn, then reveal the doors on the same frame.
    const drawDistance = 128
    curtain.visible = advance <= -34 || (!branched && -s > drawDistance)
    curtain.position.z = Math.min(hallEntrance - 29, -s - 31)
    const range = curtain.visible ? Math.max(36, outside + 33) : drawDistance
    arm.node.visible = s < 6 && (branched ? progress >= 0 : !curtain.visible)
    // Keep the abyss in view for the whole crossing, including the fall.
    // Rail fragments and their movement are owned by the track renderer.
    chasm.visible = flames.visible = s < 1
    // The cell is hidden by the shaft fog until the rider drops below
    // the first ledge. The grille falls 1.18 m before the verdict.
    jail.visible = cellLight.visible = grate.visible = drop > 0 && !ice
    for (const cuff of cuffs) cuff.visible = jail.visible
    if (jail.visible) {
      const landing = drop - tuning.dungeonContact
      const slide = T.MathUtils.clamp((landing + 0.02) / 0.38, 0, 1)
      const since = Math.max(0, landing - 0.36)
      const contact = Math.max(0, landing)
      const steady = reduced || comfort
      uniforms.grilleLift.value =
        1.18 * (1 - slide * slide) +
        (steady ? 0 : 0.064 * Math.exp(-14 * since) * Math.abs(Math.sin(33 * since)))
      grate.position.y = sill.y + uniforms.grilleLift.value
      for (const [i, cuff] of cuffs.entries()) {
        cuff.rotation.z = steady
          ? 0
          : sides[i] * 0.068 * Math.sin(contact * (4.7 - i * 0.38)) * Math.exp(-contact * 1.21)
      }
    }
    for (const beast of keepers) beast.visible = chasm.visible
    vault.node.visible = opening > 0 || stroke > 0
    nave.node.visible = s < -end + 3
    const active = galleries[Number(triple)]
    for (const gallery of galleries) {
      const visible = branched && gallery === active
      gallery.chamber.visible = visible
      gallery.icicles.visible = !!ice && visible && advance > -26 && progress < exitRun - end + 3
      gallery.torches.visible = visible && advance > -22
    }
    // After the divider is behind the camera, the other gallery cannot
    // be seen. Restrict the shared buffer to this bank of the bend.
    const { chamber } = active
    const { arms, clear } = chamber.geometry.userData
    const branch = branched && advance > clear ? arms[turn] : null
    chamber.geometry.setDrawRange(branch?.start ?? 0, branch?.count ?? Infinity)
    const rise = ease(progress / (exitRun - end - 2))
    for (const { side, jamb, panel } of screens) {
      jamb.visible = branched && (triple || side !== 0) && (!branch || side === turn)
      panel.visible = jamb.visible && rise < 1
      panel.position.y = side === turn ? 4.77 * rise : 0
    }
    surround.visible = s < 2
    for (const [i, o] of leaves.entries()) {
      const angle = opening * 1.48 + stroke * 0.013
      o.position.x = sides[i] * (5 + Math.min(0.317, 1.462 * Math.sin(angle)))
      o.rotation.y = -sides[i] * angle
      o.position.y = stroke * (reduced ? 0.018 : 0.039 + 0.011 * Math.sin(time * 44))
    }
    group.updateWorldMatrix(true, false)
    for (const a of areas) {
      if (!a.node.visible) continue
      a.node.updateWorldMatrix(false, false)
      a.inverseTemple.value.copy(a.node.matrixWorld).invert()
      for (const cell of a.bays) {
        const ahead = -cell.z - s
        cell.hall.visible =
          ahead > -6 &&
          ahead < range &&
          (cell.z > 0 || opening > 0 || stroke > 0) &&
          !(a === nave && branched && cell.z < entry)
        cell.hall.geometry = cell.narrow
          ? ice
            ? ahead < 17
              ? crystal
              : distantCrystal
            : ahead < 17
              ? aisle
              : distantAisle
          : ahead < 21
            ? near
            : far
        cell.fx.visible = !(ice && cell.narrow) && cell.hall.visible && ahead < 50 && drop < 0.714
        if (cell.loot) cell.loot.visible = cell.hall.visible && ahead < 42
        for (const o of cell.guards) {
          o.visible = !(ice && cell.narrow) && cell.hall.visible && ahead < 49
          o.geometry = ahead < 12 ? o.userData.near : o.userData.far
        }
      }
    }
    glow.visible = s < 1 && (stroke > 0 || opening > 0)
    // The altar carries the rear wall. Draw it through the narrow slit
    // produced by the first movement of the heavy door leaves.
    altar.visible = cover.visible = opening > 0 || stroke > 0
    const reveal = ease((s - 6.5) / 5.84)
    cover.rotation.x = -reveal * 1.482
    gem.visible = reveal > 0
    const steady = reduced || comfort
    gem.position.y = 2.849 + reveal * (0.953 + (steady ? 0 : 0.099 * Math.sin(time * 2.93)))
    gem.rotation.y = steady ? 0.25 : time * 1.06
    gem.scale.setScalar(Math.max(0.0001, reveal))
    reward.update(age + (phase === 'FINISH' ? tuning.lastRun : 0), steady)
  }
  function dispose() {
    disposed = true
    group.removeFromParent()
    group.clear()
    reward.dispose()
    for (const g of geometries) g.dispose()
    motes.geometry.dispose()
    motes.material.dispose()
    uniforms.stone.value?.dispose()
    uniforms.crystal.value?.dispose()
    for (const a of areas) a.stone.dispose()
    light.dispose()
  }
  return { group, ready, update, dispose }
}
