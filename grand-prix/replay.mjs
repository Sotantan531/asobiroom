import { prepare } from './race.mjs';

// Only two throws survive a handoff. Deep-copy the numeric poses out of the
// game realm so that its window, audio context, canvases and mesh can die.
export function dartHighlights() {
  let last, best, close;
  function remember(shots, round, seat) {
    if (shots?.length!==3) return;
    for (const shot of shots) {
      last = JSON.parse(JSON.stringify({...shot,round,seat}));
      if (!best || last.score>best.score) best = last;
    }
  }
  function reset() {
    close?.();
    best = last = null;
  }
  function append(target) {
    if (!last) return;
    const panel = document.createElement('section');
    panel.className = 'gp-highlights';
    panel.innerHTML = '<h3>ダーツのリプレイ</h3><small>この大会でこのタブから投げた矢だけを再生します。再読み込みで消えます。</small><div></div>';
    for (const [kind,title,clip] of [['last','直前の1投',last],['best','ベストの1投',best]]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.replay = kind;
      button.textContent = title;
      const note = document.createElement('small');
      note.textContent = 'P'+clip.seat+'　'+clip.label+' ・ '+clip.score+'点';
      button.append(note);
      button.onclick = () => {
        close?.();
        close = watch(clip,title,()=>{ close=null; });
      };
      panel.lastChild.append(button);
    }
    target.append(panel);
  }
  return {remember,reset,append};
}

function watch(clip,title,done) {
  const modal = document.createElement('dialog');
  modal.className = 'gp-replay';
  modal.setAttribute('aria-label',title);
  modal.innerHTML = '<header><strong></strong><button type="button" autofocus>スキップ</button></header>'+
    '<div class="replay-track"></div><footer><span role="status"></span><button type="button" hidden>もう一度</button></footer>';
  const track = modal.querySelector('.replay-track');
  const [skip,again] = modal.querySelectorAll('button');
  const status = modal.querySelector('[role=status]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  modal.querySelector('strong').textContent = title+'　P'+clip.seat+' ・ 第'+clip.round+'種目 '+clip.index+'投目';
  document.body.append(modal);
  modal.showModal();
  let movie;
  const ctrl = new AbortController();
  function close() {
    if (ctrl.signal.aborted) return;
    ctrl.abort();
    movie?.dispose();
    modal.close();
    modal.remove();
    done();
  }
  function run() {
    movie?.dispose();
    skip.textContent = 'スキップ';
    skip.focus({preventScroll:true});
    again.hidden = true;
    status.textContent = '準備中…';
    modal.dataset.phase = 'loading';
    function finish(text) {
      if (ctrl.signal.aborted || movie!==current) return;
      status.textContent = text;
      modal.dataset.phase = 'done';
      skip.textContent = '閉じる';
      again.hidden = false;
    }
    const current = prepare(track,'darts',0,null,()=>finish('読み込めませんでした。'),false,{
      clip, rate:reduced ? 1 : 0.25,
      landed: hit => finish(hit.label+'　'+hit.v+'点')
    });
    movie = current;
    current.ready.then(begin => {
      if (!begin || ctrl.signal.aborted || current!==movie) return;
      status.textContent = reduced ? '実時間で再生' : 'スロー再生　×0.25';
      modal.dataset.phase = 'flight';
      begin();
    });
  }
  skip.onclick = close;
  again.onclick = run;
  modal.oncancel = event => { event.preventDefault(); close(); };
  window.addEventListener('pagehide',close,{signal:ctrl.signal});
  document.addEventListener('visibilitychange',() => { if (document.hidden) close(); },{signal:ctrl.signal});
  run();
  return close;
}
