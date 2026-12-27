"""Local browser probe for simultaneous preparation, staggered lifts and personal arrows.

Run after python3 -m http.server 8771 --bind 127.0.0.1
KYUDO_SHOTS=... python3 ops/test-kyudo-intervals.py 8771 [--gl]
No test driver is included in the deployed page.
"""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

base = 'http://127.0.0.1:' + str(int(sys.argv[1] if len(sys.argv)>1 else 8771)) + '/'
out = Path(os.environ.get('KYUDO_SHOTS','/tmp/kyudo-intervals'))
out.mkdir(parents=True,exist_ok=True)
gl = '--gl' in sys.argv
errors = []
driver = r"""
pacing.advance=()=>{};
const here=()=>Array.from({length:cfg.lanes},(_,i)=>preparation(i,0,personForSlot(0,i).id));
function verify(ok,reason){if(!ok)throw Error(reason+' at '+clock+' in '+state)}
window.lineCheck={
  start(control,lanes=5,arrows=4){
    if(session)home();
    Object.assign(cfg,{mode:'shrine',battle:'team',format:'normal',control,lanes,division:'male',
      coach:control==='coach',arrows,position:lanes,field:'front',target:'standard',cpuTempo:1,
      prepareFrom:'full',autoNext:false});
    refreshRulesUI();
    newRound();
    if($('orderDialog').open)confirmOrder();
    redraw();
  },
  find(which){
    for(let i=0;i<120*260&&!session.finished;i++){
      runUpdate(1/120);
      if(i%5)continue;
      const n=actions.get(0),m=here();
      const found=which==='arrival'?clock-match.entered>ENTRY_TIME+1.8:
        which==='waiting'?n&&m[0].phase==='prep' && m[0].age>readyAt(m[0].kind)+3:
        which==='overlap'?m[0].phase==='kai' && m[1].phase==='uchi' && m[2].age>readyAt(m[2].kind)+.15:
        which==='again'?m[0].row===1&&m[0].phase==='prep'&&m[0].age>1.1:
        which==='third'?m[0].row===2&&m[0].phase==='prep'&&m[0].age>2.1:
        which==='fourth'?m[0].row===3&&m[0].phase==='prep'&&m[0].age>1.1:false;
      if(found){
        if(which==='arrival')verify(m.every(a=>a.row===0&&a.goal===4&&a.phase==='prep'&&a.age>0)&&
          new Set(m.map(a=>a.age)).size>2,'staggered arrival');
        if(which==='waiting')verify(m.slice(1).every(a=>a.age===readyAt(a.kind)),'nocked pause');
        redraw();
        return [clock,m.map(a=>[a.row,a.phase,a.age?.toFixed(2)])];
      }
    }
    throw Error('missing '+which);
  },
  async replay(target){
    if(session)home();
    const {defaults}=await import('./taikai.js?v=kyudo20261227');
    const lanes=target==='enteki'?3:5;
    const members=()=>Array.from({length:lanes},()=>({human:false,member:-1,name:'',rate:0,form:'auto'}));
    startLocal({...defaults,play:'watch',seed:'independent',target,lanes,
      sides:[members(),members()],tempo:[1.18,.86],teamTie:'draw',arrows:8});
    for(let i=0;i<120*900&&!session.finished;i++)runUpdate(1/120);
    verify(session.finished,'local completion');
    const r=local.rounds[0];
    verify(r.moves.length===2 && r.moves[0].field!==r.moves[1].field &&
      Math.abs(r.moves[0].leave-r.moves[1].leave)>1,'independent second stand');
    const count=a=>a.quiver.filter(o=>o.visible).length;
    for(const f of r.fields){
      const h=f.history;
      verify(h.length===lanes*8,'field shot count');
      for(const [i,s] of h.entries()){
        const p=s.plan;
        verify(p.row===Math.floor(i/lanes)&&p.goal===8&&s.lane===i%lanes,'recorded row');
        verify(p.release>=p.kai && p.lower>p.release && p.end>p.lower,'recorded recovery');
        if(s.row%4)verify(p.at===h[i-lanes].plan.end,'personal restart');
        if(i%(lanes*4))verify(p.hook>=h[i-1].plan.raise && p.raise>=h[i-1].plan.kai,'overlap on tape');
      }
    }
    $('watchReview').click();tape.paused=true;
    const snapshot=(t,field)=>{
      tape.time=t;showTape(0);
      return lineup.filter(a=>a.field===field&&a.lane<lanes)
        .map(a=>[a.motion.phase,a.motion.row,count(a)]);
    };
    for(const m of r.moves){
      const empty=snapshot(m.leave+.8,m.field);
      verify(empty.every(([phase,row,n])=>phase==='exit' && row===4 && n===0),'empty exit '+JSON.stringify(empty));
      const armed=snapshot(m.enter+2,m.field);
      verify(armed.every(([phase,row,n])=>phase==='enter' && row===4 && n===4),'four new arrows on entry '+JSON.stringify(armed));
      const firing=r.fields[m.field].history;
      for(const row of [6,1,5,3,7,2,4,0]){
        const p=firing[lanes*row].plan;
        const [lower]=snapshot(p.lower+.09,m.field);
        const [prep]=snapshot(p.at+.7,m.field);
        verify(lower[0]==='lower' && lower[1]===row && lower[2]===3-row%4,'tape lowering '+lower+' row '+row);
        verify(prep[0]==='prep' && prep[1]===row && prep[2]===4-row%4,'tape prep '+prep+' row '+row);
      }
    }
    $('tapeClose').click();
    verify(r.fields.every(f=>f.history.length===lanes*8),'seek mutated scores');
    return [target,lanes,r.moves.map(m=>m.enter),r.fields.map(f=>f.shots)];
  },
  test(control,n,goal,skip){
    this.start(control,n,goal);
    const seen=[],tails=new Map();
    let rearmed=0, waiting=0, transferred=0, last=null, firstContact=null;
    for(let i=0;i<120*900&&!session.finished;i++){
      if(skip && state==='prep') {skipPreparation();skipPreparation()}
      if(state==='breathe'){
        if(last!=null && activeLane!==last.lane && !skip){
          verify(clock>=last.release,'player handoff before release');
          if(clock<last.end)transferred++;
        }
        beginHold('keyboard');
      }
      if(state==='uchi'||state==='hiki'){
        arrows.clear();arrows.set(['ArrowUp','ArrowLeft','ArrowDown'][stroke.part],Infinity);
      }
      if(state==='kai'&&kai>=6.6){
        release();
        last=match.personal;
      }
      if(state==='review')nextShot();
      runUpdate(1/120);
      if(control==='all' && !skip && records.length<2){
        if(records.length)firstContact??=clock;
        const showing=firstContact!=null && clock-firstContact<3-1e-8;
        verify($('landingView').hidden!==showing,'personal impact duration');
        if(showing && clock-firstContact>1)
          verify(activeLane===1 && $('landingView').dataset.turn==='1','handoff lost the previous arrow');
      }
      if(control==='coach')verify($('landingView').hidden,'CPU shot took over personal view');
      if(i%3)continue;
      for(const [k,{plan:p}] of match.tails){
        if(tails.get(k)===p)continue;
        const index=seen.length;
        verify(p.row===Math.floor(index/n)&&k===index%n,'release order');
        if(index && p.row%4!==0 && index%n===0)verify(p.hook>=seen[index-1].raise,'wrap trigger');
        if(control==='coach' && index && index%(n*4)){
          const prev=seen[index-1];
          verify(p.hook>=prev.raise && p.raise>=prev.kai && p.release>prev.release,'manager timing');
        }
        if(p.row%4){
          const own=tails.get(k);
          verify(Math.abs(p.at-own.end)<1e-6,'own bow lowering');
          rearmed++;
        }
        tails.set(k,p);seen.push(p);
      }
      const m=here();
      if(control==='all'&&['uchi','hiki','kai'].includes(state)){
        const next=(activeLane+1)%n;
        if(m[next].phase==='breathe')waiting++;
        verify(!['uchi','hiki','kai'].includes(m[next].phase),'premature lift');
      }
      for(const [lane,a] of m.entries()){
        verify(a.row>=0 && a.row<=goal && a.goal===goal,'row or goal');
        const prior=tails.get(lane);
        if(prior && clock<prior.end && !['exit','enter'].includes(a.phase))
          verify(a.row===prior.row,'lower must keep arrow index');
      }
    }
    verify(session.finished && seen.length===goal*n && session.events.length===goal*n,'missing releases');
    if(control==='all'&&!skip)verify(waiting && transferred>0,'did not move to next archer during recovery');
    return {control,n,goal,skip,rearmed,waiting,transferred,shots:seen.length};
  }
};
"""
def intercept(route):
    url = route.request.url
    if not url.startswith(base):
        route.abort()
    elif url.split('?')[0] == base+'kyudo-range/game.js':
        route.fulfill(content_type='text/javascript',body=Path('kyudo-range/game.js').read_text()+'\n'+driver)
    else:
        route.continue_()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--disable-dev-shm-usage',
        '--enable-unsafe-swiftshader' if gl else '--disable-webgl'])
    page=browser.new_page(viewport={'width':1440,'height':864})
    page.route('**/*',intercept)
    page.add_init_script("""let seed=527; Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);""")
    page.on('pageerror',lambda e:(print('ERROR',e.stack,flush=True),errors.append(e.stack)))
    page.goto(base+'kyudo.html',wait_until='domcontentloaded')
    page.wait_for_selector('#start:enabled',timeout=90000)
    page.evaluate("lineCheck.start('coach')")
    for which in ['arrival','waiting','overlap','again','third','fourth']:
        print(which,page.evaluate('which=>lineCheck.find(which)',which),flush=True)
        page.evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))')
        page.screenshot(path=out/(('gl-' if gl else '')+which+'.png'))
        assert not errors,errors
    for values in [['coach',5,4,False],['coach',2,4,False],['coach',3,8,False],
                   ['all',5,4,False],['all',3,4,True],['solo',3,2,False]]:
        print(page.evaluate('p=>lineCheck.test(...p)',values),flush=True)
        assert not errors,errors
    if not gl:
        for target in ['standard','enteki']:
            print('two stands, seek, dry arrow counts',page.evaluate('t=>lineCheck.replay(t)',target),flush=True)
            assert not errors,errors
    browser.close()
