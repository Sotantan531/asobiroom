"""Chromium offline, fixture only. Run from repo root. See QA.md."""
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bowling"))
from offline import ROOT, package, client, capture, engine

GAME = 'labs/croon'
SCREEN = [(1920,1080),(1440,900),(1366,768),(768,1024),(1024,768)]
for w,h in [(320,568),(375,667),(390,844),(393,852),(430,932)]:
    SCREEN.extend([(w,h),(h,w)])
OLD = 'asobiroom.croon.record.v1'
NEW = 'asobiroom:next:croon:orrery:v1'
SAVED = '{"balls":72,"win":4}'
SETUP = f"localStorage.setItem({OLD!r},{SAVED!r})"


def candidate(original=False):
    files,features=package("croon",True)
    if original:return files,features
    build="""import {build} from './ops/next/build.mjs';
    import {readFileSync} from 'node:fs';
    const files=JSON.parse(readFileSync(process.argv[1]));
    process.stdout.write(JSON.stringify(await build(files,['croon'])));"""
    raw=subprocess.check_output(['node','--input-type=module','-e',build,Path(sys.argv[1]).resolve()],cwd=ROOT)
    return json.loads(raw),features


def wait(p, selector):
    return p.wait_for_selector(selector, timeout=48000)


def state(p):
    return p.locator('#cr').get_attribute('data-screen')


def press(p, id_):
    selector='#'+id_
    if p.evaluate('navigator.maxTouchPoints > 0'):
        p.tap(selector)
    else:
        p.click(selector)


def enter(p, sign=0):
    if not p.is_visible('#crIntro'):
        press(p, 'crOpen')
        wait(p,'#crIntro')
    if sign is not None:
        press(p, 'crSign'+str(sign))
    press(p, 'crGo')
    wait(p, '#crLive')


def launch(p, skip=True):
    assert p.inner_text('#crFire')=='発射'
    press(p,'crFire')
    assert p.is_disabled('#crPower')
    if skip:
        p.wait_for_timeout(370)
        # A short trajectory at ×4 may finish before Chromium dispatches
        # the tap. Keep the label guard and click in the same task so the
        # next untaken shot cannot accidentally fire.
        p.locator('#crFire').evaluate("""b=>{
          if(b.getClientRects().length&&b.textContent==='最後まで送る')b.click();
        }""")
    idle(p)


def idle(p):
    p.wait_for_function("""()=>!document.querySelector('#crResult').hidden ||
          ['観戦中','発射'].includes(document.querySelector('#crFire').textContent)""", timeout=33000)


def slide(p, target, n):
    p.locator('#'+target).evaluate("""(e,n)=>{
        e.value=n;
        e.dispatchEvent(new Event("input",{bubbles:true}));
        e.dispatchEvent(new Event("change",{bubbles:true}));
    }""",n)


def token(p,t):
    power=t%6+1
    tilt=(t//6)%9-4
    phase=t//54
    slide(p,'crPower',power)
    slide(p,'crTilt',tilt)
    press(p,'crTooth'+str(phase))
    assert p.input_value('#crPower')==str(power)
    assert p.input_value('#crTilt')==str(tilt)
    assert p.locator('#crTooth'+str(phase)).get_attribute('aria-pressed')=='true'


def standard(p, name):
    result=p.evaluate("""()=>{
      const d=document.querySelector('#crDeck'), win=document.getElementById('crWindow');
      const escaped=[], cropped=[];
      for(const el of document.querySelectorAll('main button,main select,#crMark,#crTag,#crTally,#crDiagnostic,#crHeading,#crGrade')){
        if(!el.offsetHeight || el.closest('dialog'))continue;
        const b=el.getBoundingClientRect();
        const q=el.id||el.textContent;
        if(b.x < -1 || b.right>innerWidth+1 || (!d?.contains(el)&&(b.top<0||b.bottom>innerHeight+1)))escaped.push(q);
        if(el.scrollWidth>el.clientWidth+2)cropped.push([q,el.scrollWidth-el.clientWidth]);
      }
      const main=document.querySelector('main');
      return {escaped,cropped,
        window:win?[win.clientWidth,win.clientHeight]:[0,0],
        body:document.documentElement.scrollWidth-innerWidth,
        horizontal:d?d.scrollWidth-d.clientWidth:0,vertical:d?d.scrollHeight-d.clientHeight:0};
    }""")
    print(name, result)
    assert not result['escaped'] and not result['cropped'] and result['body']<=0 and result['horizontal']<=1
    if name not in ('title','classic','report'):
        assert min(result['window'])>75


def snap(p,label,w):
    capture(p,'croon-'+label+'-'+str(w))


def sample(browser,assets,w,h,web=False,full=True):
    label='gl-' if web else ''
    with client(browser,GAME,assets,(w,h),flat=not web,reduced=False,init=SETUP) as p:
        p.on("pageerror",lambda error:print(error.stack))
        wait(p,'#crOpen:enabled')
        p.wait_for_timeout(180)
        print(w,h,'webgl',p.evaluate("!!document.querySelector('#orbit').getContext('webgl2')"))
        assert p.inner_text('#lifetime').find('72')>=0
        standard(p,'title')
        snap(p,label+'title',w)
        press(p,'crOpen');wait(p,'#crIntro')
        p.wait_for_timeout(180)
        snap(p,label+'case',w);standard(p,'intro')
        enter(p)
        p.wait_for_timeout(210)
        snap(p,label+'plate',w);standard(p,'live')
        assert p.inner_text('#crEnergy')=='2/6'
        if web:
            press(p,'crFire');p.wait_for_timeout(2125)
            snap(p,label+'in-flight',w)
            idle(p)
        else:
            p.select_option('#crSpeed','4')
            launch(p,skip=False)
        wait(p,'#crResult')
        assert '★★★' in p.inner_text('#crGrade')
        snap(p,label+'stars',w);standard(p,'result')
        press(p,'crReview')
        press(p,'crNearest')
        snap(p,label+'replay',w);standard(p,'replay')
        assert p.input_value('#crPosition')!='0'
        if full:
            press(p,'crTrain')
            wait(p,'#crLive')
            assert p.is_visible('#crGhost') and p.inner_text('#crBack')=='練習終了'
            press(p,'crBack')
            wait(p,'#crReplay')
        press(p,'crBack')
        wait(p,'#crResult')
        press(p,'crBack')
        wait(p,'#crIntro')
        assert p.inner_text('#crTally')=='★3/36'
        if full:
            press(p,'crTab2')
            for k,v in [('Machine','5'),('Plate','2'),('Rate','2'),('Direction','-1')]:
                p.select_option('#cr'+k,v)
            standard(p,'bench');snap(p,label+'bench',w)
            enter(p,None)
            token(p,647)
            snap(p,label+'rotor',w);standard(p,'rotor')
            press(p,'crBack');wait(p,'#crAbort');press(p,'crAbort')
            wait(p,'#crIntro')
        press(p,'crBack')
        wait(p,'#start')
        assert p.evaluate('(k)=>localStorage.getItem(k)',OLD)==SAVED
        if full:
            press(p,'start')
            wait(p,'#ten');press(p,'ten')
            p.wait_for_selector('#queue:enabled');press(p,'queue')
            assert p.locator('button[data-v=auto]').get_attribute('aria-pressed')=='true'
            standard(p,'classic')
            snap(p,label+'classic',w)
            press(p,'log')
            wait(p,'#resume')
            standard(p,'report')
            snap(p,label+'report',w)
            press(p,'resume')
            press(p,'reset')
            wait(p,'#yes')
            press(p,'yes')
            p.wait_for_function("document.querySelector('#n').textContent==='0'")



def main():
    mode=sys.argv[4] if len(sys.argv)>4 else 'smoke'
    assets=candidate()
    dimensions=SCREEN if mode=='all' else SCREEN[:1]+[(390,844)] if mode=='gl' else [(390,844),(320,568),(568,320)]
    with engine() as browser:
        for w,h in dimensions:
            sample(browser,assets,w,h,web=mode=='gl',full=True)
    print(mode, 'Croon OK')


if __name__=='__main__':
    main()
