import { el, esc } from './common.ts'
import { boardEvent, joinPreview, rankStatus, retryScore, soloBest, standings } from './rankings.ts'

const action = (id: string, label: string) => `<button id="${id}" class="rankAction">${label}</button>`

// A detached view belongs to a previous dialog. Its requests can finish, but
// must never redraw over a more recent result or interrupt another game.
export function renderRanks() {
  const host = el('rankView')
  if (!host || !el<HTMLDialogElement>('dialog').open) return
  const full = host.dataset.full === 'true'
  const content = document.createElement('section')
  content.className = 'rankContent'
  host.replaceChildren(content)
  const status = () => {
    const state = rankStatus()
    let text = state.join && full ? '参加は「設定」から選べます。' : esc(state.text)
    if (state.retry) text += action('retryScore', '再送する')
    if (state.join && !full) text += action('joinRanking', '今回から参加')
    return text
  }
  const render = (place: string, best: string, body: string) => {
    if (!content.isConnected) return
    content.innerHTML =
      `<div class="rankSummary">
        <div><small>ソロ自己ベスト</small><b>${best}</b></div>
        <div><small>${__YACHT_PUBLIC__ ? 'あなたの順位' : 'DEV ランキング'}</small><b>${place}</b></div>
      </div>
      <div id="rankStatus" role="status">${status()}</div>` + body
    const bind = (id: string, task?: () => void) => {
      const b = content.querySelector<HTMLButtonElement>('#' + id)
      if (b)
        b.onclick = () => {
          task?.()
          renderRanks()
        }
    }
    bind('retryScore', retryScore)
    bind('joinRanking', joinPreview)
    bind('rankRetry')
  }

  const local = soloBest()
  const label = local ? local + '点' : '—'
  render('…', label, full ? '<div id="rankRows" role="status">読み込み中…</div>' : '')
  void standings()
    .then(({ rows, mine, place, confirmed }) => {
      const personal = mine >= 0 ? rows[mine].score : 0
      const best = Math.max(local, personal)
      const position = __YACHT_PUBLIC__
        ? mine >= 0
          ? place(mine) + '位'
          : rows.length >= 20 && confirmed
            ? '上位20人圏外'
            : '—'
        : rows.length
          ? '首位 ' + rows[0].score + '点'
          : '—'
      const list = rows
        .map(
          (r, i) =>
            `<li data-place="${place(i)}"${i === mine ? ' class="mine"' : ''}>
        <span class="rankNumber">${place(i)}位</span><bdi>${esc(r.name)}</bdi><b>${r.score}点</b>
      </li>`,
        )
        .join('')
      const table = rows.length
        ? `<ol id="rankRows" aria-label="上位20人">${list}</ol>`
        : '<p id="rankRows">まだ記録はありません。最初の記録を目指しましょう。</p>'
      render(position, best ? best + '点' : '—', full ? table : '')
    })
    .catch(() => {
      render(
        '—',
        label,
        '<div id="rankRows" role="status">順位を取得できませんでした。' +
          action('rankRetry', '再読み込み') +
          '</div>',
      )
    })
}

window.addEventListener(boardEvent, renderRanks)
