// Regenerate the vector answer diagrams with node ops/rail-diagrams.mjs.
import { writeFileSync } from 'node:fs'
const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('')
const rotate = (angle, shape) => '<g transform="rotate(' + angle + ')">' + shape + '</g>'
const shape = (d, fill = 'none', stroke = '#fff3ab', width = 4) =>
  '<path d="' + d + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + width + '"/>'
function save(name, art, defs = '') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 500 300">
  <defs>
    <linearGradient id="gold" x2=".25" y2="1">
      <stop stop-color="#fff6b2"/><stop offset=".5" stop-color="#ffc849"/><stop offset="1" stop-color="#b76a1a"/>
    </linearGradient>
    <pattern id="grid" width="25" height="25" patternUnits="userSpaceOnUse">
      <rect width="25" height="25" fill="#142d3e" stroke="#274659"/>
    </pattern>
    ${defs}
  </defs>
  <rect height="300" width="500" fill="url(#grid)"/>
  <g transform="translate(250 150)" stroke-linejoin="round" stroke-linecap="round">${art}</g>
</svg>\n`
  writeFileSync(
    new URL('../treasure-rail/answers/' + name + '.svg', import.meta.url),
    svg.replace(/^ +$/gm, ''),
  )
}
const gold = 'url(#gold)'
const point = (a, r) => [
  +(r * Math.sin((a * Math.PI) / 180)).toFixed(2),
  +(-r * Math.cos((a * Math.PI) / 180)).toFixed(2),
]
const ring = (r, fill, stroke = '#ffe59d', width = 3) =>
  '<circle r="' + r + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + width + '"/>'
const use = (id, x, y, rotation = 0) =>
  '<use xlink:href="#' + id + '" transform="translate(' + x + ' ' + y + ') rotate(' + rotation + ')"/>'
const segment = (a, r) => 'M0 0V-' + r + 'A' + r + ' ' + r + ' 0 0 1 ' + point(a, r) + 'Z'

for (const [name, n, angle] of [
  ['triangle', 3, 0],
  ['yield', 3, 180],
  ['diamond', 4, 0],
  ['hexagon', 6, 30],
  ['octagon', 8, 22.5],
]) {
  const poly = 'M' + repeat(n, (i) => point((i * 360) / n + angle, 118) + ' ') + 'Z'
  const y = n === 3 ? (angle ? -29 : 29) : 0
  save(name, '<g transform="translate(0 ' + y + ')">' + shape(poly, gold) + '</g>')
}
save('circle', ring(118, gold))

const rim = ring(135, gold) + ring(125, '#102235', '#744122', 4) + ring(116, 'none', '#c7994b', 1.5)
const dial = rim + repeat(12, (i) => use('tick', 0, 0, i * 30))
const marks =
  '<g id="tick">' +
  shape('M0 -111v12', 'none', '#ffcd76', 4) +
  repeat(4, (i) => rotate(6 * (i + 1), shape('M0 -111v4', 'none', '#ebe5b3', 1.3))) +
  '</g>'

for (const [hr, min] of [
  [8, 50],
  [9, 10],
]) {
  const numbers = repeat(12, (i) => {
    const [x, y] = point(i * 30, 84)
    return (
      '<text x="' +
      x +
      '" y="' +
      (y + 9) +
      '" font-family="sans-serif" font-size="25" font-weight="bold" text-anchor="middle" fill="#fee4a3">' +
      (i || 12) +
      '</text>'
    )
  })
  const hand = (angle, length, color, width) => rotate(angle, shape('M0 12V-' + length, 'none', color, width))
  save(
    'clock-' + hr,
    dial +
      numbers +
      hand(30 * hr + min * 0.5, 59, '#ff9e24', 12) +
      hand(6 * min, 97, '#fff', 7) +
      ring(8, gold),
    marks,
  )
}
for (const angle of [60, 75, 90]) {
  save(
    'angle-' + angle,
    dial +
      shape(segment(angle, 87), '#00a393', '#22f5dc') +
      shape('M0 -108V0L' + point(angle, 108), 'none', '#ffcf64', 8) +
      ring(8, gold),
    marks,
  )
}
for (const [name, angle] of [
  ['north', 0],
  ['south', 180],
  ['south-east', 135],
  ['south-west', 225],
]) {
  const rose = repeat(8, (i) =>
    rotate(i * 45, shape('M-13 0L0 -' + (i % 2 ? 71 : 97) + 'L13 0Z', '#447284', '#78a0a7', 1.8)),
  )
  const needle =
    rotate(
      angle,
      shape('M-17 0L0 56L17 0Z', '#849fa4', '#d7e3e8', 2) +
        shape('M-30 -46L0 -110L30 -46L15 -54V0H-15V-54Z', gold) +
        shape('M0 -106L27 -50L13 -56V0H0Z', '#f48521', '#ffe589', 1),
    ) + ring(9, gold)
  save(name, dial + rose + needle, marks)
}
for (const n of [2, 3]) {
  save(
    'fraction-' + n,
    ring(119, '#295779') +
      shape(segment(360 / n, 119), gold) +
      repeat(n, (i) => rotate((i * 360) / n, shape('M0 0V-119', 'none', '#12324a', 5))),
  )
}
for (const n of [12, 7]) {
  const crystal =
    '<g id="gem">' +
    shape('M-42 -8L-23 -27H23L42 -8L0 33Z', '#2087a1', '#c7ffed', 2) +
    shape('M-22 -8L-11 -27H11L22 -8L0 33Z', '#13d9c6', '#b7fff7', 2) +
    shape('M-42 -8L-23 -27L-22 -8Z', '#d5fff2', '#f4ffff', 1) +
    shape('M-42 -8H42M-22 -8L-11 -27M22 -8L11 -27', 'none', '#f3fffb', 2) +
    '</g>'
  const row = (y, amount) => repeat(amount, (i) => use('gem', (i - (amount - 1) / 2) * 104, y))
  save('gem-' + n, n === 12 ? row(-84, 4) + row(0, 4) + row(84, 4) : row(-44, 4) + row(44, 3), crystal)
}
for (const [name, sign] of [
  ['clockwise', 1],
  ['counterclockwise', -1],
]) {
  const arrow =
    shape('M-98 -32A104 104 0 1 0 -32 -98', 'none', '#ffba29', 26) + shape('M-4 -138L-66 -91L-6 -53Z', gold)
  save(name, '<g transform="scale(' + -sign + ' 1)">' + arrow + '</g>' + ring(26, '#39aed3', '#d6fcff'))
}
for (const [name, color, highlight] of [
  ['red', '#ff3737', '#ffd1c0'],
  ['purple', '#8e36f5', '#ebcfff'],
  ['green', '#04bd44', '#c9ff7c'],
  ['blue', '#2377eb', '#d2fcff'],
  ['yellow', '#ffd908', '#fffbb4'],
  ['indigo', '#17436b', '#8cacbb'],
  ['white', '#fff', '#fff'],
  ['black', '#0a0c12', '#545b6c'],
  ['gold', '#e49710', '#fff6c1'],
]) {
  const grad =
    '<radialGradient id="paint" cx=".36" cy=".28" r=".75"><stop stop-color="' +
    highlight +
    '"/><stop offset=".4" stop-color="' +
    color +
    '"/><stop offset=".74" stop-color="' +
    color +
    '"/><stop offset="1" stop-color="#0f1b3a"/></radialGradient>'
  save(
    name,
    ring(129, gold) +
      ring(118, 'url(#paint)', '#373251') +
      shape('M-93 -30Q-72 -89 -22 -91', 'none', '#ffffff', 9),
    grad,
  )
}
for (const [name, sinking] of [
  ['float', false],
  ['sink', true],
]) {
  const cup = shape(
    'M-124 -133L-106 127Q-105 132 -98 132H98Q105 132 106 127L124 -133',
    '#abd1f71c',
    '#d6ffff',
    7,
  )
  const block =
    shape('M-49 -49H49V49H-49Z', '#b6f5fa', '#eaffff', 6) +
    shape('M-34 -35H27L-33 25Z', '#f9ffff', 'none') +
    shape('M-33 28L21 -34M-6 25L26 -12', 'none', '#ecffff', 4)
  const water = shape('M-117 -41 Q-81 -50 -40 -41 T42 -41 T117 -41L106 125H-106Z', '#179df77a', '#6feafa', 3)
  save(name, cup + '<g transform="translate(0 ' + (sinking ? 74 : -4) + ')">' + block + '</g>' + water)
}

// Paired signs use the same scale, lighting and camera. The size of a drawing
// is never evidence for a fact about real-world size or weight.
const palette = (id, colors) =>
  '<linearGradient id="' +
  id +
  '" x2=".85" y2=".7">' +
  colors
    .map((color, i) => '<stop stop-color="' + color + '" offset="' + i / (colors.length - 1) + '"/>')
    .join('') +
  '</linearGradient>'
const move = (x, y, content) => '<g transform="translate(' + x + ' ' + y + ')">' + content + '</g>'
const silver = ['#70818c', '#f3fcff', '#a9b8c7', '#ffffff', '#6c818e']
const brass = ['#b97316', '#ffe78a', '#de9037', '#fff9b7', '#b96208']
const copper = ['#8d3819', '#ffc9a3', '#cc6e38', '#ffd0b0', '#7e321a']
const metal = 'url(#alloy)'
for (const [kind, colors] of [
  ['copper', copper],
  ['iron', silver],
]) {
  const defs = palette('alloy', colors)
  save(
    kind,
    shape('M-120-71 0-137 120-71V68L0 137-120 68Z', metal, colors[1], 3) +
      shape('M0 0 120-71V68L0 137Z', '#04172b66', 'none') +
      shape('M-120-71 0-137 120-71 0 0Z', '#fff5e569', colors[1], 3) +
      shape('M0 0V137', 'none', colors[1], 3),
    defs,
  )
  const nail =
    shape('M-12 -106V95L0 133 12 95V-106Z', metal, colors[1], 2) +
    '<ellipse cy="-105" rx="34" ry="15" fill="' +
    metal +
    '" stroke="' +
    colors[1] +
    '" stroke-width="3"/>' +
    shape('M-28-110Q-2-124 27-110', 'none', colors[1], 4)
  save(kind + '-nail', move(-56, 1, rotate(19, nail)) + move(51, 1, rotate(39, nail)), defs)
}
for (const amount of [5, 50, 100]) {
  const colors = amount === 5 ? brass : silver
  const hasHole = amount !== 100
  const digits =
    '<text fill="' +
    colors[0] +
    '" stroke="#37210c" stroke-width="1.4" text-anchor="middle" font-size="100" font-family="sans-serif" font-weight="900" y="' +
    (hasHole ? 91 : 35) +
    '">' +
    amount +
    '</text>'
  const hole = amount === 5 ? 30 : 24
  const lines = repeat(48, (i) => rotate(7.5 * i, shape('M0-115V-110', 'none', colors[0], 2)))
  save(
    'yen-' + amount,
    ring(131, metal, colors[1], 4) +
      ring(121, 'none', colors[0], 3) +
      lines +
      (hasHole
        ? move(0, -40, ring(hole + 5, metal, colors[0], 2) + ring(hole, 'url(#grid)', colors[1], 2))
        : '') +
      digits,
    palette('alloy', colors),
  )
}
for (const [kind, colors] of [
  ['gold', brass],
  ['silver', silver],
]) {
  const ribbon =
    shape('M-128-146H-51L27-11-32 21Z', '#ae1834', '#711325', 3) +
    shape('M128-146H51L-27-11 32 21Z', '#ef3156', '#901c3b', 3) +
    shape('M-90-146-23-28M90-146 23-28', 'none', '#ffd582', 6)
  const leaf = shape('M-5-90Q-4-74 10-72Q8-86-5-90', colors[1], colors[0], 1)
  const wreath = repeat(10, (i) => [1, -1].map((sign) => rotate(180 + sign * (10 + i * 14), leaf)).join(''))
  const trophy =
    shape('M-34-44H34Q34-3 7 7V31H25V42H-25V31H-7V7Q-34-3-34-44Z', colors[1], colors[0], 4) +
    shape('M-34-33H-51Q-51-8-23-7M34-33H51Q51-8 23-7', 'none', colors[0], 6)
  save(
    'medal-' + kind,
    ribbon + move(0, 31, ring(105, metal, colors[1], 4) + ring(95, 'none', colors[0], 3) + wreath + trophy),
    palette('alloy', colors),
  )
}
for (const [color, light] of [
  ['#ffd028', '#fff790'],
  ['#ed2438', '#ff8c76'],
]) {
  save(
    color === '#ffd028' ? 'yellow-card' : 'red-card',
    rotate(
      -14,
      '<rect x="-78" y="-115" width="156" height="230" fill="url(#ink)" stroke="' +
        light +
        '" stroke-width="5" rx="11"/>' +
        shape('M-63-94H55L-63-37Z', '#fff3', 'none'),
    ),
    palette('ink', [light, color, color]),
  )
}
for (const [tone, light, dark] of [
  ['black', '#797f8c', '#08090d'],
  ['white', '#fff', '#e3e7eb'],
]) {
  const stone =
    '<radialGradient id="stone" cx=".34" cy=".25" r=".75"><stop stop-color="' +
    light +
    '"/><stop offset=".63" stop-color="' +
    dark +
    '"/><stop offset="1" stop-color="#35363c"/></radialGradient>'
  save(
    'stone-' + tone,
    '<rect x="-198" y="-126" width="396" height="252" fill="url(#wood)" rx="8"/>' +
      shape('M-198 0H198M-198 98H198M-198-98H198M0-126V126M-98-126V126M98-126V126', 'none', '#3d260a', 3) +
      move(5, 8, ring(92, '#6d4619aa', 'none')) +
      ring(91, 'url(#stone)', '#201911', 2),
    stone + palette('wood', ['#c97f41', '#ffda88', '#d69f45']),
  )
}
const die = (points) =>
  '<rect x="-92" y="-92" width="184" height="184" rx="24" fill="url(#ivory)" stroke="#bccde2" stroke-width="6"/>' +
  points
    .map(([x, y]) =>
      move(x, y, ring(points.length === 1 ? 28 : 17, points.length === 1 ? '#c7242d' : '#182330', 'none')),
    )
    .join('')
const ivory = palette('ivory', ['#fff', '#fffaf2', '#d5e7ef'])
const one = die([[0, 0]]),
  two = die([
    [-41, -41],
    [41, 41],
  ]),
  three = die([
    [-49, -49],
    [0, 0],
    [49, 49],
  ])
const six = die([
  [-46, -49],
  [-46, 0],
  [-46, 49],
  [46, -49],
  [46, 0],
  [46, 49],
])
save('die-1', rotate(-10, one), ivory)
save('die-2', rotate(-10, two), ivory)
save('dice-6', move(-109, -13, rotate(-8, three)) + move(109, 13, rotate(8, three)), ivory)
save('dice-9', move(-109, -13, rotate(-8, six)) + move(109, 13, rotate(8, three)), ivory)
for (const n of [7, 8]) {
  const folds = repeat(n + 1, (i) => {
    const w = 396 / (n + 1)
    return (
      '<rect x="' +
      (-198 + i * w) +
      '" y="-93" width="' +
      w +
      '" height="186" fill="url(#fold' +
      (i % 2) +
      ')"/>'
    )
  })
  save(
    'fold-' + n,
    folds,
    palette('fold0', ['#f9ffff', '#aabfcd']) + palette('fold1', ['#99aebb', '#fffef4']),
  )
}
for (const [n, path] of [
  [5, 'M-112-112H112V0L0 112-112 0Z'],
  [4, 'M-112-112H112V112H-112Z'],
]) {
  save('plate-' + n, shape(path, 'url(#ivory)', '#c1d2d9', 7), ivory)
}
const tip = shape('M0-130-71-17H71Z', gold)
save('cut-top', tip + shape('M-77-1H77L155 122H-155Z', '#22bdc2', '#b7fff9'))
save('cut-two', shape('M-8-130-163 122H-8Z', gold) + shape('M8-130 163 122H8Z', '#22bdc2', '#b7fff9'))
for (const style of ['open', 'shut']) {
  const bar = 'M-133 76L-4-117Q1-126 7-117L145 99H' + (style === 'open' ? '-93' : '-147L-133 76')
  save(
    'triangle-' + style,
    shape(bar, 'none', '#354957', 27) +
      shape(bar, 'none', 'url(#alloy)', 21) +
      shape(bar, 'none', '#fffc', 5),
    palette('alloy', silver),
  )
}
for (const [name, y] of [
  ['oil', -97],
  ['water', 4],
]) {
  const fluid = '<rect x="-107" y="' + y + '" width="214" height="101" fill="url(#fat)"/>'
  save(
    'top-' + name,
    '<rect x="-107" y="-97" width="214" height="202" fill="url(#water)"/>' +
      fluid +
      shape('M-110-132V100Q-110 119-94 119H94Q110 119 110 100V-132', 'none', '#deffff', 9) +
      shape('M-88-114V95M91-111V88', 'none', '#ffffff85', 6),
    palette('fat', ['#fff3a7', '#f7b716', '#ffda5c']) + palette('water', ['#28c4fc', '#398ada', '#2cc0fd']),
  )
}

const planetClip = '<clipPath id="disc"><circle r="126"/></clipPath>'
const planetShade =
  '<radialGradient id="shade" cx=".3" cy=".28" r=".76"><stop stop-color="#fff" stop-opacity=".38"/><stop offset=".69" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#00081b" stop-opacity=".73"/></radialGradient>'
const planet = (base, surface) =>
  ring(127, base, '#bee4ff', 2) +
  '<g clip-path="url(#disc)">' +
  surface +
  '</g>' +
  ring(126, 'url(#shade)', 'none')
save(
  'earth',
  planet(
    '#087ec2',
    shape(
      'M-120-61-98-107-68-126-32-95-60-65-32-43-47-23-73-20-60-6-81-13-88-41-124-40Z M-72-8-29 3-15 28-36 65-53 103-68 61-83 33Z M-10-25 25-41 46-14 70-9 55 20 40 28 17 76 2 61-6 23-31 15-32-9Z M-7-48-3-73 13-69 36-98 93-101 137-42 94-21 69-2 36-39 19-50Z',
      '#7abc5a',
      '#b8dd82',
      2,
    ) +
      shape(
        'M-116-67Q-45-46 39-70T132-49M-118 42Q-80 11-49 37M-38 103Q24 86 96 106M-123 9Q-104 17-53 4',
        'none',
        '#fff9',
        9,
      ),
  ),
  planetClip + planetShade,
)
save(
  'jupiter',
  planet(
    '#dcaa7d',
    rotate(
      7,
      [-102, -89, -78, -55, -43, -33, -11, 8, 25, 47, 69, 80, 102, 114]
        .map((y, i) =>
          shape(
            'M-148 ' + y + 'q54 12 131 5t165 7',
            'none',
            ['#ffeac5', '#a36e4b', '#df8b63', '#fff3dc'][i % 4],
            i % 3 ? 9 : 19,
          ),
        )
        .join('') +
        '<ellipse cx="47" cy="40" rx="34" ry="17" fill="#ba4927" stroke="#ffdfab" stroke-width="6"/>',
    ),
  ),
  planetClip + planetShade,
)
const sunDef =
  '<radialGradient id="sun"><stop stop-color="#ffffaa"/><stop offset=".68" stop-color="#ffcc28"/><stop offset="1" stop-color="#f46a15"/></radialGradient>'
const sun =
  repeat(20, (i) => rotate(i * 18, shape('M-8-107L0-142 8-107Z', '#ffa21b', 'none'))) +
  ring(104, 'url(#sun)', '#ffd06a', 4)
save('sun', sun, sunDef)
save('solar-eclipse', sun + move(-9, 2, ring(103, '#0e1322', '#ffdb6c', 3)), sunDef)
save(
  'lunar-eclipse',
  planet(
    '#ec6937',
    ring(97, '#ab3d274d', 'none') +
      move(-53, 39, ring(34, '#5e181951', 'none')) +
      move(-10, 6, ring(19, '#65170f73', 'none')) +
      move(50, -26, ring(46, '#55171154', 'none')),
  ),
  planetClip + planetShade,
)
for (const [color, base, shade] of [
  ['white', '#f1d7ae', '#a87a54'],
  ['black', '#69564c', '#171316'],
]) {
  const pepper =
    ring(31, 'url(#pearl)', shade, 1) +
    shape('M-20-12Q-15-20-2-21M-6 5Q13-4 14-19M-13 13Q9 3 8 21', 'none', shade, 2.6)
  const pearls = repeat(4, (row) =>
    repeat(6 - row, (i) =>
      move(
        (i - (5 - row) / 2) * 57,
        88 - row * 55 + 7 * Math.sin(i * 2 + row),
        rotate(73 * i + row * 32, pepper),
      ),
    ),
  )
  save(
    'pepper-' + color,
    pearls,
    '<radialGradient id="pearl" cx=".32" cy=".24" r=".69"><stop stop-color="' +
      base +
      '"/><stop offset="1" stop-color="' +
      shade +
      '"/></radialGradient>',
  )
}

// The two Southern Cross flags are drawn by construction. Avoid cropping
// any stars, particularly the Commonwealth Star below the Union Flag.
const canton = '<clipPath id="corner"><path d="M0 0H240V120H0Z"/></clipPath>'
const jack =
  '<g clip-path="url(#corner)" stroke-linecap="butt">' +
  shape('M0 0L240 120M0 120L240 0', 'none', '#fff', 24) +
  shape('M0 4L120 64 240 4 M0 116L120 56 240 116', 'none', '#cf1232', 8) +
  shape('M120 0V120M0 60H240', 'none', '#fff', 40) +
  shape('M120 0V120M0 60H240', 'none', '#cf1232', 24) +
  '</g>'
const star = (x, y, r, n) =>
  move(
    x,
    y,
    shape(
      'M' + repeat(n * 2, (i) => point((180 * i) / n, i % 2 ? r * 0.44 : r) + ' ') + 'Z',
      n === 7 ? '#fff' : '#df0b2a',
      n === 7 ? 'none' : '#fff',
      2.8,
    ),
  )
const flag = (stars) =>
  move(-240, -120, '<path d="M0 0H480V240H0Z" fill="#06236e" stroke="#5f73bb"/>' + jack + stars)
save(
  'australia',
  flag(
    star(120, 180, 36, 7) +
      star(360, 40, 17, 7) +
      star(300, 105, 17, 7) +
      star(413, 83, 17, 7) +
      star(360, 200, 17, 7) +
      move(
        384,
        129,
        shape('M' + repeat(10, (i) => point(36 * i, i % 2 ? 4 : 10) + ' ') + 'Z', '#fff', 'none'),
      ),
  ),
  canton,
)
save(
  'new-zealand',
  flag(star(360, 47, 18, 5) + star(299, 105, 18, 5) + star(414, 89, 15, 5) + star(360, 193, 20, 5)),
  canton,
)

// Square illustrations use the panel's own pale ground. Leave the top
// third clear for the live answer label (including its two possible sides).
const pic = (name, art, defs = '') => {
  const path = new URL('../treasure-rail/answers/pic-' + name + '.svg', import.meta.url)
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500">\n' +
    (defs ? '<defs>' + defs + '</defs>\n' : '') +
    '<g transform="translate(250 316)" stroke-linecap="round" stroke-linejoin="round">' +
    art +
    '</g>\n</svg>\n'
  writeFileSync(path, svg)
}
const ink = '#273145',
  paper = '#fffdf7',
  rust = '#c72c27',
  light = '#fff1ac',
  sky = '#279dd1'
const block = (x, y, w, h, r, fill, stroke = 'none', sw = 4) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" rx="' +
  r +
  '" fill="' +
  fill +
  '" stroke="' +
  stroke +
  '" stroke-width="' +
  sw +
  '"/>'
const oval = (x, y, rx, ry, color, stroke = 'none', sw = 3) =>
  '<ellipse cx="' +
  x +
  '" cy="' +
  y +
  '" rx="' +
  rx +
  '" ry="' +
  ry +
  '" fill="' +
  color +
  '" stroke="' +
  stroke +
  '" stroke-width="' +
  sw +
  '"/>'
const scale = (x, art, y = x) => '<g transform="scale(' + x + ' ' + y + ')">' + art + '</g>'
const number = (x, y, size, value, fill = ink) =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" font-family="sans-serif" font-weight="900" font-size="' +
  size +
  '" text-anchor="middle" fill="' +
  fill +
  '">' +
  value +
  '</text>'
const shadow = (w, y = 134) => oval(0, y, w, 13, '#24314427')
const paint =
  palette('sky', ['#62cef0', '#1c93dd', '#153e7b']) + palette('ruby', ['#ff8749', '#d71b25', '#8d0e25'])
const arrow = shape('M-82-17H12V-47L84 0 12 47V17H-82Z', 'url(#ruby)', paper, 6)
const tints = ivory + paint + palette('alloy', silver)
const glass = 'url(#sky)',
  ruby = 'url(#ruby)',
  cream = 'url(#ivory)'
const keyRow =
  block(-215, -5, 430, 141, 10, ink) +
  repeat(14, (i) => block(-211 + 30.2 * i, 1, 29, 125, 3, cream, ink, 1)) +
  repeat(14, (i) =>
    [2, 6].includes(i % 7)
      ? ''
      : block(-191 + 30.2 * i, -1, 19, 84, 3, ink) + block(-189 + 30.2 * i, 0, 13, 71, 3, '#4b4d57'),
  )
for (const s of [1, -1]) {
  pic(
    'piano-' + (s > 0 ? 'right' : 'left'),
    shadow(195, 139) + keyRow + move(104 * s, -73, scale(s, arrow, 1)),
    tints,
  )
}
const windows = repeat(6, (i) => block(-81 + 24 * i, -13, 15, 14, 4, ink))
const plane =
  shape(
    'M-205-88L-173-88L-99-14Q-55-20 132-19C168-20 218-1 221 18Q218 39 78 39L-146 34L-203 17L-170-1Z',
    cream,
    ink,
    5,
  ) +
  shape('M-182 15H213Q190 40 97 40H-130Z', ruby, 'none') +
  shape('M-42-20L-120-120L-66-120L66-19 M-10 22L-126 121L-62 121L93 22Z', cream, ink, 4) +
  windows +
  shape('M145-14L173-10 195-1 149 0Z M-201-83L-173-83-149-58-190-58Z', ink, ink, 2)
pic('airplane', shadow(144) + rotate(-8, plane), tints)
const airship =
  shape('M-108 4L-198-108H-154L-66-47M-100-5L-211 71H-149L-62 25', ruby, ink, 5) +
  block(-78, 43, 139, 56, 14, cream, ink) +
  move(23, 84, scale(0.8, windows)) +
  shape('M-197-18C-113-129 158-157 204-32C230 46 54 135-197-18Z', cream, ink, 5) +
  shape('M-190-18Q69-52 207-23C187 69-40 69-190-18Z', ruby, 'none') +
  shape('M-184-19Q0-107 181-59M-173-9Q41-31 204-15', 'none', '#ffffffb0', 6) +
  shape('M-116-15Q-164-4-221-6L-193-24Z', '#ed3942', ink, 3)
pic('airship', shadow(144) + rotate(-8, airship), tints)

const iceStar =
  repeat(6, (i) =>
    rotate(60 * i, shape('M0 0V-129M-37-99L0-63 37-99M-26-124L0-100 26-124', 'none', '#107ac2', 14)),
  ) + ring(28, paper, sky, 10)
pic('winter', iceStar)
pic('summer', sun, sunDef)
pic(
  'flash',
  shape('M-12-138H104L19-24 100-32-86 146-17 28-104 40Z', 'url(#bolt)', '#8f4412', 7) +
    shape('M-55-101L-105-130M-85-60L-158-70M117 69L166 90M80 98L97 136', 'none', '#eb9215', 11),
  palette('bolt', ['#fff473', '#ffbc08', '#ff5407']),
)
pic(
  'sound',
  shape('M-181-60H-116L-25-130V129L-116 60H-181Z', glass, ink, 8) +
    block(-189, -53, 74, 107, 13, cream, ink, 5) +
    repeat(3, (i) =>
      shape(
        'M' +
          (11 + i * 43) +
          ' ' +
          (-40 - i * 41) +
          'q' +
          (51 + i * 43) +
          ' ' +
          (40 + i * 41) +
          ' 0 ' +
          (80 + i * 82),
        'none',
        ink,
        15,
      ),
    ),
  tints,
)
for (const dark of [false, true]) {
  const bean =
    oval(0, 0, 57, 48, 'url(#bean)', dark ? '#520f17' : '#8d511c', 3) +
    shape('M-21 15Q-4 6 18 13', 'none', dark ? '#f2c39d' : '#af6825', 9) +
    shape('M-39-13Q-21-33-9-32', 'none', '#ffffff7d', 8)
  const pile = [
    [-88, -73, -26],
    [22, -81, 17],
    [121, -56, -17],
    [-146, 7, 10],
    [-35, -6, 45],
    [76, 20, 25],
    [-86, 84, 22],
    [25, 91, -25],
    [145, 77, -37],
  ]
  pic(
    dark ? 'azuki' : 'soybeans',
    shadow(168, 137) +
      pile.map(([x, y, a]) => move(x, y, rotate(a, scale(1, bean, dark ? 0.78 : 1)))).join(''),
    '<radialGradient id="bean" cx=".32" cy=".21" r=".78"><stop stop-color="' +
      (dark ? '#da7661' : '#ffe8a9') +
      '"/><stop offset="1" stop-color="' +
      (dark ? '#6b0921' : '#cf8b30') +
      '"/></radialGradient>',
  )
}

// Use the same glass, fill height and viewpoint for both temperatures.
for (const low of [false, true]) {
  const temp = low ? '#0d80c6' : '#cf2322'
  const mercury =
    block(-21, -121, 42, 204, 21, cream, ink, 5) +
    oval(0, 97, 42, 42, cream, ink, 5) +
    oval(0, 96, 29, 29, temp) +
    block(-10, low ? 7 : -100, 20, low ? 87 : 195, 9, temp) +
    repeat(5, (i) => shape('M24 ' + (-86 + i * 30) + 'h' + (i % 2 ? 10 : 20), 'none', ink, 5))
  pic(
    low ? 'down' : 'up',
    move(-61, -7, mercury) + move(74, 1, rotate(low ? 90 : -90, scale(1.35, arrow))),
    tints,
  )
  const tumbler =
    shape('M-105-121H104L80 129Q0 148-80 129Z', '#a7e4ff52', '#487c9a', 5) +
    shape('M-92-75H92L71 116Q0 135-71 116Z', glass, 'none') +
    oval(0, -76, 93, 12, '#a2e6ff', '#217a9c', 3) +
    shape('M-80-105L-61 96M77-90L61 48', 'none', '#fff9', 10) +
    oval(0, -120, 104, 13, '#dfffff', '#487c9a', 5)
  const fizz = repeat(14, (i) =>
    oval(54 * Math.sin(49 * i), -49 + i * 11, 5 + (i % 4), 5 + (i % 4), '#e8fdff85', '#daf7ff', 2),
  )
  pic(
    low ? 'cold-soda' : 'mild-soda',
    shadow(133) + move(-57, 0, tumbler + fizz) + move(118, -7, mercury),
    tints,
  )
  pic(
    (low ? 'zero' : 'four') + '-degrees',
    shadow(98) + tumbler + number(0, 52, 93, low ? '0°' : '4°', '#fff'),
    tints,
  )
}

const cover = block(-194, -108, 388, 235, 8, '#c73226', '#7f1817', 5)
const pageHalf =
  shape('M0-95Q-60-133-183-108V105Q-55 83 0 117Z', cream, ink, 4) +
  repeat(6, (i) => shape('M-157 ' + (-78 + i * 27) + 'q70-10 128 5', 'none', '#7d8991', 4))
const spread = cover + pageHalf + scale(-1, pageHalf, 1)
pic('book-open', shadow(172) + spread, tints)
pic('book-one', shadow(88) + move(91, 2, pageHalf), tints)
for (const inner of [true, false]) {
  pic(
    inner ? 'spine' : 'edge',
    shadow(176) + spread + move(inner ? 0 : 179, -20, rotate(90, scale(1.2, arrow))),
    tints,
  )
}
const folds = shape('M-182-113L-65-138 64-100 182-124V108L64 132-65 103-182 125Z', '#fbebc6', '#784227', 6)
const river = shape('M-181 1L-118-12-51 38 42 45 95-20 181-54', 'none', '#2288ad', 32)
const path = shape('M-139 73C-99-36 19 8 29-67S172 12 106 63', 'none', '#8c5321', 8).replace(
  'stroke-width',
  'stroke-dasharray="12 16" stroke-width',
)
for (const front of [true, false]) {
  const route =
    river +
    path +
    move(108, 60, shape('M-18-18 18 18M-18 18 18-18', 'none', rust, 13)) +
    move(-135, 74, ring(16, '#ecad23', ink, 4))
  pic(
    front ? 'map-front' : 'map-back',
    shadow(152) +
      folds +
      (front ? route : '') +
      shape('M-65-132L64-96V128L-65 100Z', '#59331221', 'none') +
      shape('M-65-130V100M64-95V123', 'none', '#815c45', 4),
  )
}
const pin =
  shape('M-36 124Q-61 67-44 19Q-10-49-26-90C-47-156 47-156 26-90Q10-49 44 19Q61 67 36 124Z', cream, ink, 5) +
  shape('M-21-54H21M-25-34H25', 'none', rust, 12)
for (const strike of [true, false]) {
  const mark = shape('M-52 58L52-58' + (strike ? 'M-52-58L52 58' : ''), 'none', ink, 26)
  pic(
    strike ? 'strike' : 'spare',
    shadow(167) +
      move(-115, 6, rotate(14, pin)) +
      move(67, 1, block(-90, -91, 180, 182, 8, cream, ink, 7) + mark),
    tints,
  )
}

const wheel =
  ring(74, '#d58528', '#66310d', 4) +
  repeat(12, (i) => rotate(i * 30, shape('M-15-69L-10-94H10L15-69', '#e8a84b', '#754322', 3))) +
  ring(70, 'url(#cog)', '#eac366', 4) +
  ring(41, ink, '#84431d', 6) +
  ring(14, paper, '#e4b46c', 6)
const turn =
  shape('M-98-48A110 110 0 0 1 77-79', 'none', '#ba191f', 16) + shape('M50-75L98-41 92-99Z', rust, rust, 4)
for (const opposite of [true, false]) {
  pic(
    opposite ? 'opposite' : 'together',
    move(-85, 25, rotate(15, wheel)) +
      move(85, 25, wheel) +
      move(-85, -2, scale(0.95, turn)) +
      move(85, -2, scale(opposite ? -0.95 : 0.95, turn, 0.95)),
    palette('cog', brass),
  )
}
const squares = block(-56, -56, 112, 112, 5, glass, ink, 6) + shape('M-45-38V-44H45', 'none', '#aaffff', 5)
for (const count of [4, 2]) {
  pic(
    count === 4 ? 'squares-four' : 'squares-two',
    repeat(count, (i) => move(i % 2 ? 60 : -60, count === 2 ? 0 : i > 1 ? 60 : -60, squares)),
    paint,
  )
}
for (const n of [2, 3]) {
  const pegs = repeat(n, (i) =>
    move(
      0,
      -91 + (i * 135) / (n - 1),
      shape('M-112 0H112', 'none', ink, 15) +
        block(-128, -22, 32, 44, 9, metal, ink, 4) +
        block(96, -22, 32, 44, 9, metal, ink, 4),
    ),
  )
  const head =
    shape('M-83-118Q0-157 83-118L69 81 54 94V149H-54V94L-69 81Z', '#6c3625', '#492418', 6) +
    shape('M-66-104Q0-134 66-104L58 62 42 81H-42L-58 62Z', '#ac6333', '#eaa56e', 4)
  const strings = repeat(n, (i) =>
    [-1, 1]
      .map((s) => {
        const x = s * (9 + 16 * (n - i - 1)),
          y = -91 + (i * 135) / (n - 1)
        return move(x, y, ring(13, metal, ink, 3)) + shape('M' + x + ' ' + y + 'V148', 'none', '#fff5c3', 5)
      })
      .join(''),
  )
  pic(
    n === 2 ? 'guitar-four' : 'guitar-six',
    pegs + head + block(-63, 89, 126, 13, 2, paper) + strings,
    tints,
  )
}
for (const two of [false, true]) {
  const score = (x, num, red) =>
    move(
      x,
      0,
      block(-89, -104, 178, 208, 11, red ? ruby : glass, ink, 6) +
        number(0, 48, 128, num, paper) +
        shape('M-80 0H80', 'none', '#22263887', 3) +
        [-54, 54].map((dx) => block(dx - 9, -123, 18, 44, 9, metal, ink, 3)).join(''),
    )
  pic(
    two ? 'lead-two' : 'lead-one',
    shadow(201, 121) +
      block(-210, -99, 420, 222, 11, ink) +
      score(-95, two ? 12 : 11, true) +
      score(95, 10, false),
    tints,
  )
}
const calendar = (top, date) =>
  shadow(115, 135) +
  block(-120, -116, 240, 247, 16, cream, ink, 7) +
  block(-118, -120, 236, 96, 10, ruby, ink, 4) +
  [-87, 87].map((x) => block(x - 7, -138, 14, 49, 7, metal, ink, 4)).join('') +
  number(0, -46, 66, top, paper) +
  number(0, 98, 133, date)
for (const [id, month, day] of [
  ['feb-28', 2, 28],
  ['feb-29', 2, 29],
  ['jan-3', 1, 3],
  ['dec-31', 12, 31],
]) {
  pic(id, calendar(month, day), tints)
}
for (const sunday of [false, true]) {
  const face =
    ring(101, cream, ink, 6) +
    repeat(12, (i) => rotate(30 * i, shape('M0-90v12', 'none', ink, 6))) +
    shape('M0-76V0L26-45', 'none', ink, 10) +
    ring(8, rust, ink, 1)
  pic(
    sunday ? 'sunday' : 'monday',
    move(-71, -15, scale(0.83, calendar('PM', '1'))) +
      move(81, 28, face) +
      block(1, -110, 144, 49, 10, sunday ? ruby : glass, ink, 3) +
      number(73, -74, 36, sunday ? 'SUN' : 'MON', paper),
    tints,
  )
}
for (const goldCup of [false, true]) {
  const cup = shape('M-87-100Q-215-139-161-52Q-126 0-63 4M87-100Q215-139 161-52Q126 0 63 4', 'none', ink, 26)
  const body = shape('M-105-127H105Q111-7 19 39V81L73 94H-73L-19 81V39Q-111-7-105-127Z', metal, ink, 5)
  pic(
    goldCup ? 'gold' : 'silver',
    shadow(102) +
      cup +
      cup.replace(ink, metal).replace('26"', '17"') +
      body +
      block(-114, -138, 228, 20, 7, metal, ink, 4) +
      block(-84, 90, 168, 40, 5, '#643227', ink, 4) +
      number(0, -14, 109, goldCup ? 1 : 2),
    palette('alloy', goldCup ? brass : silver),
  )
}
for (const juice of [false, true]) {
  const color = juice ? '#e87b09' : '#166fbe'
  const carton =
    shape('M-110-65L-62-114H106V98L57 141H-110Z', cream, ink, 6) +
    shape('M57 141V-65L106-114V98Z', '#8598a5', ink, 4) +
    shape('M-110-65H57L106-114H-62Z', paper, ink, 5) +
    block(-62, -139, 168, 25, 2, paper, ink, 5) +
    block(-107, -35, 161, 149, 0, color) +
    move(
      -27,
      36,
      juice
        ? ring(50, '#f6ad16', paper, 4) +
            repeat(8, (i) => rotate(45 * i, shape('M0-3V-48', 'none', paper, 4)))
        : shape('M0-54C-9-26-40-3-40 16A40 40 0 1 0 40 16Q39-1 0-54Z', paper, paper, 1),
    )
  pic(juice ? 'juice' : 'milk', shadow(114) + carton, tints)
}
for (const shut of [true, false]) {
  const scales = repeat(7, (i) =>
    repeat(i % 2 ? 2 : 3, (j) => {
      const x = j - (i % 2 ? 0.5 : 1),
        width = Math.sin(0.4 + i * 0.44),
        s = (shut ? 0.77 : 1.05) * (0.61 + width * 0.5)
      return move(
        Math.round(x * 74 * s),
        110 - i * 37,
        rotate(
          x * (shut ? 12 : 51),
          scale(
            s,
            shape('M-34-26Q0-52 34-26L30 6 0 36-30 6Z', 'url(#wood)', '#642d11', 5) +
              shape('M-19-15Q0-26 19-15', 'none', '#ffeab4', 6),
          ),
        ),
      )
    }),
  )
  pic(
    shut ? 'cone-shut' : 'cone-open',
    shadow(92, 145) + oval(0, 0, shut ? 58 : 75, 129, '#643515') + scales,
    palette('wood', ['#ffdc87', '#b46125', '#69341d']),
  )
}

const foot = block(-105, 100, 210, 34, 8, cream, ink, 7) + block(-92, 79, 184, 25, 6, cream, ink, 6)
const horse =
  shape(
    'M-82 82Q-96-46-18-91L-13-138 14-116 47-133 41-85 111-1Q115 24 83 35L19 4Q18 53 80 81Z',
    cream,
    ink,
    7,
  ) +
  shape('M-66 46Q-72-34-28-68M-47 52Q-59-17-26-49M34-10L21 1M90-4L83-11', 'none', ink, 6) +
  oval(28, -54, 8, 8, ink)
const tower =
  shape('M-80 85L-57-44-91-72V-128H-54V-97H-19V-128H19V-97H54V-128H91V-72L57-44 80 85Z', cream, ink, 7) +
  shape('M-54-44H54M-37-21V46', 'none', ink, 6)
for (const knight of [true, false])
  pic(knight ? 'knight' : 'rook', shadow(117) + (knight ? horse : tower) + foot, tints)

const drop =
  shape('M-142 44C-140-148 140-148 142 44Q141 94 0 94T-142 44Z', 'url(#water)', '#185792', 6) +
  shape('M-96-4Q-81-43-42-50', 'none', '#f7fcff', 17) +
  shape('M-92 62Q-14 80 71 63', 'none', '#87dfff', 10)
const waves = repeat(3, (i) => shape('M' + (-167 + i * 167) + '-77v-52', 'none', '#439dc7', 6))
for (const down of [true, false])
  pic(
    down ? 'drop-base' : 'drop-top',
    waves + move(0, 19, scale(1, drop, down ? 1 : -1)),
    '<radialGradient id="water" cx=".34" cy=".28" r=".72"><stop stop-color="#c5ffff"/><stop offset=".61" stop-color="#37bdf3"/><stop offset="1" stop-color="#055692"/></radialGradient>',
  )

const globe =
  ring(72, glass, ink, 3) +
  shape(
    'M-69-9L-52-43-28-57-5-40-23-5-9 19-17 51-36 30-42 1Z M15-51L44-38 68-12 35 2 14 20-3 0 10-18Z',
    '#a8cd42',
    '#dbec8d',
    3,
  )
const moon = ring(43, cream, ink, 3) + oval(13, -12, 15, 15, '#a3b0bc') + oval(-16, 9, 11, 11, '#c7ceda')
for (const away of [true, false]) {
  const motion = scale(away ? 1 : -1, arrow, 1)
  pic(away ? 'drift-out' : 'drift-in', move(-153, 0, globe) + move(175, 0, moon) + move(25, 0, motion), tints)
}
for (const left of [true, false]) {
  const seats = repeat(5, (i) =>
    repeat(10, (j) =>
      block(-196 + j * 40, -36 + 35 * i, 33, 26, 4, i % 2 ? '#ac2921' : '#de4434', '#621421', 2),
    ),
  )
  const stage =
    block(-214, -127, 428, 260, 8, ink) +
    seats +
    block(-208, -125, 416, 78, 0, '#e7ad68', ink, 3) +
    repeat(25, (i) => block(-208 + i * 16.7, -126, 17, 25, 0, ['#20332a', '#d26923', '#2b5948'][i % 3])) +
    block(left ? -156 : 116, -54, 40, 183, 2, '#e7ad68', '#fff098', 4)
  pic(left ? 'stage-left' : 'stage-right', shadow(210) + stage, tints)
}
const scaleBase =
  block(-162, -123, 324, 258, 30, cream, ink, 7) +
  block(-143, -105, 286, 221, 20, '#fffefa', '#9babb5', 3) +
  shape('M-116-25Q0-159 116-25L56 39Q0-25-56 39Z', ink, ink, 4) +
  repeat(9, (i) =>
    move(0, 80, rotate(i * 10 - 40, shape('M0-150v' + (i % 2 ? 12 : 24), 'none', '#fff', 6))),
  ) +
  block(-121, 61, 242, 37, 13, '#97bfcd')
for (const gain of [true, false]) {
  pic(
    gain ? 'heavier' : 'lighter',
    shadow(139) +
      scaleBase +
      move(0, 80, rotate(gain ? 26 : -26, shape('M-8-41L0-147 8-41Z', rust, '#ff6240', 4))) +
      move(0, 79, scale(gain ? 0.55 : -0.55, arrow, 0.55)),
    tints,
  )
}

const stitches = shape(
  'M-90-91C-25-39-15 54-35 123 M84-97Q16-31 50 117 M-125 0H125 M0-125V125',
  'none',
  ink,
  8,
)
pic(
  'basketball',
  shadow(122) + rotate(-24, ring(126, '#f17a1c', ink, 6) + stitches + ring(126, 'url(#shade)', ink, 3)),
  planetShade,
)
const seam =
  shape('M0 0Q-24-73 0-126A126 126 0 0 1 109 63Q62 10 0 0Z', cream, ink, 4) +
  shape('M35-120Q22-50 47 15M95-77Q68-27 90 41', 'none', ink, 4)
pic(
  'volleyball',
  shadow(122) + rotate(24, repeat(3, (i) => rotate(120 * i, seam)) + ring(126, 'url(#shade)', ink, 5)),
  ivory + planetShade,
)

const straps = shape(
  'M-83 72C-201 104-151-136-72-100M83 72C201 104 151-136 72-100M-39-109Q0-177 39-109',
  'none',
  ink,
  20,
)
pic(
  'satchel',
  shadow(117) +
    straps +
    block(-110, -112, 220, 244, 28, ruby, ink, 6) +
    block(-110, -112, 220, 194, 25, ruby, ink, 6) +
    shape('M-91-78V44Q-91 63-75 63H75Q91 63 91 44V-78', 'none', '#ffdfb1', 3).replace(
      'stroke-width',
      'stroke-dasharray="8 8" stroke-width',
    ) +
    [-68, 68].map((x) => oval(x, 34, 11, 11, metal, ink)).join('') +
    block(-18, 63, 36, 56, 4, metal, ink, 5) +
    block(-6, 80, 12, 20, 2, ink),
  tints,
)
pic(
  'rucksack',
  shadow(117) +
    straps +
    block(-134, 13, 268, 104, 19, glass, ink, 5) +
    shape('M-111 86V-9Q-111-116 0-116T111-9V86Q111 131 80 131H-80Q-111 131-111 86Z', glass, ink, 6) +
    shape('M-95-4Q-95-98 0-98T95-4', 'none', ink, 5) +
    block(84, -11, 15, 32, 3, metal, ink, 3) +
    block(-83, 25, 166, 87, 13, glass, ink, 5) +
    block(-71, 41, 142, 8, 3, ink) +
    block(-58, 46, 14, 27, 3, metal, ink, 2) +
    move(0, -37, rotate(45, block(-18, -18, 36, 36, 4, '#dea758', ink, 2))),
  tints,
)
