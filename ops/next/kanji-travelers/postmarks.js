// Small route illustrations use the same skies as the actual game. Static,
// high-DPI and entirely local. No renderer is created for the route menu.
export function postmark(host, stage) {
  const canvas = document.createElement('canvas')
  canvas.width = 432
  canvas.height = 384
  canvas.setAttribute('aria-hidden', 'true')
  host.append(canvas)
  const g = canvas.getContext('2d', { alpha: false })
  g.scale(2, 2)
  const sky = skies[stage].split(' ').map((c) => '#' + c)
  const grad = g.createLinearGradient(0, 0, 0, 136)
  sky.forEach((v, i) => grad.addColorStop(i * 0.5, v))
  const ta = Math.PI * 2
  const gold = '#ffd278',
    pale = '#ffeda6',
    dark = '#171d41',
    aqua = '#67f8ff'
  let seed = stage + 877
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  function rect(col, x, y, w, h) {
    g.fillStyle = col
    g.fillRect(x, y, w, h)
  }
  function path(col, d, w) {
    const p = new Path2D(d)
    if (w) {
      g.strokeStyle = col
      g.lineWidth = w
      g.stroke(p)
    } else {
      g.fillStyle = col
      g.fill(p)
    }
  }
  function disk(col, x, y, r, h = r, w = 0) {
    g.beginPath()
    g.ellipse(x, y, r, h, 0, 0, ta)
    if (w) {
      g.strokeStyle = col
      g.lineWidth = w
      g.stroke()
    } else {
      g.fillStyle = col
      g.fill()
    }
  }
  function stamp(x, y, s, a, draw) {
    g.save()
    g.translate(x, y)
    g.scale(s, s)
    g.rotate(a)
    draw()
    g.restore()
  }
  function glow(x, y, r, col = pale) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, col)
    grad.addColorStop(1, col + '00')
    rect(grad, x - r, y - r, r * 2, r * 2)
  }
  function spark(x, y, r, col = '#fff') {
    stamp(x, y, r, 0, () => path(col, 'M0,-1L.19,-.19L.75,0L.19,.19L0,1L-.19,.19L-.75,0L-.19,-.19Z'))
  }
  function ranges(y, col) {
    g.beginPath()
    g.moveTo(0, 193)
    for (let x = 0; x <= 237; x += 12) g.lineTo(x, y + (rnd() - 0.5) * 40)
    g.lineTo(220, 193)
    g.fillStyle = col
    g.fill()
  }
  function trees(col, spots, x) {
    for (let i = 0; i < 33; i++)
      disk(i % 2 ? col : spots, x + 52 * (rnd() - 0.5), 66 + (rnd() - 0.5) * 50, 5 + rnd() * 9)
  }
  function waves(col) {
    for (let i = 0; i < 48; i++) rect(col, rnd() * 206, 102 + rnd() * 35, rnd() * 17, 0.9)
  }
  g.lineJoin = g.lineCap = 'round'
  rect(grad, 0, 0, 216, 192)
  if (stage < 6) {
    disk(pale, 154, 53, 17)
    glow(154, 53, 35)
    ranges(79, sky[0] + '63')
    ranges(93, sky[0] + 'b5')
  }
  if ([6, 7, 9, 10, 11].includes(stage)) {
    for (let i = 0; i < 130; i++) disk('#d2fbffb9', rnd() * 216, rnd() * 143, 0.2 + rnd())
    for (let i = 0; i < 7; i++) spark(rnd() * 216, rnd() * 120, 2 + rnd() * 4)
  }
  if (stage >= 12) {
    for (let i = 0; i < 22; i++) {
      const x = rnd() * 272 - 26
      path('#a9fbff1d', 'M' + x + ',0h' + (3 + rnd() * 13) + 'L' + (x * 1.7 - 72) + ',133Z')
    }
    ranges(116, '#06172c')
    for (let i = 0; i < 23; i++) disk('#acfffb80', rnd() * 216, rnd() * 148, 0.6 + rnd() * 2.2, 2, 0.67)
  }
  function gate() {
    path('#d52d24', 'M-39 16V55H-30V16M30 16V55H39V16M-55 17H55V24H-55M-42 27H42V32H-42')
    path('#5e1726', 'M-57 10Q0 18 57 10L50 17Q0 23 -50 17Z')
    path('#fff0bf', 'M-57 10Q0 18 57 10', 2)
    rect(dark, -6, 17, 12, 14)
    rect(gold, -4, 19, 8, 10)
    for (let s of [-1, 1]) rect(dark, s * 34.5 - 6, 48, 12, 8)
  }
  if (stage === 0) {
    path('#fafbff', 'M35 94L100 42L168 97L120 94Z')
    path('#4376b1', 'M15 97L81 58L84 63L97 56L107 59L108 52L185 100Z')
    rect('#3385bc', 0, 95, 216, 97)
    waves('#83e9fe')
    for (let x of [18, 198]) {
      rect('#522736', x, 65, 6, 56)
      trees('#ff91ad', '#ffd7e0', x)
    }
    stamp(105, 60, 0.69, 0, gate)
    stamp(105, 27, 1.37, 0, gate)
    for (let i = 0; i < 21; i++) disk('#fff5f8', rnd() * 206, 52 + rnd() * 66, 1.9, 1)
  }
  if (stage === 1) {
    path('#f4ce74', 'M0 124L118 27L204 124Z')
    path('#995535', 'M118 27L148 124H204Z')
    path('#e79e58', 'M126 127L169 64L226 127Z')
    path('#ac5832', 'M169 64L193 127H226Z')
    for (let i = 0; i < 9; i++) rect('#ecaf56', 104 - 9.5 * i, 42 + 9 * i, 20 + 12 * i, 2)
    path(gold, 'M0 88Q49 114 116 100T216 104V164H0Z')
    for (const x of [29, 177])
      stamp(x, 51, 1.3, 0, () => {
        path('#a65b38', 'M0 0L7 9L9 64H-9L-7 9Z')
        path('#613535', 'M0 0L7 9L9 64H0Z')
        path(pale, 'M0 0L7 9H-7Z')
        for (let i = 0; i < 4; i++) rect('#eeb15a', -4, 15 + i * 7, 2, 4)
      })
  }
  if (stage === 2) {
    for (let i = 0; i < 15; i++) {
      const y = 65 + rnd() * 40
      rect('#412660', i * 16, y, 19, 67)
      for (let n = 0; n < 3; n++) rect(pale, i * 16 + 4, y + 6 + 10 * n, 3, 5)
    }
    for (const x of [28, 112, 178])
      stamp(x, x === 112 ? 12 : 55, x === 112 ? 1 : 0.67, 0, () => {
        rect('#722d43', -18, 42, 36, 103)
        rect('#291540', 7, 42, 11, 103)
        path(dark, 'M-24 45L0 8L24 45Z')
        rect(gold, -2, 0, 4, 14)
        disk(pale, -4, 62, 11)
        path(dark, 'M-4 54V62L1 67', 2)
        rect('#eca04d', -21, 75, 42, 4)
        for (let i = 0; i < 3; i++) rect(gold, -14 + 8 * i, 85, 4, 13)
      })
  }
  if (stage === 3) {
    for (let i = 0; i < 33; i++) disk('#f2ffffb8', rnd() * 216, 64 + rnd() * 61, 27, 16)
    for (let i = 0; i < 4; i++) {
      const y = 31 + 20 * i
      stamp(113, y, 0.56 + 0.25 * i, 0, () => {
        for (const x of [-52, 52]) {
          path('#7389a5', 'M' + x + ' 0l9 11v65h-18V11Z')
          rect('#d3eaff', x - 7, 11, 8, 44)
          rect(gold, x - 9, 9, 18, 4)
        }
        path('#233963', 'M-51 30H51V42C-26 31 -3 35 -51 46Z')
        rect('#e2f7ff', -51, 27, 102, 5)
      })
    }
  }
  if (stage === 4) {
    path('#31584b', 'M35 88L109 29H127L192 98Z')
    path('#fe9547', 'M58 89L109 29H127L144 64L116 44L106 62L107 49Z')
    for (let i = 0; i < 12; i++) disk('#fff4e3a9', 128 + rnd() * 40, 25 - rnd() * 30, 14, 8)
    rect('#128da0', 0, 101, 216, 70)
    waves('#8ef3fe')
    for (let x of [18, 197]) {
      trees('#0a4b44', '#31924d', x)
    }
    path('#1d3440', 'M33 60Q65 62 85 81L107 54L91 82L118 82L82 92L77 86Z')
    path('#223950', 'M98 76Q108 77 113 82L121 69L118 82H132L112 87Z')
  }
  if (stage === 5) {
    path('#612036', 'M0 100L19 76L41 105L90 66L134 90L178 81L224 108V160H0Z')
    for (let i = 0; i < 7; i++) {
      stamp(110 + (i % 2 ? -1 : 1) * 13 * i, 73 - 8 * i, 0.42 + 0.09 * i, -0.08 * i, () => {
        rect('#301e35', -2, -4, 4, 103)
        path('#e32c28', 'M2 0Q23 -6 39 6V79Q25 70 2 74Z')
        path('#66122d', 'M2 0V74L13 71V1Z')
        disk('#ffdd75', 22, 23, 9)
        rect('#ffdd75', 13, 41, 18, 4)
      })
    }
  }

  if (stage === 6) {
    for (let i = 0; i < 30; i++) {
      const x = rnd() * 213,
        y = 40 + 70 * rnd()
      rect(dark, x, y, 14, 155)
      rect(i % 2 ? aqua : '#ff6dcb', x, y, 2, 90)
      for (let k = 0; k < 8; k++) rect('#ff93d9', x + 5, y + 4 + k * 7, 5, 2)
    }
    for (let i = 0; i < 5; i++) {
      const y = 77 + i * 13
      path('#130f2b', 'M-2 ' + y + ' L222 ' + (y - 34), 13)
      path(i % 2 ? aqua : '#fd6293', 'M-2 ' + y + ' L222 ' + (y - 34), 2.5)
    }
    stamp(138, 42, 1, -0.06, () => {
      path('#fff2d1', 'M-44 0L0 -16L29 -15L50 0L28 11H-18Z')
      path('#1b1d3e', 'M-12 -2L-1 -13H27L42 -2Z')
      path('#cc295d', 'M-18 7L35 1L18 15H-16Z')
      path(aqua, 'M-14 16H-54M-6 9H-82', 2)
    })
  }
  if (stage === 7) {
    for (let i = 0; i < 4; i++) {
      stamp([36, 91, 175, 129][i], [99, 115, 91, 54][i], [0.64, 0.58, 0.85, 1][i], i * 0.67, () => {
        for (let j = 0; j < 12; j++) stamp(0, 0, 1, (j * ta) / 12, () => rect(gold, -5, -44, 10, 12))
        disk('#ffc069', 0, 0, 36)
        disk('#41216a', 0, 0, 31)
        for (let j = 0; j < 12; j++) stamp(0, 0, 1, (j * ta) / 12, () => rect(pale, -1.5, -28, 3, 6))
        path('#ffead2', 'M-13 -10L0 0L6 -23', 4)
        disk('#ff9b4f', 0, 0, 5)
      })
    }
  }
  if (stage === 8) {
    for (const x of [60, 158])
      stamp(x, 34, 0.89, 0, () => {
        rect('#ef411e', -9, 5, 3, 120)
        rect('#bd271c', 7, 5, 4, 120)
        for (let k = 0; k < 7; k++) {
          path('#af282a', 'M-8 ' + (5 + k * 15) + 'l18 15h-18Z', 2.2)
        }
      })
    path('#be2c37', 'M99 66L78 102L108 93L141 102L118 64Z')
    path('#fdfcf2', 'M109 8Q127 35 119 96H98Q92 37 109 8')
    path('#e23d21', 'M109 8Q118 21 119 38H99Q102 19 109 8Z')
    disk('#296a9d', 109, 51, 7)
    rect('#163f66', 95, 89, 28, 9)
    path(pale, 'M98 98L110 145L120 98Z')
    glow(110, 114, 63)
    for (let i = 0; i < 22; i++) disk('#f7fcffda', rnd() * 216, 125 + rnd() * 38, 20, 25)
  }
  if (stage === 9) {
    for (let i = 0; i < 28; i++) {
      disk('#fce4c698', rnd() * 216, 95 + rnd() * 33, 23, 16)
    }
    glow(164, 54, 64)
    stamp(119, 69, 0.99, -0.37, () => {
      for (let s = 0; s < 4; s++)
        stamp(0, 0, 1, (s * ta) / 4, () => {
          path(gold, 'M2 -4L51 -4L3 -50Z')
          path(pale, 'M2 -4L51 -4L3 -50Z', 2)
          path('#f98143', 'M2 -4L40 -14L12 -41Z')
        })
      disk('#432566', 0, 0, 8)
      disk(aqua, 0, 0, 5)
    })
  }
  if (stage === 10) {
    stamp(139, 58, 1, -0.39, () => {
      disk('#7748cf', 0, 0, 30)
      disk('#9a80eb', -8, -6, 21, 22)
      path('#b395fc', 'M-26 16Q4 10 25 15', 5)
      disk('#edcafe', 0, 0, 63, 7, 2)
      disk('#aca5ff', 0, 0, 49, 5, 4)
    })
    disk('#70efff', 124, 390, 284)
    disk('#1f62ac', 126, 393, 284)
    stamp(55, 76, 1.21, 0.35, () => {
      rect('#e5efff', -41, -1, 82, 3)
      for (let x of [-36, 10]) {
        rect('#244cc9', x, -9, 26, 18)
        for (let i = 0; i < 5; i++) rect('#83dffe', x + 6 * i, -9, 0.8, 18)
      }
      rect(gold, -7, -11, 14, 22)
      path('#e3f5ff', 'M-1 -10Q-14 -7 -14 -22H14Q13 -9 -1 -10Z')
    })
  }
  if (stage === 11) {
    stamp(112, 68, 1, -0.38, () => {
      glow(0, 0, 74, '#fb682a')
      for (let i = 0; i < 9; i++) disk('#ff9649b8', 0, 0, 72 + rnd() * 38, 6 + rnd() * 8, 1.5)
      disk('#09041f', 0, 0, 44)
      disk('#ffe7b4', 0, 0, 44, 44, 2.8)
      path('#ffd576', 'M-93 0Q-42 18 0 18T87 0', 6)
      path('#fffde8', 'M-93 0Q-42 18 0 18T87 0', 1.8)
    })
    for (const x of [45, 183]) {
      const y = x === 45 ? 89 : 47
      disk(aqua, x, y, 14, 14, 2.4)
      disk(gold, x, y, 9, 9, 3)
      spark(x, y, 9)
    }
  }
  if (stage === 12) {
    for (let x of [0, 38, 146, 192]) {
      for (let j = -3; j < 4; j++) {
        stamp(x, 110, 0.68 + rnd() * 0.25, j * 0.22, () => {
          path(j % 2 ? '#ff4275' : '#f2836e', 'M0 0Q-5 -26 11 -46M0 -17L-12 -31M8 -43V-53', 6)
          disk('#fffba5', 10, -47, 2.8)
        })
      }
    }
    for (let [x, y, s] of [
      [106, 47, 1.36],
      [159, 35, 0.69],
      [70, 83, 0.76],
    ])
      stamp(x, y, s, 0, () => {
        path('#ffb02f', 'M15 2L32 -11V10Z')
        disk('#ff812f', 0, 0, 21, 13)
        path('#fffdec', 'M-5 -11L-2 12M11 -9L12 8', 4)
        disk('#16142b', -13, -2, 3)
      })
  }
  if (stage === 13) {
    stamp(119, 63, 1, -0.23, () => {
      path('#40263e', 'M-69 23L62 21L40 55Q-15 74 -57 53Z')
      path(gold, 'M-67 25L58 24', 3)
      for (let i = 0; i < 7; i++) disk('#ffa965', -43 + i * 13, 36, 3)
      for (const x of [-26, 24]) {
        rect('#613533', x - 2, -56, 4, 82)
        path('#c7fbf9', 'M' + x + ' -48q22 14 17 55h-40q12 -6 11 -37Z')
      }
    })
    for (let i = 0; i < 23; i++) disk('#a2e3ff92', rnd() * 216, 118 + rnd() * 23, 18, 9)
  }
  if (stage === 14) {
    for (let [x, y, s, col] of [
      [71, 84, 0.57, '#ff87ff'],
      [173, 76, 0.62, aqua],
      [126, 50, 1.05, '#8bf6ff'],
    ]) {
      stamp(x, y, s, 0.13, () => {
        glow(0, 0, 53, col)
        path(col + '90', 'M-25 4Q-24 -26 1 -26Q29 -21 26 4Z')
        disk(col, 0, 4, 26, 5, 3)
        for (let j = -2; j < 3; j++) path(col, 'M' + j * 8 + ' 10q12 13 -2 30t-1 23', 2.7)
        disk('#ffe6ff', -8, -15, 7, 3)
      })
    }
  }
  if (stage === 15) {
    for (let i = 0; i < 9; i++) {
      const x = 8 + 24 * i,
        y = 75 + rnd() * 47
      stamp(x, y, 1, 0, () => {
        path('#221630', 'M-6 0H7L19 62H-15Z')
        disk('#ff6327', 0, 1, 8, 3)
        glow(0, -3, 21, '#fa502e')
        for (let i = 0; i < 9; i++)
          disk(i % 2 ? '#fedf6c' : '#ff6726', rnd() * 11 - 5, -rnd() * 44, rnd() * 1.9)
      })
    }
    glow(119, 48, 47, aqua)
    disk('#332659', 119, 48, 22)
    disk('#8773e0', 116, 45, 18)
    disk('#f6f5ff', 111, 39, 8)
    spark(131, 34, 9)
  }
}
