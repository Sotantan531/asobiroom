"""Run against an authorized DEV client bundle. External requests are blocked."""
from pathlib import Path
import json
import subprocess
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'bowling'))
from offline import ROOT, capture, client as open_page, engine, package

GAME='sky-stack'
PATH='labs/'+GAME
SAVE='asobiroom:next:sky:district:v1'
SIZES=[(1920,1080),(1440,900),(1366,768),(768,1024),(1024,768)]
for w,h in [(320,568),(375,667),(390,844),(393,852),(430,932)]:
    SIZES.extend([(w,h),(h,w)])

def candidate(original=False):
    files,features=package(GAME,True)
    if original:return files,features
    build="""import {build} from './ops/next/build.mjs';
    import {readFileSync} from 'node:fs';
    const files=JSON.parse(readFileSync(process.argv[1]));
    process.stdout.write(JSON.stringify(await build(files,['sky-stack'])));"""
    raw=subprocess.check_output(['node','--input-type=module','-e',build,Path(sys.argv[1]).resolve()],cwd=ROOT)
    return json.loads(raw),features

def client(browser,assets,size,**kwargs):
    return open_page(browser,PATH,assets,size,**kwargs)

def screen(p,label):
    p.wait_for_timeout(150)
    capture(p,GAME+'-'+label+'-'+str(p.viewport_size['width']))

def album(p):
    return p.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',SAVE)

def desk(p):
    p.wait_for_selector('#skOpen:enabled')
    p.click('#skOpen')
    p.wait_for_selector('#skGo:enabled')

def launch(p):
    p.click('#skGo:enabled')
    p.wait_for_selector('#skDrop:enabled')

def drop(p,miss=False):
    # Activate the public control from its visible timing needle. No private
    # module, clock, save, motion or score fields are modified.
    return p.evaluate("""bad=>new Promise((resolve,reject)=>{
      const node=document.querySelector('#skDrop');
      const meter=document.querySelector('#skGauge');
      const start=performance.now();
      function test(){
        if(performance.now()-start>29000)return reject(new Error('no window for release'));
        if(!node.disabled&&meter.dataset.grade===(bad?'miss':'perfect')){
          const now=performance.now();
          node.click();
          resolve(now-start);
        }else requestAnimationFrame(test);
      }
      requestAnimationFrame(test);
    })""",miss)

def advance(p):
    p.wait_for_function("""()=> document.querySelector('#skLive').hidden ||
      !document.querySelector('#skDrop').disabled""",timeout=22000)
    return p.is_visible('#skEnd')

def finish(p,n):
    for i in range(n):
        drop(p)
        if advance(p):break
    p.wait_for_selector('#skReplay',timeout=18000)
    return p.inner_text('#skTotal')

def abort(p):
    p.click('#skStop');p.click('#skAbort');p.wait_for_selector('#skGo')

def smoke(browser,data):
    for w,h in [(390,844),(320,568),(568,320),(1440,900)]:
        print('smoke',w)
        with client(browser,data,(w,h),reduced=w!=390) as p:
            p.on('pageerror',lambda e:print(e.stack))
            p.on('console',lambda m:print(m.type,m.text[:560]) if m.type in ['warning','error'] else None)
            screen(p,'title')
            desk(p)
            screen(p,'desk')
            p.click('#skNext')
            p.click('#skSite2')
            screen(p,'port')
            p.click('#skPanorama');screen(p,'map')
            p.click('#skPanorama');p.click('#skTab2');screen(p,'free')
            p.click('#skTab3');screen(p,'comms')
            p.click('#skTab0')
            launch(p);screen(p,'rig')
            p.click('#skFocus')
            drop(p)
            assert not advance(p)
            screen(p,'first')
            p.click('#skCam');screen(p,'side')
            p.click('#skCam');screen(p,'top')
            p.click('#skCam')
            drop(p,True)
            assert advance(p)
            screen(p,'finish')
            p.click('#skReplay');p.click('#skHit');screen(p,'clip')
            p.click('#skCloseClip')
            p.click('#skExit')
            p.click('#skClose')
            assert p.is_visible('#start')
            assert p.evaluate('AsobiNext.book().n')==1

def campaign(browser,data):
    with client(browser,data,(390,844),reduced=False) as p:
        desk(p)
        for k in range(18):
            zone,plot=divmod(k,3)
            goal=6+zone+plot*3
            p.select_option('#skDistrict',str(zone))
            p.click('#skSite'+str(plot))
            for attempt in range(3):
                launch(p)
                total=finish(p,goal)
                print('site',k,'attempt',attempt+1,total,p.inner_text('#skRank'))
                success='★★★' in p.inner_text('#skRank')
                if success:screen(p,'built-'+str(k))
                p.click('#skExit')
                if success:break
            assert success
            assert p.inner_text('#skCount').startswith(str(k+1)+'/')
            if plot==2 or k==3:
                p.click('#skPanorama')
                if k+1 in (4,12,18):
                    roof=[4,12,18].index(k+1)+1
                    p.select_option('#skRoof',str(roof))
                    assert album(p)['roof']==roof
                screen(p,'city-'+str(zone))
                if k==17:
                    for angle in range(4):
                        screen(p,'panorama-'+str(angle))
                        p.click('#skRotate')
                    p.click('#skTime')
                    p.click('#skPicture')
                    p.wait_for_selector('#skSave')
                    screen(p,'all')
                    p.click('#skDismiss')
                p.click('#skPanorama')
        saved=album(p)
        assert len([x for x in saved['plots'] if x])==18
        p.reload()
        desk(p)
        assert album(p)==saved
        p.click('#skPanorama')
        assert '★54/54' in p.inner_text('#skPanTitle')
        p.click('#skArchive')
        assert p.locator('#skAlbum button').count()==18
        p.locator('#skAlbum button').last.click()
        p.wait_for_selector('#skPosition')
        p.click('#skCloseClip')
        assert p.is_visible('#skPanorama')
        print('all 18, 54 stars, crowns, archive, profile',p.evaluate('AsobiNext.book().n'))

if __name__=='__main__':
    data=candidate()
    with engine() as browser:
        for mode in sys.argv[4:] or ['smoke']:globals()[mode](browser,data)
