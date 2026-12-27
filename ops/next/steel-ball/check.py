"""Chromium offline, fixture only. Run from repo root. See QA.md."""
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bowling"))
from offline import ROOT, package, client, capture, engine

GAME = 'labs/steel-ball'
SCREEN = [(1920,1080),(1440,900),(1366,768),(768,1024),(1024,768)]
for w,h in [(320,568),(375,667),(390,844),(393,852),(430,932)]:
    SCREEN.extend([(w,h),(h,w)])
OLD = 'asobiroom.steel-ball.local.v1'
NEW = 'asobiroom:next:steel-ball:press:v1'
SAVED = '{"best":2.729,"sound":false,"extra":17}'
SETUP = f"localStorage.setItem({OLD!r},{SAVED!r})"


def candidate(original=False):
    files,features=package("steel-ball",True)
    if original:return files,features
    build="""import {build} from './ops/next/build.mjs';
    import {readFileSync} from 'node:fs';
    const files=JSON.parse(readFileSync(process.argv[1]));
    process.stdout.write(JSON.stringify(await build(files,['steel-ball'])));"""
    raw=subprocess.check_output(['node','--input-type=module','-e',build,Path(sys.argv[1]).resolve()],cwd=ROOT)
    return json.loads(raw),features


def wait(p, selector):
    return p.wait_for_selector(selector, timeout=48000)



def press(p,id_):
    if p.evaluate('navigator.maxTouchPoints > 0'):p.tap('#'+id_)
    else:p.click('#'+id_)

def snap(p,name):
    p.wait_for_timeout(260)
    capture(p,'steel-ball-'+name)

def enter(p,line=0):
    if not p.is_visible('#smHome'):
        press(p,'smOpen')
    wait(p,'#smHome')
    if line is not None:press(p,'smPlate'+str(line))
    press(p,'smStart')
    wait(p,'#smReady')

def launch(p,skip=True):
    press(p,'smRun')
    if skip:
        p.wait_for_timeout(355)
        if p.is_visible('#smAct'):p.keyboard.press('Space')
    wait(p,'#smResult')
    return p.inner_text('#smTotal')

def smoke(browser,assets,w,h,flat):
    print('smoke',w,h,flat)
    with client(browser,GAME,assets,(w,h),flat=flat,init=SETUP) as p:
        p.on('console',lambda m:print(m.type,m.text[:190]) if m.type=='error' else None)
        p.on('pageerror',lambda m:print('error',str(m),m.stack))
        wait(p,'#smOpen:enabled')
        snap(p,'title-'+str(w));press(p,'smOpen')
        wait(p,'#smHome')
        snap(p,'menu-'+str(w));enter(p)
        snap(p,'input-'+str(w));press(p,'smRun')
        p.wait_for_timeout(1650);snap(p,'fly-'+str(w))
        wait(p,'#smResult');snap(p,'end-'+str(w));print(p.inner_text('#smResult'))
        press(p,'smReview');wait(p,'#smReplay')
        press(p,'smDrop');snap(p,'review-'+str(w))

def bounds(p,step):
    failures=p.evaluate("""()=>{
      const bad=[];
      const deck=document.querySelector('#smDeck'),h=innerHeight,w=innerWidth;
      for(const el of document.querySelectorAll('#case :is(button,input,select),#smHeader,#smDeck,#smScene')){
        const r=el.getBoundingClientRect();
        if(!r.width||!r.height)continue;
        if(r.left<-.6||r.right>w+.6||(!deck?.contains(el)&&(r.top<-.6||r.bottom>h+.6)))bad.push([el.id,'outside',r.toJSON()]);
        if(el.scrollWidth-el.clientWidth>1&&el.tagName!=='SELECT')bad.push([el.id,'x-overflow',el.scrollWidth-el.clientWidth]);
        if(el.tagName==='BUTTON'&&r.height<25)bad.push([el.id,'short',r.height]);
      }
      if(deck?.clientHeight&&deck.scrollHeight-deck.clientHeight>1)bad.push(['deck','needs-scroll',deck.scrollHeight-deck.clientHeight]);
      return bad
    }""")
    if failures:print(step,failures)
    return failures

def screens(browser,assets,screen):
    issues=[]
    for w,h in screen:
        print('size',w,h)
        def check(p,k):
            p.wait_for_timeout(90)
            if w in (320,568,375,667,768,1920):snap(p,k+'-'+str(w))
            for e in bounds(p,k):
                issues.append([w,h,k,e])
        with client(browser,GAME,assets,(w,h),flat=True) as p:
            wait(p,'#smOpen:enabled');check(p,'title')
            press(p,'smOpen');wait(p,'#smHome');check(p,'menu')
            enter(p,11);check(p,'input')
            press(p,'smLive');check(p,'manual')
            press(p,'smScheduled');press(p,'smRun')
            check(p,'play')
            wait(p,'#smResult');check(p,'end')
            press(p,'smReview');wait(p,'#smReplay');check(p,'review')
            press(p,'smLeave');wait(p,'#smResult')
            press(p,'smAgain');wait(p,'#smReady');check(p,'adjust')
            press(p,'smLeave');wait(p,'#smConfirm');press(p,'smConfirm');wait(p,'#smHome')
            press(p,'smLeave');wait(p,'#intro')
            assert not p.is_visible('#smMill')
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    assert not issues,issues

def main():
    assets=candidate()
    with engine() as browser:
        if sys.argv[4]=='sizes':screens(browser,assets,[(320,568),(568,320),(375,667),(667,375)])
        elif sys.argv[4]=='all':screens(browser,assets,SCREEN)
        elif sys.argv[4]=='smoke':smoke(browser,assets,390,844,True)
        elif sys.argv[4]=='gl':smoke(browser,assets,1366,768,False)

if __name__=='__main__':main()
