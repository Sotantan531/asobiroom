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
  writeFileSync(new URL('../treasure-rail/answers/' + name + '.svg', import.meta.url), svg.replace(/^ +$/gm, ''))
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
