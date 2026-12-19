import { COLORS, POCKETS } from './physics.js?v=20261220';
import { letter } from './ink.js?v=20261220';

export const $ = (id) => document.getElementById(id);
export const cameras = { player: 'プレイヤー', close: 'キュー目線', overhead: '俯瞰' };

export function showSpin({ x, y }) {
  const side = Math.abs(x) > 0.26 ? (x > 0 ? '右' : '左') : '';
  const vertical = Math.abs(y) > 0.26 ? (y > 0 ? '押し' : '引き') : '';
  const name = vertical ? side + vertical + '球' : side ? side + 'ひねり' : 'センター';
  $('spinName').textContent = name;
  $('spinDetail').textContent = side
    ? '反射角を変える'
    : vertical
      ? y > 0
        ? '前へ進める'
        : '手前へ戻す'
      : '自然な転がり';
  $('spinDot').style.left = 50 + x * 39 + '%';
  $('spinDot').style.top = 50 - y * 39 + '%';
  $('spinPad').setAttribute('aria-valuetext', name);
  $('spinPad').setAttribute('aria-valuenow', Math.round(y * 100));
}
export function showPower(n) {
  $('powerTrack').style.setProperty('--amount', n);
  $('powerTrack').setAttribute('aria-valuenow', Math.round(n * 100));
  $('powerCount').textContent = Math.round(n * 100);
}
export function showChoices(selection) {
  for (const button of document.querySelectorAll('[data-mode],[data-player]')) {
    const chosen = button.dataset.mode === selection.mode || button.dataset.player === selection.opponent;
    button.setAttribute('aria-pressed', chosen);
  }
  $('shortRule').textContent =
    selection.mode === '9' ? '最小番号から当て、9番を落とせば勝ち。' : '自分の組を落とし、最後に8番を指定の穴へ。';
  $('difficultySetting').hidden = selection.opponent !== 'cpu';
  $('localInfo').hidden = selection.opponent === 'cpu';
}
export function prepareRack(mode) {
  $('rack').classList.toggle('eight', mode === '8');
  $('rack').replaceChildren();
  for (let i = 1; i <= (mode === '9' ? 9 : 15); i++) {
    const ball = document.createElement('i');
    ball.id = 'ball' + i;
    ball.className = i > 8 ? 'ball stripe' : 'ball';
    ball.textContent = i;
    ball.style.setProperty('--ball-color', COLORS[i]);
    $('rack').append(ball);
  }
  $('callPocket').replaceChildren(...POCKETS.map((p) => new Option(letter(p.index) + '　' + p.name, p.index)));
}
export function markCall(ball) {
  $('rack').querySelector('.next')?.classList.remove('next');
  $('ball' + ball)?.classList.add('next');
}
export function choices(legal, call) {
  $('callPanel').hidden = !call;
  if (!call) return;
  $('callBall').replaceChildren(...legal.map((id) => new Option(id + ' 番', id)));
  $('callBall').value = call.ball;
  $('callPocket').value = call.pocket;
  markCall(call.ball);
}
export function playerName(player, selection, net) {
  if (net?.active) return net.state.players[player];
  if (selection.opponent === 'cpu') return player ? 'CPU' : 'あなた';
  return 'プレイヤー ' + (player + 1);
}
export function score(physics, rules, selection, net, call) {
  const nine = rules.mode === '9';
  $('gameModeBadge').textContent = rules.mode + '-BALL';
  for (let i = 0; i < 2; i++) {
    const key = 'p' + (i + 1);
    $(key + 'Name').textContent = playerName(i, selection, net);
    $(key + 'Chip').classList.toggle('active', rules.turn === i);
    $(key + 'Group').textContent = nine
      ? rules.fouls[i] === 2
        ? '次も反則で負け'
        : 'ファウル ' + rules.fouls[i] + '/3'
      : rules.groupLabel(i);
  }
  const legal = rules.targets(physics.balls);
  for (const b of physics.balls)
    if (b.id) {
      const node = $('ball' + b.id);
      node.classList.toggle('gone', b.pocketed);
      node.setAttribute('aria-hidden', b.pocketed);
    }
  markCall(call?.ball ?? (nine ? legal[0] : null));
}
export function lock(disabled) {
  for (const id of ['aimLeft', 'aimRight', 'spinReset', 'callBall', 'callPocket']) $(id).disabled = disabled;
  for (const id of ['spinPad', 'powerTrack']) {
    $(id).setAttribute('aria-disabled', disabled);
    $(id).tabIndex = disabled ? -1 : 0;
  }
  $('desk').classList.toggle('locked', disabled);
}
export function preferences(audio) {
  const names = ['musicToggle', 'soundToggle'];
  [audio.musicOn, audio.sfxOn].forEach((on, i) => {
    const button = $(names[i]);
    button.setAttribute('aria-pressed', on);
    button.title = button.getAttribute('aria-label') + (on ? ' オン' : ' オフ');
  });
}
export function catalog() {
  const key = 'asobiroom.catalog.favorites.v1',
    system = matchMedia('(prefers-color-scheme:dark)');
  let saved = new Set();
  function paint() {
    const active = saved.has('billiards');
    $('favorite').textContent = active ? '♥' : '♡';
    $('favorite').setAttribute('aria-pressed', active);
  }
  function read() {
    let theme;
    try {
      theme = localStorage.getItem('asobiroom-theme');
      const games = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(games)) saved = new Set(games);
    } catch {}
    const dark = theme === 'dark' || (theme !== 'light' && system.matches);
    document.documentElement.dataset.asobiTheme = dark ? 'dark' : 'light';
    paint();
  }
  $('favorite').onclick = () => {
    if (saved.has('billiards')) saved.delete('billiards');
    else saved.add('billiards');
    try {
      localStorage.setItem(key, JSON.stringify([...saved]));
    } catch {}
    paint();
  };
  read();
  addEventListener('storage', read);
  system.addEventListener?.('change', read);
}
