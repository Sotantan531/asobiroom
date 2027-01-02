// Public game links only. Never react to a raw score (e.g. a replay or one round).
(() => {
  'use strict';
  const game = document.currentScript?.dataset.game;
  const titles = {
    'ore-sushi': {name:'俺は回転寿司。', short:'俺は回転寿司。', tip:'皿ごと手をかわす', href:'/ore-sushi/'},
    'yacht': {name:'ヨット', short:'ヨット', tip:'5つの出目で役を作る', href:'/yacht/'},
    'otoshidama-gacha': {name:'お年玉ガチャ', short:'お年玉ガチャ', tip:'ポチ袋で図鑑を埋める', href:'/otoshidama-gacha/'},
    'new-year-jump': {name:'年越しジャンプ 2027', short:'年越しジャンプ', tip:'0時の瞬間に空中へ', href:'/new-year-jump/'},
    'gravity-crash': {name:'GRAVITY CRASH', short:'GRAVITY CRASH', tip:'倒さずに支柱を沈める', href:'/gravity-crash/'},
    'shogi': {name:'3D将棋', short:'3D将棋', tip:'持ち駒で王を追い詰める', href:'/shogi/'},
    'reversi': {name:'3Dリバーシ', short:'3Dリバーシ', tip:'石を挟んで角を守る', href:'/reversi/'},
    'hanger-toss': {name:'HANGER TOSS', short:'HANGER TOSS', tip:'投げてラックに掛ける', href:'/hanger-toss/'},
    'kyudo': {name:'弓道 — 一射の間', short:'弓道', tip:'28mと60mの的を狙う', href:'/kyudo.html'},
    'sector-03': {name:'隔離区画 03｜無音倉庫', short:'隔離区画 03', tip:'追手を振り返って止める', href:'/sector-03/'},
    'sector-02': {name:'隔離区画 02｜呪われた屋敷', short:'隔離区画 02', tip:'足音を聞き分けて脱出', href:'/sector-02/'},
    'gunman': {name:'早撃ちガンマン', short:'早撃ちガンマン', tip:'合図が出たら早撃ち', href:'/gunman.html'},
    'homerun-impact': {name:'ホームラン・インパクト', short:'ホームラン・インパクト', tip:'10球で何本打てる？', href:'/homerun-impact.html'},
    'zero-dive': {name:'深海ゼロダイブ', short:'深海ゼロダイブ', tip:'答えの0はいくつ？', href:'/zero-dive/'},
    'darts': {name:'FLIGHTLINE DARTS', short:'ダーツ', tip:'持ち点をぴったり0に', href:'/darts/'},
    'dobon-quiz': {name:'ドボンクイズ', short:'ドボンクイズ', tip:'11個の中にハズレ1つ', href:'/dobon-quiz/'},
    'sector-01': {name:'隔離区画 01｜石像の庭園', short:'隔離区画 01', tip:'振り返って石像を止める', href:'/sector-01/'},
    'billiards': {name:'BILLIARDS CLUB', short:'ビリヤード', tip:'8番を最後に落とせ', href:'/billiards/'},
    'bowling': {name:'ポケット・ボウリング', short:'ポケット・ボウリング', tip:'指で曲げてストライク', href:'/bowling/'},
    'crystal-pop': {name:'クリスタル・ポップ', short:'クリスタル・ポップ', tip:'宝石を並べて連鎖を狙う', href:'/crystal-pop/'},
  };
  if (!Object.prototype.hasOwnProperty.call(titles,game) || !window.HTMLDialogElement?.prototype.showModal || !Element.prototype.attachShadow) return;
  const related = {
    'ore-sushi': 'new-year-jump gunman hanger-toss',
    'yacht': 'reversi shogi billiards',
    'otoshidama-gacha': 'new-year-jump crystal-pop dobon-quiz',
    'new-year-jump': 'gunman otoshidama-gacha homerun-impact',
    'gravity-crash': 'hanger-toss billiards bowling',
    'shogi': 'reversi billiards crystal-pop',
    'reversi': 'shogi crystal-pop billiards',
    'hanger-toss': 'bowling darts gravity-crash',
    'kyudo': 'darts hanger-toss bowling',
    'sector-03': 'sector-01 sector-02 gunman',
    'sector-02': 'sector-03 sector-01 gunman',
    'gunman': 'homerun-impact new-year-jump kyudo',
    'homerun-impact': 'gunman bowling new-year-jump',
    'zero-dive': 'dobon-quiz crystal-pop reversi',
    'darts': 'kyudo bowling billiards',
    'dobon-quiz': 'zero-dive crystal-pop shogi',
    'sector-01': 'sector-03 sector-02 gunman',
    'billiards': 'darts bowling hanger-toss',
    'bowling': 'billiards darts hanger-toss',
    'crystal-pop': 'reversi zero-dive dobon-quiz',
  };
  const fast = 'ore-sushi new-year-jump otoshidama-gacha dobon-quiz gunman crystal-pop hanger-toss homerun-impact'.split(' ');
  // All of these support two people on one device (home-catalog.js shared).
  const pair = 'gunman reversi darts billiards gravity-crash shogi bowling yacht'.split(' ');
  function choose(recent, sequence = 0, previous = []) {
    const picked = [];
    const last = id => Number.isSafeInteger(recent[id]) && recent[id] > 0 ? recent[id] : 0;
    function add(candidates,offset) {
      const available=candidates.filter(id=>id!==game && !picked.includes(id));
      const fresh=available.filter(id=>!previous.includes(id));
      const list=fresh.length?fresh:available;
      list.sort((a,b)=>last(a)-last(b));
      const first=list.filter(id=>last(id)===last(list[0]));
      picked.push(first[(sequence+offset)%first.length]);
    }
    const shift=Object.keys(titles).indexOf(game);
    add(related[game].split(' '),0);
    add(fast,shift*3);
    add(pair,shift*5);
    return picked;
  }

  const css=`
:host{all:initial;display:block;max-width:100%;color-scheme:light;font-family:system-ui,-apple-system,"Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif;line-height:1.35;text-indent:0;letter-spacing:normal;text-align:left;color:#172449}
*,::before,::after{box-sizing:border-box}
button,a{font:inherit;color:inherit;border:0;margin:0;text-decoration:none;cursor:pointer;display:flex;align-items:center;justify-content:center;min-height:44px;border-radius:12px;font-weight:750;touch-action:manipulation;user-select:none}
button{background:#edf1fd;padding:6px 10px}
a{padding:0}
button:focus-visible,a:focus-visible{outline:3px solid #3488fa;outline-offset:3px;position:relative;z-index:1}
button:active,a:active{filter:brightness(.92)}
.line{max-width:520px;margin:auto;display:flex;align-items:stretch;gap:5px;font-size:14px;line-height:1.25;white-space:nowrap;container-type:inline-size}
.line a{min-width:0;flex:1;gap:8px;background:#fff;color:#14244d;box-shadow:inset 0 0 0 1px #c4d7ef;overflow:hidden;padding-right:7px;justify-content:start}
.line a span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.line a small{display:block;font-size:11px;color:#2454b7;letter-spacing:.03em;font-weight:800}
.line button,.solo{background:#234bc0;color:#fff;box-shadow:inset 0 0 0 1px #ffffff35,0 2px 0 #0002;gap:5px}
.line .art{height:44px;width:68px;flex:none}.line .art img{object-fit:contain}
.solo{font-size:14px;padding:6px 13px;line-height:1.25;white-space:nowrap;max-width:100%;margin:auto}
@container(max-width:280px){.line a .art{width:43px}.line button{padding:6px 8px;font-size:13px}.line a{gap:5px;font-size:13px}}
@container(max-width:265px){.line a{display:none}.line button{flex:1}}
.art{display:grid;margin:0;overflow:hidden;background:#143269;color:#fff;place-items:center;position:relative;align-self:stretch;min-height:40px;isolation:isolate}
.art img{position:absolute;inset:0;height:100%;width:100%;object-fit:cover;display:block}
.art img:not([src]){display:none}
.art svg{width:24px}
svg{flex:none;display:block;width:18px;height:auto}
dialog{width:min(680px,calc(100% - 24px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px)));height:fit-content;max-width:none;max-height:calc(100% - 26px);max-height:calc(100dvh - 26px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));border:none;border-radius:24px;background:#f5f8ff;color:#132444;padding:0;box-shadow:0 18px 65px #03134150;overflow-y:auto;margin:auto;font-size:15px;overscroll-behavior:contain}
dialog::backdrop{background:rgb(5 16 39/.7)}
header,footer{display:flex;align-items:center;gap:8px;padding:14px 17px}
header h2{font-size:clamp(19px,3.8vw,24px);font-weight:850;margin:0 auto 0 0;letter-spacing:.012em;white-space:nowrap}
header button{background:#e3ebfa;color:#193065;gap:5px;font-size:14px}
header .exit{border-radius:50%;width:44px;padding:0}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));padding:0 17px;gap:11px}
.grid a{flex-direction:column;background:#fff;color:inherit;align-items:stretch;justify-content:flex-start;box-shadow:0 1px 4px #1c367319,0 0 0 1px #24457a1a;overflow:hidden;border-radius:15px}
.grid .art{width:100%;aspect-ratio:16/9}
.note{display:flex;flex-direction:column;gap:4px;padding:11px;min-width:0}
.note b{font-size:clamp(14px,2.25vw,17px);overflow-wrap:anywhere;word-break:auto-phrase}
.note small{font-size:13px;font-weight:550;color:#455578;overflow-wrap:anywhere}
.note em{display:flex;align-items:center;gap:4px;font-size:12px;color:#234dc6;letter-spacing:.018em;font-weight:850;font-style:normal}
.note em svg{width:13px}
footer{margin-top:3px}
footer>*{background:#e2eafb;gap:6px;flex:1;color:#193365;padding:7px;font-size:15px}
footer .again{background:#ffd740;color:#11234b}
@media(hover:hover){a:hover,button:hover{filter:brightness(.96)}.grid a:hover{box-shadow:0 0 0 2px #5286ec}}
@media(max-width:550px) and (min-height:421px){
  .grid{grid-template-columns:1fr;gap:9px;padding:0 13px}
  .grid a{flex-direction:row;align-items:center}
  .grid .art{width:38%;min-height:0;flex:none;align-self:center;margin-left:7px;border-radius:9px}
  .note{flex:1;padding:9px 10px;gap:2px}
  .note b{font-size:16px}.note small{font-size:12px}
  header,footer{padding:11px 13px}
  footer>*{font-size:14px}
}
@media(max-width:370px){.note b{font-size:14px}.note small{font-size:12px}
  header,footer{gap:5px;padding:9px 10px}
  header button{padding:5px 7px;font-size:13px}
  header h2{font-size:17px}footer>*{font-size:13px;gap:4px;padding:5px}
}
@media(max-height:420px) and (min-width:460px){
  .grid .art{height:clamp(56px,23dvh,98px);aspect-ratio:auto}.grid .art img{object-fit:contain;background:#0d1b36}
  header,footer{padding:6px 15px}
  header h2{font-size:19px}.note{gap:1px;padding:6px 8px}.note b{font-size:14px}
  .note small{font-size:12px}.note em{font-size:11px}
}
@media(prefers-color-scheme:dark){dialog{background:#111e36;color:#f0f6ff}.grid a{background:#203254}.note small{color:#d2e1fd}.note em{color:#a8d8ff}header button,footer a:not(.again){background:#2f4368;color:#eff6ff}}
@media(forced-colors:active){button,a{border:1px solid ButtonText}}
`;
  const storage='asobiroom.catalog.recent.v1';
  const node=(tag,text,parent)=>{
    const el=document.createElement(tag);
    if(text)el.textContent=text;
    parent?.append(el);
    return el;
  };
  function icon(parent,shape,first=false){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=document.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('aria-hidden','true');svg.setAttribute('viewBox','0 0 24 24');
    path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','2.3');
    path.setAttribute('stroke-linejoin','round');path.setAttribute('stroke-linecap','round');
    path.setAttribute('fill','none');
    path.setAttribute('d',shape);svg.append(path);
    if(first)parent.prepend(svg);else parent.append(svg);
  }
  const arrow='M4 12h16m-7-7 7 7-7 7';
  function read(){
    try{
      const raw=localStorage.getItem(storage);
      const record=raw===null?{}:JSON.parse(raw);
      if(record&&typeof record==='object'&&!Array.isArray(record))return record;
    }catch{}
    return null;
  }
  const saveNet=()=>navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType||'');
  function illustration(parent,id){
    const box=node('span','',parent);
    box.className='art';
    box.setAttribute('aria-hidden','true');
    icon(box,'M7 4l12 8-12 8z');
    if(saveNet())return;
    const img=node('img','',box);
    img.alt='';img.decoding='async';img.fetchPriority='low';img.onerror=()=>img.remove();
    img.src='/thumbs/'+id+'-tile.webp?v=scene1';
  }
  function jump(parent,id,label,lead='次のおすすめ'){
    const item=titles[id];
    const a=node('a','',parent);
    a.href=item.href;
    a.dataset.nextGame=id;
    a.setAttribute('aria-label',(label||lead)+'、'+item.name+'で遊ぶ');
    a.title=item.name;
    a.addEventListener('click',event=>{
      if(event.defaultPrevented)return;
      // Record a deliberate launch just as a click on the library does.
      // Never overwrite an unreadable value. No XP or play counters here.
      const history=read();
      if(history)try{history[id]=Date.now();localStorage.setItem(storage,JSON.stringify(history));}catch{}
    });
    illustration(a,id);
    const detail=node('span','',a);
    if(label){
      detail.className='note';
      const cap=node('em',label,detail);icon(cap,arrow);
      node('b',item.short,detail);
      node('small',item.tip,detail);
    }else{
      node('small',lead,detail);
      const compact={darts:'ダーツ',bowling:'ボウリング','homerun-impact':'ホームラン',
        billiards:'ビリヤード','crystal-pop':'クリスタル・ポップ'};
      detail.append(document.createTextNode(compact[id]||item.short));
    }
    return a;
  }
  function button(parent,text,handler){
    const b=node('button',text,parent);
    b.type='button';b.addEventListener('click',handler);
    return b;
  }
  function visible(el){
    if(!el?.isConnected||!el.getClientRects().length)return false;
    const r=el.getBoundingClientRect();
    if(r.width<=0||r.height<=0)return false;
    for(let p=el;p;p=p.parentElement||p.getRootNode().host){
      if(p.hidden||p.inert||p.getAttribute('aria-hidden')==='true')return false;
      const style=getComputedStyle(p);
      if(style.visibility==='hidden'||style.display==='none'||style.opacity==='0')return false;
    }
    return true;
  }
  // Keep modal keyboard events out of the games' global shortcuts.
  for(const type of ['keydown','keyup']) window.addEventListener(type,e=>{
    if(active?.slot && e.composedPath().includes(active.slot)) e.stopImmediatePropagation();
  },true);
  let active=null;
  function hide(){
    const old=active;
    if(!old)return;
    active=null;
    if(old.dialog?.open)old.dialog.close();
    old.slot.remove();
  }
  function show({host,before,retry=null,compact=false}){
    if(!host?.isConnected)return;
    if(active?.slot.parentNode===host){
      active.retry=retry;
      if(active.compact===compact)return;
    }
    hide();
    const slot=node('div');
    const item=active={slot,retry,compact};
    slot.setAttribute('data-afterplay',game);
    slot.style.cssText='display:flex!important;justify-content:center;align-items:center;min-width:0;max-width:100%;flex-shrink:0;box-sizing:border-box;pointer-events:auto;margin-block-start:7px;'+
      (compact?'width:auto;':'width:100%;grid-column:1 / -1;');
    const root=slot.attachShadow({mode:'open'});
    node('style',css,root);
    const recent=read()||{};
    let sequence=0,selection=choose(recent);
    const row=node('div','',root);
    row.style.width='100%';
    if(!compact){
      row.className='line';
      jump(row,selection[0]);
    }
    const more=button(row,'ほかのゲーム',open);
    if(compact)more.className='solo';
    more.setAttribute('aria-haspopup','dialog');
    icon(more,arrow);
    for(const type of ['click','pointerdown','pointerup','touchstart','touchend','keydown','keyup'])
      slot.addEventListener(type,e=>e.stopPropagation());
    function open(){
      if(item!==active)return;
      if(!item.dialog){
        const dlg=item.dialog=node('dialog','',root);
        dlg.setAttribute('aria-labelledby','nextTitle');
        const header=node('header','',dlg);
        node('h2','次は何で遊ぶ？',header).id='nextTitle';
        const shuffle=button(header,'入れ替え',()=>{
          selection=choose(recent,++sequence,selection);
          draw();
        });
        icon(shuffle,'M20 9A8 8 0 0 0 6 6L4 9m0-5v5h5m-5 6a8 8 0 0 0 14 3l2-3m0 5v-5h-5',true);
        const cancel=button(header,'',()=>dlg.close());
        cancel.className='exit';
        cancel.setAttribute('aria-label','結果に戻る');
        icon(cancel,'M6 6l12 12M6 18 18 6');
        const grid=node('div','',dlg);grid.className='grid';
        grid.setAttribute('aria-live','polite');
        const draw=()=>{
          grid.replaceChildren();
          const team='1台で2人';
          ['似たゲーム','空き時間に',team].forEach((label,i)=>jump(grid,selection[i],label));
        };
        draw();
        const buttons=node('footer','',dlg);
        // Make actions that involve another player explicit, using the
        // same label and click handler as the game's own end screen.
        const original=label(item.retry);
        const again=button(buttons,['再戦を申し込む','相手を探す','オンラインで再戦'].includes(original)?original:'もう一度遊ぶ',()=>{
          const action=item.retry;
          dlg.close();
          if(action?.isConnected&&!action.disabled)action.click();
          else sync();
        });
        again.className='again';
        icon(again,'M3 5v6h6M4 10a8 8 0 1 1 2 8',true);
        const list=node('a','一覧に戻る',buttons);
        list.href='/#homeGames';
        icon(list,'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z',true);
        dlg.addEventListener('click',e=>{
          if(e.target!==dlg)return;
          const {left,right,top,bottom}=dlg.getBoundingClientRect();
          if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)dlg.close();
        });
      }
      if(!item.dialog.open)item.dialog.showModal();
    }
    host.insertBefore(slot,before?.parentNode===host?before:null);
  }

  // Only the native end screens and their controls act as signals. Do not
  // observe a gameplay HUD, scores or the document subtree and never poll.
  const q=(s,root=document)=>root?.querySelector(s);
  const label=el=>el?.textContent.trim();
  const pick=(host,retry,before=null,compact=false)=>{
    if(visible(host)&&visible(retry)&&!retry.disabled)return {host,retry,before,compact};
  };
  const observer=new MutationObserver(sync);
  function watch(selector,attrs='hidden',childList=false) {
    for(const node of document.querySelectorAll(selector))
      observer.observe(node,{childList,...(attrs?{attributeFilter:attrs.split(' ')}:{})});
  }
  let readResult;
  function sync(){
    const item=readResult?.();
    if(!item)return hide();
    show(item);
  }
  function resultStyle(css) {
    const style=document.createElement('style');
    style.textContent=css;
    document.head.append(style);
  }
  switch(game){
  case 'ore-sushi':
    // The dialog starts its fade-in at opacity 0. Use its native open state
    // so the menu is already in the layout when the score becomes visible.
    resultStyle(`
      @media (orientation: landscape) and (max-height:700px) {
        #result:has(> [data-afterplay]) #slip {grid-row:1/7}
      }
      @media (orientation: portrait) and (max-height:700px) {
        #result[open]:has(> [data-afterplay]) {display:grid;grid-template-columns:134px minmax(0,1fr);gap:0 6px}
        #result:has(> [data-afterplay]) > :not([data-afterplay],a) {grid-column:1/-1}
        #result > [data-afterplay] + a {align-self:center;text-wrap:balance}
      }`);
    watch('#result','open');
    readResult=()=>{
      const host=q('#result[open]'),retry=q('#retry');
      if(host && retry && !retry.disabled)return {host,retry,before:q('#result > a'),compact:true};
    };
    break;
  case 'yacht':
    watch('#dialog','open',true);
    readResult=()=>pick(q('#dialog[open] .win')?.parentElement,q('#dialog #again'),null,true);
    break;
  case 'bowling':
    watch('#modal','open');
    watch('#modalContent','',true);
    readResult=()=>{
      const host=q('#modal[open] #modalContent');
      const again=q('#again,#challengeAgain',host);
      if(q('#recordActions',host))
        return pick(host,again,q('#recordActions',host));
    };
    break;
  case 'darts':
    watch('#modal','open data-kind');
    watch('#content','',true);
    readResult=()=>{
      const host=q('#modal[open][data-kind="result"] #content');
      const next=q('#nextGame',host);
      if(label(next)==='もう一度遊ぶ')return pick(host,next);
    };
    break;
  case 'billiards':
    watch('#endOverlay','open');
    readResult=()=>pick(q('#endOverlay[open]'),q('#rematchButton'));
    break;
  case 'hanger-toss':
    watch('#end');
    readResult=()=>pick(q('#end .panel'),q('#retry'),q('#rankStatus'));
    break;
  case 'gravity-crash':
    watch('#result');
    readResult=()=>pick(q('#result'),q('#retry'),null,true);
    break;
  case 'homerun-impact':
    watch('#result');
    readResult=()=>pick(q('#result .sheet'),q('#again'),q('#result .shot-review'));
    break;
  case 'kyudo':
    watch('#result');
    // At the moment the result is mounted the paper still has opacity:0.
    // With reduced motion the normal hidden-attribute observer suffices.
    q('#result .result-card')?.addEventListener('animationend',e=>{
      if(e.animationName==='arrive'&&e.target===e.currentTarget)sync();
    });
    readResult=()=>{
      const again=q('#result #again');
      return pick(q('#result .result-card'),again,q('#resultNote'));
    };
    break;
  case 'gunman':
    watch('#result');
    watch('#next','disabled',true);
    readResult=()=>{
      const next=q('#result #next');
      if(['もう一度','もう一度挑む','再戦する','再戦を申し込む'].includes(label(next)))
        return pick(q('#result .resultSheet'),next);
    };
    break;
  case 'zero-dive':
    watch('#resultModal','class');
    readResult=()=>{
      const again=q('#restartBtn');
      return pick(again?.parentElement,again);
    };
    break;
  case 'dobon-quiz':
    watch('body','data-screen');
    // The game removes this dialog synchronously before its queued close
    // event fires. Listen on the dialog itself to follow the answer review.
    readResult=()=>{
      if(document.body.dataset.screen!=='end')return;
      const dialog=q('dialog.finale[open]');
      if(dialog){
        dialog.addEventListener('close',sync,{once:true});
        return pick(q('.finale-badge',dialog),q('button.action',dialog),null,true);
      }
      return pick(q('#result'),q('#start'),q('#result details'),true);
    };
    break;
  case 'crystal-pop':
    watch('#result,#retry');
    readResult=()=>pick(q('#result'),q('#retry'));
    break;
  case 'shogi':
  case 'reversi':
    watch('#result,#retry');
    readResult=()=>pick(q('#result'),q('#retry'),null,true);
    break;
  case 'new-year-jump':
    watch('#end');
    readResult=()=>pick(q('#resultCard .actions'),q('#retry'),null,true);
    break;
  case 'otoshidama-gacha':{
    // The unscrollable gift stage uses a four-row grid. On short displays
    // a fifth row clips the native draw buttons. Put the compact action
    // beside the three statistics until the next draw begins.
    resultStyle(`
      @media (orientation:landscape) and (max-height:500px) {
        #app:has(> [data-afterplay]) {grid-template-columns:minmax(0,1fr) auto}
        #app:has(> [data-afterplay]) > :is(header,#stage,#notice) {grid-column:1/-1}
        #app > [data-afterplay] {grid-row:2;grid-column:2;margin:0!important}
      }
      @media (orientation:landscape) and (max-height:500px) and (max-width:670px) {
        #app:has(> [data-afterplay]) > .stats > div {flex-direction:column;gap:0}
      }
      @media (orientation:portrait) {
        #app > [data-afterplay] {margin-block-end:14px}
      }`);
    watch('#stage','data-phase');
    watch('#open','disabled hidden');
    watch('#ten-dialog','open');
    readResult=()=>{
      const batch=q('#ten-dialog[open]');
      if(batch)return pick(batch,q('#ten-again'),null,true);
      // Album previews and the in-between cards of a batch also say result,
      // but in those states the original single-draw control is unavailable.
      if(q('#stage[data-phase="result"]'))
        return pick(q('#app:not([inert])'),q('#open'),q('#notice'),true);
    };
    break;
  }
  case 'sector-01':
    watch('#panel','open');
    watch('#confirm','disabled',true);
    readResult=()=>{
      const retry=q('#panel[open] #confirm');
      if(label(retry)==='もう一度挑戦')return pick(retry.parentElement,retry);
    };
    break;
  case 'sector-03':
    watch('#terminal','open');
    watch('#pauseSettings');
    readResult=()=>{
      const retry=q('#terminal[open] #confirm');
      if(q('#pauseSettings')?.hidden && label(retry)==='もう一度挑戦')
        return pick(q('#terminal'),retry);
    };
    break;
  case 'sector-02':
    // Keep the numbers in the report visible on short, landscape screens:
    // all three navigation controls share the existing bottom row.
    resultStyle(`
      @media (min-width:480px) and (max-height:380px) {
        #terminal .frame:has(> [data-afterplay]) {
          grid-template-columns:1.1fr .9fr 1fr;
          grid-template-rows:auto minmax(0,1fr) auto;
          column-gap:8px;
        }
        #terminal .frame:has(> [data-afterplay]) > :is(h2,#copy,.asobi-share-result) {grid-column:1/-1}
        #terminal .frame > [data-afterplay] {grid-column:auto!important;margin:0!important}
      }`);
    watch('#terminal','open');
    watch('#pauseSettings');
    watch('#confirm','disabled');
    readResult=()=>{
      const retry=q('#terminal[open] #confirm');
      if(q('#pauseSettings')?.hidden && label(retry)==='もう一度挑戦')
        return pick(q('#terminal .frame'),retry);
    };
    break;
  default:return;
  }
  sync();
})();
