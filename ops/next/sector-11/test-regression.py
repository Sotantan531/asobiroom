"""Compare the original and the integrated switch escape with identical inputs.

Uses the same isolated browser route as test-browser.py. The original CDN
engine URL is replaced in-memory by the same local Three.js package. No
runtime probe is part of the generated document.
"""
from pathlib import Path
import re,runpy,sys
from playwright.sync_api import sync_playwright

tools=runpy.run_path(str(Path(__file__).with_name('test-browser.py')))
build,context,launch,doc,origin=[tools[k] for k in ['build','context','launch','DOC','origin']]

PROBE="""
window.benchXI=({level,seed})=>{
  const previous=Math.random;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  prefs.level=level;
  prefs.soft=false; prefs.spatial=false; prefs.sound=false;
  start();
  const initial=switches.map(o=>[o.x,o.z,o.zone,!!o.hall]);
  const patterns=traps.map(o=>[o.kind,o.x,o.z,o.offset]);
  const row=q=>Math.round(q*1e5);
  const frames=[];
  let steps=0;
  for(let k=0;k<432&&state==='play';k++){
    if(k%29===0){
      keys.clear();
      keys.add('KeyW');
      if(Math.random()<.31)keys.add('ShiftLeft');
      if(Math.random()<.56)keys.add(Math.random()<.5?'KeyA':'KeyD');
      yaw+=Math.random()*.98-.49;
      pitch=Math.random()*.56-.28;
    }
    if(k%97===0)scan();
    if(k%41===0&&getTarget())use();
    playerUpdate(1/18);
    steps++;
    if(k%19===0||state!=='play')frames.push([k,state,row(p.x),row(p.z),row(stamina),
      count(),...enemies.map(e=>[row(e.x),row(e.z),e.pose,e.expression,e.frozen,e.goal]),
      traps.map(t=>t.mode)]);
  }
  const endState=[state,deathReason,steps,count()];
  Math.random=previous;
  home();
  return {initial,patterns,frames,endState};
};
"""
def collect(browser,files):
    packed=files.copy()
    packed[doc]=files[doc].replace('window.sector11Ready=true;',PROBE+'window.sector11Ready=true;')
    p,errors=context(browser,packed,390,844,touch=True)
    p.goto(origin+'/sector-11/')
    p.wait_for_function("window.sector11Ready")
    result={}
    for level in ['easy','normal','hard']:
        for n in range(8):
            seed=1138+n*7919
            result[(level,seed)]=p.evaluate('c=>benchXI(c)',{'level':level,'seed':seed})
    p.context.close()
    assert not errors,errors
    return result

def outage(browser,files):
    for target in ['vendor/three-0.160.1.js','sector-11/study.js']:
        packed=files.copy()
        packed['sector-11/next/'+target]="throw Error('Intentional offline fixture');"
        packed[doc]=packed[doc].replace('window.sector11Ready=true;',PROBE+'window.sector11Ready=true;')
        p,errors=context(browser,packed,375,667,touch=True)
        p.add_init_script("localStorage.setItem('sector11prefs',JSON.stringify({future:42,sound:false}));")
        p.goto(origin+'/sector-11/')
        p.wait_for_function('window.sector11Ready')
        if target.startswith('vendor'):
            assert p.evaluate("sector11Diagnostics().engine==='local WebGL'")
        else:
            assert p.locator('#xi-file').is_hidden()
            assert '再読込' in p.locator('#xi-survey').inner_text()
        p.tap('#start')
        p.wait_for_function("sector11Diagnostics().state==='play'")
        p.tap('#pause')
        p.tap('#back')
        assert p.evaluate("JSON.parse(localStorage.sector11prefs).future===42")
        p.context.close()
        assert not errors,errors
        print('local fallback on unavailable',target,'PASS',flush=True)

if __name__=='__main__':
    files=build(sys.argv[1])
    raw=Path(sys.argv[1]).read_text()
    old=files.copy()
    old[doc]=re.sub(r'^function loadSectorEngine\(\).*$',"async function loadSectorEngine(){return import('/sector-11/next/vendor/three-0.160.1.js');}",raw,flags=re.MULTILINE)
    assert 'https://cdn.jsdelivr.net/' not in old[doc]
    with sync_playwright() as pw:
        browser=launch(pw)
        baseline=collect(browser,old)
        current=collect(browser,files)
        for key,oldData in baseline.items():
            for field,value in oldData.items():
                assert current[key][field]==value,(key,field)
        print('Classic comparison',len(baseline),'runs,',
              sum(v['endState'][2] for v in baseline.values()),'updates PASS',flush=True)
        outage(browser,files)
        browser.close()
