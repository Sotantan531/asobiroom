"""Selected DEV build, same local Three revision, no external traffic."""
from pathlib import Path
import json
import os
import subprocess
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'bowling'))
from offline import ROOT, capture, client as browser_page, engine, package

GAME='gravity-crash'
HERE=Path(__file__).resolve().parent
SIZES=[(1920,1080),(1440,900),(1366,768),(768,1024),(1024,768)]
for w,h in [(320,568),(375,667),(390,844),(393,852),(430,932)]:
    SIZES.extend([(w,h),(h,w)])

def candidate():
    if not os.environ.get('NEXT_VENDOR'):
        raise ValueError('Set NEXT_VENDOR to the local npm tarball directory')
    files,features=package(GAME,True)
    build="""import {build} from './ops/next/build.mjs';
    import {readFileSync} from 'node:fs';
    const files=JSON.parse(readFileSync(process.argv[1]));
    process.stdout.write(JSON.stringify(await build(files,['gravity-crash'])));"""
    raw=subprocess.check_output(['node','--input-type=module','-e',build,Path(sys.argv[1]).resolve()],cwd=ROOT)
    return json.loads(raw),features

def client(browser,assets,size,**kwargs):
    return browser_page(browser,GAME,assets,size,**kwargs)

def screen(p,label):
    p.wait_for_timeout(230)
    capture(p,GAME+'-'+label+'-'+str(p.viewport_size['width']))

def ready(p):
    p.set_default_timeout(40000)
    p.wait_for_selector('#gcOpen:enabled')

def select(p,i):
    button='#blocks [data-i="%d"]:enabled'%i
    p.wait_for_selector(button)
    p.click(button)
    p.click('#sink:enabled')

def smoke(browser,data):
    for w,h in ((390,844),(320,568),(568,320),(1440,900)):
        print('smoke',w)
        with client(browser,data,(w,h),flat=w!=1440,reduced=w!=390) as p:
            p.on('console',lambda msg:print(msg.type,msg.text[:780]) if msg.type in ['error','warning'] else None)
            p.on('pageerror',lambda e: print(e.stack))
            ready(p)
            screen(p,'title')
            p.click('#gcOpen')
            screen(p,'shop')
            p.click('#gcZone7')
            p.click('#gcLevel2')
            screen(p,'zone')
            p.click('#gcTab2')
            screen(p,'free')
            p.click('#gcTab4')
            screen(p,'suits')
            p.click('#gcTab0')
            p.click('#gcLaunch')
            p.wait_for_selector('#control')
            screen(p,'blast')
            charge=p.locator('[data-charge=true]:enabled').first
            charge.click()
            screen(p,'armed')
            p.click('#sink:enabled')
            screen(p,'bang')
            for _ in range(8):
                p.wait_for_function("()=>!!document.querySelector('#gcGradeSheet:not([hidden]) #gcReplay,#blocks button:enabled')")
                if p.is_visible('#gcReplay'):break
                p.locator('#blocks button:enabled').first.click()
                p.click('#sink:enabled')
            screen(p,'result')
            p.click('#gcReplay')
            p.click('#gcJump')
            screen(p,'review')
            p.click('#gcEnd')
            p.click('#gcHome')
            assert p.is_visible('#start')

if __name__=='__main__':
    with engine() as browser:
        data=candidate()
        for mode in sys.argv[4:] or ['smoke']:globals()[mode](browser,data)
