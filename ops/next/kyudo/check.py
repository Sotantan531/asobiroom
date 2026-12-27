"""Offline browser tests. Arguments: reconstructed kyudo preview directory,
DEV features .mjs, output dir. Test hooks are never deployed."""
import base64
import gzip
import json
import mimetypes
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

BASE = Path(__file__).resolve().parents[1]
site, features, output = map(Path, sys.argv[1:4])
assets = json.loads(features.read_text().splitlines()[1][13:-1])
host = 'https://asobiroom-dev.aza106302.workers.dev'
game = subprocess.check_output(['node','--input-type=module','-e',"""
import {readFileSync as read} from 'node:fs';
import {kyudoOverlay,kyudoEvent} from './ops/dev-integrate.mjs';
import {seasonOverlay} from './ops/next/kyudo/apply.mjs';
const pair=['/kyudo.html','/kyudo-range/game.js'].map(p=>[p,seasonOverlay(p,
  kyudoOverlay(p,read(process.argv[1]+p,'utf8'),kyudoEvent))]);
console.log(JSON.stringify(Object.fromEntries(pair)));
""",str(site)])
patched=json.loads(game)
patched['/kyudo-range/game.js'] += """
globalThis.seasonTest=(aimTest=false)=>{
  let count=0;
  while(!session.finished && ++count<5000){
    if($('roundDialog').open){$('roundNext').click();continue}
    if(state==='breathe')beginHold('keyboard');
    if(state==='uchi'||state==='hiki'){
      arrows.clear();
      arrows.set(['ArrowUp','ArrowLeft','ArrowDown'][stroke.part],Infinity);
    }
    if(state==='kai' && kai>=5.7) {if(aimTest) aim={x:0,y:0}; release();}
    if(state==='review')nextShot();
    runUpdate(.05);
    if(transition!==state)transitionTo(state);
  }
  if(!session.finished)throw Error(state);
  return records.map(r=>[r.impactX,r.impactY,r.shotWind,!!r.fault]);
};
globalThis.kyDebug=()=>[cfg.roster[0].kg,cfg.mode,cfg.arrows,cfg.target,state,!!excursion,software];
"""
problems=[]
def intercept(route):
    url=route.request.url
    path=urlsplit(url).path
    if not url.startswith(host+'/') or '..' in path:
        return route.abort()
    if path.startswith('/dev/platform/features/'):
        key=path.removeprefix('/dev/platform/features')
        if key in assets:
            mime,b64=assets[key]
            return route.fulfill(content_type=mime,body=gzip.decompress(base64.b64decode(b64)))
    if path in patched:
        return route.fulfill(body=patched[path],content_type='text/html; charset=utf-8' if path.endswith('.html') else 'text/javascript')
    candidate=(BASE/path.removeprefix('/dev/refresh/next/') if path.startswith('/dev/refresh/next/') else site/path.lstrip('/'))
    if candidate.is_file():
        return route.fulfill(body=candidate.read_bytes(),content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')
    print('no asset',path)
    problems.append(path)
    route.fulfill(status=404,body='')
def run(play,hw):
    browser=play.chromium.launch(executable_path='/usr/bin/chromium',args=[
        '--disable-dev-shm-usage','--enable-unsafe-swiftshader' if hw else '--disable-webgl'])
    page=browser.new_page(viewport={'width':1366,'height':768},reduced_motion='no-preference' if hw else 'reduce',service_workers='block')
    page.route('**/*',intercept)
    page.route_web_socket('**/*',lambda ws:ws.close())
    page.on('pageerror',lambda e:(problems.append(str(e)),print('ERROR',e.stack)))
    page.on('console',lambda m:print('console',m.text[:300]) if m.type=='error' else None)
    page.add_init_script("""
    localStorage.setItem('asobiroom-kyudo-audio-v1','0');
    localStorage.setItem('asobiroom-kyudo-equipment-v1',JSON.stringify({weight:20,bow:'carbon',field:'back',position:6}));
    """)
    page.goto(host+'/kyudo.html',wait_until='domcontentloaded')
    page.wait_for_function('typeof kyDebug==="function" && !document.querySelector("#seasonOpen").disabled',timeout=90000 if hw else 20000)
    def shot(name):
        page.wait_for_timeout(220)
        page.screenshot(path=str(output/('kyudo-'+name+'.png')),timeout=90000 if hw else 20000)
    def click(loc):
        page.locator(loc).first.click(timeout=75000 if hw else 12000)
    print('initialized',page.evaluate('kyDebug()'))
    initial=page.evaluate('kyDebug()')
    if hw:
        assert not initial[-1]
        shot('menu')
    click('#seasonOpen')
    shot('desktop-gl' if hw else 'desktop')
    if hw:
        click('[data-stage="4"]')
        click('.ss-card button')
        shot('rain')
        print('weather',page.evaluate('kyDebug()'))
        browser.close()
        return
    click('.ss-card button')
    result=page.evaluate('seasonTest()')
    print('released',result)
    assert [r[2] for r in result]==[0,.3,-.3,0]
    page.wait_for_function('AsobiNext.book()?.n===1')
    click('#seasonResult .ss-main')
    shot('analysis')
    click('[data-axis="height"]')
    page.locator('#seasonBook input[type=range]').fill('670')
    shot('trajectory')
    click('#seasonClose')
    click('#again')
    result2=page.evaluate('seasonTest()')
    print('retry',result2)
    click('#seasonResult button:nth-of-type(1)')
    page.locator('[data-next-modal] input').wait_for(timeout=6000)
    url=page.locator('[data-next-modal] input').input_value()
    assert url.startswith(host+'/dev/kyudo/#ch=')
    click('[data-next-modal] .close')
    click('#seasonResult button:nth-of-type(2)')
    assert page.evaluate('seasonTest().map(v=>v[2])')==[.6,1,1.4,1.8]
    click('#backMenu')
    assert page.evaluate('kyDebug()')==initial
    assert page.evaluate("JSON.parse(localStorage.getItem('asobiroom-kyudo-equipment-v1')).weight===20")
    page.set_viewport_size({'width':375,'height':667})
    click('#seasonOpen')
    shot('phone')
    click('[data-stage="3"]')
    click('.ss-card button')
    print('far',page.evaluate('seasonTest()'))
    click('#backMenu')
    click('#seasonOpen')
    click('[data-page=practice]')
    page.locator('#seasonBook input[type=range]').fill('-13')
    click('.ss-lesson .ss-main')
    assert page.evaluate('seasonTest().every(s=>s[2]===-1.3)')
    click('#backMenu')
    assert page.evaluate('kyDebug()')==initial
    assert page.evaluate('AsobiNext.book().n')==4
    page.goto(url.replace('/dev/kyudo/','/kyudo.html'))
    page.reload()
    page.wait_for_selector('#seasonBook[open]')
    assert page.locator('#seasonBook [data-stage="1"]').get_attribute('aria-pressed')=='true'
    click('#seasonClose')
    click('#start')
    assert len(page.evaluate('seasonTest()'))==4
    click('#seasonResult .ss-main')
    shot('phone-analysis')
    print('verified normal result, previous settings restored')
    click('#seasonClose')
    click('#backMenu')
    click('#seasonOpen')
    for width,height in [(320,568),(568,320),(768,1024),(390,844),(844,390),(1366,768)]:
        page.set_viewport_size({'width':width,'height':height})
        assert page.evaluate("(()=>{const e=document.querySelector('#seasonBook');return e.scrollWidth<=e.clientWidth+1})()")
    click('.ss-card .ss-main')
    probe=page.evaluate("""() => Array.from({length:2},()=>{
      document.querySelector('#again').click();return seasonTest(true)})""")
    print("repeat precision",probe)
    assert probe[0]==probe[1]
    assert any(x*x+y*y<.18*.18 for x,y,_,_ in probe[0])
    click('#seasonResult .ss-main')
    shot('aim')
    click('#seasonClose')
    click('#backMenu')
    page.set_viewport_size({'width':320,'height':568})
    shot('small-menu')
    browser.close()
with sync_playwright() as play:
    run(play,'--webgl' in sys.argv)
assert not problems,problems
