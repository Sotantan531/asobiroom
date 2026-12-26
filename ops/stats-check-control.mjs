// Patch only the authenticated control module of the current DEV revision.
// The caller must preserve the other modules, existing DB and secret bindings.
export function mountStatsCheck(source) {
  const menu = "['acquisition','集客・検索分析']";
  const route = "if(page==='social'||page.startsWith('social/'))";
  if ([menu,route].some(s=>source.split(s).length!==2) || source.includes('stats-check')) {
    throw Error('Unexpected DEV control revision');
  }
  return "import { statsCheckPage } from './dev-stats-check.mjs';\n"+source
    .replace(menu,menu+",['stats-check','D1 読み取り比較']")
    .replace(route,`if(page==='stats-check') {
    if(req.method==='HEAD') return new Response(null,{headers:H});
    if(req.method!=='GET') return new Response('Method not allowed',{status:405,headers:{...H,Allow:'GET, HEAD'}});
    return shell(page, await statsCheckPage({STATS_TEST_DB:env.STATS_TEST_DB}));
  }
  ${route}`);
}

