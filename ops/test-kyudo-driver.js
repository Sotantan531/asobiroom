// Appended only by test-kyudo-browser.py in a local Chromium page.
function verify(value, label) {
  if (!value) throw Error(label);
}
verify(cfg.lanes===6 && cfg.roster[0].kg===20 && cfg.model==='sojin' && cfg.division==='male','legacy save');
globalThis.playMeet = (battle,format,control,lanes,division,scenario) => {
  try {
    if (session) home();
    Object.assign(cfg,{battle,format,control,lanes,division,coach:control==='coach',arrows:4,position:lanes,
      field:'front',cpuTempo:4,izumeSmallAt:4,target:'star',tieArrows:2});
    cfg.roster.forEach((p,i)=>{p.gender=i%2?'female':'male';p.style=i%2?'shamen':'shomen'});
    refreshRulesUI();
    newRound();
    let count=0, phases=new Set(), painted=new Set(), orders=0, manual=false;
    if(scenario==='manual'){
      // This fixture reproduces an eliminated player who skipped the rest of
      // izume and must take a personal placement shot on the larger target.
      const [a,c]=[session.entrants.find(p=>p.id===0),session.entrants.find(p=>p.id===(control==='all'?-1:1)) || session.rivals[1]];
      const b=session.rivals.find(p=>p.id!==c.id);
      Object.assign(session,{survivalHistory:[],eliminated:[],survivors:[a,b,c].map(p=>({...p,finalHits:0})),finalists:[a,b,c]});
      startIzume(4);
      verify(targetType()==='small','izume size');
      match.roundResults=new Map(match.roundRoster.map(p=>[p.id,{...p,hit:p.id===b.id}]));
      resolveIzume();
      verify($('eliminationDialog').open,'eliminated dialog');
    }
    while(!session.finished && ++count<400000) {
      phases.add(match.phase);
      verify(targetType()===(match.phase==='enkin'?'line':match.phase==='izume' && match.izume>=4?'small':'star'),'target inheritance');
      if($('orderDialog').open){orders++;confirmOrder();continue}
      if($('eliminationDialog').open){beginSpectating(true);continue}
      if($('roundDialog').open){$('roundNext').click();continue}
      if(state==='breathe'){
        verify(!spectator.active && !spectator.skipping,'manual control lost');
        if(match.phase==='enkin')manual=true;
        if (scenario==='fault') {
          const prior=records.length;
          beginHold(31,0.8*viewport.w,0.65*viewport.h);
          pointerMove({pointerId:31,timeStamp:0,clientX:held.x,clientY:held.y-stroke.lift-2});
          release(); // Late pointerup must not create another shot.
          const record=records.at(-1);
          verify(record?.fault && !record.hit && !record.points && prior+1===records.length,'loss not counted once');
          verify(!held && !flight.shot && !impactReview,'no projectile on loss');
          verify(impactHistory.get(activePerson().uid).at(-1).fault,'empty impact slot');
        } else beginHold('keyboard');
      }
      if(state==='uchi'||state==='hiki'){
        arrows.clear();
        arrows.set(['ArrowUp','ArrowLeft','ArrowDown'][stroke.part],Infinity);
      }
      if(state==='kai' && kai>=5.7){
        charge=100; wind=0;
        aim={x:scenario==='miss'?.06:0,y:0};
        release();
      }
      if(state==='review'){
        if (scenario==='fault') {
          transitionTo(state);
          renderHUD();
          verify($('formReplay').hidden && $('phaseName').textContent.includes('筈こぼれ'),'no replay after fault');
          verify(!$('impactHistoryText').textContent.includes('NaN'),'fault impact map');
        }
        nextShot();
      }
      runUpdate(.05);
      const sample=match.phase+'-'+state;
      if(!painted.has(sample)){
        painted.add(sample);
        if(transition!==state)transitionTo(state);
        pose(.05);
        renderHUD();
      }
      for(const [field,n] of actions) {
        verify(n.field===field && n.lane<lanes && !n.person.human, 'turn owner');
      }
    }
    verify(state==='result' && session.finished,'stalled');
    if(scenario==='manual')verify(manual && records.some(p=>p.phase==='enkin'),'missing personal enkin');
    if(scenario==='manual' && control==='all')verify(new Set(records.filter(r=>r.phase==='enkin').map(r=>r.uid)).size===2,'all enkin');
    if(format==='tournament' && scenario!=='manual' && battle==='individual'){
      verify(session.entrants.every(p=>session.model.status(p).splits.qualifier?.shots===4),'everyone shot qualifier');
      verify(records.filter(p=>p.phase==='qualifier').length===4*(control==='all'?lanes:1),'qualifier per player');
    }
    if (scenario==='fault') {
      verify(records.every(r=>r.fault && !r.hit && r.points===0),'fault score');
      verify($('resultRows').textContent.includes('失・筈こぼれ'),'loss in results');
    }
    if(format==='normal'){
      verify(records.length===(cfg.coach?0:4*(control==='all'?lanes:1)),'manual arrows');
      verify(session.events.length===4*(battle==='team'?lanes:1),'turn count');
    }
    if(format==='league'){
      verify(session.league.logs.length===28 && session.qualified.length===8 && session.standings.every((t,i)=>t.rank===i+1 && t.wins+t.losses===7),'league');
    }
    if(cfg.coach)verify(orders>0 && !records.length,'coach');
    if (division!=='separate')verify([...session.model.states.values()].every(m=>m.person.gender===division),'gender');
    return [session.outcome,records.length,[...phases].join('/')];
  } catch(e) {
    return {error:e.stack,state,phase:match?.phase,cursor:match?.cursor,turnClock,held:!!held,elapsed:stateAge};
  }
};
