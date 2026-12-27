"""Selected DEV build, same local Three revision, no external traffic."""
from pathlib import Path
import json
import os
import subprocess
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'bowling'))
from offline import ROOT, capture, client as browser_page, engine, package

GAME='homerun-impact'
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
    process.stdout.write(JSON.stringify(await build(files,['homerun-impact'])));"""
    raw=subprocess.check_output(['node','--input-type=module','-e',build,Path(sys.argv[1]).resolve()],cwd=ROOT)
    return json.loads(raw),features

def client(browser,assets,size,**kwargs):
    # offline.client appends a trailing slash to its game parameter.
    # Consume it in an inert test query so the document path stays intact.
    return browser_page(browser,GAME+'.html?qa=1',assets,size,**kwargs)

def screen(p,label):
    p.wait_for_timeout(240)
    capture(p,GAME+'-'+label+'-'+str(p.viewport_size['width']))

def ready(p):
    p.set_default_timeout(55000)
    p.wait_for_function("""()=>document.querySelector('#start:enabled')!=null""")
    assert not p.is_visible('#error'),p.inner_text('#error')
    p.wait_for_selector('#nightOpen:enabled')

def smoke(browser,data):
    for w,h in ((390,844),(320,568),(568,320),(1440,900)):
        with client(browser,data,(w,h),flat=w!=1440,reduced=w!=390) as p:
            p.on('console',lambda msg:print(msg.type,msg.text[:780]) if msg.type in ['error','warning'] else None)
            ready(p)
            p.wait_for_timeout(1650 if w==390 else 150)
            screen(p,'title')
            p.click('#nightOpen')
            screen(p,'derby')
            p.click('#night-rookie')
            screen(p,'rookie')
            p.click('#night-lab')
            p.select_option('#nightKind','6')
            p.select_option('#nightRate','0')
            screen(p,'clinic')
            p.click('#nightGo')
            p.wait_for_function("['waiting','windup','pitch'].includes(document.querySelector('#stage').dataset.phase)")
            screen(p,'night')
            p.wait_for_selector('#target')
            screen(p,'swing')
            p.wait_for_selector('#nightAgain')
            screen(p,'result')
            p.click('#nightReplay-0')
            p.click('#nightHit')
            screen(p,'cut')
            p.click('#nightEnd')
            p.wait_for_selector('#nightBack')
            p.click('#nightBack')
            p.click('#nightClose')
            p.wait_for_selector('#nightOpen')
            print('smoke OK',w)

def automate(p,enabled=True,**kw):
    p.evaluate((HERE/'strokes.js').read_text())
    p.evaluate("opt=>Object.assign(window.checkStrokes,opt)",dict(on=enabled,**kw))

def still(p):
    assert p.locator('#nightPoster + .asobi-share-result button').count()==1
    p.locator('#nightPoster + .asobi-share-result').get_by_role('button',name='結果画像を保存').click()
    editor=p.get_by_role('dialog',name='結果画像を作る')
    image=editor.locator('img')
    size=editor.locator('select')
    for value,w,h in [('square',1080,1080),('tall',1080,1920),('wide',1200,630)]:
        if value!='square':size.select_option(value)
        image.wait_for()
        assert image.evaluate("async e=>{await e.decode();return [e.naturalWidth,e.naturalHeight]}")==[w,h]
        with p.expect_download() as data:
            editor.get_by_role('link',name='画像を保存').click()
        assert data.value.path().read_bytes()[:8]==bytes.fromhex('89504e470d0a1a0a')
        assert data.value.suggested_filename.endswith(value+'.png')
        if value=='tall':screen(p,'poster')
    editor.get_by_role('button',name='閉じる').click()
    print('Actual three PNG downloads OK')

def slug(browser,data):
    with client(browser,data,(390,844),flat=True) as p:
        ready(p)
        automate(p)
        p.tap('#strong')
        p.tap('#nightOpen')
        p.tap('#night-clutch')
        p.select_option('#nightPark','1')
        p.tap('#nightGo')
        try:
            p.wait_for_function("document.querySelector('#stage').dataset.phase==='flight'")
            screen(p,'contact')
            p.wait_for_selector('#nightReplay-0',timeout=110000)
        finally:
            print(p.evaluate('checkStrokes.records'),p.inner_text('#stage'))
        print('RESULT',p.inner_text('#nightBody'))
        first=p.inner_text('#nightRows li:first-child span:first-of-type').split('　')[0]
        assert '逆転サヨナラ' in p.inner_text('#nightHeading')
        assert p.evaluate('AsobiNext.book().n')==1
        screen(p,'walkoff')
        still(p)
        p.tap('#nightReplay-0')
        p.tap('#nightHit')
        p.select_option('#nightLens','barrel')
        screen(p,'barrel')
        p.select_option('#nightLens','follow')
        p.tap('#nightFilm')
        p.wait_for_selector('[data-next-modal] video')
        p.wait_for_function("""()=>{const v=document.querySelector('[data-next-modal]').shadowRoot.querySelector('video');return v.videoWidth===720&&v.videoHeight===1280}""")
        frames=p.evaluate("""async()=>{
          const c=document.createElement('canvas');
          c.width=72;c.height=128;
          const ctx=c.getContext('2d');
          const v=document.querySelector('[data-next-modal]').shadowRoot.querySelector('video');
          await v.play();
          const records=new Set();
          const end=performance.now()+4600;
          while(!v.ended&&performance.now()<end){
            await new Promise(requestAnimationFrame);
            ctx.drawImage(v,0,0,72,128);
            records.add(c.toDataURL());
          }
          return records.size;
        }""")
        print('video frames',frames)
        assert frames>4
        screen(p,'film')
        p.locator('[data-next-modal]').get_by_role('button',name='閉じる',exact=True).click()
        p.tap('#nightEnd')
        p.tap('#nightShare')
        url=p.locator('[data-next-modal] input[readonly]').input_value()
        assert '#ch=' in url
        print('SHARE',url)
    with client(browser,data,(1366,768),flat=True,query='#'+url.split('#')[1]) as p:
        ready(p)
        p.wait_for_selector('#nightDismiss')
        assert not p.is_visible('#play')
        print('CHALLENGE',p.inner_text('#nightBody'))
        assert p.evaluate('AsobiNext.challenge().mode')=='clutch'
        screen(p,'invited')
        p.click('#nightGo')
        p.wait_for_function("x=>document.getElementById('pitchLabel').textContent.startsWith(x)",arg=first)
        assert p.evaluate('AsobiNext.book().n')==0
        print('slug test OK',first)

if __name__=='__main__':
    assets=candidate()
    with engine() as browser:
        for name in sys.argv[4:] or ['smoke','slug']:
            globals()[name](browser,assets)
