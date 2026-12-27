"""Run with the isolated WebKitGTK and Firefox harness."""
from lab_browser import check,fixture
from check import candidate,PATH
from pathlib import Path
from tempfile import TemporaryDirectory
import sys,json

with TemporaryDirectory() as tmp:
    build=Path(tmp)/'fixture.json'
    build.write_text(json.dumps(candidate()[0]))
    with fixture(build,sys.argv[2]) as (origin,hits),check(sys.argv[4],sys.argv[3]) as t:
        t.size(390,844)
        t.visit(origin+'/dev/refresh/'+PATH+'/')
        t.wait("!!document.querySelector('#skOpen:enabled')",45)
        t.snap('sky-title')
        t.click('#skOpen')
        t.wait("!!document.querySelector('#sk:not([hidden])')")
        t.snap('sky-city')
        t.click('#skGo')
        t.wait("!!document.querySelector('#skDrop:enabled')")
        t.click('#skFocus')
        t.snap('sky-rig')
        t.js("""(()=>{
          const b=document.querySelector('#skDrop'),meter=document.querySelector('#skGauge');
          function release(){
            if(document.querySelector('#skLive').hidden)return;
            if(!b.disabled&&meter.dataset.grade==='perfect')b.click();
            requestAnimationFrame(release);
          }
          requestAnimationFrame(release);
          return true;
        })()""")
        t.wait("!document.querySelector('#skEnd').hidden",90)
        t.snap('sky-result')
        result=t.js("document.querySelector('#skTotal').innerText")
        print(result)
        assert '6/6' in result
        t.wait("AsobiNext.book().n===1")
        t.click('#skReplay')
        t.click('#skHit')
        t.snap('sky-review')
        t.click('#skCloseClip')
        t.click('#skExit')
        t.size(1366,768)
        t.click('#skPanorama')
        t.click('#skRotate')
        t.click('#skTime')
        t.snap('sky-town')
        t.click('#skPicture')
        t.wait("document.querySelector('#skSave').href.startsWith('blob:')")
        t.snap('sky-postcard')
        print('not found',[x for x,ok in hits if not ok])
        assert all(ok for path,ok in hits)
        print('PASS first building, replay, skyline and photo')
