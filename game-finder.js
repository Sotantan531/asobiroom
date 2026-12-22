// All entries, start instructions and practice links are readable without this filter.
(() => {
  'use strict';
  const finder = document.querySelector('.finder');
  if (!finder) return;
  const choices = [...finder.querySelectorAll('button')];
  const entries = [...document.querySelectorAll('.game-entry')];
  const groups = [...document.querySelectorAll('.game-grid')].map(grid => grid.closest('section'));
  const options = {
    all:      [null, '画像を押すとゲームが開きます。'],
    practice: ['.try-it', '記録を気にせず、何度でも試せます。'],
    local:    ['.local', 'ひとつの画面で一緒に遊べます。'],
    online:   ['.online', '別々の端末から友達と対戦できます。'],
  };
  let selection;
  function show(mode) {
    if (selection === mode) return;
    selection = mode;
    const [match, hint] = options[mode];
    const pair = mode === 'local' || mode === 'online';
    let count = 0;
    for (const entry of entries) {
      entry.hidden = !!match && !entry.querySelector(match);
      if (!entry.hidden) count++;
      const instructions = entry.querySelector('.start-pair');
      if (instructions) {
        instructions.open = pair && !entry.hidden;
        instructions.hidden = mode === 'practice';
        for (const p of instructions.querySelectorAll('p')) p.hidden = pair && !p.matches(match);
      }
      const exercise = entry.querySelector('.try-it');
      if (exercise) exercise.hidden = pair;
    }
    for (const group of groups) {
      const size = group.querySelectorAll('.game-entry:not([hidden])').length;
      group.hidden = !size;
      group.dataset.matches = size;
    }
    for (const choice of choices) choice.setAttribute('aria-pressed', String(choice.id === mode));
    document.body.dataset.find = mode;
    finder.querySelector('[role="status"]').textContent = count + '作　' + hint;
  }

  // A title/genre fragment always addresses the full catalog, even after a filter.
  function sync() {
    const mode = location.hash.slice(1);
    show(choices.some(button => button.id === mode) ? mode : 'all');
  }
  for (const button of choices) {
    button.addEventListener('click', () => {
      show(button.id);
      const path = location.pathname + location.search;
      history.replaceState(history.state, '', button.id === 'all' ? path : path + '#' + button.id);
    });
  }
  document.getElementById('genres').addEventListener('click', event => {
    if (event.target.closest('a[href^="#"]') && !event.metaKey && !event.ctrlKey && !event.shiftKey) show('all');
  });
  window.addEventListener('hashchange', sync);
  window.addEventListener('pageshow', sync);
  finder.hidden = false;
  sync();
})();
