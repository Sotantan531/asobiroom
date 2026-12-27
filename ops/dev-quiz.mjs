// The existing daily cases remain the single source for question text, answer
// indices, explanations and JST rotation. Load on demand behind DEV login.
export function buildQuiz(read){
  const markup=String(read('index.html')).split('<div id="quickPlay">')[1].split('<a class="quick-public"')[0];
  if(markup.split('class="daily-case"').length!==19)throw Error('Review daily questions');
  const deck=markup.replace(/href="([^"]+)"/g,(_,url)=>{
    if(!url.startsWith('/')||url.startsWith('//'))throw Error('Unexpected daily URL');
    const path=url.startsWith('/guides/')?'/dev/platform/features'+url
      :url.startsWith('/choice-ten/#')?'/dev/platform/features/guides'+url
      :url==='/kyudo.html'?'/dev/kyudo/':'/dev/refresh'+url;
    return 'href="'+path+'"';
  });
  const styles=String(read('home-daily.css'))+`
    #devQuiz{background:var(--ap-bg);color:var(--ap-ink);padding:14px;width:min(800px,95vw);box-sizing:border-box;max-width:95vw;max-height:92dvh;overflow:auto;border:1px solid var(--ap-edge);border-radius:16px;overscroll-behavior:contain}
    #devQuiz::backdrop{background:#0a142abb}
    #devQuiz .quiz-header{display:flex;justify-content:space-between;gap:8px;align-items:center;padding-bottom:12px}
    #devQuiz .quiz-header>*{background:var(--ap-top);border:1px solid var(--ap-edge);border-radius:10px;padding:10px;min-height:44px;box-sizing:border-box;color:var(--ap-brand);font:700 14px/1.6 var(--ap-font);text-decoration:none;cursor:pointer}
    #devQuiz #quickPlay{--link-space:0;margin:0}
    #devQuiz #dailyPlay>summary{display:none}
    #devQuiz .daily-content,#devQuiz .daily-art,#devQuiz .daily-select{min-width:0;box-sizing:border-box}
    #devQuiz .daily-answers button{cursor:pointer}
    body:has(#devQuiz[open]){overflow:hidden}
    @media(max-width:500px){#devQuiz{padding:10px}#devQuiz .daily-art{display:none}#devQuiz .daily-board{grid-template-columns:100%}#devQuiz .daily-content{padding:10px}}
  `;
  const source=String(read('home-daily.js'))
    .replace("'/thumbs/'","'/dev/platform/features/thumbs/'")
    .replace("window.scrollBy({ top: shift, behavior: 'instant' });","document.getElementById('devQuiz').scrollBy({top:shift,behavior:'instant'});");
  return `(() => {
    const modal=document.createElement('dialog');
    modal.id='devQuiz';
    modal.setAttribute('aria-label','今日の一問');
    modal.innerHTML=${JSON.stringify('<style>'+styles+'</style><div class="quiz-header"><a href="/dev/platform/grand-prix/#daily">デイリー大会へ</a><button type="button">閉じる</button></div><div id="quickPlay">'+deck+'</div>')};
    document.body.append(modal);
    modal.querySelector('button').onclick=()=>modal.close();
    modal.addEventListener('close',()=>{modal.querySelector('details').open=false;});
    ${source}
  })();`;
}
export function quizPatch(html){
  const once=(needle,next)=>{
    if(html.split(needle).length!==2)throw Error('Review quiz insertion');
    html=html.replace(needle,()=>next);
  };
  once('デイリー大会</a><small>', 'デイリー大会</a><button type="button" data-dev-quiz aria-haspopup="dialog">今日の一問</button><small>');
  once('.ap-deck .ap-prix a{padding:0 12px;', '.ap-deck .ap-prix :is(a,button){padding:0 12px;cursor:pointer;font-family:inherit;');
  once('.ap-deck .ap-prix a:hover{','.ap-deck .ap-prix :is(a,button):hover{');
  once('.ap-deck .ap-prix a{flex:1 1 auto;', '.ap-deck .ap-prix :is(a,button){flex:1 1 auto;');
  const hook=`
    document.addEventListener('click',async event=>{
      const button=event.target.closest('[data-dev-quiz]');
      if(!button || button.disabled)return;
      button.disabled=true;
      try{
        if(!document.getElementById('devQuiz'))await new Promise((ok,fail)=>{
          const s=document.createElement('script');
          s.src='/dev/refresh/dev-quiz.js';
          s.onload=ok;s.onerror=()=>{s.remove();fail();};document.head.append(s);
        });
        const modal=document.getElementById('devQuiz');
        modal.showModal();
        button.textContent='今日の一問';
        button.removeAttribute('title');
        modal.querySelector('details').open=true;
        modal.scrollTop=0;
      }catch{
        button.textContent='再読み込み';
        button.title='今日の一問を取得できませんでした';
      }finally{button.disabled=false;}
    });
  `;
  once("addEventListener('dev:profile-open',load);","addEventListener('dev:profile-open',load);"+hook);
  once('.ap-prix a{display:inline-flex;',`
    @media(max-width:420px){.ap-deck .ap-prix{gap:4px}.ap-deck .ap-prix :is(a,button){font-size:11px;padding:0 3px}.ap-deck .ap-prix a svg{display:none}}
    .ap-prix :is(a,button){display:inline-flex;`);
  return html;
}
