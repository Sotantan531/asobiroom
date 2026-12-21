// Six real, conditional distributions. Selecting a lamp is read-only.
import { labels, colors, weights, feverWeights } from './catalog.js';
import { chances, boostDetails, boostName, labelFor } from './boosts.js';
import { growthTable } from './routes.js';
import { iconElement, symbols } from './paint.js';
const pct = (n) => (n / 10).toFixed(1) + '%';

export function powerPanel(body, make, info, table, showRows, focus, selectFilter) {
  if (!info.choices) return render(body, make, info, table, showRows, focus);
  const choices = info.choices;
  const panel = make('div', 'powerPreview');
  const controls = make('div', 'powerSwitch');
  const pick = selectFilter(
    choices.map((choice, i) => [String(i), choice.routeName]),
    '比べたい進路',
    '0',
  );
  // The native selector remains the only interactive field. Its visible
  // label can wrap even on devices that truncate selected options.
  const picker = make('div', 'powerPicker'),
    current = make('span');
  current.setAttribute('aria-hidden', 'true');
  picker.append(current, pick);
  const hint = make('small', 'powerExplain');
  hint.setAttribute('aria-live', 'polite');
  function arrow(delta, label) {
    const b = make('button');
    b.setAttribute('aria-label', label);
    b.append(iconElement(delta < 0 ? 'prior' : 'next'));
    b.onclick = () => {
      pick.selectedIndex = (pick.selectedIndex + delta + choices.length) % choices.length;
      pick.onchange();
    };
    return b;
  }
  controls.append(arrow(-1, 'ひとつ前の進路'), picker, arrow(1, '次の進路'));
  body.append(controls, hint, panel);
  pick.onchange = () => {
    const view = choices[pick.selectedIndex];
    const split = view.routeName.indexOf('（');
    if (split < 0) current.textContent = view.routeName;
    else
      current.replaceChildren(
        make('span', '', view.routeName.slice(0, split)),
        make('span', '', view.routeName.slice(split)),
      );
    const focus = view.lanes.find((l) => l.path && l.left) || view.lanes.find((l) => l.path);
    hint.textContent = pick.selectedIndex + 1 + ' / ' + choices.length + '　ここでは進路は確定しません';
    panel.replaceChildren();
    render(
      panel,
      make,
      { ...view, routeName: null },
      (hot, i) => growthTable(hot, view.lanes[i].path, view.lanes[i].left > 0),
      showRows,
      focus?.id,
    );
  };
  pick.onchange();
}

function render(body, make, { lanes, routeName, at }, table, showRows, focus) {
  const root = make('div', 'powerSheet'),
    intro = make('div', 'powerHead'),
    grid = make('div', 'powerChoices'),
    base = make('button', 'powerBase', '強化なし'),
    result = make('section', 'powerResult');
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', '確率を見る能力');
  result.setAttribute('aria-live', 'polite');
  result.setAttribute('aria-atomic', 'true');
  base.onclick = () => select(-1);
  intro.append(make('h3', '', at + 'の強化'), base);
  const buttons = lanes.map((lane) => {
    const id = lane.id;
    const key = make('button', 'powerKey'),
      name = make('b', '', labels[id]);
    key.dataset.level = lane.level;
    key.dataset.skill = id;
    key.style.setProperty('--trait', colors[id]);
    key.setAttribute('aria-label', labelFor(lane));
    name.prepend(iconElement(symbols[id]));
    if (lane.level) name.append(make('i', lane.left ? 'awarded' : ''));
    key.append(name, make('span', '', boostName(lane)));
    key.onclick = () => select(id);
    return key;
  });
  grid.append(...buttons);
  root.append(intro, grid, result);
  body.append(root);
  function line(name, dist, normal) {
    const chancesNow = chances(dist),
      prior = chances(normal).all;
    const row = make('div', 'powerRate'),
      track = make('div', 'powerTrack'),
      high = make('i', ''),
      gold = make('i', ''),
      sum = make('b', '', pct(chancesNow.all));
    gold.style.width = pct(chancesNow.gold);
    high.style.width = pct(chancesNow.high);
    track.append(gold, high);
    track.setAttribute('aria-hidden', 'true');
    const before = make('em');
    before.style.left = pct(prior);
    track.append(before);
    if (prior !== chancesNow.all) {
      sum.prepend(make('small', '', pct(prior) + ' → '));
    }
    row.append(make('span', '', name), track, sum);
    return row;
  }
  function select(id) {
    const isBase = id < 0;
    base.setAttribute('aria-pressed', String(isBase));
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(id === i)));
    const lane = lanes[id];
    const summary = make('div', 'powerSummary');
    summary.append(
      make('strong', '', isBase ? '基本の確率' : labels[id]),
      make('b', '', lane?.level ? lane.level + '段階強化' : '強化なし'),
    );
    const normal = isBase ? weights : table(false, id),
      hot = isBase ? feverWeights : table(true, id);
    const details = lane ? boostDetails(lane, routeName) : [];
    const title = make('div', 'powerGoal', '+10 以上を引く確率');
    result.replaceChildren(
      summary,
      title,
      line('通常', normal, weights),
      line('FEVER', hot, feverWeights),
      ...details.map(({ source, turns }) => {
        const detail = make('div', 'powerSource');
        detail.append(make('span', '', source));
        if (turns) detail.append(make('b', '', '残り' + turns + '回'));
        return detail;
      }),
    );
    showRows(normal, hot);
  }
  const top = Math.max(...lanes.map((l) => l.level));
  select(Number.isInteger(focus) && lanes[focus] ? focus : lanes.find((l) => l.level === top).id);
}
