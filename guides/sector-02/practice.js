// Reuse just the sounds and the distance rule. This page creates no game session.
import { createAudio } from '/sector-02/audio.js?v=20261220room';
import { POINT_OF_NO_RETURN } from '/sector-02/rules.js?v=20261220';

const root = document.querySelector('.hall-lesson');
const $ = (selector) => root.querySelector(selector);
const panel = $('.hall-panel');
const samples = $('.hall-samples');
const answers = $('.hall-answers');
const feedback = $('.hall-feedback');
const label = $('.hall-label');
const next = $('.hall-next');
const back = $('.hall-back');
const replay = $('.hall-replay');
const subtitles = $('.hall-subtitles input');
const player = createAudio({ sound: true, volume: 48, music: false });
const notes = [
  '甲高い音が伸びたら、まだ奥の箱。聞こえた側を向く余裕があります。',
  'かかと、つま先の順に響いたら本棚。解錠をいったん止めて方向を確かめます。',
  '息が二度ふくらむ音は椅子の位置。今が追い返せる最後の段階です。',
  '低く引きずる音は手前の柱。もう光で追い返すことはできません。',
];
const sideName = (side) => (side < 0 ? '左' : '右');
const stops = Array.from(root.querySelectorAll('.hall-stops li'), (item, index) => {
  const name = item.querySelector('b').textContent;
  const place = item.querySelector('span').textContent;
  const control = document.createElement('button');
  control.type = 'button';
  control.append(...item.children);
  control.onclick = () => example(index + 1);
  item.replaceChildren(control);
  return { name, place, control };
});
let stage = 2;
let question = null;
let previous = -1;

function select(position) {
  stops.forEach(({ control }, i) => {
    control.setAttribute('aria-pressed', String(i + 1 === position));
    control.disabled = !!question;
  });
}

function sound(side) {
  player.stop();
  if (subtitles.checked) return;
  player.init();
  player.play('step', { stage, side });
}

function describe(side) {
  const { name, place } = stops[stage - 1];
  label.textContent = (side ? sideName(side) + '　' : '') + name + ' ／ ' + place;
}

function example(position) {
  player.stop();
  question = null;
  stage = position;
  select(stage);
  describe();
  samples.hidden = subtitles.checked;
  $('.hall-direction').hidden = subtitles.checked;
  answers.hidden = true;
  next.hidden = false;
  next.textContent = subtitles.checked ? '字幕で挑戦' : '物音を聞いて挑戦';
  replay.hidden = back.hidden = true;
  feedback.textContent = notes[stage - 1];
}

function repeat() {
  replay.hidden = subtitles.checked;
  const prefix = subtitles.checked ? sideName(question.side) + '　' + stops[stage - 1].name : 'どちらから、どんな音？';
  label.textContent = prefix;
  sound(question.side);
}

function ask() {
  // Draw a different (distance, direction) pair without forced alternation.
  const pairs = stops.length * 2;
  let choice = Math.floor(Math.random() * (previous === -1 ? pairs : pairs - 1));
  if (previous !== -1 && choice >= previous) choice++;
  previous = choice;
  stage = Math.floor(choice / 2) + 1;
  question = { side: choice % 2 ? 1 : -1, answered: false };
  select(0);
  samples.hidden = next.hidden = $('.hall-direction').hidden = true;
  answers.hidden = back.hidden = false;
  feedback.textContent = '今ならどちらに光を焚く？　間に合わなければ「もう遅い」を選びます。';
  for (const b of answers.children) {
    b.disabled = false;
    b.removeAttribute('data-correct');
  }
  repeat();
  answers.firstElementChild.focus({ preventScroll: true });
}

function answer(value) {
  if (!question || question.answered) return;
  question.answered = true;
  const correct = stage >= POINT_OF_NO_RETURN ? 0 : question.side;
  const action = correct ? sideName(correct) + 'に焚く' : 'もう遅い';
  describe(question.side);
  select(stage);
  for (const b of answers.children) {
    b.disabled = true;
    b.toggleAttribute('data-correct', Number(b.value) === correct);
  }
  feedback.textContent = (value === correct ? '正解。' : '答えは「' + action + '」。') + notes[stage - 1];
  next.textContent = '次の問題';
  next.hidden = false;
  next.focus({ preventScroll: true });
}

for (const b of samples.children) {
  b.onclick = () => {
    describe(Number(b.value));
    sound(Number(b.value));
  };
}
for (const b of answers.children) b.onclick = () => answer(Number(b.value));
next.onclick = ask;
replay.onclick = () => {
  if (question.answered) sound(question.side);
  else repeat();
};
back.onclick = () => {
  example(stage);
  stops[stage - 1].control.focus({ preventScroll: true });
};
subtitles.onchange = () => {
  player.stop();
  if (!question) example(stage);
  else {
    replay.hidden = subtitles.checked;
    if (!question.answered) {
      if (subtitles.checked) label.textContent = sideName(question.side) + '　' + stops[stage - 1].name;
      else label.textContent = '「もう一度聞く」で再生';
    }
  }
};
if (!(window.AudioContext || window.webkitAudioContext)) {
  subtitles.checked = subtitles.disabled = true;
  $('.hall-note').textContent = 'このブラウザでは音声を再生できないため、字幕で練習できます。';
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) player.stop();
});
window.addEventListener('pagehide', player.dispose);
example(stage);
panel.hidden = false;
