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
        <div class="arcade-identity"><span class="arcade-avatar" id="arcadeAvatar">🐣</span><div class="arcade-identity-meta"><span class="arcade-level" id="arcadeLevel">LEVEL 1</span><strong id="arcadeDisplayName">ゲスト</strong><span id="arcadeXp">0 XP</span></div></div>
        <div class="arcade-xpbar" role="progressbar" aria-label="次のレベルまでの経験値" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="arcadeXpBar"><span id="arcadeXpFill"></span></div><p class="arcade-small" id="arcadeNextLevel">次のレベルまで 50 XP</p>
        <div class="arcade-profile-metrics" aria-label="プレイ記録"><div><strong id="arcadePlayedCount">0</strong><small>遊んだ作品</small></div><div><strong id="arcadeClearCount">0</strong><small>クリア回数</small></div><div><strong id="arcadeTotalStarts">0</strong><small>総プレイ回数</small></div></div>
        <details class="arcade-game-history"><summary>作品別プレイ記録</summary><div id="arcadeGameHistory"></div></details>
        <form id="arcadeProfileForm"><label class="arcade-label" for="arcadeName">ニックネーム</label><div class="arcade-name-row"><input id="arcadeName" maxlength="16" autocomplete="nickname" placeholder="16文字以内"><button type="submit">保存</button></div><p class="arcade-small" id="arcadeNameStatus" role="status" aria-live="polite">名前は全プレイヤー共通で重複できません。個人情報を使わないでね。</p></form>
        <div class="arcade-label">アバター（レベルで解放）</div><div class="arcade-avatars" id="arcadeAvatars"></div>
        <div class="arcade-label">アイコンのフレーム</div><p class="arcade-small arcade-frame-hint">好きな組み合わせを選んで、自分だけのアイコンにしよう。</p><div class="arcade-frames" id="arcadeFrames" role="group" aria-label="アイコンのフレームを選択"></div>
        <div class="arcade-auto-note"><label><input type="checkbox" id="arcadeCommunityPublish"> プレイ速報・総合ランキングに参加する</label><small>オンの場合は新しいプレイ開始とクリアを名前・アイコンとともに送信します。オフにしても端末のレベル・実績・匿名集計は続きます。設定はこのブラウザに保存されます。すでに公開した記録は残ります。ゲーム別ランキングへの参加条件は作品ごとに異なります。<a href="/privacy-policy.html">詳しくはこちら</a></small></div>
        <p id="arcadeSessionStatus" class="arcade-small" role="status"></p>
        <details class="arcade-backup"><summary>🔑 プロフィールのバックアップ・引き継ぎ</summary><p class="arcade-small">名前・XP・プレイ数・実績・装備を保存。キーは他人に渡さず、端末の外へ控えてください。ゲーム個別の途中セーブは含みません。</p><button type="button" id="arcadeBackupCreate">バックアップキーを発行</button><div id="arcadeBackupResult" hidden><label for="arcadeBackupKey" class="arcade-label">今回のキー（この画面で控えてください）</label><textarea id="arcadeBackupKey" readonly rows="3" spellcheck="false"></textarea><div class="arcade-backup-actions"><button type="button" id="arcadeBackupCopy">コピー</button><a id="arcadeBackupDownload" download="asobiroom-profile-backup.txt">テキストで保存</a></div></div><p class="arcade-small">新しく発行すると以前のキーは無効になります。発行後のプロフィールも接続中に自動保存。復元は一度限りで、以前の端末はログアウトします。復元後に新しいキーを発行してください。</p><form id="arcadeRestoreForm"><label for="arcadeRestoreKey" class="arcade-label">別の端末・消去前のプロフィールを復元</label><textarea id="arcadeRestoreKey" rows="3" placeholder="ASOBI-…" autocomplete="off" spellcheck="false" required></textarea><button type="submit">この端末に引き継ぐ</button></form><button id="arcadeStartGuest" type="button" hidden>新しいゲストで遊ぶ</button><p id="arcadeBackupStatus" class="arcade-small" role="status" aria-live="polite"></p></details>
      </article>
      <article class="arcade-card"><div class="arcade-card-top"><h3>📅 今日のミッション</h3><span class="arcade-chip" id="arcadeMissionDate"></span></div><p class="arcade-muted">毎日0時（日本時間）に新しいミッション！ 達成したら受け取ろう。</p><div id="arcadeMissions" class="arcade-missions"></div></article>
      <article class="arcade-card arcade-collection">
        <div class="arcade-card-top"><h3>全作品共通の実績</h3><span class="arcade-chip" id="arcadeAchievementCount"></span></div>
        <p class="arcade-muted">遊んだ回数やクリア数に応じて集まります。「ミッション上手」は、達成したミッションのXPを受け取ると1つ進みます。</p>
        <ul class="arcade-achievements" id="arcadeAchievements"></ul>
      </article>
      <article class="arcade-card" id="arcadeRankings"><div class="arcade-card-top"><h3>🥇 みんなの総合ランキング</h3><button type="button" class="arcade-reload" id="arcadeReload">↻ 更新</button></div><div class="arcade-periods" role="group" aria-label="ランキング期間"><button type="button" data-period="week" aria-pressed="true">今週</button><button type="button" data-period="month" aria-pressed="false">今月</button><button type="button" data-period="all" aria-pressed="false">累計</button></div><p class="arcade-small" id="arcadeNetworkStatus" role="status">ランキングを取得中…</p><div id="arcadeLeaderboard" class="arcade-leaderboard" aria-live="polite">読み込み中…</div><p class="arcade-small">ランキングXPはサーバーで集計したプレイ・クリアの経験値です。ミッション報酬や1日の集計上限により、プロフィールのレベル用XPとは異なる場合があります。プロフィールで新規参加を停止できます。</p><p class="arcade-small"><a href="/contact.html">不適切な名前の通報・削除依頼はこちら</a></p></article>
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

  function render() {
    const me=player.get();$('#arcadeSessionStatus').textContent=me.loggedOut?'ほかの端末へ引き継がれたためログアウトしました。キーで復元するか、新しいゲストで始めてください。':'この端末で接続中 · プロフィールは自動保存';$('#arcadeBackupCreate').disabled=!!me.loggedOut;$('#arcadeStartGuest').hidden=!me.loggedOut;$('#arcadeProfileForm button').disabled=!!me.loggedOut;
    $('#arcadeCommunityPublish').checked=player.publishCommunity?.()??true;$('#arcadeCommunityPublish').disabled=!!me.loggedOut;
    $('#arcadeAvatar').textContent = me.avatar;
    $('#arcadeAvatar').dataset.frame = me.frame;
    $('#arcadeDisplayName').textContent = me.name; if(me.role==='admin')$('#arcadeDisplayName').append(adminBadge());
    $('#arcadeLevel').textContent = 'LEVEL ' + me.level;
    $('#arcadeXp').textContent = 'レベル用 '+number(me.xp) + ' XP · ' + number(me.starts) + ' プレイ';
    const width = 100 * (me.xp - me.currentLevelXp) / (me.nextLevelXp - me.currentLevelXp);
    $('#arcadeXpFill').style.width = Math.max(0, Math.min(width, 100)) + '%';
    $('#arcadeXpBar').setAttribute('aria-valuenow', String(Math.round(Math.max(0,Math.min(width,100)))));
    $('#arcadeNextLevel').textContent = 'レベル ' + (me.level + 1) + ' まで ' + number(me.nextLevelXp - me.xp) + ' XP';
    const played=Object.entries(gameIcons).map(([id,game])=>({game,count:Math.max(0,Number(me.games?.[id])||0)})).sort((a,b)=>b.count-a.count);
    $('#arcadePlayedCount').textContent=played.filter(x=>x.count>0).length+' / '+played.length;
    $('#arcadeClearCount').textContent=number(me.clears);
    $('#arcadeTotalStarts').textContent=number(me.starts);
    const history=$('#arcadeGameHistory'); history.replaceChildren();
    for(const {game,count} of played){const link=node('a','arcade-history-row');link.href=game.href;link.append(node('span','',game.icon+' '+game.name),node('strong','',number(count)+' 回'));history.append(link);}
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
      action.type = 'button'; action.disabled = mission.claimed || mission.current < mission.target;
      action.addEventListener('click', () => player.claim(mission.id));
      top.append(icon, details, action);
      const track = node('div', 'arcade-mission-track'); const fill = node('span', '');
      fill.style.width = 100 * mission.current / mission.target + '%'; track.append(fill);
      item.append(top, track); $('#arcadeMissions').append(item);
    });
    const badges = player.achievements();
    const earned = badges.filter(badge => badge.earned).length;
    $('#arcadeAchievementCount').textContent = earned + ' / ' + badges.length + ' 獲得';
    $('#arcadeAchievements').replaceChildren(...badges.map(badge => {
      const item = node('li', 'arcade-badge' + (badge.earned ? ' earned' : ''));
      const icon = node('span', 'arcade-badge-icon', badge.icon);
      icon.setAttribute('aria-hidden', 'true');
      const copy = node('div', 'arcade-badge-copy');
      copy.append(node('strong', '', badge.title), node('small', '', badge.hint));
      item.append(icon, copy, node('span', 'arcade-badge-state', badge.earned ? '獲得済み' : '未獲得'));
      return item;
    }));
  }
  const adminBadge=()=>node('small','asobi-admin-badge','運営者 · ADMIN');
  function rankView() {
    const area = $('#arcadeLeaderboard'); area.replaceChildren();
    if (!lastRanks.length) { area.append(node('p', 'arcade-empty', 'まだランクインした人はいません。最初の挑戦者になろう！')); return; }
    lastRanks.forEach((r, i) => {
      const row = node('div', 'arcade-rank');
      row.append(node('span', 'arcade-rank-pos', i < 3 ? ['🥇', '🥈', '🥉'][i] : String(i + 1)), publicAvatar('arcade-rank-avatar', r.avatar), node('strong', 'arcade-rank-name', player.publicName(r.name)), node('b', 'arcade-rank-xp', number(r.xp) + ' XP'));
      if(r.role==='admin')row.querySelector('.arcade-rank-name').append(adminBadge());area.append(row);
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
  async function refresh(forceRanks = true) {
    if (loading) {
      if (forceRanks) pendingRefresh = true;
      return;
    }
    loading = true;
    const requestedPeriod = period, started = Date.now();
    const feedOnly = !forceRanks && !ranksDue(started);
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
      lastRanks = data.leaderboard.filter(r => r && Number.isFinite(Number(r.xp)));
      rankingsByPeriod.set(requestedPeriod, lastRanks);
      lastRanksStarted = started; rankView();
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
  $('#arcadeBackupCreate').onclick=async()=>{const button=$('#arcadeBackupCreate');button.disabled=true;$('#arcadeBackupStatus').textContent='プロフィールを保存してキーを発行中…';try{const result=await player.createBackup();$('#arcadeBackupKey').value=result.key;$('#arcadeBackupResult').hidden=false;if(backupURL)URL.revokeObjectURL(backupURL);backupURL=URL.createObjectURL(new Blob(['asobiroom プロフィール引き継ぎキー\n'+result.name+'\n'+result.key+'\n\n他人に渡さないでください。一度復元すると無効になります。復元後は新しいキーを発行してください。'],{type:'text/plain;charset=utf-8'}));$('#arcadeBackupDownload').href=backupURL;$('#arcadeBackupStatus').textContent='キーを端末の外へ保管してください。以前のキーは無効になりました。';}catch(error){$('#arcadeBackupStatus').textContent=error.message;}finally{button.disabled=!!player.get().loggedOut;}};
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
  addEventListener('asobi:player-updated', render);
  addEventListener('storage',event=>{if(event.key==='asobiroom-player-v1')render();});
  render(); void refresh();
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
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/service-worker.js',{updateViaCache:'none'}).catch(() => {});
})();
