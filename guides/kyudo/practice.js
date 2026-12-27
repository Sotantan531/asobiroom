import { DEFAULTS, TARGET, TARGETS, chargeStep, solveShot, shotVerdict } from '/kyudo-range/flight.js?v=20261220';
import { STEP } from '/kyudo-range/pacing.js?v=20261220';

// Each row is an independent example: horizontal and vertical aim in keyboard
// nudges from centre, crosswind in m/s and time in kai. Not player records.
const lessons = {
  wind: {
    question: '横風に合わせて、狙いはどちらへ？',
    shots: [[0, -7, 2.4], [0, 7, -1.3], [0, 4, 1.5], [0, -4, -2.3]],
    hint: '1射目は右へ、4射目は左へ外れました。そのときの風の矢印を見比べてください。',
    choices: [
      { name: '全て左へ', shift: -7, hint: '1射目は入りました。左向きの風が吹く2・4射目は、狙いも風も左に重なります。' },
      { name: '風と逆へ', shift: 'against', hint: '1・3射目は左へ、2・4射目は右へ。風向きに合わせて狙いを切り替えると、4本が的に収まりました。' },
      { name: '全て右へ', shift: 7, hint: '4射目は入りました。右向きの風が吹く1・3射目は、かえって右に流されます。' },
    ],
  },
  kai: {
    question: '2射目も会心で当てるには、会を何秒に？',
    shots: [[-10, 5], [6, 6, 0, 2], [0, 12], [-6, -6]],
    hint: '「会」は弓を引き切ってからの時間です。低く外れた2射目だけ、同じ狙いで会を延ばしてみましょう。',
    choices: [
      { name: '3.0秒', seconds: 3, hint: '的には入りました。会心を狙える時間に入っても、充実はまだ93%。ゲージの伸びを少し待ちましょう。' },
      { name: '4.0秒', seconds: 4, hint: '充実が100%になり、2射目の矢の初速が45.8m/sから50.0m/sに上がりました。狙いを上げずに的中です。' },
      { name: '9.5秒', seconds: 9.5, hint: '4秒のときと同じ位置に的中しました。充実は100%でも、会心の時間は9秒までです。' },
    ],
  },
  target: {
    question: '八寸的でも皆中を保つには？',
    shots: [[11, -7], [6, -1], [13, 6], [4, 8]],
    hint: '尺二寸的で右寄りに集まりました。次の八寸的は半径12cm。今のままで収まるのは何射目でしょう？',
    choices: [
      { name: 'そのまま', target: 'small', hint: '点線は元の的の縁です。矢所は全く同じでも、的心から12cmを超えた1・3射目が外れます。' },
      { name: '全て右へ', target: 'small', shift: 7, hint: '元の四射は全て的心より右。さらに右へ動かすと、最も近い2射目でも14.2cmです。' },
      { name: '全て左へ', target: 'small', shift: -7, hint: '4本のまとまりが左へ約7.6cm移動。点線の内側にある半径12cmの的にも、4本とも入りました。' },
    ],
  },
};

const mental = { fill: 1 };
const nudge = 0.0004; // game.js: nudge() in radians.
function shoot([x, y, wind = 0, kai = 4], index, choice = {}) {
  if (choice.seconds && index === 1) kai = choice.seconds;
  const shift = choice.shift === 'against' ? -Math.sign(wind) * 7 : choice.shift || 0;
  let charge = 0;
  for (let tick = 1; tick <= Math.round(kai / STEP); tick++) {
    charge = chargeStep(charge, STEP, 0, tick * STEP, mental);
  }
  // Keep the downward correction from releasedShot() while fixing the
  // launch origin and removing the time-dependent sway and random scatter.
  const aim = { x: (x + shift) * nudge, y: y * nudge - (1 - charge / 100) ** 2 * 0.0045 };
  const shot = solveShot(DEFAULTS, aim, wind, 1, charge);
  const verdict = shotVerdict(shot, kai, charge, 1, DEFAULTS, false, shot.impact.y <= -0.065,
    choice.target || 'standard', mental);
  return { ...verdict, wind, x: (shot.impact.x - TARGET.x) * 100, y: (shot.impact.y - TARGET.y) * 100 };
}

const el = id => document.getElementById(id);
const scenes = document.querySelectorAll('.kyudo-scenes button');
const choices = document.querySelectorAll('.kyudo-choices button');
const board = document.querySelectorAll('.kyudo-board span');
const marks = Array.from(board, (_, index) => {
  const make = name => document.createElementNS('http://www.w3.org/2000/svg', name);
  const group = make('g');
  const dot = make('circle');
  dot.setAttribute('r', 3.1);
  const label = make('text');
  label.setAttribute('y', 1.5);
  label.textContent = index + 1;
  group.append(dot, label);
  el('kyudoMarks').append(group);

  const row = el('kyudoLog').insertRow();
  const th = document.createElement('th');
  th.scope = 'row';
  th.textContent = index + 1;
  row.append(th);
  return { group, wind: row.insertCell(), time: row.insertCell(), charge: row.insertCell(), error: row.insertCell() };
});

function renderShot(shot, index) {
  const { x, y, kai, wind, charge, hit, error } = shot;
  const mark = marks[index];
  mark.group.setAttribute('transform', 'translate(' + x + ' ' + -y + ')');
  mark.group.classList.toggle('miss', !hit);
  board[index].textContent = hit ? '○' : '×';
  mark.wind.textContent = wind === 0 ? '無風' : (wind < 0 ? '← ' : '→ ') + Math.abs(wind).toFixed(1);
  mark.wind.setAttribute('aria-label', wind === 0 ? '無風' : (wind < 0 ? '左へ' : '右へ') + Math.abs(wind) + 'm/s');
  mark.time.textContent = kai.toFixed(1) + '秒';
  mark.charge.textContent = Math.floor(charge + 0.00001) + '%'; // Same display as the game's chargeValue.
  mark.error.textContent = (hit ? '○ ' : '× ') + (error * 100).toFixed(1) + 'cm';
  mark.error.classList.toggle('miss', !hit);
}

function describe({ x, y, hit }, index) {
  const side = x > 0 ? '右' : '左';
  const vertical = y > 0 ? '上' : '下';
  return (index + 1) + '射目、' + (Math.abs(x) < 0.05 ? '' : side + Math.abs(x).toFixed(1) + 'cm、')
    + vertical + Math.abs(y).toFixed(1) + 'cm、' + (hit ? '的中' : '外れ');
}

let lesson = lessons.wind;
function render(choice) {
  const shots = lesson.shots.map((row, i) => shoot(row, i, choice));
  const target = TARGETS[shots[0].target];
  const small = shots[0].target === 'small';
  const hits = shots.filter(shot => shot.hit).length;
  const success = !!choice && hits === 4 && shots.every(shot => shot.perfect);
  const count = hits + '本的中';
  el('kyudoSize').textContent = target.name + '　直径' + Math.round(target.radius * 200) + 'cm';
  el('kyudoCount').textContent = '的中　' + hits + ' / 4';
  el('kyudoMap').setAttribute('aria-label', target.name + 'の的心から見た矢所。' + shots.map(describe).join('。'));
  el('kyudoPaper').setAttribute('r', target.radius * 100);
  el('kyudoRings').style.display = small ? 'none' : '';
  el('kyudoSpot').style.display = small ? '' : 'none';
  shots.forEach(renderShot);

  el('kyudoQuestion').textContent = lesson.question;
  choices.forEach((button, i) => {
    button.textContent = lesson.choices[i].name;
    button.setAttribute('aria-pressed', choice === lesson.choices[i]);
  });
  el('kyudoReset').disabled = !choice;
  el('kyudoVerdict').parentElement.classList.toggle('success', success);
  el('kyudoVerdict').textContent = success ? '皆中！ 4本とも会心の離れ'
    : !choice ? '元の四射　' + count : hits === 4 ? '皆中でも2射目は「' + shots[1].label + '」' : count;
  el('kyudoHint').textContent = choice?.hint || lesson.hint;
}

scenes.forEach(button => button.addEventListener('click', () => {
  lesson = lessons[button.value];
  scenes.forEach(scene => scene.setAttribute('aria-pressed', scene === button));
  render();
}));
choices.forEach((button, i) => button.addEventListener('click', () => render(lesson.choices[i])));
el('kyudoReset').addEventListener('click', event => {
  render();
  if (event.detail === 0) choices[0].focus({ preventScroll: true });
});
if (new URLSearchParams(location.search).get('lesson') === 'target') {
  // Invert the windless 28 m trajectory for the first arrow in the quiz.
  // solveShot still determines the impact and the verdict on each target.
  lessons.target.shots[0] = [13.786625, 0.005038];
  lessons.target.hint = '1射目は的心の真右15cm。八寸的に替えて「そのまま」で射直してみよう。';
  document.querySelector('.kyudo-scenes [value="target"]').click();
} else render();
el('kyudoAnswers').open = false;
el('kyudoLab').hidden = false;
