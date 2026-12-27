import { icon } from '../ui/art';
import { flight, target, weather, hz } from './flight.mjs';
type Run = ReturnType<typeof flight>;

// InputHub owns keyboard, controllers and pointer capture for every button.
// The split flight consumes the same two rows as the local party games.
export function controls(run: Run) {
  const pair = run.route.mode === 'pair';
  const hit = (key: string, row: number, text: string, label = text) =>
    '<button type="button" tabindex="-1" aria-label="' +
    label +
    '" data-row="' +
    row +
    '" data-hit="' +
    key +
    '">' +
    text +
    '</button>';
  return (
    '<div class="post-pad ' +
    (pair ? 'split' : 'solo') +
    '"><div>' +
    (pair ? '<span>1P　左右</span>' : '') +
    (run.route.easy || pair
      ? hit('left', 0, '', '左') + hit('right', 0, '', '右')
      : '<div class="post-stick" role="group" aria-label="方向" data-hit="stick" data-row="0"><i></i></div>') +
    (pair ? hit('a', 0, '加速') : '') +
    '</div><div>' +
    (pair ? '<span>2P　高度</span>' : hit('a', 0, '加速')) +
    hit('b', pair ? 1 : 0, '減速') +
    (pair ? hit('up', 1, '', '上昇') + hit('down', 1, '', '下降') : '') +
    '</div></div>'
  );
}

export function instruments(run: Run) {
  return (
    '<div class="post-hud">' +
    '<div class="post-strip"><b><span data-dial="hits">0</span> / ' +
    run.route.gates.length +
    ' 通</b><span data-dial="pts">0 pt</span><span data-dial="rest">目標 ' +
    run.route.needed +
    ' 通</span><label>加速<span><i data-dial="lift"></i></span></label>' +
    '<button type="button" data-cmd="delivery:hold" aria-label="一時停止">' +
    icon('pause') +
    '</button></div>' +
    '<div class="post-scope"><svg viewBox="-55 -39 110 78" role="img" aria-label="機体と次の輪の位置">' +
    '<path d="M-55 0h110M0-39v78" stroke="#fff7" stroke-width=".65" stroke-dasharray="4 3"/>' +
    '<rect x="-41" y="-28.3" width="82" height="56.6" rx="6" stroke="#ffffff50" fill="none"/>' +
    '<g data-dial="target" fill="none" stroke-width="2.8" stroke="#ffdf4c"><circle r="' +
    run.route.gates[0].radius * 10 +
    '"/><circle r="' +
    run.route.gates[0].radius * 4.6 +
    '" stroke-width="1"/></g>' +
    '<path data-dial="p" d="M0-6L2-2L8 1L8 3L2 2L1 6H-1L-2 2L-8 3L-8 1L-2-2Z" stroke="#051d43" fill="#fff"/>' +
    '</svg><span data-dial="eta">次の輪</span></div>' +
    '<div class="post-wind">風 <strong data-dial="wind">→</strong></div>' +
    '<div class="post-moment" data-dial="call" aria-live="polite"></div></div>'
  );
}

export class HUD {
  private shown = -1;
  private panel = new Map<string, HTMLElement>();
  constructor(el: HTMLElement) {
    for (const item of el.querySelectorAll<HTMLElement>('[data-dial]'))
      this.panel.set(item.dataset.dial!, item);
  }
  private write(key: string, message: string) {
    const node = this.panel.get(key)!;
    if (node.textContent !== message) node.textContent = message;
  }
  update(run: Run) {
    const aim = target(run),
      wind = weather(run.route, run.at);
    const last = run.last;
    this.write(
      'call',
      last && run.tick - last.tick < hz * 1.05
        ? last.value === 'miss'
          ? '惜しい！'
          : (last.value === 'seal' ? '真ん中！' : 'お届け！') +
            ' ＋' +
            last.add +
            (run.chain > 1 ? '　' + run.chain + ' 連続' : '')
        : run.tick < 95
          ? '輪の中に手紙を届けよう'
          : '',
    );
    this.write('hits', String(run.hits));
    if (this.shown !== run.points) {
      this.shown = run.points;
      this.write('pts', run.points.toLocaleString('ja-JP') + ' pt');
    }
    const paired = run.route.mode === 'pair';
    this.write(
      'rest',
      run.hits < run.route.needed
        ? '目標 ' + run.route.needed + ' 通'
        : !run.pilot
          ? '左右を操作'
          : paired && !run.navigator
            ? '上下を操作'
            : '目標達成',
    );
    this.panel.get('lift')!.style.transform = 'scaleX(' + run.lift.toFixed(3) + ')';
    const t = this.panel.get('target')!;
    t.style.visibility = aim ? 'visible' : 'hidden';
    if (aim) {
      const range = Math.hypot(aim.x - run.x, aim.y - run.y);
      const accuracy = range / aim.radius;
      t.setAttribute(
        'transform',
        'translate(' + (aim.x * 10).toFixed(2) + ' ' + (-aim.y * 10).toFixed(2) + ')',
      );
      t.setAttribute('stroke', accuracy <= 0.46 ? '#fce626' : accuracy <= 1 ? '#78ffb5' : '#ffab85');
    }
    this.write('eta', aim ? 'あと ' + Math.ceil(aim.distance) + ' m' : '帰港中');
    const power = Math.hypot(wind.x, wind.y);
    const angle = Math.atan2(-wind.y, wind.x);
    this.write(
      'wind',
      power < 0.13
        ? '–'
        : ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'][(Math.round((angle * 4) / Math.PI) + 8) % 8],
    );
    this.panel.get('wind')!.style.color = power > 0.78 ? '#ffdf4c' : 'white';
    this.panel
      .get('p')!
      .setAttribute('transform', 'translate(' + (run.x * 10).toFixed(2) + ' ' + (-run.y * 10).toFixed(2) + ')');
  }
}
