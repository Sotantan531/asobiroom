/* Consumption only. No extra requests or inferred counts. */
(function(root){
  function rows(games, periods, kind, at) {
    const day=86400000;
    const data=[];
    for(const g of games) {
      if(g.dev)continue;
      const age=(at-Date.parse(g.publishedAt))/day;
      const count=periods?.[kind==='hours'?'hours':'week']?.games?.[g.id];
      const before=periods?.previous?.games?.[g.id];
      if(!Number.isSafeInteger(count)||count<=0) continue;
      let value=count;
      if(kind==='rising'){
        if(count<20 || !Number.isSafeInteger(before) || before<10 || count<=before || age<14)continue;
        value=(count-before)/before;
      }
      if(kind==='new' && !(age>=7 && age<30))continue;
      data.push({game:g,count,before,value});
    }
    return data.sort((a,b)=>b.value-a.value || b.count-a.count || a.game.id.localeCompare(b.game.id));
  }
  function render(games, periods, at, esc, attr) {
    if(!periods?.previous||!periods.hours)return '';
    return [
      ['hours','過去24時間','直近24時間のプレイ開始数'],
      ['rising','週間急上昇','直近7日とその前の7日を比較。今週20回・前週10回以上で増加した作品。公開14日未満を除外。'],
      ['new','新作','公開日を確認できた7日以上30日未満の作品を直近7日の開始数で比較。']
    ].map(([k,label,rule])=>{
      const list=rows(games,periods,k,at);
      const body=list.map(({game,count,before,value})=>{
        const diff=k==='rising'?'（前週 '+before+' 回 / +'+(value*100).toFixed(1)+'%）':'';
        return '<button type="button" class="'+(attr==='data-open'?'rankrow':'lib-rank-row')+'" '+attr+'="'+esc(game.id)+'"><b>'+
          (list.findIndex(x=>x.value===value)+1)+'</b><span>'+esc(game.title)+'</span><small>'+count.toLocaleString('ja-JP')+' 回'+diff+'</small></button>';
      }).join('');
      return '<details class="ap-trends"><summary>'+label+'</summary><p>'+rule+'</p>'+(body||'<p>条件を満たす記録がまだありません。</p>')+'</details>';
    }).join('');
  }
  const api={rows,render};
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  else root.asobiTrends=api;
})(globalThis);
