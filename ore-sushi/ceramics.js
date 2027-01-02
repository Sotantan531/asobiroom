// Draw each glaze once, on demand. The original wheel-thrown normals are
// shared by every plate. Coordinates here use a 500-unit wheel diameter.
const gold = '#ffce68'
const ivory = '#fff6d6'
function stroke(g, color, width) {
  g.strokeStyle = color
  g.lineWidth = width
  g.stroke()
}
function circle(g, r, color, width, x = 0, y = 0) {
  g.beginPath()
  g.arc(x, y, r, 0, 2 * Math.PI)
  if (width) stroke(g, color, width)
  else {
    g.fillStyle = color
    g.fill()
  }
}
function round(g, count, draw) {
  g.save()
  for (let i = 0; i < count; i++) {
    draw(i)
    g.rotate((2 * Math.PI) / count)
  }
  g.restore()
}
function blossom(g, scale, color) {
  g.save()
  g.scale(scale, scale)
  round(g, 5, () => {
    g.fillStyle = color
    g.beginPath()
    g.moveTo(0, 0)
    g.bezierCurveTo(14, -11, 11, -24, 4, -25)
    g.lineTo(0, -20)
    g.lineTo(-4, -25)
    g.bezierCurveTo(-11, -24, -14, -11, 0, 0)
    g.fill()
    circle(g, 1.5, gold, 0, 0, -7)
  })
  circle(g, 3, gold)
  g.restore()
}
const decorations = [
  null,
  // Seigaiha. Paint the waves in overlapping rows.
  (g) => {
    for (let j = -12; j <= 12; j++) {
      for (let i = -6; i <= 6; i++) {
        const x = i * 55 + 27.5 * (j & 1),
          y = j * 22
        circle(g, 36, '#103679', 0, x, y)
        for (const r of [6, 13, 20, 27, 34]) circle(g, r, '#a4e9ff', 2.4, x, y)
      }
    }
    circle(g, 156, '#e7f7ff')
    circle(g, 149, '#1b5f94', 3)
    circle(g, 142, '#1b5f94', 1.5)
    circle(g, 227, ivory, 5)
    circle(g, 235, '#153c74', 8)
    circle(g, 243, ivory, 5)
  },
  // Keep the hot red of the warning arcs clear of the player's rim.
  // Frame the vermilion field with a dark lip and fine gold inlay.
  (g) => {
    circle(g, 252, '#2e1014')
    circle(g, 226, '#651519')
    round(g, 32, (i) => {
      g.fillStyle = i % 2 ? '#ae281d' : '#84151b'
      g.beginPath()
      g.moveTo(0, 0)
      g.arc(0, 0, 219, 0, Math.PI / 16 + 0.002)
      g.fill()
    })
    circle(g, 168, '#501319')
    circle(g, 151, '#a51f1a')
    for (const r of [150, 168, 216, 226, 242]) circle(g, r, '#e3c083', r === 226 ? 4 : 2)
    round(g, 16, () => {
      g.fillStyle = '#fff2cc'
      g.beginPath()
      g.moveTo(0, 176)
      g.lineTo(6, 192)
      g.lineTo(0, 208)
      g.lineTo(-6, 192)
      g.fill()
      circle(g, 3, ivory, 0, 37, 188)
    })
  },
  // Falling cherry blossom.
  (g) => {
    const grad = g.createRadialGradient(0, 0, 56, 0, 0, 250)
    grad.addColorStop(0, '#632956')
    grad.addColorStop(0.63, '#372050')
    grad.addColorStop(0.98, '#120e29')
    g.fillStyle = grad
    g.fillRect(-260, -260, 520, 520)
    round(g, 9, (i) => {
      g.save()
      g.translate(0, 183)
      g.rotate(i * 0.68)
      blossom(g, 1.31, '#ffb3c8')
      g.restore()
      g.save()
      g.translate(58, 203)
      g.rotate(i * 0.96)
      blossom(g, 0.76, '#fff0ec')
      g.restore()
      circle(g, 2.8, gold, 0, 36, 151)
      circle(g, 1.7, gold, 0, 43, 159)
      circle(g, 3.2, '#fa89a4', 0, -32, 212)
    })
    for (const r of [132, 227, 239]) circle(g, r, '#ffbc81', r > 230 ? 5 : 2)
  },
  // Celadon glaze with hand-painted radial leaves.
  (g) => {
    g.fillStyle = '#8febbc'
    g.fillRect(-260, -260, 520, 520)
    round(g, 32, (i) => {
      g.fillStyle = i % 2 ? '#137665' : '#1d9980'
      g.beginPath()
      g.moveTo(0, 100)
      g.bezierCurveTo(0, 184, -40, 206, 0, 226)
      g.bezierCurveTo(30, 203, 5, 150, 0, 100)
      g.fill()
      g.beginPath()
      g.moveTo(0, 119)
      g.quadraticCurveTo(-9, 173, 0, 216)
      stroke(g, '#cdfeda', 2)
    })
    circle(g, 125, '#bafadf')
    for (const r of [123, 131, 229, 244]) circle(g, r, '#115241', r > 200 ? 5 : 2.5)
    circle(g, 236, ivory, 5)
  },
  // Gold hemp-leaf lattice over black lacquer.
  (g) => {
    g.fillStyle = '#151213'
    g.fillRect(-260, -260, 520, 520)
    const d = 32,
      h = d * Math.sqrt(3)
    g.strokeStyle = gold
    g.lineWidth = 2
    for (let i = -5; i <= 5; i++)
      for (let j = -6; j <= 6; j++) {
        const x = (i + (j & 1) / 2) * h,
          y = j * 1.5 * d
        g.save()
        g.translate(x, y)
        round(g, 6, () => {
          g.beginPath()
          g.moveTo(0, 0)
          g.lineTo(0, d)
          g.lineTo(h / 2, d / 2)
          g.lineTo(h / 6, d / 2)
          g.lineTo(0, d)
          g.moveTo(h / 6, d / 2)
          g.lineTo(0, 0)
          g.stroke()
        })
        g.restore()
      }
    circle(g, 151, '#171617')
    circle(g, 149, gold, 5)
    circle(g, 138, gold, 2)
    circle(g, 228, '#181413', 22)
    for (const r of [217, 225, 241]) circle(g, r, gold, r === 241 ? 12 : 3)
  },
  // Hammered gold, with a chrysanthemum chased into the shoulder. Use
  // the same petal count and angle as the actual fluting of the dish.
  (g) => {
    const ground = g.createRadialGradient(0, 0, 64, 0, 0, 251)
    for (const [x, tone] of [
      [0, '#eba032'],
      [0.27, '#ffdd63'],
      [0.48, '#cd7418'],
      [0.78, '#ffc836'],
      [1, '#bc6a18'],
    ])
      ground.addColorStop(x, tone)
    g.fillStyle = ground
    g.fillRect(-260, -260, 520, 520)
    round(g, 24, () => {
      const edge = g.createLinearGradient(-24, 0, 24, 0)
      edge.addColorStop(0, '#8e4311')
      edge.addColorStop(0.39, '#fff9a4')
      edge.addColorStop(0.61, '#ffcf41')
      edge.addColorStop(1, '#cd7111')
      g.fillStyle = edge
      g.beginPath()
      g.moveTo(0, 132)
      g.bezierCurveTo(-7, 161, -43, 209, 0, 227)
      g.bezierCurveTo(43, 209, 7, 161, 0, 132)
      g.fill()
      stroke(g, '#a75611', 2.2)
      g.beginPath()
      g.moveTo(0, 148)
      g.quadraticCurveTo(-1, 200, 0, 216)
      stroke(g, '#cf7009', 1.8)
      circle(g, 4.8, '#743511', 0, 24.7, 187.8)
      circle(g, 2.8, '#fff8bb', 0, 24.7, 187.8)
    })
    for (const r of [125, 132, 228, 242]) {
      circle(g, r, '#743511', 4.4)
      circle(g, r - 2.2, '#fff6a6', 2.7)
    }
    circle(g, 234, '#ffdf5c', 6)
  },
  // Mother-of-pearl with a continuous spectrum under a silver wave.
  (g) => {
    const spectrum = g.createConicGradient?.(0, 0, 0) ?? g.createLinearGradient(-216, -60, 216, 60)
    const stops = ['#27c8fc', '#55cc67', '#ffd031', '#ff9022', '#ed4c9e', '#9143ff', '#346af3']
    stops.forEach((c, i) => spectrum.addColorStop(i / stops.length, c))
    spectrum.addColorStop(1, stops[0])
    g.fillStyle = spectrum
    g.fillRect(-260, -260, 520, 520)
    round(g, 12, () => {
      for (let i = 0; i < 3; i++) {
        g.beginPath()
        g.moveTo(-31 - i * 7, 138)
        g.bezierCurveTo(0, 157, 77 - i * 7, 153 + i * 11, 51 - i * 7, 222)
        stroke(g, i ? '#dbf8ff99' : '#fffdf4', i ? 2.4 : 4.5)
      }
      g.save()
      g.translate(-20, 192)
      round(g, 4, () => {
        g.fillStyle = '#fffbe7'
        g.beginPath()
        g.moveTo(0, 19)
        g.quadraticCurveTo(0, 0, -19, 0)
        g.lineTo(0, 0)
        g.fill()
      })
      g.restore()
      circle(g, 3.1, '#ebfcff', 0, -5, 179)
      circle(g, 1.8, '#fffde6', 0, -2, 171)
    })
    const pearl = g.createLinearGradient(-147, -70, 123, 74)
    for (const [i, tone] of [
      [0, '#e7e0fc'],
      [0.27, '#fbddec'],
      [0.54, '#fffbd6'],
      [0.85, '#dffff1'],
      [1, '#e4f3ff'],
    ])
      pearl.addColorStop(i, tone)
    circle(g, 144, pearl)
    circle(g, 243, '#303450', 15)
    for (const r of [131, 143, 221, 234, 245]) circle(g, r, '#fffdf5', r === 234 ? 6 : 2.7)
  },
  // Kiriko-style star cut. Separate the pavilion, broad crown and thin
  // girdle with bright bevels and a dark blue line beneath the rim.
  (g) => {
    const ice = g.createRadialGradient(0, 0, 30, 0, 0, 252)
    ice.addColorStop(0, '#dcffff')
    ice.addColorStop(0.53, '#468fd0')
    ice.addColorStop(0.63, '#214479')
    ice.addColorStop(1, '#123358')
    g.fillStyle = ice
    g.fillRect(-260, -260, 520, 520)
    function facet(tone, ...a) {
      g.beginPath()
      for (let i = 0; i < a.length; i += 2) g.lineTo(a[i], a[i + 1])
      g.closePath()
      g.fillStyle = tone
      g.fill()
      stroke(g, '#d9fcff', 1.2)
    }
    round(g, 16, (i) => {
      facet('#8af7ff', 0, 137, -27, 164, 0, 190)
      facet(i % 2 ? '#ddaefd' : '#7aa1ff', 0, 137, 28, 165, 0, 190)
      facet('#306bae', -28, 165, -38, 192, 0, 191)
      facet('#c1fcff', 28, 165, 38, 192, 0, 191)
      facet('#438bea', -38, 192, 0, 190, -44, 221)
      facet('#6bd6ff', 38, 192, 0, 190, 44, 221)
      facet('#a7fcff', 0, 190, -44, 221, 0, 226)
      facet('#355b99', 0, 190, 44, 221, 0, 226)
      facet('#fffefd', 0, 142, -9, 174, 0, 204, 9, 174)
      facet('#92cfff', 0, 157, -7, 174, 0, 194)
    })
    circle(g, 241, '#214476', 15)
    round(g, 32, () => {
      facet('#bcf6ff', -12, 228, 0, 241, 12, 228)
      facet('#4e75b3', -12, 244, 0, 232, 12, 244)
    })
    for (const r of [123, 138, 226, 234, 245]) circle(g, r, '#f3ffff', r === 234 ? 2 : 2.7)
  },
]

// Keep the underside, the flat bed, and the 85 mm gripping radius fixed.
// Dimensions are millimetres in the same local frame as food.js.
export function relief(pattern, r, u) {
  if (r < 54 || r >= 80) return 0
  const a = 2 * Math.PI * u
  const envelope = Math.max(0, 1 - ((r - 67) / 13) ** 2)
  if (pattern === 6) return envelope * 0.62 * Math.cos(24 * a)
  if (pattern === 7) return envelope * 0.48 * Math.sin(12 * a + (r - 67) * 0.21)
  const step = r < 64 || r > 70 ? 1 : -1
  return envelope * 0.94 * Math.cos(16 * a) * step
}

export function prizeFinish(index) {
  if (index === 6) return { metalness: 0.72, roughness: 0.164 }
  if (index === 7) return { metalness: 0.14, roughness: 0.15 }
  if (index === 8) return { metalness: 0.47, roughness: 0.126, onBeforeCompile: crystal }
}

// Pick up the light from a different angle on each crystal facet. Retain
// the softly rounded lip, bed and underside where hands and rice sit.
function crystal(shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <normal_fragment_maps>',
      `
      #include <normal_fragment_maps>
      vec2 wheel=vec2(vMapUv.x - .5, .5 - vMapUv.y) * 512.;
      float radius=length(wheel);
      float facets=smoothstep(139.,149.,radius) * (1.-smoothstep(223.,228.,radius));
      vec3 plane=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
      normal = normalize(mix(normal,plane,facets));
    `,
    )
    .replace(
      '#include <opaque_fragment>',
      `
      vec3 eye=normalize(vViewPosition);
      vec3 mirror=reflect(-eye,normal);
      float glint=pow(max(0.,dot(mirror,normalize(vec3(.2,.84,.18)))),12.);
      vec3 spectrum=.58+.42*cos(vec3(0.,2.09,4.19) + mirror.x*13.);
      outgoingLight+=facets * (vec3(.15,.28,.37) + spectrum) * (.36 + 1.37*glint) * glint;
      #include <opaque_fragment>
    `,
    )
}
export function paintGlaze(index) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const g = canvas.getContext('2d')
  g.translate(256, 256)
  g.fillStyle = '#442211'
  g.fillRect(-256, -256, 512, 512)
  decorations[index](g)
  return canvas
}
