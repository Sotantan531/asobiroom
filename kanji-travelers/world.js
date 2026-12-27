import { scenery, peak, eaves, vapor, fishShape, neck, palm } from './scenery.js'
import * as T from '../billiards/vendor/three.module.min.js'

// One palette per destination, from zenith to horizon and back into haze.
const skies = [
  '014cae 37afff ffe9cc',
  '245594 e5b56f fff3c0',
  '351778 ec6e7a ffb068',
  '0d62d0 4fbfff fffbe8',
  '033887 139eed ffedba',
  '431132 e04d23 ffb552',
  '03032a 401578 ff4696',
  '080523 281078 407bf1',
  '123e9d 2bcdff ffeb9d',
  '210d67 ce4884 ffe169',
  '040522 110c40 123571',
  '00000b 130624 290936',
  '66ffff 009fc6 034274',
  '00aac7 03648d 001c30',
  '014276 02123d 00041a',
  '0569ac 002454 500d27',
]
const { sin, cos, PI } = Math
function sky(stage, r) {
  const c = document.createElement('canvas')
  c.width = 1536
  c.height = 768
  const g = c.getContext('2d')
  const grad = g.createLinearGradient(0, 0, 0, 530)
  skies[stage].split(' ').forEach((s, i) => grad.addColorStop(i * 0.5, '#' + s))
  g.fillStyle = grad
  g.fillRect(0, 0, c.width, c.height)
  function light(x, y, w, h, col) {
    const f = g.createRadialGradient(x, y, 0, x, y, w)
    f.addColorStop(0, col)
    f.addColorStop(1, col.slice(0, 7) + '00')
    g.save()
    g.translate(0, y)
    g.scale(1, h / w)
    g.translate(0, -y)
    g.fillStyle = f
    g.fillRect(x - w, y - w, 2 * w, 2 * w)
    g.restore()
  }
  const stars = [6, 7, 10, 11].includes(stage)
  g.globalCompositeOperation = 'lighter'
  if (stage >= 12) {
    for (let i = 0; i < 100; i++) {
      const x = r() * 1600
      g.fillStyle = '#b3ffff08'
      g.beginPath()
      g.moveTo(x, 0)
      g.lineTo(x + r() * 40, 0)
      g.lineTo(768 + (x - 768) * 1.82, 610)
      g.fill()
    }
    for (let i = 0; i < 700; i++) light(r() * 1600, r() * 120, 10 + r() * 90, 1 + r() * 9, '#adffff33')
  } else if (stars) {
    for (let i = 0; i < 1500; i++) {
      const x = r() * 1600,
        y = 350 + 130 * sin(x * 0.012) + r() * 150 - r() * 140
      light(x, y, r() * 44 + 2, 1 + r() * 38, i % 4 ? '#7424c110' : '#0087c326')
      light(x, r() * 770, 2, 2, '#ccffff')
    }
    if (stage === 10) {
      // Curved atmospheric limb, ocean and broken cloud cover.
      g.save()
      g.translate(768, 1560)
      g.shadowColor = '#00bbff'
      g.shadowBlur = 38
      g.beginPath()
      g.arc(0, 0, 1080, 0, 2 * PI)
      g.fillStyle = '#8fefff'
      g.fill()
      g.clip()
      g.shadowBlur = 0
      g.globalCompositeOperation = 'source-over'
      let globe = g.createRadialGradient(-170, -1070, 0, 0, 0, 1080)
      globe.addColorStop(0, '#bbfaff')
      globe.addColorStop(0.03, '#288cea')
      globe.addColorStop(0.4, '#052268')
      globe.addColorStop(1, '#134aaf')
      g.fillStyle = globe
      g.fillRect(-820, -1078, 1640, 420)
      for (let i = 0; i < 270; i++) {
        let x = r() * 1500 - 750,
          y = -1070 + (x * x) / 2040 + r() * 240
        for (let j = 0; j < 12; j++)
          light(x + r() * 100, y + r() * 20, 8 + r() * 54, 2 + r() * 9, '#d5ffff44')
      }
      g.restore()
    }
    if (stage >= 10) {
      g.save()
      const hole = stage === 11,
        radius = hole ? 188 : 102
      g.translate(hole ? 768 : 1050, hole ? 330 : 205)
      g.rotate(-0.4)
      g.shadowColor = hole ? '#fc6121' : '#805aff'
      g.shadowBlur = 38
      g.globalCompositeOperation = 'source-over'
      g.beginPath()
      g.arc(0, 0, radius, 0, 2 * PI)
      const p = g.createLinearGradient(0, -104, 0, 100)
      ;['#dbcfff', '#782ed6', '#392180', '#b381fa', '#422074', '#07083e'].forEach((col, i) =>
        p.addColorStop(i / 5, col),
      )
      g.fillStyle = hole ? '#03000c' : p
      g.fill()
      g.strokeStyle = hole ? '#ffefb4' : '#eadbff'
      g.lineWidth = hole ? 7 : 2
      g.stroke()
      g.shadowBlur = 0
      for (let i = 0; i < 130; i++) {
        const a = radius * (1.2 + r() * 0.88)
        g.beginPath()
        g.ellipse(0, 0, a, a * 0.14, 0, -1.57 + Math.asin(radius / a), PI * 1.5 - Math.asin(radius / a))
        g.strokeStyle = hole ? '#ff9d4e66' : '#dec5ff88'
        g.stroke()
      }
      g.restore()
    }
  } else {
    for (let i = 0; i < 55; i++) {
      const x = r() * 1500,
        y = 150 + r() * 280
      for (let j = 0; j < 22; j++)
        light(x + r() * 190, y + r() * 46, 18 + r() * 60, 6 + r() * 33, '#fcefff17')
    }
  }
  if (stage < 11) {
    light(505, 178, 190, 190, '#ffae67ac')
    light(505, 178, 56, 56, '#fff1ab')
    for (let i = 0; i < 12; i++) {
      g.translate(505, 178)
      g.rotate(0.3)
      g.translate(-505, -178)
      light(505, 178, r() * 220 + 50, 2, '#fffac5d0')
    }
  }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  return map
}

// Keep at most one unuploaded texture ahead. Capture the PRNG state as
// scenery placement must not depend on whether the browser had idle time.
let scheduled, prepared
function generateSky(stage) {
  let seed = 1928 + stage
  const map = sky(stage, () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  })
  return { stage, map, seed }
}
function cancelSky() {
  if (scheduled !== undefined) {
    if (window.requestIdleCallback) window.cancelIdleCallback(scheduled)
    else clearTimeout(scheduled)
    scheduled = undefined
  }
  prepared?.map.dispose()
  prepared = undefined
}
export function preloadWorld(course, level) {
  cancelSky()
  if (level > 3) return
  const build = () => {
    scheduled = undefined
    prepared = generateSky(course * 4 + level)
  }
  scheduled = window.requestIdleCallback ? window.requestIdleCallback(build) : setTimeout(build, 250)
}

export function world(scene, course, level) {
  const s = course * 4 + level,
    water = s === 0 || s === 4,
    sea = course === 3
  const haze = parseInt(skies[s].split(' ')[2], 16)
  scene.fog = new T.Fog(haze, 10, sea ? 65 : 108)
  const root = new T.Group()
  scene.add(root)
  const path = new T.Group()
  root.add(path)
  const cached = prepared?.stage === s ? prepared : generateSky(s)
  if (cached === prepared) prepared = undefined
  let seed = cached.seed
  function r() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const map = cached.map
  preloadWorld(course, level + 1)
  const surface = scenery(root, map, s, r)
  const cloud = [4, 9, 15].includes(s) ? vapor(s, r) : null
  const geos = {
    plume: new T.PlaneGeometry(),
    facade: new T.BoxGeometry(),
    palm: palm(),
    neck: neck(),
    fish: fishShape(),
    pagoda: eaves(),
    leaf: new T.PlaneGeometry(),
    cube: new T.BoxGeometry(),
    ground: new T.BoxGeometry(1, 1, 1, 4, 1, 24),
    ball: new T.IcosahedronGeometry(0.5, 1),
    stone: new T.DodecahedronGeometry(0.5),
    cone: new T.CylinderGeometry(0.07, 0.5, 1, 11),
    roof: new T.CylinderGeometry(0.14, 0.7, 1, 4).rotateY(PI / 4),
    pole: new T.CylinderGeometry(0.5, 0.5, 1, 10),
    ring: new T.TorusGeometry(0.5, 0.014, 6, 48),
    streak: new T.PlaneGeometry(1, 1).rotateX(-PI / 2),
    air: new T.RingGeometry(0.414, 0.5, 10),
    fin: new T.OctahedronGeometry(0.5),
  }
  const batches = new Map(),
    temp = new T.Object3D()
  const length = 80,
    moving = []
  let fixed = true
  function put(geo, col, x, y, z, w, h = w, d = w, a = 0, b = 0, c = 0) {
    const key = geo + (fixed ? 'F' : 'M') + (col < 0 ? 'L' : '')
    if (!batches.has(key)) batches.set(key, { geo, lit: col < 0, fixed, list: [] })
    temp.position.set(x, y, z)
    temp.rotation.set(a, b, c)
    temp.scale.set(w, h, d)
    temp.updateMatrix()
    const color = new T.Color(Math.abs(col))
    batches.get(key).list.push([temp.matrix.clone(), color])
  }
  const box = (...args) => put('cube', ...args),
    rock = (...args) => put('stone', ...args)
  function mountain(x, z, w, h, snow) {
    root.add(peak(x, z, w, h, snow, r))
    if (!snow) {
      for (let j = 0; j < 6; j++)
        put('plume', 0xffffff, x + r() * 2 - 1, h - 3 + j * 1.5, z - 2, 4 + j, 6 + j, 1, 0, 0, r() - 0.5)
    }
  }
  if (s === 0 || s === 4) mountain(s === 0 ? 0 : 6, -66, 60, s === 0 ? 10 : 11, s === 0)
  if (s === 1) for (const sign of [-1, 1]) put('roof', 0xd29044, sign * 25, 8, -53, 41, 26, 40, 0, 0.33)
  if (s === 2) {
    for (let i = -3; i <= 3; i++) {
      const h = i === 0 ? 23 : 13 + r() * 6
      put('pole', 0x91849b, 5 * i, h / 2 - 4, -56, 6, h)
      put('cone', 0x372058, 5 * i, h - 1, -56, 7, 8)
      for (let y = 0; y < h - 4; y += 3) box(-0xffc355, 5 * i, y, -52.96, 0.8, 1.7, 0.2)
    }
  }
  if (s === 15) for (const sign of [-1, 1]) mountain(sign * 11, -35, 17, 6, false)
  fixed = false
  const gold = 0xf6ae3c
  function tower(x, z, count, red) {
    for (let i = 0; i < count; i++) {
      const w = 5.2 - i * 0.43,
        y = -2.3 + i * 2.4
      box(red ? 0xb52516 : 0xffe7ca, x, y, z, w, 2.4, w)
      for (let k = -2; k <= 2; k++) box(0x32172a, x + k * w * 0.19, y, z + w * 0.51, 0.22, 1.45, 0.16)
      box(red ? gold : 0xbb361b, x, y + 0.59, z, w + 0.56, 0.18, w + 0.56)
      put('pagoda', 0x16243d, x, y + 1.12, z, w + 3, 1.4, w + 3)
      box(red ? 0xde2e15 : 0x281e32, x, y + 0.51, z, w + 2.3, 0.15, w + 2.3)
      for (const side of [-1, 1]) {
        const face = x + side * w * 0.5
        box(red ? 0x570e08 : 0xd9caa6, face, y - 0.22, z, 0.1, 1.14, w)
        for (let k = -2; k <= 2; k++) {
          box(red ? 0xffcb6d : 0x351e29, face + side * 0.08, y - 0.17, z + k * w * 0.19, 0.13, 0.96, w * 0.1)
          box(red ? 0xc33b11 : 0x2c1f1d, face + side * 0.1, y - 0.17, z + k * w * 0.19, 0.15, 0.13, w * 0.1)
        }
      }
    }
    put('cone', gold, x, count * 2.4 - 1.12, z, 0.43, 3)
  }
  function tree(x, z, pink) {
    const y = r() * 2 - 1.5
    if (s === 4) {
      const h = 5 + r() * 5
      put('pole', 0x492924, x, h / 2 - 4, z, 0.35, h, 0.35)
      for (let k = 0; k < 10; k++) {
        put('palm', k % 2 ? 0x81bd2a : 0x258017, x, h - 4, z, 2, 1.8, 3.9, r() * 0.5, k * 0.628, 0)
        put('palm', k % 2 ? 0x55a814 : 0x31701b, x * 0.73, -3.48, z, 1.4, 1.5, 2, r() * 0.63, k * 0.628, 0)
      }
    }
    put('cone', 0x472729, x, y - 2, z, 0.7, 5, 0.7, 0, 0, 0.15)
    for (let j = -2; j <= 2; j++) {
      put('pole', 0x401c29, x + j * 0.34, y - 0.5, z, 0.17, 2, 0.2, 0, 0, -j * 0.5)
      for (let k = 0; k < 4; k++) {
        const a = y + r() * 2
        put(
          'leaf',
          0xffffff,
          x + j * 0.82 + r() - 0.5,
          a,
          z + r() * 2,
          2 + r() * 1.3,
          2 + r(),
          1,
          r() * 0.3,
          (k % 2 ? 1 : -1) * r(),
          r() - 0.5,
        )
      }
    }
  }
  function clock(x, y, z, w) {
    put('ring', -0xffca52, x, y, z, w, w, w)
    put('ring', -0x46fafa, x, y, z, w * 0.85, w * 0.85, w * 0.85)
    for (let j = 0; j < 36; j++) {
      let a = (PI * j) / 18
      box(
        -0xffea94,
        x + w * 0.464 * sin(a),
        y + w * 0.464 * cos(a),
        z,
        0.022 * w,
        j % 3 ? w * 0.028 : w * 0.085,
        0.11,
        0,
        0,
        -a,
      )
    }
  }
  if (s === 0) {
    for (let j = -12; j <= 12; j++) {
      const y = -1.66 - j * j * 0.012,
        x = j * 0.58
      box(0xcb2311, x, y, -43, 0.64, 0.32, 2, 0, 0, -j * 0.04)
      for (const z of [-42, -44]) {
        box(0xff3115, x, y + 0.45, z, 0.11, 0.91, 0.14)
        box(0xee2115, x, y + 0.89, z, 0.63, 0.12, 0.14, 0, 0, -j * 0.04)
      }
      if (Math.abs(j) === 7) box(0x666779, x, y - 2, -43, 0.7, 4, 2)
    }
  }
  if (s === 8) {
    box(0x252436, 0, -4.4, -40, 9, 0.22, 80)
    for (let i = 0; i < 20; i++) box(0xffffff, 0, -4.26, -4 * i - 1, 0.21, 0.03, 2)
    for (const side of [-1, 1]) box(-0xffba44, side * 4, -4.26, -40, 0.12, 0.05, 80)
  }
  if (s === 2 || s === 1 || s === 5 || sea) {
    for (let i = 0; i < 400; i++) {
      const x = r() * 16 - 8,
        z = r() * -80
      const tint =
        s === 2
          ? 0x6c5b6c
          : s === 1
            ? 0xecad66
            : s === 5
              ? 0x884322
              : s === 12
                ? 0x89fcff
                : s === 13
                  ? 0x25727a
                  : 0x081029
      if (s === 2) box(tint, x, -4.45, z, 1.36, 0.12, 0.6)
      else rock(tint, x, -4.56, z, 1 + r() * 3, 0.11 + r() * 0.23, 1.55, 0, r())
    }
  }
  if (s === 4 || s === 7) clock(0, -2, -52, 17)
  if (s === 15) {
    for (let i = 0; i < 540; i++) {
      const x = r() * 24 - 12,
        z = -r() * 80,
        h = r() * 0.9
      rock(i % 7 === 0 ? -0x6b2c2b : 0x131737, x, -4.55, z, 1.2 + r() * 2, 0.15 + h, 1.2 + r() * 2, 0.18, r())
    }
  }
  if (!water && ![3, 7, 9, 10, 11].includes(s))
    put(
      'ground',
      [
        0, 0xe0a05a, 0x7d647d, 0, 0, 0xad5835, 0x141347, 0, 0x438d43, 0, 0, 0, 0x65ebe3, 0x1c5758, 0x0c1025,
        0x802329,
      ][s],
      0,
      -5,
      -40,
      24,
      1,
      length,
    )
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const z = -4 - i * 8,
        x = sign * (7 + r() * 3)
      if ([1, 2, 13].includes(s)) {
        // The vault encloses the route as the last question approaches.
        const color = s === 13 ? 0x5c4034 : s === 1 ? 0xaa6534 : 0x50344c
        put('facade', color, sign * 6.9, 1, z, 0.65, 13, 8.05)
        put('facade', color, sign * 3.45, 7.1, z, 7.1, 0.65, 8.05)
        put('facade', 0x28162a, sign * 5.21, 5.73, z, 4.46, 0.6, 0.6, 0, 0, -sign * 0.68)
        put('facade', 0x28162a, sign * 6.45, 0, z, 0.6, 12, 0.8)
        for (let k = -1; k < 3; k++)
          put('facade', s === 13 ? -0x06caff : -0xffc132, sign * 6.12, 1 + k, z, 0.2, 0.66, 0.43, 0, 0, 0.16)
        put('facade', 0x251017, sign * 6.12, 1, z, 0.17, 6, 0.16)
      }
      switch (s) {
        case 0:
        case 5:
          tower(sign * 9, z, i % 3 === (sign > 0 ? 0 : 2) ? 5 : 2 + (i % 2), s === 0)
          box(0x504457, sign * 8, -4, z, 6, 2, 8)
          if (s === 0) {
            tree(sign * 6, z, true)
            tree(sign * 7, z - 4, true)
          } else {
            put('pole', 0x231122, x, 0, z, 0.13, 9)
            box(0xc42011, x, 0.8, z, 0.25, 5, 1.9)
            for (let k = 0; k < 10; k++)
              put(
                'cone',
                k % 2 ? -0xff5d09 : -0xffc337,
                x + r() * 2,
                1 + r(),
                z + r() * 2,
                1,
                r() * 5 + 1,
                1,
                0,
                0,
                r() - 0.5,
              )
          }
          break
        case 1:
        case 3:
        case 13: {
          let stone = s === 13 ? 0x30727b : s === 1 ? 0xc88749 : 0xffedb8
          put('pole', stone, x, 0, z, 1.73, 12)
          for (let y = -3; y <= 6; y += 3) put('pole', gold, x, y, z, 2, 0.43)
          box(stone, x, 6.7, z, 3, 1, 3)
          if (i % 2) box(stone, x, 7.6, z + 4, 3, 1, 11)
          if (s === 3) {
            put('cone', 0x897d8e, x, -9, z, 6, 9, 6, 0, 0, PI)
            box(gold, x, -4, z, 7, 0.6, 8)
            put('roof', gold, x, 9, z, 6, 4, 8)
          } else if (s === 13 && i % 3 === 0) {
            put('cone', 0x351f21, x, -2, z + 3, 3, 3, 11, 0, 0, 2.9)
            box(0x2b1214, x, 1, z + 3, 0.3, 10, 0.25, 0, 0, 0.3)
            box(0xb49882, x - 0.7, 2, z + 3, 0.12, 3, 5, 0, 0, 0.3)
          }
          break
        }
        case 2:
        case 6: {
          const cyber = s === 6,
            h = cyber ? 12 + r() * 24 : 6 + r() * 5
          box(cyber ? 0x110a3d : 0xbc876d, x, h / 2 - 4, z, 5, h, 7)
          put('roof', cyber ? -0x00feff : 0x50223e, x, h - 3, z, 5.6, cyber ? 0.25 : 2.36, 7.8)
          for (let j = 0; j < h - 5; j += 2)
            for (let k = -2; k <= 2; k += 2)
              box(
                cyber ? (j % 4 ? -0xff1784 : -0x39bfff) : -0xffb34a,
                x - sign * 2.51,
                j - 2,
                z + k,
                0.12,
                1,
                cyber ? 1.9 : 0.75,
              )
          if (cyber) box(-0x247fff, 4 * sign, -3, z, 0.25, 0.2, 8)
          break
        }
        case 4:
        case 8:
          tree(x, z, false)
          tree(x + sign * 4, z - 3, false)
          if (s === 8 && i % 3 === 0) {
            box(0xbdbcc4, x, 2, z, 2, 13, 2)
            for (let k = -3; k < 10; k += 2) box(0xcb3712, x, k, z, 2.1, 0.9, 2.1)
            box(0xee6821, x - sign * 2, 8, z, 6, 0.5, 0.9)
          } else if (s === 4 && i % 3 === (sign > 0 ? 0 : 1)) {
            // Long-necked herbivore standing on the river bank
            const dx = 5.72 * sign
            put('ball', 0x827741, dx, -1.52, z, 1.94, 2.5, 4.7)
            for (const k of [-1, 1])
              for (const l of [-1, 1]) put('pole', 0x59532c, dx + l * 0.53, -2.79, z + k, 0.56, 2.6)
            put('neck', 0x918748, dx, -1, z + 1.3, 1, 1, 1, 0, sign > 0 ? PI : 0)
            put('ball', 0x938547, dx - sign * 2.46, 3.39, z + 1.3, 1.48, 0.64, 0.67)
            rock(0x120b05, dx - sign * 2.25, 3.43, z + 1.61, 0.16)
            put('cone', 0x908745, dx, -1.4, z - 4, 0.94, 5, 0.9, -1.5)
          }
          break
        case 7:
          clock(x, r() * 11 - 5, z, 4 + r() * 6)
          break
        case 9:
        case 10:
        case 11:
          for (let j = 0; j < 9; j++) {
            const cloud = s === 9
            if (cloud && j > 3) continue
            put(
              cloud ? 'plume' : 'stone',
              cloud ? 0xfff5ee : 0x756379,
              x + r() * 8 * sign,
              cloud ? r() * 6 - 5 : r() * 24 - 10,
              z + r() * 6,
              cloud ? r() * 8 + 9 : r() * 3 + 0.2,
              cloud ? 12 : r() * 2 + 0.2,
              cloud ? 1 : r() * 3 + 0.2,
              r(),
              r(),
            )
          }
          break
        default:
          for (let j = 0; j < 16; j++) {
            const h = r() * (s === 12 ? 3 : 13)
            rock(
              s === 12 ? 0x12748c : 0x13152d,
              x + sign * r() * 6,
              h / 2 - 6,
              z + r() * 6,
              4,
              h + 2,
              4,
              r() * 0.5,
              r() * 0.4,
            )
            if (s === 15) {
              if (j > 1) continue
              put(
                'cone',
                j % 2 ? -0xff3907 : -0xff9915,
                x - sign * 2,
                -3,
                z + r() * 2,
                0.88,
                h * 0.21,
                0.42,
                0,
                0,
                r() - 0.5,
              )
              box(-0xff4209, x * 0.57, -4, z + r() * 4, 0.27, 0.5, 5, 0, r() - 0.5)
            } else {
              const coral = s === 12 ? [0xff401a, 0xffbd1e, 0xee0069][j % 3] : -0x26deff
              if (s === 14) {
                if (j < 6) {
                  const y = r() * 3 - 4
                  put('ball', j % 2 ? -0x18abea : -0x864fff, x - sign * 3, y, z + j, 0.63, 0.92, 0.68)
                  for (let k = -1; k < 2; k++)
                    put('cone', -0x119cdd, x - sign * 3 + k * 0.14, y - 0.65, z + j, 0.022, 1.36)
                }
                continue
              }
              if (j % 2) continue
              const base = sign * (4 + r() * 2),
                depth = z + r() * 4
              for (let k = -1; k <= 1; k++) {
                put('pole', coral, base + k * 0.28, -3, depth, 0.17, 1.45, 0.16, 0, 0, -k * 0.54)
                for (let l = -1; l <= 1; l++)
                  put(
                    'pole',
                    coral,
                    base + k * 0.64 + l * 0.16,
                    -2.17,
                    depth,
                    0.11,
                    0.73 + r() * 0.3,
                    0.1,
                    0,
                    0,
                    -l * 0.64,
                  )
              }
              put('cone', coral, base, -3.65, depth, 0.5, 1.8, 0.37, 0, 0, 0)
            }
          }
      }
      if (s === 6) {
        box(0x180025, x, -1, z, 7, 0.6, 8)
        box(-0x00ffff, x - sign * 3.5, -1, z, 0.21, 0.16, 8)
        box(-0x701acd, x - sign * 2, 2, z, 0.12, 0.2, 8)
      }
      if (water || s === 8 || s === 13)
        for (let j = 0; j < 12; j++)
          rock(
            s === 4 ? 0x36402a : 0x30405b,
            sign * (5 + r() * 2),
            -4,
            z + r() * 8,
            2.3,
            r() * 3,
            2.5,
            r(),
            r(),
          )
    }
  }
  const interior = []
  for (const { geo, lit, list, fixed } of batches.values()) {
    const mat =
      geo === 'plume'
        ? new T.MeshBasicMaterial({ map: cloud, transparent: true, depthWrite: false, fog: false })
        : surface.material(geo, lit)
    const mesh = new T.InstancedMesh(geos[geo], mat, list.length)
    list.forEach(([m, c], i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, c)
    })
    if (geo === 'facade') interior.push(mesh)
    if (fixed) root.add(mesh)
    else {
      // Wrap each item independently instead of drawing a full duplicate city.
      // Large floor slabs and buildings overlap both ends of the course.
      if (geo === 'ground' || list.some(([m]) => Math.abs(m.elements[10]) > 18)) {
        const copy = mesh.clone()
        copy.position.z = -length
        path.add(mesh, copy)
      } else {
        mesh.frustumCulled = false
        // Only retain near-field trim, pebbles and fine foliage when close.
        // Keep each repeated silhouette intact throughout the distance range.
        const detail = list.map(([m], i) => {
          const v = m.elements
          if (geo === 'leaf' || geo === 'palm') return i % 2 === 1
          return (
            (geo === 'cube' || geo === 'stone') && Math.abs(v[0]) + Math.abs(v[5]) + Math.abs(v[10]) < 1.55
          )
        })
        // Conservative spheres around each instance for horizontal/vertical
        // frustum culling, even when rotating and passing the camera.
        if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
        const bounds = list.map(([m]) => mesh.geometry.boundingSphere.clone().applyMatrix4(m))
        moving.push({ mesh, list, detail, bounds })
        root.add(mesh)
      }
    }
  }
  const n = sea ? 180 : 110
  const bits = new T.InstancedMesh(
    s === 0 ? geos.ball : sea ? geos.air : geos.fin,
    new T.MeshBasicMaterial({
      color: s === 0 ? 0xffbbd7 : sea ? 0x98ffff : 0xfff9bc,
      transparent: true,
      opacity: s === 0 ? 0.93 : 0.66,
      side: T.DoubleSide,
    }),
    n,
  )
  bits.frustumCulled = false
  root.add(bits)
  const streaks = new T.InstancedMesh(
    geos.streak,
    new T.MeshBasicMaterial({
      color: sea ? 0x39ecff : 0x9bcdff,
      transparent: true,
      opacity: 0.29,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
    42,
  )
  streaks.frustumCulled = false
  root.add(streaks)
  let swim
  if (sea) {
    swim = new T.InstancedMesh(
      geos.fish,
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
      36,
    )
    for (let j = 0; j < 36; j++)
      swim.setColorAt(j, new T.Color(s === 12 ? (j % 4 < 2 ? 0xff9e00 : 0xffee00) : 0x23c3d9))
    swim.frustumCulled = false
    root.add(swim)
  }
  const seeds = Array.from({ length: n }, () => [r() * 26 - 13, r() * 16, r() * 32, r() * 0.08 + 0.03])
  let travel = 0
  return {
    update(t, dt, speed, progress = 0, aspect = 1, quality = 1) {
      travel += dt * (sea ? 6 : 12) * speed
      path.position.z = travel % length
      const half = 0.532,
        side = half * aspect,
        sideFactor = Math.sqrt(1 + side * side)
      for (const { mesh, list, detail, bounds } of moving) {
        const data = mesh.instanceMatrix.array
        let count = 0
        for (let i = 0; i < list.length; i++) {
          const start = list[i][0].elements[14]
          const depth = ((start + travel + length * 2 - 9) % length) - length + 9
          if (detail) {
            const sphere = bounds[i],
              R = sphere.radius + 0.11,
              Z = start - depth - sphere.center.z
            if (
              Z + R <= 0 ||
              Math.abs(sphere.center.x) > Z * side + R * sideFactor ||
              Math.abs(sphere.center.y) > Z * half + R * 1.14
            )
              continue
            if (detail[i] && depth < -38 * quality) continue
            mesh.setMatrixAt(count, list[i][0])
            mesh.setColorAt(count, list[i][1])
          }
          data[16 * count++ + 14] = depth
        }
        mesh.count = count
        if (detail) mesh.instanceColor.needsUpdate = true
        mesh.instanceMatrix.needsUpdate = true
      }
      for (const m of interior) {
        const offset = Math.max(0, Math.min(1, (2 - progress) * 2.6))
        m.visible = offset < 1
        m.position.y = offset * 22
      }
      surface.update(t, travel)
      for (let i = 0; i < n; i++) {
        const [x, y, z, k] = seeds[i]
        temp.position.set(x + sin(t + i), ((y + t * (sea ? 1.1 : 15.6)) % 16) - 7, -32 + ((travel + z) % 32))
        temp.scale.set(k, sea ? k : k * 0.58, sea ? k : s === 0 ? k * 0.25 : k * 6 * speed)
        temp.rotation.set(sea ? 0 : t + i, 0, i + t)
        temp.updateMatrix()
        bits.setMatrixAt(i, temp.matrix)
        if (i < streaks.count) {
          const radius = 3 + k * 17
          temp.position.set(radius * cos(i * 2.4), radius * sin(i * 2.4), -11 + ((travel * 1.8 + z) % 11))
          temp.scale.set(0.011 + k * 0.11, 1, k * 24 * speed)
          temp.rotation.set(0, 0, i * 2.4 + PI / 2)
          temp.updateMatrix()
          streaks.setMatrixAt(i, temp.matrix)
        }
        if (i < 36 && swim) {
          const a = i % 2 ? 1 : -1
          temp.position.set(
            (((t * 2 + y * 2) % 32) - 16) * a,
            sin(t + i) * 0.3 + cos(i) * 1.45 - 1,
            -26 + ((z * 0.52 + travel * 0.55) % 19),
          )
          const body = 0.65 + k * 5
          temp.scale.set(body, body, body)
          temp.rotation.set(0, (a > 0 ? 0 : PI) + 0.28 * sin(t * 6 + i), 0.12 * cos(t * 2 + i))
          temp.updateMatrix()
          swim.setMatrixAt(i, temp.matrix)
        }
      }
      streaks.instanceMatrix.needsUpdate = true
      bits.instanceMatrix.needsUpdate = true
      if (swim) swim.instanceMatrix.needsUpdate = true
    },
    dispose() {
      root.removeFromParent()
      surface.dispose()
      cloud?.dispose()
      map.dispose()
      // The synchronous transition consumes the prepared texture after
      // dispose(). Drop it if leaving the game or replacing the course.
      const pending = prepared,
        task = scheduled
      queueMicrotask(() => {
        if (prepared === pending && scheduled === task) cancelSky()
      })
      const resources = new Set()
      root.traverse((o) => {
        if (o.isMesh) {
          resources.add(o.geometry)
          resources.add(o.material)
          if (o.isInstancedMesh) o.dispose()
        }
      })
      Object.values(geos).forEach((g) => resources.add(g))
      resources.forEach((o) => o.dispose())
      scene.fog = null
    },
  }
}
