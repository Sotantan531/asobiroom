export function wireMenu(change) {
  const edit = (a, b) => change('index.html', a, b)
  const after = (a, b) => edit(a, a + b)
  after('<link rel="stylesheet" href="./style.css" />', '<link rel="stylesheet" href="./atlas.css" />')
  after('<div id="names"></div>', '<button id="to-invite" hidden></button>')
  after(
    '<button id="random" class="orange">ランダムで出発　❯</button>',
    `
      <section class="expeditions" aria-label="旅の続き">
        <button id="to-daily">
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <path d="M20 0l3 12 9 4-9 3-3 13-4-13-9-3 9-4zM33 25l1 4 6 2-6 1-1 6-2-6-5-1 5-2z"/>
            <path fill="none" stroke="currentColor" stroke-width="2" d="M8 24Q-.5 39 16 30Q42 16 36 7Q34 4 27 7"/>
          </svg><span>星渡り航路<small>毎日変わる４世界</small></span>
        </button>
        <button id="to-study">
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <path d="M4 5h11l3 2v27l-4-2H4zM36 5H25l-3 2v27l4-2h10z" fill="none" stroke="currentColor" stroke-width="2.7"/>
            <path d="M8 13h6v2H8zm0 5h6v2H8zm19-7h5v12l-2.5-2-2.5 2z"/>
          </svg><span>漢字図鑑<small>調べる・練習する</small></span>
        </button>
        <button id="to-gallery">
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <path d="M20 1l16 10v18L20 39 4 29V11zM5 11l15 9 15-9M20 20v18" fill="none" stroke="currentColor" stroke-width="2.7"/>
            <path d="M20 6l9 5-9 5-9-5z"/>
          </svg><span>宝物室<small>敵とお守りを観察</small></span>
        </button>
      </section>`,
  )
  after(
    '<div id="missed" class="log"></div>',
    `
      <button id="from-missed">漢字図鑑を開く</button>
      <button id="from-book">お守りを調べる</button>`,
  )
  after('<h2>音量・画質</h2>', '<section id="study-help" hidden></section>')
  after('<div id="team"></div>', '<div id="accolades"></div>')
  after('<button class="back">別のコースへ</button>', '<div id="review-cmd"></div>')
  after(
    '<div id="review" class="log"></div>',
    `
      <div id="after-list"></div>`,
  )
  edit(
    '<article id="load" hidden>',
    `
    <article id="atlas" hidden>
      <div class="atlas-head">
        <button id="atlas-back">‹ コース選択</button>
        <h2 id="atlas-title" tabindex="-1"></h2>
      </div>
      <section id="atlas-body"></section>
      <p class="atlas-notice" aria-live="polite" hidden></p>
    </article>
    <article id="letter" hidden></article>
    <article id="load" hidden>`,
  )
  edit(
    '次に一度で正解するとリストから消えます。',
    '通常コースで次に一度で正解するとリストから消えます。練習の進み具合は漢字図鑑で確認できます。',
  )
  change('records.js', "  add(row, 'b', q.text)", "  row.dataset.word=q.id\n  add(row, 'b', q.text)")
}
