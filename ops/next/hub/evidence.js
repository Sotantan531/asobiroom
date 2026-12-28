// Self-contained so the existing development library and map can share
// the exact same rules. This API exposes facts, never player identifiers.
export function evidence(read,now=Date.now()){
  const whole=n=>Number.isSafeInteger(n)&&n>=0;
  const plain=d=>!!d&&typeof d==='object'&&!Array.isArray(d);
  const prev=read('asobiroom.dev.progress.v2'),o=read('asobiroom-player-v1');
  const player=o&&!o.loggedOut?o:null;
  return (id,month)=>{
    const name=id==='sector-01'?'sector-09':id;
    const d=read('asobiroom:next:v1:'+id);
    const valid=d?.v===1&&whole(d.n)&&whole(d.wins)&&d.wins<=d.n&&Array.isArray(d.history)
      &&plain(d.badges)&&plain(d.best)&&plain(d.months);
    const x=prev?.games?.[id],n=player?.games?.[name];
    const played=(valid&&d.n>0)||(whole(x?.start)&&x.start>0)||(whole(n)&&n>0);
    const goal=player?.journey?.best?.[name+'.clear'];
    const clear=!!((valid&&d.wins>0)||(whole(x?.clear)&&x.clear>0)||goal===1);
    const distinction=valid&&whole(d.badges?.medal?.at)&&d.badges.medal.at>0;
    const current=valid&&whole(d.months[month])&&d.months[month]>0;
    const row={played:played||clear,clear,distinction:!!distinction,month:!!current,external:id==='sector-11'};
    if(/^sector-(01|02|03|04|11)$/.test(id)){
      const imported=read('asobiroom.sector.dev.v1.clear.'+id.slice(-2));
      if(imported?.v===1&&(imported.at===null||whole(imported.at)))Object.assign(row,{played:true,clear:true});
    }
    if(id==='grand-prix'){
      const gp=read('asobiroom.grand-prix.daily.v1');
      if(gp?.version===1&&Array.isArray(gp.records)&&gp.records.some(r=>whole(r?.at)&&r.at<=now&&
          typeof r.id==='string'&&Array.isArray(r.scores)&&r.scores.some(Number.isSafeInteger)))
        row.played=true;
      const saved=read('asobiroom.grand-prix.archive.v1');
      if(saved?.version===1&&Array.isArray(saved.games)&&saved.games.some(g=>Array.isArray(g?.names)&&g.names.length>1))
        row.played=true;
    }
    if(id==='asobi-island'){
      for(let i=1;i<=70;i++){
        const item=read('asobiroom.island.dev.v1.airmail.v1.game.'+i);
        if(item?.v!==1||item.data?.played!==true)continue;
        row.played=true;
        if(item.data.won===true){row.clear=true;break;}
      }
      for(const region of [0,1,2])for(const route of ['shore','gust','pair','today']){
        const item=read('asobiroom.island.dev.v1.airmail.v1.stars.'+region+'.'+route);
        if(item?.v===1&&whole(item.data)&&item.data>=1&&item.data<=3)
          Object.assign(row,{played:true,clear:true});
      }
    }
    return row;
  };
}
