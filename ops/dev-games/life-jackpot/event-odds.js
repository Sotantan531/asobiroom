// Show just the published information for this turn in the shared odds panel.
// Results use the same pre-draw chances. The odds are not updated from the
// brake position or from any of the stored, still-unrevealed outcomes.
import { labels } from './catalog.js';
import { chances } from './contest.js';
import { admission } from './admission.js';
import { boostChance } from './rules.js';

export function eventOdds(body, make, info, stats) {
  if (!info) return;
  const { config } = info;
  const card = make('section', 'eventOdds');
  const heading = make('h3');
  const detail = make('p', 'fine');
  card.append(heading);
  if (info.kind === 'contest') {
    const { base, target, bonus } = info;
    const { need, percent } = chances(base, target);
    const sum = config.ids
      .map((i, j) => labels[i] + ' ' + stats[i] + ' × ' + Math.round(config.mix[j] * 100) + '%')
      .join(' ＋ ');
    heading.textContent = config.title;
    const count = 20 - Math.min(20, Math.max(0, need - 1));
    const headline = make('div', 'chanceLine');
    headline.append(make('b', '', '突破率 ' + percent + '%'), make('span', '', count + ' / 20 通り'));
    const rolls = make('div', 'bonusFaces');
    for (let i = 1; i <= 20; i++) {
      const digit = make('span', i >= need ? 'pass' : '', '+' + i);
      if (bonus === i) digit.classList.add('drawn');
      digit.setAttribute(
        'aria-label',
        i + '点で' + (i >= need ? '突破' : '未達') + (bonus === i ? '。今回の出目' : ''),
      );
      rolls.append(digit);
    }
    const equation = make('div', 'chanceSum');
    equation.append(make('div', '', sum), make('b', '', '基礎 ' + base + '点　／　突破 ' + target + '点'));
    detail.textContent = '基礎点は合計を四捨五入。出目は各5%で、突破できる出目は金色です。';
    card.append(headline, equation, rolls);
    if (bonus != null)
      card.append(make('b', '', '今回　' + base + ' ＋ ' + bonus + ' ＝ ' + (base + bonus) + '点'));
  } else {
    heading.textContent = config.name + 'の合格率';
    const entries = admission(config, stats, info.rounds);
    config.schools.forEach(([name, line], i) => {
      const row = make('div', 'schoolRating');
      const current = i === info.level;
      row.classList.toggle('selected', current);
      row.append(make('span', '', name), make('small', '', line + '点'), make('b', '', entries[i].label));
      if (current) row.setAttribute('aria-current', 'true');
      card.append(row);
    });
    const chance = boostChance(stats, info.rounds) / 10;
    card.append(make('b', '', 'ブースト発生率　' + chance + '%'));
    detail.textContent =
      '受験前の能力で計算した確率です。全' +
      config.subjects.length +
      '科目に同じブーストがかかり、それぞれの出来は別々に決まります。';
  }
  card.append(detail);
  body.append(card, make('h3', '', '成長リールの確率'));
}
