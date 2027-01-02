import { epithet, isPet } from './rules.js'
import { namesOf } from './prizes.js'

// The strings below contain only Japanese and ASCII characters. Count
// non-ASCII conservatively so even the longest custom order fits in X.
export function shareText(run, ending) {
  const [topping, rice, plate] = namesOf(run)
  const cameo = run.caught.boss || isPet(run.caught) || run.caught.person === 9
  const lines = [
    '回転寿司になって逃げた結果……',
    topping + 'で' + run.laps + '周生き残った！',
    'こだわりの一皿　' + rice + ' × ' + plate,
    'スコア ' + run.score.toLocaleString('ja-JP') + '点',
    '称号「' + epithet(run) + '」',
    '',
    'あなたは何周逃げ切れる？',
    '#俺は回転寿司 #Asobiroom',
  ]
  function optional(index, phrase) {
    const full = [...lines, phrase].join('\n')
    if (full.replace(/[^\x00-\x7f]/g, 'xx').length <= 280) lines.splice(index, 0, phrase)
  }
  if (run.bosses) optional(4, 'ボスを' + run.bosses + '回突破！')
  else if (run.perfects) optional(4, '超ギリギリ回避 ' + run.perfects + '回！')
  if (cameo) optional(1, ending)
  return lines.join('\n')
}
