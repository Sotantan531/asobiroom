// Turning a destination off changes the home, never the game registry,
// the DEV tools or the data stored by a previous session.
import {createRequire} from 'node:module';
import {records,shortcuts} from './shortcuts.js';
export const homeEntries=Object.freeze({daily:false,grandPrix:false,world:false});
export const firstRow=['darts','choice-ten','crystal-pop','bowling','gunman','dobon-quiz','homerun-impact','sky-stack','kyudo','sector-01','billiards','connect-four'];
export const browseOrder=ids=>[...new Set([...firstRow,...ids])];

function publicLinks(catalog){
  const allowed=catalog.filter(g=>!g.dev);
  const {games}=createRequire(import.meta.url)('../../../home-catalog.js');
  const urls={};
  for(const {id} of allowed){
    const href=games.find(g=>g.id===id)?.href;
    if(!/^\/(?!dev(?:\/|$))[-a-z0-9]+(?:\.html|\/(?:play\.html)?)$/.test(href))
      throw Error('Review shared path '+id);
    urls[id]=href;
  }
  return JSON.stringify(urls);
}

const icon=paths=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+paths+'</svg>';
const quick=[
  ['3','3分以内','約3分以内で遊べるゲーム',icon('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>')],
  ['local','1台で対戦','1台で対戦',icon('<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M6 12h4m-2-2v4m7-1h.1M18 11h.1"/>')],
  ['online','オンライン対戦','オンライン対戦',icon('<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>')],
  ['coop','協力<span>プレイ</span>','協力プレイ',icon('<circle cx="8.5" cy="8" r="3.5"/><path d="M2 20v-1a6 6 0 0 1 6-5h1a6 6 0 0 1 6 5v1M15 5a3.5 3.5 0 0 1 0 6.5M17 14a6 6 0 0 1 5 5v1"/>')]
].map(([key,title,label,image])=>'<button type="button" data-quick="'+key+'" aria-pressed="false" aria-controls="apGames" aria-label="'+label+'">'+image+'<span>'+title+'</span></button>').join('');

export function entrances(d,flags){
  const prev=d.html.split('\n').find(l=>l.includes('class="ap-prix" style')).split('<small>')[0];
  const [prix,daily]=prev.match(/<a href=".*?<\/a>/g);
  const question=prev.slice(prev.indexOf('<button'));
  const world='<a href="/dev/refresh/next/world/index.html" aria-label="ASOBI WORLD　遊園地を歩く">'+icon('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18"/>')+'ワールド</a>';
  const secondary=(flags.grandPrix?prix.replace('ASOBI GRAND PRIX','<span class="wide-prix">ASOBI GRAND PRIX</span><span class="small-prix">グランプリ</span>'):'')+
    (flags.daily?daily:'')+question+(flags.world?world:'');
  const next='      <div class="ap-quick" role="group" tabindex="-1" aria-label="遊び方から探す">'+quick+'</div>\n'+
    '      <div class="ap-prix" aria-label="その他の楽しみ方">'+secondary;
  const news="    const news = $('.ap-news');";
  const order='const entries = mixUpdates([...new Set([...order, ...registered.keys()])], [...recent.keys()], (id) => id)';
  const result=`    const finder=(${shortcuts.toString()})(deck,dialog,discovery,refresh,host.catalog,${publicLinks(d.catalog)});
    const other=$('.ap-prix');
    const more=document.createElement('div');
    more.className='ap-extra';
    more.append(news,other);
    deck.append(more);`;
  const edits=[
    ['<span>${esc(label)}</span>${stage}<span class="ap-count">','<span>${esc(label)}</span><span class="ap-seats"></span>${stage}<span class="ap-count">'],
    ['          ref = container.children[i];', '          ref = container.children[i];\n        finder.annotate(el,g);'],
    ["        go(d.libTab);",`        if(location.hash==='#games'){
          try{history.replaceState(history.state,'',location.pathname+location.search);}catch{}
        }
        go(d.libTab);`],
    ["      if (!banner.firstElementChild && home) changeSlide(slide, false);",
      "      if (!banner.firstElementChild && home && location.hash!=='#games') changeSlide(slide, false);"],
    ["${meta.map(esc).join('　·　')}","${meta.flatMap(s=>String(s).split('　·　')).map(s=>'<span>'+esc(s)+'</span>').join(' ')}"],
    [prev,next],[news,news+'\n'+result],
    ["      if (d.libGenre) {","      if (d.libGenre) {\n        if(d.libGenre==='すべて'&&genre==='すべて'&&discovery.keys.size)discovery.clear();"],
    [order,'const entries = [...new Set([...'+JSON.stringify(firstRow)+', ...mixUpdates([...new Set([...order, ...registered.keys()])], [...recent.keys()], id=>id)])]'],
    ["      $('.ap-prix').hidden=!home||genre!=='すべて';historyChip.hidden = !hasRecent;",
     "      more.hidden=!home||genre!=='すべて';historyChip.hidden = !hasRecent;"],
    ["      feature.hidden = !home || !picks.length;", "      feature.hidden = !home || !picks.length || genre!=='すべて' || location.hash==='#games';"],
    ["      const showHeading = !home;","      const showHeading = !!q || favsOnly;"],
    ["      $('.ap-arrange .ap-sort').hidden", "      $('.ap-sort').hidden"],
    ["      $('.ap-tools').hidden = noFavs;","      $('.ap-tools').hidden = noFavs;\n      finder.update(noFavs,current,genre);"],
    ["      if (d.play) {discovery.remember(); host.played?.(d.play);}",
     "      if (d.play) {discovery.remember(); finder.remember(); host.played?.(d.play);}"],
    ['      if (!dialog.open) dialog.showModal();','      finder.share(id);\n      if (!dialog.open) dialog.showModal();'],
    ["    tab = sessionStorage.getItem('library-dev-tab') || 'home';","    tab = location.hash==='#games'?'home':sessionStorage.getItem('library-dev-tab') || 'home';"],
    ["    main.setAttribute('data-play-home', '');",`    main.setAttribute('data-play-home', '');
    addEventListener('hashchange',()=>{if(location.hash==='#games'){go('home');finder.goToGames();}});
    if(location.hash==='#games')requestAnimationFrame(finder.goToGames);`],
    ["  const fv = read(fk, []),\n    rc = read(rk, {});",`  const stateFromStorage=(${records.toString()})(fk,rk);
  const fv=stateFromStorage.favorites(),rc=stateFromStorage.recent();`],
    ["      write(fk, [...fav]);","      if(stateFromStorage.favorites()!==null)write(fk, [...fav]);"],
    ["      recent[id] = Date.now();\n      write(rk, recent);",`      const prior=stateFromStorage.recent();
      recent={...(prior??recent),[id]:Date.now()};
      if(prior!==null)write(rk,recent);`],
    ["  function render() {\n    const stats=arc.summary(), me=stats.profile;",`  function syncLibrary(){
    const updated=stateFromStorage.favorites();
    if(updated)fav=new Set(updated);
    recent=stateFromStorage.recent()??recent;
    if(tab==='home'||tab==='library'||tab==='favorites')render();
  }
  addEventListener('pageshow',e=>{if(e.persisted)syncLibrary();});
  addEventListener('storage',e=>{if(e.key===fk||e.key===rk)syncLibrary();});
  function render() {
    const stats=arc.summary(), me=stats.profile;`]
  ];
  if(flags.grandPrix)edits.push(["      ['スロット', 'reel'],","      ['スロット', 'reel'],\n      ['パーティー', 'trophy'],"]);
  return edits;
}

// The base quiz has its own link, independent of the newer tournament
// question. Remove both entrances together, leaving all 18 lessons intact.
export function quizForHome(source,patchQuiz,enabled=homeEntries.daily){
  const withEvent=patchQuiz(source); // verifies the reviewed input hash
  if(enabled)return withEvent;
  const link=JSON.stringify('<a href="/dev/platform/grand-prix/#daily">デイリー大会へ</a>').slice(1,-1);
  const header='.quiz-header{display:flex;justify-content:space-between;';
  if(source.split(link).length!==2||source.split(header).length!==2)throw Error('Review quiz header');
  return source.replace(link,'').replace(header,'.quiz-header{display:flex;justify-content:flex-end;');
}
