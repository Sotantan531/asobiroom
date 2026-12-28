import {readFileSync} from 'node:fs';
import {library} from '../hub/covers.mjs';
import {launch,mark,showLabel,rankingLink} from './panels.js';
import {discover} from './reader.mjs';

export function summarySource(input){
  const list=library(input).catalog.filter(g=>!g.dev)
    .map(g=>[g.id,g.publishedAt===null?null:Date.parse(g.publishedAt)]);
  if(list.length!==18||list.some(([k,t])=>!/^[-a-z0-9]+$/.test(k)||t!==null&&!Number.isFinite(t)))
    throw Error('Check publication dates');
  return 'const nextDiscovery=('+discover.toString()+')('+JSON.stringify(list)+');\n';
}

export function updates(html){
  const before="  let trendData; const periodsForLibrary = createPopularityReader(";
  const badge='          ${update ? `<time class="ap-updated" datetime="${update.date}">${shortDate(update.date)} 更新</time>` : \'\'}';
  const swap="        const count = el.querySelector('.ap-count');";
  const cards="    function card(g) {";
  const show="      if ($('#period'))\n        $('#period').onchange = (e) => {";
  const from=html.indexOf("    if (rm === 'popular')\n      return (");
  const to=html.indexOf("    return (\n      intro('ランキング', '本番公開データの閲覧のみ')",from);
  const previous=html.slice(from,to);
  const tabs=html.slice(html.lastIndexOf('    const tabs =',from),from);
  if(tabs.length>900||!tabs.includes('class="ranktabs"')||!tabs.trim().endsWith("'</div>';"))
    throw Error('Review ranking links');
  if(from<0||to<=from||!previous.includes('window.asobiTrends.render')||!previous.includes('popular()'))
    throw Error('Review charts');
  return [
    ["      addEventListener('dev:profile-open',load);","      addEventListener('dev:profile-open',load);("+rankingLink.toString()+")(load);"],
    [tabs,tabs.replace("'</div>';", "'<button type=\"button\" class=\"ap-player-link\" data-player-rank>DEVの個人順位</button></div>';")],
    [before,'  const peoplePanels=('+launch.toString()+')(games,paintShelf,screens);\n'+before],
    [previous,"    if (rm === 'popular')return intro('ランキング','作品を選ぶと遊び方を確認できます。')+tabs+peoplePanels.layout(periods());\n"],
    [show,'      peoplePanels.mount(counts,trendData,status,load);\n'+show],
    ['          period = e.target.value;\n          load();\n        };',`          period = e.target.value;
          load().then(()=>{
            if(tab==='ranking'&&rm==='popular'&&document.activeElement===document.body)
              $('#period')?.focus({preventScroll:true});
          });
        };`],
    [badge,'          <!-- Only one dated or trending label per cover. -->'],
    ['      const update = recent.get(g.id);','      // Refresh the badge when counts or the day change.'],
    [cards,mark.toString()+'\n'+showLabel.toString()+'\n'+cards],
    [swap,'        showLabel(el,mark(g,recent.get(g.id),state.hot));\n'+swap],
    ['        totalCounts,\n        favorites: [...fav],',`        totalCounts,
        hot:counts&&trendData?.periods&&Date.now()>=trendData.at&&Date.now()-trendData.at<300000?
          window.asobiTrends.rows(games,trendData.periods,'rising',trendData.at)
            .filter(x=>x.value>=.2).slice(0,3).map(x=>x.game.id):[],
        favorites: [...fav],`],
    ['.ap-trends p {font-size:13px}', '.ap-trends p {font-size:13px}\n'+readFileSync(new URL('./rail.css',import.meta.url),'utf8')]
  ];
}
