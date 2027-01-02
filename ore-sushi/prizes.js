import { dishes, riceTypes, plateTypes } from './rules.js'

const groups = [dishes, riceTypes, plateTypes]
export const labels = ['ネタ', 'シャリ', '皿']
// A prize inherits one *existing* component's handling and ranking. The
// browser keeps the appearance here and never sends it to the verifier.
export const prizes = [
  { lap: 3, group: 1, id: 6, base: 0, tile: 2, name: '金箔シャリ' },
  { lap: 5, group: 2, id: 6, base: 0, tile: 4, name: '黄金の皿' },
  { lap: 10, group: 0, id: 6, base: 0, tile: 0, name: '炙りサーモン' },
  { lap: 15, group: 2, id: 7, base: 3, tile: 5, name: '虹色の皿' },
  { lap: 20, group: 1, id: 7, base: 2, tile: 3, name: '宇宙シャリ' },
  { lap: 30, group: 0, id: 7, base: 5, tile: 1, name: '幻の大トロ' },
  { lap: 50, group: 2, id: 8, base: 5, tile: 6, name: 'ダイヤモンドの皿', short: 'ダイヤの皿' },
]
export const prizeFor = (group, id) => prizes.find((p) => p.group === group && p.id === id)
export const baseParts = (parts) => parts.map((id, group) => prizeFor(group, id)?.base ?? id)
export const nameOf = (id, group) => prizeFor(group, id)?.name ?? groups[group][id][0]
export const namesOf = (run) => (run.costume || [run.fish, run.rice, run.plate]).map(nameOf)
export const recipeName = (run) => namesOf(run).join(' × ')
export const nextPrize = (laps) => prizes.find((p) => p.lap > laps)
export const available = (best, group) =>
  groups[group]
    .map((_, i) => i)
    .concat(prizes.filter((p) => p.group === group && p.lap <= best).map((p) => p.id))
export const allowed = (best, parts) =>
  parts.length === 3 && parts.every((id, group) => available(best, group).includes(id))
export function restoreOrder(best, settings) {
  const fields = ['fish', 'rice', 'plate']
  for (const [group, field] of fields.entries()) {
    if (!available(best, group).includes(settings[field])) settings[field] = 0
  }
}
export function collection(read, write) {
  const key = 'ore-sushi-v1-laps'
  function saved() {
    const n = read(key, 0)
    return Number.isSafeInteger(n) && n > 0 ? n : 0
  }
  // Before lap records, the device kept only scores and titles. Credit
  // only the rounds that can be established from an earned title.
  const titles = read('ore-sushi-v1-titles', [])
  let best = Math.max(
    saved(),
    titles.includes('回転寿司界の生きる伝説')
      ? 10
      : titles.includes('伝説の売れ残り')
        ? 6
        : titles.includes('売れ残りのプロ')
          ? 4
          : titles.includes('常連客の宿敵')
            ? 2
            : 0,
  )
  return {
    get best() {
      return best
    },
    refresh() {
      best = Math.max(best, saved())
    },
    complete(laps) {
      if (!Number.isSafeInteger(laps) || laps <= best) return
      const old = Math.max(best, saved())
      best = Math.max(old, laps)
      if (best <= old) return
      write(key, best)
      return prizes.find((p) => p.lap === best)
    },
  }
}
