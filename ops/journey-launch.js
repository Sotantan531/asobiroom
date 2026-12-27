(() => {
  const base='/dev/platform/features/';
  // The short fragment keeps the whole DEV URL under QR v4-L's 78 byte
  // payload limit. It never travels to the server in an HTTP request.
  const short=location.hash.match(/^#f([A-Za-z0-9_-]{14})$/)?.[1];
  const invite=short?Array.from(atob(short.replaceAll('-','+').replaceAll('_','/')),
    c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('').toUpperCase()
    :location.hash.match(/^#friend=([A-F0-9]{20})$/)?.[1];
  const labels=['プロフィール','ミッション','実績','攻略・練習','フレンド','XP順位'];
  let dialog,shadow,ready,sections,view,connected=false,friendMounted=false;
  function link(parent,tag,content,cls){
    const el=document.createElement(tag);
    if(content)el.textContent=content;
    if(cls)el.className=cls;
    parent.append(el);
    return el;
  }
  function openPanel(i){
    sections.forEach((el,k)=>{el.hidden=i!==k;});
    shadow.querySelectorAll('nav button').forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    shadow.querySelector('.sync').hidden=i>0 && i<4;
    shadow.querySelector('.scroll').scrollTop=0;
    if(connected && i>=4)void networkPanel(i);
  }
  async function networkPanel(i){
    const player=window.asobiPlayer;
    try{
      if(i===4 && !friendMounted){
        const {mountFriends}=await import(base+'home-friends.js');
        if(friendMounted)return;
        friendMounted=true;
        mountFriends(player,sections[4],view.publicAvatar,invite);
      }else if(i===5){
        const {mountBoard}=await import(base+'social-dev-board.js');
        sections[5].replaceChildren();
        await mountBoard(player,sections[5]);
      }
    }catch{shadow.querySelector('.sync span').textContent='読み込めませんでした。通信を確認してください。';}
  }
  async function initialize(){
    dialog=link(document.body,'dialog');
    dialog.id='devJourney';
    dialog.setAttribute('aria-label','18作品のプレイヤーズラウンジ');
    const host=link(dialog,'div');
    shadow=host.attachShadow({mode:'open'});
    const style=link(shadow,'link');
    style.rel='stylesheet';
    style.href=base+'journey.css';
    const header=link(shadow,'header');
    link(header,'strong','プレイヤーズラウンジ');
    link(header,'button','閉じる').onclick=()=>dialog.close();
    const nav=link(shadow,'nav');
    labels.forEach((label,i)=>link(nav,'button',label).onclick=()=>openPanel(i));
    const scroll=link(shadow,'div','','scroll');
    const sync=link(scroll,'div','','sync');
    const note=link(sync,'span','18作品の端末記録です。DEV共通プロフィールとは別に保存します。名前・装備・成績をDEV専用サーバーに同期すると、引き継ぎ、フレンド、順位が使えます。公開は個別に選べます。');
    note.setAttribute('role','status');
    const button=link(sync,'button','DEV同期を開始');
    const main=link(scroll,'section');
    const script=link(document.head,'script');
    const loaded=new Promise((resolve,reject)=>{script.onload=resolve;script.onerror=reject;});
    script.src=base+'dev-player.js';
    const [{mount}]=await Promise.all([import(base+'dev-view.mjs'),loaded]);
    const player=window.asobiPlayer;
    view=mount(main);
    const grid=main.querySelector('.arcade-grid');
    sections=[...grid.children];
    const lessons=link(grid,'article','','arcade-card lessons');
    link(lessons,'h3','攻略ガイドとプレイ動画');
    for(const [id,g] of Object.entries(player.GAMES)){
      const slug=id==='sector-09'?'sector-01':id;
      const anchor=link(lessons,'a',g.name);
      anchor.href=base+'guides/'+slug+'/';
      link(anchor,'small',['darts','reversi'].includes(id)?'実戦練習あり →':'動画・攻略 →');
    }
    const friends=link(grid,'article','','arcade-card');
    link(friends,'p',invite?'招待コードを受け取りました。同期後に申請先を確認してください。':'承認した相手とスタンプや対戦招待を送受信できます。','arcade-game-history');
    const ranking=link(grid,'article','','arcade-card');
    link(ranking,'p','ランキングは希望者のみ。同期後に週間・月間・累計の記録と参加設定を確認できます。');
    sections.push(lessons,friends,ranking);
    function status(){
      connected=!!player.confirmedName() && !player.get().loggedOut;
      main.querySelector('#arcadeProfileForm').hidden=!connected;
      main.querySelector('.arcade-backup').hidden=!window.devSocialOptIn;
      if(connected){
        note.textContent='DEVに同期しました。フレンドとXP順位の公開範囲は各画面で設定できます。';
        button.textContent='再同期';
      }
    }
    status();
    addEventListener('asobi:session-restored',()=>location.reload());
    addEventListener('asobi:session-revoked',()=>location.reload());
    button.onclick=async()=>{
      window.devSocialOptIn=true;
      button.disabled=true;
      note.textContent='同期しています…';
      try{
        await player.ready();
        view.render();
        status();
        const i=sections.findIndex(el=>!el.hidden);
        if(i>=4)await networkPanel(i);
      }catch(error){
        status();
        note.textContent=player.get().loggedOut?'別の端末へ引き継ぎ済みです。プロフィールから復元できます。':'同期できません。端末の記録は引き続き利用できます。';
      }finally{button.disabled=false;}
    };
  }
  async function show(i){
    try{
      await (ready??=initialize());
      if(!dialog.open)dialog.showModal();
      openPanel(i);
    }catch(err){
      dialog?.remove();ready=null;
      const el=document.getElementById('journeyEntry');
      if(el)el.title='読み込みに失敗しました。再度お試しください。';
      console.error(err);
    }
  }
  function install(){
    const head=document.querySelector('#main .phead');
    if(!head||document.getElementById('journeyEntry'))return;
    const row=document.createElement('div');
    row.id='journeyEntry';
    head.after(row);
    const first=link(row,'button','18作品の記録・装備');
    first.onclick=()=>show(0);
    for(const i of [1,2,3,4,5])link(row,'button',labels[i]).onclick=()=>show(i);
  }
  const css=link(document.head,'link');
  css.rel='stylesheet';css.href=base+'entry.css';
  new MutationObserver(install).observe(document.getElementById('main')||document.body,{subtree:true,childList:true});
  install();
  if(invite||location.hash==='#journey')show(invite?4:0);
})();
