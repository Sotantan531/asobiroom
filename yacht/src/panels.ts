import { el, esc, room, prefs, update, button, profile } from './common.ts'
import { roles, rule, summary } from './sheet.ts'
import { getStats, type Setup } from './storage.ts'
import { totals, type Game, winners } from './rules.ts'
import { boardTitle } from './rankings.ts'
import { renderRanks } from './rankView.ts'
declare const __REV__: string
const d = el<HTMLDialogElement>('dialog')
type Fn = () => void
let back: Fn | undefined,
  owned = false
export function close() {
  if (!d.open) return
  d.close()
  if (owned) room.resume()
  owned = false
  back = undefined
}
export function option(id: string, name: string, cls = 'option') {
  return `<button class="${cls}" id="${id}">${name}</button>`
}
export function panel(
  title: string,
  body: string,
  actions: Record<string, Fn> = {},
  onBack?: Fn,
  pause = true,
) {
  if (pause && !d.open && !room.clock.paused) owned = room.pause()
  back = onBack
  d.innerHTML = `<h2>${title}<button aria-label="閉じる" id="x">×</button></h2>${body}`
  if (!d.open) d.showModal()
  d.scrollTop = 0
  for (const id in actions) if (el(id)) el(id).onclick = actions[id]
  el('x').onclick = () => (back ? back() : close())
}
d.oncancel = (e) => {
  e.preventDefault()
  el('x').click()
}
export const guide = (i = -1) =>
  panel(
    i < 0 ? '遊び方' : '役の条件',
    i < 0
      ? `
<p>5個のサイコロで12役を埋め、合計点を競います。同点なら引き分け。上段の合計が63点以上で35点を一度だけ加算します。</p>
<p>① 「振る」をタップ。長押しやドラッグで強さを調整し、指を離すと投げます。約2秒押し続けると自動で投げます。<br>② 残したいサイコロをタップ。もう一度押すと解除。<br>③ 振り直しはあと2回。いつでも役を選べます。<br>④ 未使用の役を選び、得点を確定。0点で役を使うこともできます。</p>
<p>上段は各数字を3個ずつ集めるとちょうど63点。高い目の余裕を作るのがおすすめです。</p>
` + roles.map((_, j) => rule(j)).join('')
      : rule(i) + option('ok', '戻る', 'gold'),
    { ok: close },
  )
export function settings(quality: () => void) {
  const range = (id: string, label: string) =>
    `<label>${label}<input type="range" value="${room.levels[id]}" id="${id}"></label>`
  const check = (id: string, text: string, state: boolean) =>
    `<label>${text}<input type="checkbox" id="${id}" ${state ? 'checked' : ''}></label>`
  panel(
    '設定',
    `<label>画質<select id="quality">${['自動', '最高', '高', '標準', '軽量'].map((v, i) => `<option value="${['auto', 'ultra', 'high', 'standard', 'low'][i]}">${v}</option>`).join('')}</select></label>
 ${range('music', 'BGM')}${range('effects', '効果音')}${check('haptic', '振動（対応端末）', prefs.haptic)}
 ${check('reduced', '演出を短くする', prefs.reduced)}
 ${__YACHT_PUBLIC__ ? '<p>公開設定がオンのときは、ソロ開始時に試合情報を取得し、終了時に投球履歴を検証して自己ベストをプロフィール名で登録します。ホームのマイページで変更できます。</p>' : check('share', 'DEVランキングに参加', prefs.share) + '<p>参加すると、次のソロ開始時に端末別ID、終了時に名前・投球履歴・得点を認証付きDEVに送信します。</p><p>YACHT　DEV ' + __REV__ + '</p>'}` +
      option('done', '閉じる', 'gold'),
    { done: close },
  )
  el<HTMLSelectElement>('quality').value = prefs.quality
  el('quality').onchange = () => {
    prefs.quality = el<HTMLSelectElement>('quality').value as typeof prefs.quality
    quality()
    update()
  }
  for (const k of ['haptic', 'reduced', 'share'] as const) {
    if (!el(k)) continue
    el(k).onchange = () => {
      prefs[k] = el<HTMLInputElement>(k).checked
      update()
    }
  }
  for (const k of ['music', 'effects'])
    el(k).oninput = () => {
      room.setVolume('muted', false)
      room.setVolume(k, +el<HTMLInputElement>(k).value)
    }
}
export function setup(cpu: boolean, run: (s: Setup) => void) {
  panel(
    cpu ? 'CPUと対戦' : 'みんなで遊ぶ',
    `<label>参加人数<select id="count"><option>2</option><option>3</option><option>4</option></select></label>
 ${cpu ? '<label>強さ<select id="level"><option>かんたん</option><option selected>ふつう</option><option>むずかしい</option><option>達人</option></select></label>' : '<p>1台の端末を交代で使います。記録には1人目の成績が残ります。</p>'}
 <div id="people"></div>` + option('go', '対戦を始める', 'gold'),
    {
      go() {
        const names = Array.from(
          { length: +el<HTMLSelectElement>('count').value },
          (_, i) =>
            el<HTMLInputElement>('name' + i)?.value.trim() ||
            (cpu && i ? 'CPU ' + i : 'プレイヤー' + (i + 1)),
        )
        run({
          names,
          mode: cpu ? 'cpu' : 'local',
          level: el<HTMLSelectElement>('level')?.selectedIndex ?? 0,
        })
      },
    },
  )
  const show = () => {
    el('people').innerHTML = Array.from(
      { length: cpu ? 1 : +el<HTMLSelectElement>('count').value },
      (_, i) =>
        `<label>${i + 1}人目<input id="name${i}" maxlength="12" value="${esc(el<HTMLInputElement>('name' + i)?.value ?? (i ? 'プレイヤー' + (i + 1) : profile()))}"></label>`,
    ).join('')
  }
  el('count').onchange = show
  show()
}
export function ranks(back: Fn = close) {
  panel(
    boardTitle,
    `<p class="rankNote">「ひとりで遊ぶ」の合計点を競います。<br>自己ベストの上位20人を表示します。</p>
    <div id="rankView" data-full="true"></div>` + option('rankBack', '戻る', 'gold'),
    { rankBack: back },
    back,
  )
  renderRanks()
}
export function records() {
  const s = getStats()
  const row = (k: string, v: string | number) => `<div class="rule"><b>${k}<span>${v}</span></b></div>`
  panel(
    'プレイ記録',
    row('自己ベスト', s.best + '点') +
      row('平均点', (s.sum / (s.played || 1)).toFixed(1)) +
      row('プレイ回数', s.played) +
      row('対戦勝利数・勝率', s.wins + '勝　' + Math.round((100 * s.wins) / (s.matches || 1)) + '%') +
      row('ヨット成立', s.yachts + '回') +
      row('上段ボーナス獲得率', Math.round((100 * s.bonus) / (s.played || 1)) + '%') +
      option('ranking', boardTitle) +
      '<p>各役の最高得点</p>' +
      roles.map((r, i) => row(r, s.highest[i])).join(''),
    { ranking: () => ranks(records) },
  )
}
export function results(g: Game, best: boolean, replay: Fn, home: Fn, seat: number) {
  const top = winners(g),
    list = g.players
      .map((p, i) => ({ name: p.name, score: totals(p.card).total, i }))
      .sort((a, b) => b.score - a.score)
  const title =
    list.length === 1 ? list[0].score + ' 点' : top.length > 1 ? '引き分け' : esc(list[0].name) + ' の勝利'
  const again = () => results(g, best, replay, home, seat)
  panel(
    'リザルト',
    `<div class="win">${title}</div>${best ? '<p>◆ 自己ベスト更新！</p>' : ''}` +
      (list.length === 1
        ? '<div id="rankView"></div>' + option('resultRanks', boardTitle)
        : list
            .map(
              (m) =>
                `<div class="rule"><b>${1 + list.findIndex((l) => l.score === m.score)}位　${esc(m.name)}<span>${m.score}点</span></b></div>`,
            )
            .join('')) +
      (seat >= 0
        ? option('again', list.length === 1 ? 'もう一度遊ぶ' : '同じメンバーで再戦', 'gold')
        : '') +
      (seat >= 0
        ? '<p>上段 ' +
          totals(g.players[seat].card).upper +
          '点　ボーナス ' +
          totals(g.players[seat].card).bonus +
          '点　下段 ' +
          totals(g.players[seat].card).lower +
          '点<br>ヨット成立 ' +
          g.players[seat].yachts +
          (list.length === 1
            ? '回'
            : '回　首位との差 ' + (list[0].score - totals(g.players[seat].card).total) + '点') +
          '</p>'
        : '') +
      option('details', '得点表を確認') +
      option('shareResult', '結果をシェア') +
      option('toTitle', 'タイトルに戻る'),
    {
      again: replay,
      resultRanks: () => ranks(again),
      details: () => panel('最終得点表', summary(g), {}, again),
      toTitle: home,
      async shareResult() {
        const text = 'asobiroom ヨット　' + list.map((m) => m.name + ' ' + m.score + '点').join(' ／ ')
        try {
          if (navigator.share) await navigator.share({ text })
          else {
            await navigator.clipboard.writeText(text)
            button('shareResult').textContent = 'コピーしました'
          }
        } catch {
          button('shareResult').textContent = 'シェアをキャンセルしました'
        }
      },
    },
    home,
    false, // Game over. Keep the audio clock running for the victory cue.
  )
  if (list.length === 1) renderRanks()
}
