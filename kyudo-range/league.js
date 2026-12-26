import { tieSize, leagueDraw, rankedGroups, recordLeague } from './competition.js?v=kyudo20261227';

// Adapter for the existing match/coach/spectator flows. A match is suspended
// until the caller returns actual scores via finish(); no future scores are
// generated for either side of a visible fixture.
export function leagueController(session, cfg, api) {
  const l = session.league = leagueDraw(session.qualified);
  const byId = id => l.teams.find(t => t.id === id);
  const own = byId(0);
  const { start, intermission, simulate, end } = api;
  const tieArrows = cfg.tieArrows;
  let fixture, groups, race;
  const label = () => '決勝リーグ 第'+(l.round+1)+'戦';
  const table = () => (groups || rankedGroups(l.teams)).flat();
  function record(a,b,x,y,ties) {
    recordLeague(l,a,b,x,y,ties);
    const detail = ties.map(([u,v])=>'競射 '+u+'–'+v).join(' / ');
    const text = label()+'　'+a.name+' '+x+'–'+y+' '+b.name+(detail?'（'+detail+'）':'');
    session.bracketLog.push(text);
    return text;
  }
  function next() {
    for (;l.round < l.pairs.length;l.round++,l.pairIndex=0) {
      const pairs = l.pairs[l.round];
      while (l.pairIndex < pairs.length) {
        let [a,b] = pairs[l.pairIndex++].map(byId);
        if (b === own) [a,b] = [b,a];
        if (a === own || !own) {
          fixture = { a,b,ties:[] };
          start('league',cfg.arrows,a,b,label());
          return;
        }
        const [x,y] = simulate(a,b,cfg.arrows,'league');
        const ties=[];
        let u=x,v=y;
        while (u===v) {
          [u,v]=simulate(a,b,tieSize(cfg,ties.length),'leagueTie');
          ties.push([u,v]);
        }
        record(a,b,x,y,ties);
      }
      session.standings=table();
      if (own) {
        const title = label()+' 終了';
        l.round++;
        l.pairIndex=0;
        intermission(title,fixture.summary+'。現在 '+own.wins+'勝 '+own.losses+'敗 ／ '+own.score+'点・'+own.hits+'中',next);
        return;
      }
    }
    groups = rankedGroups(l.teams);
    decideRanks();
  }

  function finish(x,y) {
    if (race) {
      race.scores.set(own.id,x);
      race.scores.set(race.opponent.id,y);
      resolveRace();
      return;
    }
    const { a,b,ties }=fixture;
    if (fixture.regular) ties.push([x,y]);
    else fixture.regular=[x,y];
    if (x===y) {
      const tieArrows=tieSize(cfg,ties.length);
      intermission('同中競射 '+(ties.length+1)+'回目', x+'対'+y+'。各自'+tieArrows+'射を行います。',()=>
        start('leagueTie',tieArrows,a,b,label()+' 同中競射'));
      return;
    }
    fixture.summary=record(a,b,...fixture.regular,ties);
    session.standings=table();
    next();
  }
  function decideRanks() {
    const index=groups.findIndex(g=>g.length>1);
    if(index===-1) {
      session.standings=table();
      session.standings.forEach((t,i)=>t.rank=i+1);
      session.teamChampion=session.standings[0];
      session.outcome=(own ? '決勝リーグ '+(own.rank===1?'優勝':own.rank+'位')+' ／ '+own.wins+'勝 '+own.losses+'敗' : '予選敗退')+
        (own?.rank===1?'':' ／ 優勝 '+session.teamChampion.name);
      end();
      return;
    }
    const candidates=groups[index];
    race={index,candidates,scores:new Map()};
    const rank=groups.slice(0,index).flat().length+1;
    session.standings=table();
    const title='決勝リーグ '+rank+'位からの順位決定競射';
    intermission(title, candidates.map(t=>t.name).join('・')+'が同点・同中。各自'+tieArrows+'射、同中の組だけ再競射します。',()=>{
      const manual=candidates.includes(own);
      const others=candidates.filter(t=>t!==own);
      if (manual) race.opponent=others.shift();
      for (const t of others) race.scores.set(t.id,simulate(t,null,tieArrows,'rankRace')[0]);
      if (manual) start('rankRace',tieArrows,own,race.opponent,title);
      else resolveRace();
    });
  }
  function resolveRace() {
    const {index,candidates,scores}=race;
    session.bracketLog.push('順位決定競射　'+candidates.map(t=>t.name+' '+scores.get(t.id)+'中').join(' / '));
    groups.splice(index,1,...rankedGroups(candidates,t=>scores.get(t.id),()=>0));
    race=null;
    decideRanks();
  }
  return { next, finish, table };
}
