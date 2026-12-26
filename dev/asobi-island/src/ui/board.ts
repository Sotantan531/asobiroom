import { current, seatName, type Match } from '../game/state';
import { standingsHUD, action, areaLabel, pointer, tag } from './widgets';
import { icon } from './art';
import type { Board } from '../view/board';
import { bonusTime, tumbleLength } from '../view/diceView';

export function boardLayer(s: Match, mine: boolean) {
  const st = s.stage,
    p = current(s);
  const turn = st.type === 'turn',
    roll = st.type === 'dice',
    travel = st.type === 'travel';
  let out = standingsHUD(s);
  if (turn || roll || travel) out += pointer(s.active);
  if (turn || roll || travel || st.type === 'notice') out += areaLabel(p.pos, s.round);
  if (turn) {
    if (mine) {
      const bag = action('bag', 'アイテム', 'bag', 'aqua backpack');
      out +=
        '<div class="boardActions">' +
        (p.bag.length ? bag.replace('button ', 'button data-count="' + p.bag.length + '" ') : bag) +
        action('roll', 'サイコロをふる', 'die', 'roll shine') +
        '</div>';
    } else {
      out +=
        '<div class="autoTurn plaque">' +
        tag(s.active) +
        ' ' +
        seatName(s) +
        'の番' +
        (p.human ? '' : '<small>CPU</small>') +
        '</div>';
    }
    if (s.reroll || s.mods.item !== undefined || s.mods.boost)
      out +=
        '<strong class="extraNote ink">' +
        (s.reroll
          ? 'もう一度！'
          : s.mods.boost
            ? '出目 ＋' + s.mods.boost
            : s.mods.exact
              ? s.mods.exact + 'マス指定'
              : 'ダイス追加！') +
        '</strong>';
  }
  if (roll) {
    out +=
      '<div hidden class="resultRoll plaque">' + icon('die') + '<strong></strong><span>マス進む！</span></div>';
    if (st.toss.match)
      out += '<div hidden class="extraNote ink">ゾロ目！　追加ダイス ×' + st.toss.extra + '</div>';
  }
  if (travel) {
    const m = st.moves.find((m) => m.seat === s.active) ?? st.moves[0];
    if (m.via === 'step') out += '<div class="stepBadge plaque">あと <strong></strong> マス</div>';
  }
  return out;
}
export function boardLive(el: HTMLElement, board: Board, s: Match, elapsed: number) {
  const st = s.stage,
    { pointer, visible, n } = board.frame;
  const pin = el.querySelector<HTMLElement>('.pointer');
  if (pin) {
    pin.hidden = !visible;
    pin.style.left = pointer.x + '%';
    pin.style.top = pointer.y + '%';
  }
  if (st.type === 'dice') {
    const { extra, dice, total, boost } = st.toss;
    const c = el.querySelector<HTMLElement>('.resultRoll');
    const e = el.querySelector<HTMLElement>('.extraNote');
    if (!c) return;
    const part = !!extra && elapsed < bonusTime + tumbleLength;
    c.hidden = elapsed < tumbleLength;
    c.querySelector('strong')!.textContent = String(
      part ? dice.filter((d) => !d.extra).reduce((a, b) => a + b.value, boost || 0) : total,
    );
    if (e) e.hidden = c.hidden;
  }
  if (st.type === 'travel') {
    const text = el.querySelector<HTMLElement>('.stepBadge strong');
    if (text) text.textContent = String(Math.max(0, current(s).pos - n + s.remaining));
  }
}
