// Apply against the current authenticated portal, never a checked-in copy of its unrelated modules.
export function mount(worker,control){
  function change(src,before,after){
    if(src.split(before).length!==2)throw Error('DEV layout changed, review the integration before deploying.');
    return src.replace(before,()=>after);
  }
  // Home page HTML is stored as a JavaScript string literal by the portal.
  const escaped=t=>JSON.stringify(t).slice(1,-1);
  const replaceHome=(a,b)=>{worker=change(worker,escaped(a),escaped(b));};
  const nav='<a href="#social"><b>↗</b>SNS</a>';
  const overview='<a class="current" href="#overview"><b>▦</b>Overview</a>';
  replaceHome(nav,'');
  replaceHome(overview,overview+'<a href="/dev/control/social/"><b>↗</b>SNS投稿管理</a>');
  replaceHome('<h3>Social / Owner</h3>','<h3>SNSアカウント</h3>');
  replaceHome('<p class="muted">SNS投稿はオーナーが手動で実施。OPSは休止中。</p>',
    '<a class="tile" href="https://www.youtube.com/@asobiroom531"><span class="icon">YT</span><span><b>YouTube</b><small>@asobiroom531</small></span><span class="tail">↗</span></a><div class="actions"><a class="btn" href="/dev/control/social/">SNS投稿管理を開く →</a></div>');
  const builds='<section class="panel" id="builds"><style>#builds .game-grid';
  const strip='<section class="panel social-overview"><style>.social-overview{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;border-left:3px solid #65e2bd}.social-overview h3{margin:0}.social-overview .muted{margin:4px 0 0;font-size:13px}.social-overview .btn{font-size:13px}.social-overview .actions{margin:0}.social-overview .btn:hover{border-color:#65e2bd}@media(max-width:600px){.social-overview{gap:10px}.social-overview .actions{display:grid;grid-template-columns:1fr 1fr;width:100%}.social-overview .btn{padding:8px 4px}}</style><div><h3>SNSと集客</h3><p class="muted">Instagram・X・YouTube の投稿予定、公開結果、残り枠</p></div><div class="actions"><a class="btn primary" href="/dev/control/social/">SNS投稿管理 →</a><a class="btn" href="/dev/control/acquisition/">集客・検索分析</a></div></section>';
  replaceHome(builds,strip+builds);
  control="import {socialResponse} from './social-panel.mjs';\n"+control;
  control=change(control,"['','総合ダッシュボード'],","['','総合ダッシュボード'],['social','SNS投稿管理'],");
  const entry="if(!menus.some(x=>x[0]===page))";
  control=change(control,entry,"if(page==='social'||page.startsWith('social/'))return socialResponse(req,env);"+entry);
  return {worker,control};
}
