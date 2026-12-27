/* The native question list remains readable if the catalog or this script cannot run.
   Nothing here starts a game, sends answers or changes a profile. */
(() => {
  'use strict';
  const deck = document.getElementById('dailyPlay');
  if (!deck) return;

  const setting = document.querySelector('#quickPlay .quick-public');
  if (setting && document.documentElement.hasAttribute('data-library-ready') && window.asobiPlayer?.publishCommunity) {
    const update = () => {
      if (window.asobiPlayer.get().loggedOut) {
        setting.textContent = 'ログアウト中';
        setting.setAttribute('aria-label', 'ログアウト中。マイページで引き継ぎを確認する');
        setting.href = '/#arcadeProfile';
        return;
      }
      setting.href = '/#arcadeCommunityPublish';
      const state = window.asobiPlayer.publishCommunity() ? 'オン' : 'オフ';
      setting.textContent = '速報・総合 ' + state;
      setting.setAttribute('aria-label', 'プレイ速報と総合ランキングは' + state + '。名前と記録の公開設定を開く');
    };
    update();
    addEventListener('asobi:player-updated', update);
    addEventListener('pageshow', update);
  }

  const source = deck.querySelector('.daily-rounds');
  if (!source || !getComputedStyle(deck).getPropertyValue('--daily-installed')) return;
  const rounds = Array.from(source.querySelectorAll('.daily-case'), item => {
    const links = item.querySelectorAll('a');
    return {
      id: item.dataset.entry,
      name: item.querySelector('summary strong').textContent,
      teaser: item.querySelector('summary span').textContent,
      question: item.querySelector('.daily-question').textContent,
      answers: Array.from(item.querySelectorAll('li'), li => li.textContent),
      correct: Number(item.dataset.answer),
      explanation: item.querySelector('.daily-key p'),
      guide: links[0],
      play: links[1],
    };
  });
  if (!rounds.length) return;

  const body = document.createElement('div');
  body.className = 'daily-board';
  body.innerHTML = `
    <div class="daily-art">
      <img alt="" width="640" height="360" loading="lazy" decoding="async">
      <p><strong class="daily-name"></strong>全<span class="daily-total"></span>問から日替わりで出題。<br>回答は保存されません。</p>
    </div>
    <div class="daily-content">
      <div class="daily-actions">
        <button type="button" class="daily-prev" aria-label="前の問題">‹</button>
        <select class="daily-select" aria-label="作品を選んで問題を切り替える"></select>
        <button type="button" class="daily-next" aria-label="次の問題">›</button>
      </div>
      <div class="daily-quiz" role="group" aria-labelledby="dailyQuestion">
        <h2 id="dailyQuestion" aria-live="polite" aria-atomic="true"></h2>
        <div class="daily-answers">
          <button type="button"><span aria-hidden="true">A</span><b></b></button>
          <button type="button"><span aria-hidden="true">B</span><b></b></button>
        </div>
      </div>
      <div class="daily-response" role="status" aria-atomic="true"></div>
      <div class="daily-links"></div>
    </div>`;
  const get = selector => body.querySelector(selector);
  const selector = get('.daily-select');
  // Only link to a lesson that covers this exact question. The guide runs
  // in isolation, with no score submission or game-start telemetry.
  const practice = new Map([
    ['crystal-pop', 't-shape'], ['kyudo', 'target'], ['new-year-jump', 'apex'],
    ['darts', 'double21'], ['zero-dive', 'pool'],
  ]);
  const buttons = [...body.querySelectorAll('.daily-answers button')];
  const image = get('img');
  const response = get('.daily-response');
  const links = get('.daily-links');
  const label = deck.querySelector('summary strong');
  const teaser = deck.querySelector('.daily-teaser');
  get('.daily-total').textContent = rounds.length;

  // The date changes at midnight in Japan. Never interrupt a question in progress.
  const dateIndex = () => Math.floor((Date.now() + 9 * 3600000) / 86400000) % rounds.length;
  let today = dateIndex();
  let index = today;
  function fillOptions() {
    selector.replaceChildren(...rounds.map((round, i) =>
      new Option((i === today ? '今日　' : '') + round.name, String(i))));
  }
  function loadArt() {
    const asset = '/thumbs/' + rounds[index].id + '-tile.webp?v=scene1';
    if (deck.open && image.getAttribute('src') !== asset) image.src = asset;
  }
  function show(n) {
    index = (n + rounds.length) % rounds.length;
    const round = rounds[index];
    selector.value = String(index);
    label.textContent = index === today ? '今日の一問' : '遊び方クイズ';
    teaser.textContent = round.teaser;
    get('.daily-name').textContent = round.name;
    loadArt();
    get('#dailyQuestion').textContent = round.question;
    buttons.forEach((button, i) => {
      button.querySelector('b').textContent = round.answers[i];
      button.removeAttribute('data-result');
      button.removeAttribute('aria-pressed');
    });
    response.replaceChildren();
    links.replaceChildren(round.guide.cloneNode(true), round.play.cloneNode(true));
    links.lastElementChild.setAttribute('aria-label', round.name + 'で遊ぶ');
    links.firstElementChild.setAttribute('aria-label', round.name + 'の解説を読む');
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') return;
    const round = rounds[index];
    const correct = i === round.correct;
    buttons.forEach((b, j) => {
      b.setAttribute('aria-pressed', String(i === j));
      b.dataset.result = j === round.correct ? 'right' : 'wrong';
    });
    const verdict = document.createElement('strong');
    verdict.textContent = correct ? '正解！' : '惜しい！ 正解は';
    verdict.className = correct ? 'daily-won' : 'daily-missed';
    const why = round.explanation.cloneNode(true);
    why.prepend(verdict);
    response.replaceChildren(why);
    const lesson = practice.get(round.id);
    if (lesson && !links.querySelector('.daily-practice')) {
      const link = round.guide.cloneNode(false);
      const url = new URL(link.href);
      url.searchParams.set('lesson', lesson);
      url.hash = 'practice';
      link.href = url.href;
      link.className = 'daily-practice';
      link.textContent = 'この状況で練習する';
      link.setAttribute('aria-label', round.name + 'のガイドでこの状況を練習する');
      links.prepend(link);
    }
    // A short screen should still show the reason, without moving the active button off screen.
    const bottom = response.getBoundingClientRect().bottom;
    const available = innerHeight - (matchMedia('(max-width: 860px)').matches ? 74 : 12);
    const shift = Math.min(bottom - available, button.getBoundingClientRect().top - 100);
    if (shift > 1) window.scrollBy({ top: shift, behavior: 'instant' });
  }));
  selector.addEventListener('change', () => show(Number(selector.value)));
  get('.daily-prev').addEventListener('click', () => show(index - 1));
  get('.daily-next').addEventListener('click', () => show(index + 1));
  deck.addEventListener('toggle', () => {
    if (!deck.open) return;
    if (today !== dateIndex()) {
      today = dateIndex();
      fillOptions();
      show(today);
    } else loadArt();
  });
  fillOptions();
  show(today);
  source.replaceWith(body);
})();
