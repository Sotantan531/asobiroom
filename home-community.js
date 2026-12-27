/* ホームの共通プロフィール / ミッション / 実績 / 総合ランキング / 速報 / ルーレット */
(() => {
  'use strict';
  const player = window.asobiPlayer;
  const main = document.querySelector('main');
  if (!player || !main) return;
  const hub = document.createElement('section');
  hub.id = 'asobiCommunity';
  hub.className = 'arcade-hub';
  hub.setAttribute('aria-label', 'asobiroom プレイヤーズラウンジ');
  hub.innerHTML = `
    <div class="arcade-heading"><div><span class="arcade-kicker">ASOBIROOM / PLAYERS LOUNGE</span><h2>遊ぶほど、ひろがる。</h2><p>ゲームがつながる、あなただけのゲーム記録。</p></div><button class="arcade-random" type="button" id="arcadeRandom">🎲 なにして遊ぶ？</button></div>
    <div class="arcade-grid">
      <article class="arcade-card arcade-profile" id="arcadeProfile"><div class="arcade-card-top"><h3>🪪 マイプロフィール</h3><span class="arcade-chip">この端末に保存</span></div>
        <div class="arcade-identity"><span class="arcade-avatar" id="arcadeAvatar">🐣</span><div class="arcade-identity-meta"><span class="arcade-level" id="arcadeLevel">LEVEL 1</span><span class="journey-title"></span><strong id="arcadeDisplayName">ゲスト</strong><span id="arcadeXp">0 XP</span></div></div>
        <div class="arcade-xpbar" role="progressbar" aria-label="次のレベルまでの経験値" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="arcadeXpBar"><span id="arcadeXpFill"></span></div><p class="arcade-small" id="arcadeNextLevel">次のレベルまで 50 XP</p>
        <div class="arcade-profile-metrics" aria-label="プレイ記録"><div><strong id="arcadePlayedCount">0</strong><small>遊んだ作品</small></div><div><strong id="arcadeClearCount">0</strong><small>クリア回数</small></div><div><strong id="arcadeTotalStarts">0</strong><small>総プレイ回数</small></div></div>
        <div class="arcade-profile-metrics" aria-label="進み具合">
          <div><strong id="journeyDuration">—</strong><small>計測時間</small></div>
          <div><strong id="journeyClear">—</strong><small>クリア作品率</small></div>
          <div><strong id="journeyRate">—</strong><small>実績解除率</small></div>
        </div>
        <p class="arcade-small" id="journeyRecent"></p><p class="arcade-small" id="journeyRank"></p>
        <details class="journey-panel">
          <summary>コレクション <span id="journeyItemsCount"></span></summary>
          <div id="journeyPreview" class="arcade-identity">
            <span class="arcade-avatar"></span>
            <div class="arcade-identity-meta"><span id="journeyPreviewName"></span><strong></strong><span class="journey-title"></span></div>
          </div>
          <div class="journey-actions"><label><input type="checkbox" id="journeyFavorites"> お気に入りのみ</label><button type="button" id="journeyPreviewReset" hidden>試着を終了</button></div>
          <p class="arcade-small">試着はここだけ。装備すると自分のプロフィールに反映します。外すと従来のアイコンやフレームに戻ります。獲得日時は日本時間です。</p>
          <div id="journeyItems"></div>
        </details>
        <details class="journey-panel">
          <summary>プレイスタイル <span id="journeyStyle"></span></summary>
          <svg id="journeyChart" role="img" viewBox="0 0 308 242" text-anchor="middle"></svg>
          <div id="journeySuggest"></div>
          <p class="arcade-small">ゲーム内の評価です。身体能力や知能を測るものではありません。各軸は対象2作品以上の自己ベストがそろうと表示します。</p>
          <details class="journey-method"><summary>計算方法と計測範囲</summary>
            <p>各成績を下記の基準で100点満点に換算し、100を超える部分を除いて作品ごとに同じ重みで平均します。最も高い軸をスタイルとし、全軸が15点差以内ならオールラウンダーです。</p>
            <ul>
              <li>反射神経　ガンマンの5回有効時の平均が600msで0、100msで100。年越し成功時は誤差1秒で0、誤差なしで100。</li>
              <li>正確性　ダーツ3投180点、ボウリング300点、弓道4射以上で的中率100%。</li>
              <li>判断力　2択ラッシュとドボンクイズで各10正解。</li>
              <li>知識　深海ゼロダイブと2択ラッシュで各10正解。</li>
              <li>集中力　クリスタル・ポップ6連鎖、弓道4連続的中、隔離区画02で最高難度を脱出。難度ごとに3段階。</li>
              <li>戦略性　リバーシと将棋のCPU勝利レベルを各20段階で評価。</li>
            </ul>
          </details>
        </details>
        <details class="arcade-game-history"><summary>作品別プレイ記録・自己ベスト</summary><p class="arcade-small">時間は導入後のプレイ中に画面を表示した時間です。中断中を含む場合があります。クリア作品率は確認できたクリア記録のある作品の割合です。作品によっては試合終了もクリアとして記録します。自己ベストは新たに計測した記録を表示します。</p><div id="arcadeGameHistory"></div></details>
        <form id="arcadeProfileForm"><label class="arcade-label" for="arcadeName">ニックネーム</label><div class="arcade-name-row"><input id="arcadeName" maxlength="16" autocomplete="nickname" placeholder="16文字以内"><button type="submit">保存</button></div><p class="arcade-small" id="arcadeNameStatus" role="status" aria-live="polite">名前は全プレイヤー共通で重複できません。個人情報を使わないでね。</p></form>
        <div class="arcade-label">アバター（レベルで解放）</div><div class="arcade-avatars" id="arcadeAvatars"></div>
        <div class="arcade-label">アイコンのフレーム</div><p class="arcade-small arcade-frame-hint">好きな組み合わせを選んで、自分だけのアイコンにしよう。</p><div class="arcade-frames" id="arcadeFrames" role="group" aria-label="アイコンのフレームを選択"></div>
        <div class="arcade-auto-note"><label><input type="checkbox" id="arcadeCommunityPublish"> プレイ速報・総合ランキングに参加する</label><small>オンの場合は新しいプレイ開始とクリアを名前・アイコンとともに送信します。オフにしても端末のレベル・実績・匿名集計は続きます。設定はこのブラウザに保存されます。すでに公開した記録は残ります。ゲーム別ランキングへの参加条件は作品ごとに異なります。<a href="/privacy-policy.html">詳しくはこちら</a></small></div>
        <p id="arcadeSessionStatus" class="arcade-small" role="status"></p>
        <details class="arcade-backup"><summary>🔑 プロフィールのバックアップ・引き継ぎ</summary><p class="arcade-small">名前・XP・プレイ数・実績・装備を保存。この端末で確認したXP最高順位は含みません。キーは他人に渡さず、端末の外へ控えてください。ゲーム個別の途中セーブは含みません。</p><button type="button" id="arcadeBackupCreate">バックアップキーを発行</button><div id="arcadeBackupResult" hidden><label for="arcadeBackupKey" class="arcade-label">今回のキー（この画面で控えてください）</label><textarea id="arcadeBackupKey" readonly rows="3" spellcheck="false"></textarea><div class="arcade-backup-actions"><button type="button" id="arcadeBackupCopy">コピー</button><a id="arcadeBackupDownload" download="asobiroom-profile-backup.txt">テキストで保存</a></div></div><p class="arcade-small">新しく発行すると以前のキーは無効になります。発行後のプロフィールも接続中に自動保存。復元は一度限りで、以前の端末はログアウトします。復元後に新しいキーを発行してください。</p><form id="arcadeRestoreForm"><label for="arcadeRestoreKey" class="arcade-label">別の端末・消去前のプロフィールを復元</label><textarea id="arcadeRestoreKey" rows="3" placeholder="ASOBI-…" autocomplete="off" spellcheck="false" required></textarea><button type="submit">この端末に引き継ぐ</button></form><button id="arcadeStartGuest" type="button" hidden>新しいゲストで遊ぶ</button><p id="arcadeBackupStatus" class="arcade-small" role="status" aria-live="polite"></p></details>
      </article>
      <article class="arcade-card"><div class="arcade-card-top"><h3>ミッション</h3><span class="arcade-chip" id="arcadeMissionDate"></span></div><p class="arcade-muted">毎日0時、週間は月曜0時に更新（日本時間）。</p><div class="journey-actions"><span id="journeyDaily"></span><button type="button" id="journeyClaim">まとめて受け取る</button></div><p id="journeyClaimed" class="arcade-small" role="status"></p><div id="arcadeMissions" class="arcade-missions"></div></article>
      <article class="arcade-card arcade-collection">
        <div class="arcade-card-top"><h3>実績コレクション</h3><span class="arcade-chip" id="arcadeAchievementCount"></span></div>
        <p class="arcade-muted">ダーツは01とカウントアップの1P（バースト除外）、ボウリングは1人戦の通常ゲーム（バンパーなし）が成績の対象です。</p>
        <div class="journey-actions"><select id="journeyGame" aria-label="実績の作品"></select><select id="journeyStatus" aria-label="実績の獲得状態"><option value="">獲得状況</option><option value="earned">獲得済み</option><option value="locked">未獲得</option></select></div>
        <p id="journeyEmpty" class="arcade-small" hidden>この条件に合う実績はありません。</p>
        <ul class="arcade-achievements" id="arcadeAchievements"></ul>
      </article>
      <article class="arcade-card" id="arcadeRankings"><div class="arcade-card-top"><h3>🥇 みんなの総合ランキング</h3><button type="button" class="arcade-reload" id="arcadeReload">↻ 更新</button></div><div class="arcade-periods" role="group" aria-label="ランキング期間"><button type="button" data-period="week" aria-pressed="true">今週</button><button type="button" data-period="month" aria-pressed="false">今月</button><button type="button" data-period="all" aria-pressed="false">累計</button></div><p class="arcade-small" id="arcadeNetworkStatus" role="status">ランキングを取得中…</p><p class="arcade-small">公開記録の上位20件まで。同じXPは同順位で、次の順位は同点の人数分だけ進みます。週間は月曜、月間は1日の日本時間0時から。</p><div id="arcadeMyRank" hidden></div><div id="arcadeLeaderboard" class="arcade-leaderboard" aria-live="polite">読み込み中…</div><p class="arcade-small">プレイ開始10 XP、クリア25 XP。1日300件、1作品60件まで。本人の表示は接続確認済みの登録名と一致する1件が対象です。自己最高・前日比はこの端末で確認した同じ集計区分の順位です。前日の記録がないときや集計開始日は「—」です。ミッション報酬や1日の集計上限により、プロフィールのレベル用XPとは異なる場合があります。プロフィールで新規参加を停止できます。</p><p class="arcade-small"><a href="/contact.html">不適切な名前の通報・削除依頼はこちら</a></p></article>
      <article class="arcade-card"><div class="arcade-card-top"><h3>📡 みんなのプレイ速報</h3><span class="arcade-live">● LIVE</span></div><div class="arcade-feed" id="arcadeFeed" aria-live="polite">読み込み中…</div><p class="arcade-small">最近のプレイ開始を表示します。クリアの速報は表示しません。</p><p class="arcade-small"><a href="/contact.html">表示内容を通報する</a></p></article>
      <article class="arcade-card arcade-pwa"><div class="arcade-card-top"><h3>📱 ホーム画面から遊ぼう</h3><span class="arcade-chip">APP MODE</span></div><div class="arcade-app-mark">🚪</div><p>asobiroomをホーム画面に追加すると、アプリのようにすぐ開けるよ。</p><button type="button" class="arcade-install" id="arcadeInstall">ホーム画面に追加する方法</button><p class="arcade-small" id="arcadeInstallHelp">iPhoneはSafariの「共有」→「ホーム画面に追加」。Androidはブラウザのメニューから追加できます。</p><p class="arcade-small">ゲームの利用にはインターネット接続が必要な場合があります。</p></article>
    </div><p class="arcade-disclaimer">※ XPと実績はブラウザに保存されます。ランキングは自己申告のプレイイベントによるカジュアルな集計で、厳密な競技記録ではありません。</p>`;
  // ゲーム一覧を主役に。プレイヤー機能は作品棚の下にまとめる。
  main.append(hub);
  const $ = selector => hub.querySelector(selector);
  const number = value => Number(value || 0).toLocaleString('ja-JP');
  const node = (tag, className, value) => { const el = document.createElement(tag); if (className) el.className = className; if (value !== undefined) el.textContent = value; return el; };
  const publicAvatar = (className, value) => {
    const [emoji, frame] = typeof value === 'string' ? value.split('|') : [];
    const icon = node('span', className, player.AVATARS.includes(emoji) ? emoji : '🐣');
    icon.dataset.frame = player.FRAMES.some(item => item.id === frame) ? frame : 'classic';
    return icon;
  };
  const gameIcons = player.GAMES;
  let period = 'week', lastFeed = [], lastRanks = [], loading = false, pendingRefresh = false, lastRefresh = 0;
  const rankingsByPeriod = new Map();
  let feedLoaded = false, rankDirty = false, lastRanksStarted = null, ticks = 0;
  const jstDay = time => Math.floor((time + 32400000) / 86400000);
  const ranksDue = now => rankDirty || lastRanksStarted === null ||
    now < lastRanksStarted || now - lastRanksStarted >= 60000 ||
    jstDay(now) !== jstDay(lastRanksStarted);

  function profileView(ledger) {
    const iconArt={
      seed:'<path fill="#6aded1" d="M8 27Q11 12 28 13L29 4Q40 7 42 17L55 14L52 24Q64 42 45 54Q20 66 10 44L2 38Z"/><path fill="#fbf3d5" d="M12 30Q17 20 31 30Q46 20 54 30Q58 48 34 55Q9 50 12 30Z"/><g fill="#193253"><circle cx="22" cy="35" r="5"/><circle cx="43" cy="35" r="5"/></g><path fill="#f1aa28" d="M27 39L33 45L38 39Z"/>',
      blaze:'<path fill="#ff7744" d="M12 51C-4 34 21 24 14 12Q26 16 26 23Q35 16 32 1Q52 11 48 30L55 20Q67 45 49 55Z"/><circle cx="32" cy="39" r="21" fill="#ffc34b"/><circle cx="32" cy="39" r="17" fill="#b62242"/><path d="M24 31Q33 21 42 32" stroke="#ff8593" fill="none" stroke-width="3"/><g fill="#441737"><circle cx="26" cy="36" r="3"/><circle cx="36" cy="34" r="3"/><circle cx="33" cy="43" r="3"/></g>',
      gold:'<rect x="13" y="5" width="38" height="54" rx="4" fill="#f8c958"/><path fill="#ffe8a2" d="M14 8H50L32 24Z"/><path d="M13 29H51M13 33H51M32 32Q9 16 25 43L32 32Q54 16 40 43Z" stroke="#b92630" fill="none" stroke-width="3"/><circle fill="#fff0ae" cx="32" cy="32" r="4"/>',
    };
    player.applyIcon=(avatar,me)=>{
      const {outfit,earned}=me.journey;
      const icon=ledger.items.find(x=>x.id===outfit.icon&&x.slot==='icon');
      if(icon && Object.hasOwn(earned,icon.award)) avatar.innerHTML='<svg aria-hidden="true" viewBox="0 0 64 64">'+iconArt[icon.id]+'</svg>';
      const frame=ledger.items.find(x=>x.id===outfit.frame&&x.slot==='frame');
      avatar.dataset.frameReward=frame&&Object.hasOwn(earned,frame.award)?frame.id:'';
    };
    const slots={icon:'アイコン',title:'称号',color:'名前色',effect:'エフェクト',background:'背景',frame:'フレーム'};
    const dateLabel = t => t ? new Date(t).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}) : '過去の記録で獲得';
    const select=$('#journeyGame');
    const appendOption=(value,label)=>{const o=node('option','',label);o.value=value;select.append(o);};
    appendOption('','共通実績');
    for(const [id,g] of Object.entries(gameIcons)) appendOption(id,g.name);
    appendOption('all','すべての実績');
    const selectors=['#journeyStatus','#journeyGame','#journeyFavorites'];
    let preview=null, owner='';
    const rewards=$('#journeyItems');
    const choose=(id,favorite=false)=>{
      preview=null;
      player.chooseReward(id,favorite);
    };
    function dress(box,me,outfit) {
      const avatar=box.querySelector('.arcade-avatar');
      avatar.textContent=me.avatar;
      avatar.dataset.frame=me.frame;
      const art=iconArt[outfit.icon];
      if(typeof art==='string') avatar.innerHTML='<svg aria-hidden="true" viewBox="0 0 64 64">'+art+'</svg>';
      const title=ledger.items.find(x=>x.id===outfit.title);
      box.querySelector('.journey-title').textContent=title?.name||'';
      for(const slot of ['color','background','effect','frame']) box.dataset[slot+'Reward']=outfit[slot]||'';
    }
    function wardrobe(me,badges) {
      const {earned,outfit,favorites}=me.journey;
      const worn={};
      for(const item of ledger.items) {
        if(outfit[item.slot]===item.id && Object.hasOwn(earned,item.award)) worn[item.slot]=item.id;
      }
      dress($('#arcadeProfile .arcade-identity'),me,worn);
      const display=$('#journeyPreview');
      display.querySelector('strong').textContent=me.name;
      const item=ledger.items.find(x=>x.id===preview);
      dress(display,me,item?{...worn,[item.slot]:item.id}:worn);
      $('#journeyPreviewName').textContent=item?'試着中 · '+item.name:'装備中';
      $('#journeyPreviewReset').hidden=!item;
      const available=ledger.items.filter(x=>Object.hasOwn(earned,x.award));
      $('#journeyItemsCount').textContent=available.length+' / '+ledger.items.length;
      const rows=[];
      for (const reward of ledger.items) {
        const {id,slot,name,award}=reward;
        const badge=badges.find(x=>x.id===award);
        if(!badge || ($('#journeyFavorites').checked && !favorites[id])) continue;
        const equipped=worn[slot]===id;
        const box=node('div','journey-item');
        const group=badge.game?gameIcons[badge.game].name+' · ':'';
        const status=badge.earned?dateLabel(earned[award]):'未獲得';
        box.append(node('strong','',name),node('small','',slots[slot]+' · '+badge.rarity+' · '+status),node('small','',group+badge.hint));
        const buttons=node('div','journey-actions');
        function action(key,text,disabled,fn) {
          const b=node('button','',text);
          b.type='button'; b.dataset.key=id+'-'+key;
          b.setAttribute('aria-label',name+' '+text);
          b.disabled=disabled;
          b.onclick=()=>{
            fn();
            rewards.querySelector('[data-key="'+b.dataset.key+'"]')?.focus({preventScroll:true});
          };
          buttons.append(b);
          return b;
        }
        action('preview','試着',false,()=>{
          preview=id; wardrobe(me,badges);
          display.scrollIntoView({block:'nearest'});
        }).setAttribute('aria-pressed',String(preview===id));
        action('equip',equipped?'外す':'装備',!!me.loggedOut||!badge.earned,()=>choose(id)).setAttribute('aria-pressed',String(equipped));
        action('favorite',favorites[id]?'★ お気に入り':'☆ お気に入り',!!me.loggedOut,()=>choose(id,true)).setAttribute('aria-pressed',String(!!favorites[id]));
        box.append(buttons);
        rows.push(box);
      }
      rewards.replaceChildren(...(rows.length?rows:[node('p','arcade-small','お気に入りに登録された装飾はありません。')]));
    }
    function analysis(j) {
      const values=ledger.style(j);
      const known=values.filter(x=>x.value!==null).sort((a,b)=>b.value-a.value);
      const type=known.length===6 && known.at(-1).value>=known[0].value-15?'オールラウンダー':known[0]?.type;
      $('#journeyStyle').textContent=type||'未測定';
      const point=(i,r)=>[154+Math.sin(i*Math.PI/3)*r,115-Math.cos(i*Math.PI/3)*r];
      const ring=r=>values.map((v,i)=>point(i,r).join(',')).join(' ');
      const svg=$('#journeyChart');
      svg.innerHTML=[20,40,60,80].map(r=>'<polygon fill="none" stroke="currentColor" opacity=".21" points="'+ring(r)+'"/>').join('');
      const part=(tag,attrs,value)=>{
        const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
        for (const [key,v] of Object.entries(attrs)) el.setAttribute(key,v);
        if(value!==undefined) el.textContent=value;
        svg.append(el);
      };
      if (known.length===6) part('polygon',{points:values.map(({value},i)=>point(i,value*.8).join(',')).join(' '),fill:'currentColor',opacity:'.14'});
      values.forEach(({label,value},i)=>{
        const [x,y]=point(i,80), [tx,ty]=point(i,113);
        part('line',{x1:154,y1:115,x2:x,y2:y,stroke:'currentColor',opacity:'.18'});
        part('text',{x:tx,y:ty+(i===0?12:i===3?-10:-4),fill:'currentColor'},label);
        part('text',{x:tx,y:ty+(i===0?27:i===3?5:11),fill:'currentColor','font-weight':800},value??'未測定');
        if(value===null) return;
        const [cx,cy]=point(i,value*.8);
        const next=values[(i+1)%6].value;
        if(next!==null) {
          const [x2,y2]=point(i+1,next*.8);
          part('line',{x1:cx,y1:cy,x2,y2,stroke:'var(--accent,#19a887)','stroke-width':2});
        }
        part('circle',{cx,cy,r:4,fill:'var(--accent,#19a887)',stroke:'currentColor'});
      });
      svg.setAttribute('aria-label',values.map(x=>x.label+' '+(x.value??'未測定')).join('、'));
      const next=$('#journeySuggest');
      next.replaceChildren();
      if(known.length) {
        const g=gameIcons[known[0].game],link=node('a','','次のおすすめ　'+g.name+' →');
        link.href=g.href;
        next.append(link);
      }
    }
    function filtered(badges) {
      const status=$('#journeyStatus').value;
      const game=select.value;
      return badges.filter(b=>(game==='all'||b.game===game) && (!status || b.earned===(status==='earned')));
    }
    function update(me,badges) {
      if(owner!==me.id) { owner=me.id; preview=null; }
      const j=me.journey;
      const seconds=j.seconds;
      $('#journeyDuration').textContent=seconds ? (seconds<60?seconds+'秒':Math.floor(seconds/60).toLocaleString('ja-JP')+'分') : '—';
      const games=Object.keys(gameIcons);
      $('#journeyClear').textContent=Math.round(games.filter(g=>j.best[g+'.clear']).length/games.length*100)+'%';
      $('#journeyRate').textContent=Math.round(badges.filter(b=>b.earned).length*100/badges.length)+'%';
      const daily=player.missions().filter(m=>!m.period);
      $('#journeyDaily').textContent='今日の達成 '+daily.filter(m=>m.current>=m.target).length+' / '+daily.length;
      $('#journeyClaim').disabled=!!me.loggedOut || !player.missions().some(m=>!m.claimed&&m.current>=m.target);
      const favorites=[...new Set(me.recent.filter(e=>e.action==='start').reverse().map(e=>e.game))].slice(0,3);
      $('#journeyRecent').textContent=favorites.length?'最近のプレイ　'+favorites.map(g=>gameIcons[g].name).join('、'):'';
      const list=filtered(badges);
      $('#journeyEmpty').hidden=!!list.length;
      wardrobe(me,badges);
      analysis(j);
      return list;
    }
    for(const selector of selectors) $(selector).onchange=render;
    $('#journeyPreviewReset').onclick=()=>{preview=null; render();};
    $('#journeyClaim').onclick=()=>{
      const xp=player.claimAll();
      $('#journeyClaimed').textContent=xp?'合計 '+xp+' XP を受け取りました。':'受け取れる報酬はありません。';
    };
    return {update,dateLabel};
  }
  const ledger=window.asobiProgress;
  const journey=ledger && player.get().journey ? profileView(ledger) : null;
  if(!journey) hub.querySelectorAll('.journey-panel,.journey-actions,[aria-label="進み具合"]').forEach(el=>el.hidden=true);
  // Avoid building dozens of achievement rows while only the feed is visible.
  const profileSection=$('#arcadeProfile');
  let profilePending=true;
  function render() {
    if(document.readyState==='loading'||hub.hidden||profileSection.hidden){profilePending=true;return;}
    profilePending=false;
    const me=player.get();$('#arcadeSessionStatus').textContent=me.loggedOut?'ほかの端末へ引き継がれたためログアウトしました。キーで復元するか、新しいゲストで始めてください。':'この端末で接続中 · プロフィールは自動保存';$('#arcadeBackupCreate').disabled=!!me.loggedOut;$('#arcadeStartGuest').hidden=!me.loggedOut;$('#arcadeProfileForm button').disabled=!!me.loggedOut;
    $('#arcadeCommunityPublish').checked=player.publishCommunity?.()??true;$('#arcadeCommunityPublish').disabled=!!me.loggedOut;
    if(me.storageWarning) $('#arcadeSessionStatus').textContent='保存データの読み書きに問題があります。ブラウザの保存設定を確認し、引き継ぎキーを保管してください。';
    else if(!me.loggedOut && !player.confirmedName?.()) $('#arcadeSessionStatus').textContent='この端末のプロフィールを表示中。サーバーとの同期は未確認です。';
    showHighRanks(me);
    $('#arcadeAvatar').textContent = me.avatar;
    $('#arcadeAvatar').dataset.frame = me.frame;
    $('#arcadeDisplayName').textContent = me.name; if(me.role==='admin')$('#arcadeDisplayName').append(adminBadge());
    $('#arcadeLevel').textContent = 'LEVEL ' + me.level;
    $('#arcadeXp').textContent = 'レベル用 '+number(me.xp) + ' XP · ' + number(me.starts) + ' プレイ';
    const width = 100 * (me.xp - me.currentLevelXp) / (me.nextLevelXp - me.currentLevelXp);
    $('#arcadeXpFill').style.width = Math.max(0, Math.min(width, 100)) + '%';
    $('#arcadeXpBar').setAttribute('aria-valuenow', String(Math.round(Math.max(0,Math.min(width,100)))));
    $('#arcadeNextLevel').textContent = 'レベル ' + (me.level + 1) + ' まで ' + number(me.nextLevelXp - me.xp) + ' XP';
    const played=Object.entries(gameIcons).map(([id,game])=>({id,game,count:Math.max(0,Number(me.games?.[id])||0)})).sort((a,b)=>b.count-a.count);
    $('#arcadePlayedCount').textContent=played.filter(x=>x.count>0).length+' / '+played.length;
    $('#arcadeClearCount').textContent=number(me.clears);
    $('#arcadeTotalStarts').textContent=number(me.starts);
    const history=$('#arcadeGameHistory'); history.replaceChildren();
    for(const {id,game,count} of played){
      const link=node('a','arcade-history-row');
      link.href=game.href;
      const label=node('span','',game.icon+' '+game.name);
      const best=journey && ledger.bestLabel(me.journey,id);
      if(best) label.append(node('small','',best));
      link.append(label,node('strong','',number(count)+' 回'));
      history.append(link);
    }
    if (document.activeElement !== $('#arcadeName')) $('#arcadeName').value = me.name;
    $('#arcadeAvatars').replaceChildren();
    player.AVATARS.forEach((emoji, index) => {
      const admin=player.ADMIN_AVATARS.has(emoji),locked=!!me.loggedOut||!player.canAvatar(emoji),secret=index>=24&&!admin;
      const button = node('button', 'arcade-avatar-option');const sample=node('span','library-avatar-sample',locked&&(secret||admin)?'🔒':emoji);sample.dataset.frame=me.frame;button.append(sample,node('small','',locked?(admin?'運営者限定':'Lv.'+player.LEVELS[index]):emoji===me.avatar?'選択中':'選択'));
      button.type = 'button'; button.disabled = locked;
      button.title=locked?(admin?'運営者限定':(secret?'シークレット / ':'')+'レベル '+player.LEVELS[index]+' で解放'):(admin?'運営者限定アイコン':'このアバターを選択');
      button.setAttribute('aria-label',locked?button.title:emoji+'を選択');
      button.setAttribute('aria-pressed', String(emoji === me.avatar));
      button.addEventListener('click', () => player.update({ avatar: emoji }));
      $('#arcadeAvatars').append(button);
    });
    $('#arcadeFrames').replaceChildren();
    player.FRAMES.forEach(frame => {
      const button = node('button', 'arcade-frame-option');
      const locked=!!me.loggedOut||!player.canFrame(frame.id);button.type='button';button.disabled=locked;button.title=locked?(frame.admin?'運営者限定':'シークレット / レベル '+frame.level+'で解放'):frame.name;
      button.setAttribute('aria-pressed', String(frame.id === me.frame));
      button.setAttribute('aria-label',locked?button.title:frame.name+'のフレームを選択');
      const preview = node('span','arcade-frame-preview',locked?'🔒':me.avatar);preview.dataset.frame=locked&&(frame.secret||frame.admin)?'classic':frame.id;button.append(preview,node('small','',locked?(frame.admin?'運営者限定':(frame.secret?'???':frame.name)+' / Lv.'+frame.level):frame.name+(frame.id===me.frame?' · 選択中':'')));
      button.addEventListener('click', () => player.update({ frame: frame.id }));
      $('#arcadeFrames').append(button);
    });
    $('#arcadeMissionDate').textContent = player.day().replaceAll('-', '/');
    $('#arcadeMissions').replaceChildren();
    player.missions().forEach(mission => {
      const item = node('div', 'arcade-mission');
      const top = node('div', 'arcade-mission-top');
      const icon = node('span', 'arcade-mission-icon', mission.icon);
      const details = node('div', 'arcade-mission-copy');
      details.append(node('strong', '', mission.title), node('small', '', mission.description));
      const action = node('button', 'arcade-claim', mission.claimed ? '受取済' : mission.current >= mission.target ? '+' + mission.bonus + ' XP' : mission.current + ' / ' + mission.target);
      if(mission.game && mission.current<mission.target) {
        const go=node('a','journey-go','遊ぶ →');
        go.href=gameIcons[mission.game].href;
        go.setAttribute('aria-label',gameIcons[mission.game].name+'を遊ぶ');
        details.append(go);
      }
      action.type = 'button'; action.disabled = !!me.loggedOut || mission.claimed || mission.current < mission.target;
      action.addEventListener('click', () => player.claim(mission.id));
      top.append(icon, details, action);
      const track = node('div', 'arcade-mission-track'); const fill = node('span', '');
      fill.style.width = 100 * mission.current / mission.target + '%'; track.append(fill);
      item.append(top, track); $('#arcadeMissions').append(item);
    });
    const badges = player.achievements();
    const earned = badges.filter(badge => badge.earned).length;
    $('#arcadeAchievementCount').textContent = earned + ' / ' + badges.length + ' 獲得';
    const visible=journey?journey.update(me,badges):badges;
    $('#arcadeAchievements').replaceChildren(...visible.map(badge => {
      const item = node('li', 'arcade-badge' + (badge.earned ? ' earned' : ''));
      const icon = node('span', 'arcade-badge-icon', badge.icon);
      icon.setAttribute('aria-hidden', 'true');
      const copy = node('div', 'arcade-badge-copy');
      copy.append(node('strong', '', badge.title), node('small', '', badge.hint));
      if(journey) {
        const game=gameIcons[badge.game];
        if(game) icon.textContent=game.icon;
        item.dataset.rarity=badge.rarity;
        copy.append(node('small','', (game?game.name+' · ':'')+badge.rarity));
        if(badge.earned) copy.append(node('small','',journey.dateLabel(me.journey.earned[badge.id])));
      }
      const progress=journey && !badge.hidden ? badge.current+' / '+badge.target : '未獲得';
      item.append(icon,copy,node('span','arcade-badge-state',badge.earned?'獲得済み':progress));
      return item;
    }));
  }
  const adminBadge=()=>node('small','asobi-admin-badge','運営者 · ADMIN');
  const rankLabels={week:'週間',month:'月間',all:'累計'};
  const historyKey=me=>'asobiroom.xp-ranks.v1.'+me.id;
  const validRank=n=>Number.isInteger(n)&&n>0&&n<=20;
  function rankHistory(me) {
    try {
      const data=JSON.parse(localStorage.getItem(historyKey(me))||'{}');
      if(data && typeof data==='object' && !Array.isArray(data)) return data;
    } catch {}
    return {};
  }
  // Only keep two local observations and the best rank for each period.
  // A cached result must not become a fresh observation after a network error.
  function personalRank(me,rank,fresh) {
    const history=rankHistory(me);
    const today=jstDay(Date.now());
    const record=history[period]||{};
    let prior=record.day===today-1 ? record.last : record.day===today ? record.prior : null;
    const start=new Date(today*86400000);
    if((period==='week' && start.getUTCDay()===1) || (period==='month' && start.getUTCDate()===1)) prior=null;
    const high=validRank(record.high)?Math.min(record.high,rank):rank;
    if(fresh && (record.day!==today || record.last!==rank)) {
      history[period]={day:today,last:rank,prior:validRank(prior)?prior:null,high};
      try{localStorage.setItem(historyKey(me),JSON.stringify(history));}catch{}
    }
    const diff=validRank(prior)?prior-rank:null;
    return '自己最高 '+high+'位 · 前日比 '+(diff===null?'—':diff===0?'変動なし':(diff>0?'↑':'↓')+Math.abs(diff)+'位');
  }
  function showHighRanks(me) {
    const history=rankHistory(me);
    const lines=Object.entries(rankLabels).filter(([key])=>validRank(history[key]?.high)).map(([key,label])=>label+' '+history[key].high+'位');
    $('#journeyRank').textContent=lines.length?'この端末で確認したXP最高順位　'+lines.join(' · '):'';
  }
  const rankSummary=$('#arcadeMyRank');
  let around=false;
  function rankView(fresh=false) {
    const area=$('#arcadeLeaderboard');
    area.replaceChildren();
    rankSummary.replaceChildren();
    rankSummary.hidden=true;
    if (!lastRanks.length) { area.append(node('p', 'arcade-empty', 'この期間の記録はまだありません。')); return; }
    const me=player.get();
    // No public player IDs. Only highlight an unambiguous account name that
    // has been confirmed during this session. Masked rows never match.
    const matches=lastRanks.filter(r=>r.name===me.name);
    const myIndex=player.confirmedName?.()===me.name && me.name!=='非公開ユーザー' && matches.length===1 ? lastRanks.indexOf(matches[0]) : -1;
    const ranks=[];
    for(const [index,r] of lastRanks.entries()) {
      ranks.push(index && lastRanks[index-1].xp===r.xp ? ranks[index-1] : index+1);
    }
    if(myIndex!==-1) {
      const mine=lastRanks[myIndex], rank=ranks[myIndex];
      const gap=rank>1 ? ' · あと '+number(lastRanks[rank-2].xp-mine.xp+1)+' XP で一つ上の得点を突破' : '';
      const summary=node('div','');
      summary.append(node('strong','',rankLabels[period]+' '+rank+'位　'+number(mine.xp)+' XP'),
        node('small','',personalRank(me,rank,fresh)+gap));
      rankSummary.append(summary);
      if(lastRanks.length>5){
        const toggle=node('button','',around?'上位全体':'前後2人');
        toggle.type='button';
        toggle.setAttribute('aria-pressed',String(around));
        toggle.onclick=()=>{around=!around;rankView();rankSummary.querySelector('button')?.focus({preventScroll:true});};
        rankSummary.append(toggle);
      }
      rankSummary.hidden=false;
      showHighRanks(me);
    }
    lastRanks.forEach((r,i)=>{
      if(around && myIndex!==-1 && Math.abs(i-myIndex)>2) return;
      const rank=ranks[i], row=node('div','arcade-rank');
      const name=node('strong','arcade-rank-name',player.publicName(r.name));
      const avatar=publicAvatar('arcade-rank-avatar',r.avatar);
      const position=node('span','arcade-rank-pos',rank+'位');
      if(rank<=3) position.dataset.medal=String(rank);
      row.append(position,avatar,name,node('b','arcade-rank-xp',number(r.xp)+' XP'));
      if(r.role==='admin') name.append(adminBadge());
      if(i===myIndex){
        row.dataset.mine='true';
        const title=ledger?.items.find(x=>x.id===me.journey?.outfit?.title && Object.hasOwn(me.journey.earned,x.award));
        name.append(node('small','',title?.name || 'あなた'));
        player.applyIcon?.(avatar,me);
      }
      area.append(row);
    });
  }
  function feedView() {
    const area = $('#arcadeFeed'); area.replaceChildren();
    const visible = lastFeed.filter(item=>item && item.action==='start' && gameIcons[item.game] && Number.isFinite(new Date(item.created).getTime()));
    if (!visible.length) { area.append(node('p', 'arcade-empty', '公開プレイの速報はまだありません。')); return; }
    for(const item of visible){
      const game = gameIcons[item.game]; if (!game) continue;
      const row = node('div', 'arcade-feed-item');
      row.append(publicAvatar('arcade-feed-icon', item.avatar));
      const copy = node('div', 'arcade-feed-copy');
      copy.append(node('strong', '', player.publicName(item.name)), node('span', '', game.icon + ' ' + game.name + 'をプレイ！'));
      if(item.role==='admin')copy.querySelector('strong').append(adminBadge());
      row.append(copy, node('time', '', new Date(item.created).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' })));
      area.append(row);
    }
  }
  // Polls may be coalesced. A manual/period/profile refresh queued during a
  // feed request must always receive the leaderboard for the latest period.
  // When the library hides the ranking, request only the public feed.
  // The profile and search screens need neither query. In the classic
  // layout (both panels visible), keep the original refresh cadence.
  const rankSection=$('#arcadeRankings');
  const feedSection=$('#arcadeFeed').closest?.('.arcade-card');
  const rankVisible=()=>!hub.hidden && !rankSection.hidden;
  async function refresh(forceRanks = true) {
    if(document.hidden || (!rankVisible() && (hub.hidden || feedSection?.hidden))) return;
    if (loading) {
      if (forceRanks) pendingRefresh = true;
      return;
    }
    loading = true;
    const requestedPeriod = period, started = Date.now();
    const feedOnly = !rankVisible() || (!forceRanks && !ranksDue(started));
    if (!feedOnly) {
      rankDirty = false; ticks = 0;
      $('#arcadeNetworkStatus').textContent = '更新中…';
      if (rankingsByPeriod.has(requestedPeriod)) {
        lastRanks = rankingsByPeriod.get(requestedPeriod); rankView();
      } else $('#arcadeLeaderboard').textContent = 'ランキングを取得中…';
    }
    try {
      void player.flush().catch(()=>{});
      const data = await player.community(requestedPeriod, { feedOnly });
      if (period !== requestedPeriod) return;
      if (!Array.isArray(data.feed)) throw Error('missing feed');
      lastFeed = data.feed;
      feedLoaded = true; feedView(); lastRefresh = Date.now();
      // A legacy Worker may send both. A feed-only response must never
      // clear, or advance the update timestamp of, the last good ranking.
      if (feedOnly) return;
      if (!Array.isArray(data.leaderboard)) throw Error('missing leaderboard');
      lastRanks = data.leaderboard.filter(r => r && typeof r.name==='string' && Number.isSafeInteger(r.xp) && r.xp>=0).slice(0,20);
      rankingsByPeriod.set(requestedPeriod, lastRanks);
      lastRanksStarted = started; rankView(true);
      $('#arcadeNetworkStatus').textContent = '更新：' + new Date(lastRefresh).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tokyo'}) + '（日本時間）';
    } catch {
      if (period === requestedPeriod) {
        if (!feedOnly) {
          rankDirty = true;
          const cached = rankingsByPeriod.has(requestedPeriod);
          $('#arcadeNetworkStatus').textContent = cached ? '接続できません。前回取得したランキングを表示中。' : '接続できません。更新をお試しください。';
          if (!cached) $('#arcadeLeaderboard').textContent = 'ランキングを取得できませんでした。';
        }
        if (!feedLoaded) $('#arcadeFeed').textContent = '速報を取得できませんでした。';
      }
    } finally {
      loading = false;
      if (pendingRefresh || period !== requestedPeriod) { pendingRefresh = false; void refresh(); }
    }
  }
  let backupURL=null;
  $('#arcadeBackupCreate').onclick=async()=>{const button=$('#arcadeBackupCreate');button.disabled=true;$('#arcadeBackupStatus').textContent='プロフィールを保存してキーを発行中…';try{const result=await player.createBackup();$('#arcadeBackupKey').value=result.key;$('#arcadeBackupResult').hidden=false;if(backupURL)URL.revokeObjectURL(backupURL);backupURL=URL.createObjectURL(new Blob(['asobiroom プロフィール引き継ぎキー\n'+result.name+'\n'+result.key+'\n\n他人に渡さないでください。一度復元すると無効になります。復元後は新しいキーを発行してください。'],{type:'text/plain;charset=utf-8'}));$('#arcadeBackupDownload').href=backupURL;$('#arcadeBackupStatus').textContent='キーを端末の外へ保管してください。以前のキーは無効になりました。'+(result.journeyAccepted?'':'新しい実績・装飾の保存は確認できていません。');}catch(error){$('#arcadeBackupStatus').textContent=error.message;}finally{button.disabled=!!player.get().loggedOut;}};
  $('#arcadeBackupCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('#arcadeBackupKey').value);$('#arcadeBackupStatus').textContent='コピーしました。安全な場所へ保管してください。';}catch{$('#arcadeBackupKey').focus();$('#arcadeBackupKey').select();$('#arcadeBackupStatus').textContent='キーを選択しました。コピーするかテキストで保存してください。';}};
  $('#arcadeRestoreForm').addEventListener('submit',async event=>{event.preventDefault();const button=event.submitter||$('#arcadeRestoreForm button');button.disabled=true;$('#arcadeBackupStatus').textContent='プロフィールを復元中…';try{await player.restoreBackup($('#arcadeRestoreKey').value);$('#arcadeRestoreKey').value='';$('#arcadeBackupKey').value='';$('#arcadeBackupResult').hidden=true;$('#arcadeBackupStatus').textContent='引き継ぎました。前の端末はログアウトし、このキーは使用済みになりました。新しいキーを発行してください。';render();void refresh();}catch(error){$('#arcadeBackupStatus').textContent=error.message;}finally{button.disabled=false;}});
  $('#arcadeStartGuest').onclick=()=>{player.startGuest();$('#arcadeBackupKey').value='';$('#arcadeBackupResult').hidden=true;render();};
  $('#arcadeCommunityPublish').addEventListener('change',event=>{player.setCommunityPublish?.(event.target.checked);render();void refresh();});
  $('#arcadeProfileForm').addEventListener('submit',async event=>{
    event.preventDefault();const button=event.submitter||$('#arcadeProfileForm button');button.disabled=true;$('#arcadeNameStatus').textContent='名前の重複を確認中…';
    try{await player.updateName($('#arcadeName').value);$('#arcadeNameStatus').textContent='ニックネームを保存しました。';$('#arcadeName').blur();render();void refresh();}catch(error){$('#arcadeNameStatus').textContent=error.message;}finally{button.disabled=false;}
  });
  hub.querySelectorAll('[data-period]').forEach(button => button.addEventListener('click', () => {
    period = button.dataset.period;
    rankSummary.hidden=true; around=false;
    if (rankingsByPeriod.has(period)) { lastRanks = rankingsByPeriod.get(period); rankView(); }
    else $('#arcadeLeaderboard').textContent = 'ランキングを取得中…';
    $('#arcadeNetworkStatus').textContent = '更新中…';
    hub.querySelectorAll('[data-period]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
    void refresh();
  }));
  $('#arcadeReload').addEventListener('click', () => refresh());
  $('#arcadeRandom').addEventListener('click', () => {
    const button = $('#arcadeRandom'); button.disabled = true;
    const games = Object.values(gameIcons); let spins = 0;
    const timer = setInterval(() => {
      const chosen = games[Math.floor(Math.random() * games.length)];
      button.textContent = chosen.icon + ' ' + chosen.name;
      if (++spins >= 10) { clearInterval(timer); setTimeout(() => { location.href = chosen.href; }, 420); }
    }, 110);
  });
  let installPrompt;
  addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; $('#arcadeInstall').textContent = '📲 asobiroom をインストール'; });
  $('#arcadeInstall').addEventListener('click', async () => {
    if (installPrompt) { const prompt = installPrompt; installPrompt = null; await prompt.prompt(); }
    else { $('#arcadeInstallHelp').classList.toggle('arcade-highlight'); $('#arcadeInstallHelp').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  });
  let activeAccount=player.confirmedName?.();
  addEventListener('asobi:player-updated', ()=>{
    render();
    const name=player.confirmedName?.();
    if(activeAccount!==name){
      activeAccount=name;
      if(rankingsByPeriod.has(period)) {
        lastRanks=rankingsByPeriod.get(period);
        rankView();
      }
    }
  });
  addEventListener('storage',event=>{if(event.key==='asobiroom-player-v1')render();});
  render();
  function observePanels() {
    if(profilePending) render();
    if(window.MutationObserver) {
      const visible=new MutationObserver(()=>{
        if(profilePending&&!hub.hidden&&!profileSection.hidden) render();
      });
      for(const el of [hub,profileSection]) visible.observe(el,{attributes:true,attributeFilter:['hidden']});
    } else {
      addEventListener('hashchange',()=>setTimeout(render,0));
    }
    if(window.MutationObserver) {
      const observer=new MutationObserver(()=>{
        if((rankVisible() && ranksDue(Date.now())) || !feedLoaded || Date.now()-lastRefresh>=20000) {
          void refresh(rankVisible() && ranksDue(Date.now()));
        }
      });
      for(const el of [hub,rankSection,feedSection]) if(el) observer.observe(el,{attributes:true,attributeFilter:['hidden']});
    }
    void refresh();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',observePanels,{once:true});
  else observePanels();
  setInterval(()=>{render();},60000);
  // Keep the 20 s feed cadence. Every third visible tick refreshes XP,
  // including when a previous fetch took a few milliseconds to finish.
  setInterval(() => {
    if (document.hidden) return;
    ticks = (ticks + 1) % 3;
    void refresh(ticks === 0);
  }, 20000);
  const refreshOnReturn = () => {
    if (!document.hidden && (Date.now() - lastRefresh > 3000 || rankDirty)) void refresh(false);
  };
  addEventListener('focus',refreshOnReturn);document.addEventListener('visibilitychange',refreshOnReturn);addEventListener('pageshow',refreshOnReturn);
  let sentTimer;
  function refreshAfterSave() {
    rankDirty = true;
    clearTimeout(sentTimer);
    sentTimer = setTimeout(() => { if (!document.hidden && rankDirty) void refresh(); }, 500);
  }
  addEventListener('asobi:community-sent', refreshAfterSave);
  addEventListener('asobi:appearance-saved', refreshAfterSave);
  // This optional panel requires both a dedicated DEV endpoint and a
  // confirmed same-origin session. Ordinary and offline profiles stay intact.
  if (window.ASOBIROOM_FRIENDS_DEV===true &&
      (['localhost','127.0.0.1'].includes(location.hostname) || location.origin==='https://asobiroom-dev.aza106302.workers.dev') &&
      new URL(window.asobiApi?.('/api/player')||'/api/player',location.href).origin===location.origin) {
    const invite=/^#friend=([A-F0-9]{20})$/.exec(location.hash)?.[1];
    if(invite) history.replaceState(history.state,'','#arcadeProfile');
    let loadingFriends=false;
    function loadFriends(){
      if(loadingFriends || location.hash!=='#arcadeProfile' || !player.confirmedName?.())return;
      loadingFriends=true;
      import('./home-friends.js').then(({mountFriends})=>{
        mountFriends(player,$('#arcadeProfile'),publicAvatar,invite);
      }).catch(()=>{loadingFriends=false;});
    }
    addEventListener('hashchange',loadFriends);
    addEventListener('asobi:player-updated',loadFriends);
    loadFriends();
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/service-worker.js',{updateViaCache:'none'}).catch(() => {});
})();
