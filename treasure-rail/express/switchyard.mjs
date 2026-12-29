// Each part has two ports. The original path guarantees a solution. An
// independent shortest-turn search accepts other valid connections too.
import { roll, integer } from './seeds.mjs'

const maps = [
  [0,1,5,9,10,6,7],
  [12,13,9,5,6,10,11],
  [4,0,1,5,9,10,6,2,3],
  [0,4,8,9,5,6,10,11,15],
  [8,9,13,14,10,6,5,1,2,3],
  [4,0,1,2,6,5,9,10,14,15],
  [8,4,5,6,2,3,7,11,10,14,15],
  [0,1,5,4,8,9,10,6,7,11,15],
]
const hop = [-4,1,4,-1]
// Bits in clockwise order, starting with the north edge.
export const rotate = (tile) => ((tile << 1) | (tile >>> 3)) & 15
export const isLine = (tile) => tile === 5 || tile === 10
const port = (delta) => 1 << hop.indexOf(delta)
function neighbor(i, face) {
  if ((face === 1 && i % 4 === 3) || (face === 3 && i % 4 === 0)) return -1
  return i + hop[face]
}
export function minimum(board) {
  const { tiles, from, to } = board
  let price = Infinity, best = []
  const route = []
  function visit(at, input, cost, seen) {
    if (cost >= price || (seen & (1 << at))) return
    let t = tiles[at]
    const count = isLine(t) ? 2 : 4
    for (let turns = 0; turns < count; turns++, t = rotate(t)) {
      if (!(t & input) || cost + turns >= price) continue
      const output = t ^ input
      route.push({ at, turns })
      if (at === to && output === 2) {
        price = cost + turns
        best = route.slice()
      } else {
        const i = Math.log2(output), next = neighbor(at, i)
        if (next >= 0 && next < 16) visit(next, 1 << ((i + 2) % 4), cost + turns, seen | (1 << at))
      }
      route.pop()
    }
  }
  visit(from, 8, 0, 0)
  return { cost: price, path: best }
}
export function lit(board) {
  const { tiles, from, to } = board
  let square = from, input = 8
  const path = []
  while (square >= 0 && square < 16 && !path.includes(square) && (tiles[square] & input)) {
    path.push(square)
    const output = tiles[square] ^ input
    if (square === to && output === 2) return { path, linked: true }
    const face = Math.log2(output)
    square = neighbor(square, face)
    input = 1 << ((face + 2) % 4)
  }
  return { path, linked: false }
}
export function layout(seed, zone) {
  const random = roll(seed ^ Math.imul(0x1e3779b9, zone + 1))
  const flipY = random(2), flipX = random(2)
  const path = maps[random(maps.length)].map(i => i ^ (flipY ? 12 : 0) ^ (flipX ? 3 : 0))
  if (flipX) path.reverse()
  const from = path[0], to = path.at(-1)
  const template = Array.from({ length: 16 }, () => [3,5,6,9,10,12][random(6)])
  for (let p=0;p<path.length;p++) {
    const at = path[p]
    const entry = p ? path[p-1]-at : -1
    const leave = p+1<path.length ? path[p+1]-at : 1
    template[at] = port(entry) | port(leave)
  }
  // At most one clockwise notch per selected original part. No need for
  // a guess-and-check scramble or an unsolvable configuration.
  const tiles = template.slice()
  const slots = path.slice()
  const changes = Math.min(path.length, 4 + Math.floor(zone*.75) + random(2))
  for(let j=0;j<changes;j++) {
    const at = slots.splice(random(slots.length),1)[0]
    tiles[at] = rotate(rotate(rotate(tiles[at])))
  }
  const data = {from,to,tiles}
  // Only the accepted ports along a path cost turns. If decoys provide
  // an accidental shortcut with no turns, close the entrance by one notch.
  if(lit(data).linked)tiles[from] = rotate(rotate(rotate(tiles[from])))
  const cost = minimum(data).cost
  data.limit = cost + 3
  return data
}
function failed() { throw Error('Invalid rail repair') }
export function repair(seed, zone, moves) {
  if(!Array.isArray(moves) || moves.length>14)failed()
  const board = layout(seed,zone)
  const stack = []
  let undone = false
  for (const part of moves) {
    if(stack.length >= board.limit || lit(board).linked)failed()
    if (part === -1 && !undone && stack.length) {
      const i = stack.pop()
      board.tiles[i] = rotate(rotate(rotate(board.tiles[i])))
      undone = true
    } else {
      if(!integer(part,15))failed()
      board.tiles[part] = rotate(board.tiles[part])
      stack.push(part)
    }
  }
  const status=lit(board)
  const remaining=board.limit-stack.length
  return {...board,...status,remaining,canUndo:!!stack.length && !undone && remaining>0}
}
