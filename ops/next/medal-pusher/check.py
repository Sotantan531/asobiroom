"""Chromium offline, fixture only. Run from repo root. See QA.md."""
import json
import os
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bowling"))
from offline import ROOT, package, client, capture, engine

GAME = 'labs/medal-pusher'
SCREEN = [(1920,1080),(1440,900),(1366,768),(768,1024),(1024,768)]
for w,h in [(320,568),(375,667),(390,844),(393,852),(430,932)]:
    SCREEN.extend([(w,h),(h,w)])
OLD = 'asobiroom.medal-pusher.stats.v1'
NEW = 'asobiroom:next:medal-pusher:park:v1'
SAVED = '{"best":37,"sound":false,"extra":17}'
SETUP = f"localStorage.setItem({OLD!r},{SAVED!r})"


def candidate(original=False):
    files,features=package("medal-pusher",True)
    if original:return files,features
    if os.getenv("MEDAL_CANDIDATE"):
        preview=json.loads(Path(os.environ["MEDAL_CANDIDATE"]).read_bytes())
        assert "next/medal-pusher/visitor.js" in preview
        assert "next/core/start.js" in preview[GAME+"/index.html"]
        return preview,features
    build="""import {build} from './ops/next/build.mjs';
    import {readFileSync} from 'node:fs';
    const files=JSON.parse(readFileSync(process.argv[1]));
    process.stdout.write(JSON.stringify(await build(files,['medal-pusher'])));"""
    raw=subprocess.check_output(['node','--input-type=module','-e',build,Path(sys.argv[1]).resolve()],cwd=ROOT)
    return json.loads(raw),features


def wait(p, selector):
    return p.wait_for_selector(selector, timeout=48000)



def press(p,id_):
    if p.evaluate('navigator.maxTouchPoints > 0'):p.tap('#'+id_)
    else:p.click('#'+id_)

def snap(p,name):
    p.wait_for_timeout(260)
    capture(p,'medal-pusher-'+name)

def ready(p):
    p.on('pageerror',lambda e:print('Error',e,e.stack[:500]))
    p.on('console',lambda m:print(m.type,m.text[:170]) if m.type=='error' else None)
    p.wait_for_function('()=>!document.querySelector("#start").disabled||!document.querySelector("#error").hidden',timeout=45000)
    assert not p.is_visible('#error')

def smoke(browser,assets,w,h,flat):
    print('smoke',w,h,flat)
    with client(browser,GAME,assets,(w,h),flat=flat,init=SETUP,reduced=False) as p:
        ready(p)
        print('display',p.get_attribute('#canvas','data-display'),p.inner_text('#menu'))
        assert p.get_attribute('#canvas','data-display')==('canvas' if flat else 'three')
        snap(p,'title-'+str(w))
        press(p,'parkGate');snap(p,'book-'+str(w))
        press(p,'visitPark');snap(p,'rides-'+str(w))
        for i in range(5):
            press(p,'nextRide');snap(p,'detail-'+str(w)+'-'+str(i))
        press(p,'exitTour');press(p,'backDoor');press(p,'paradeGate')
        snap(p,'night-'+str(w));press(p,'daytime')
        press(p,'start');wait(p,'#play')
        p.keyboard.down('a');p.keyboard.down('d')
        p.wait_for_timeout(1300);snap(p,'play-'+str(w))
        p.keyboard.up('a');p.keyboard.up('d')
        press(p,'finish');wait(p,'#results')
        print(p.inner_text('#results'))
        snap(p,'result-'+str(w))
        if p.is_visible('#lookBack'):
            press(p,'lookBack');snap(p,'replay-'+str(w));press(p,'closeFilm')
        if p.is_visible('#print'):
            press(p,'print');wait(p,'#paper');snap(p,'photo-'+str(w));press(p,'closePlate')
        press(p,'quit');wait(p,'#start:enabled')
        print('old',p.evaluate('localStorage.getItem('+repr(OLD)+')'))
        print('park',p.evaluate('localStorage.getItem('+repr(NEW)+')'))
if __name__=='__main__':
    assets=candidate()
    with engine() as browser:
        if sys.argv[4]=='smoke':smoke(browser,assets,390,844,True)
        elif sys.argv[4]=='gl':smoke(browser,assets,1366,768,False)
