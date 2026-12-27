// Reuse the checked-in catalogue, progress engine, and profile view. A change
// to their source boundaries requires review before publishing a new preview.
function between(s,begin,end) {
  const left=s.indexOf(begin),right=s.indexOf(end,left+1);
  if(left<0 || right<0)throw Error('Missing boundary '+begin+' / '+end);
  return s.slice(left,right);
}
export function devPlayer(read) {
  let src=read('asobi-player.js').toString();
  const consent="location.pathname==='/dev/home-library/' && window.devSocialOptIn===true";
  src=src.replace(between(src,'  async function flush(){','  // Count visible time'), '  async function flush(){}\n')
    .replace(between(src,'  async function community(', '  window.asobiPlayer ='), '')
    .replace('update, community, flush','update, flush')
    .replace(between(src,"  addEventListener('online',flush);","addEventListener('storage',event=>{if(![KEY"),'  ')
    .replace(between(src,'  setInterval(()=>{if(!document.hidden&&!state.loggedOut)','  settle();save();'),'')
    .replace("KEY+'-session'","KEY+'-social-v1-session'")
    .replace('asobiroom-community-pending-v1','asobiroom-dev-social-pending-v1')
    .replace(/  const identityAPI=.*?;\n/,"  const identityAPI='/dev/platform/social/player';\n")
    .replace(/  const API = .*?;\n/,'')
    .replace('async function syncIdentity(){','async function syncIdentity(){if(!('+consent+'))return snapshot();')
    .replace("const ctl=new AbortController();","if(!("+consent+"))throw Error('先にDEV同期を開始してください。');const ctl=new AbortController();")
    .replaceAll("credentials:'omit'","credentials:'same-origin'")
    .replace(between(src,"    if (!localOnly && GAMES[game]) devTelemetry", "    if(state.loggedOut)return;"),"    localOnly=true;\n")
    .replace(/href: '(\/[^']+)'/g,(_,href)=>"href: '"+(href==='/kyudo.html'?'/dev/kyudo/':'/dev/refresh'+href)+"'");
  if(/analytics\.|devTelemetry\.|presence\.|\/api\/|credentials:'omit'/.test(src))throw Error('Unexpected transport');
  return read('asobi-progress.js').toString().replace('bestLabel,style,goals','bestLabel,style,goals,records')+'\n;\n'+src+'\n;\n'+read('ops/dev-recap.js');
}
export function devView(read) {
  const s=read('home-community.js').toString();
  return ('export function mount(main){\n'+between(s,'  const player =','    <div class="arcade-heading">')
    .replace("  const main = document.querySelector('main');",'')
    +between(s,'    <div class="arcade-grid">','      <article class="arcade-card" id="arcadeRankings">')
    +'</div>`;\n'+between(s,'  main.append(hub);','  let period =')
    +between(s,'  function profileView','  function personalRank')
    +between(s,'  function showHighRanks','  const rankSummary=')
    +between(s,'  let backupURL=null;', "  hub.querySelectorAll('[data-period]')")
    +`
  addEventListener('asobi:player-updated',render);
  render();
  return {publicAvatar,render};
}`).replaceAll('void refresh();','').replace('document.activeElement','main.getRootNode().activeElement')
    .replace(/        <div class="arcade-auto-note">.*\n/,'')
    .replace(/    \$\('#arcadeCommunityPublish'\).*\n/g,'')
    .replace(/  \$\('#arcadeCommunityPublish'\).*\n/g,'');
}
export function devFriends(read) {
  return read('home-friends.js').toString().replace("'/api/friends'","'/dev/platform/social/friends'")
    .replace("credentials:'omit'","credentials:'same-origin'").replace(" || location.hash!=='#arcadeProfile'",'')
    .replace('document.head.append(style);','profile.getRootNode().append(style);')
    .replace("location.origin+'/#friend='+code","location.origin+'/dev/home-library/#f'+btoa(String.fromCharCode(...code.match(/../g).map(b=>parseInt(b,16)))).replaceAll('+','-').replaceAll('/','_').slice(0,14)")
    .replace(/const games=.*;/,"const games={'grand-prix':'グランプリ',kyudo:'弓道'};")
    .replace('link.href=player.GAMES[message.game].href;', "link.href=message.game==='grand-prix'?'/dev/platform/grand-prix/#'+message.room:player.GAMES[message.game].href;")
    .replace("room=input('ルーム番号8文字',8)", "room=input('GP 6桁・弓道 8文字',8)")
    .replace(":/^[0-9A-F]{8}$/).test(code)",":/^[0-9]{6}$/).test(code)")
    .replace('作品に合ったルーム番号を8文字で入力してください。','グランプリは数字6桁、弓道は英数字8文字です。')
    .replace("ボウリングの公開自己ベスト","ボウリングの通常自己ベスト")
    .replace("通常ルールの公開自己ベスト","同期した通常ルールの自己ベスト")
    .replace('if(invite){root.open=true;root.scrollIntoView({block:\'start\'});}','root.open=true;')
    .replace("if(!root.isConnected){forget();return;}","if(!root.isConnected){forget();profile.querySelector('.arcade-game-history').textContent='フレンドを読み込めません。再同期してください。';return;}");
}
