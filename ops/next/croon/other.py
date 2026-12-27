"""Run with the isolated WebKitGTK and Firefox harness."""
from lab_browser import check,fixture
from check import candidate,GAME
from pathlib import Path
from tempfile import TemporaryDirectory
import sys,json
from parity import parity

with TemporaryDirectory() as tmp:
    build=Path(tmp)/'fixture.json'
    build.write_text(json.dumps(candidate()[0]))
    with fixture(build,sys.argv[2]) as (origin,hits),check(sys.argv[4],sys.argv[3]) as t:
        t.size(390,844)
        t.visit(origin+'/dev/refresh/'+GAME+'/')
        t.wait("!!document.querySelector('#crOpen:enabled')",60)
        t.snap('croon-title')
        t.click('#crOpen')
        t.wait("!!document.querySelector('#cr:not([hidden])')")
        t.snap('croon-case')
        parity(t.js,t.wait)
        t.click('#crGo')
        t.wait("!!document.querySelector('#crFire:enabled')")
        t.snap('croon-rig')
        t.click('#crFire')
        t.wait("!document.querySelector('#crResult').hidden",42)
        t.snap('croon-result')
        result=t.js("document.querySelector('#crTotal').innerText")
        print(result)
        assert '1,760' in result
        t.wait("AsobiNext.book().n===1")
        t.click('#crReview')
        t.click('#crNearest')
        t.snap('croon-review')
        t.click('#crTrain')
        t.wait("!document.querySelector('#crGhost').hidden")
        t.click('#crFire')
        t.wait("document.querySelector('#crStage').textContent.includes('1回')",42)
        t.click('#crBack')
        t.click('#crBack')
        t.size(1366,768)
        t.click('#crImage')
        t.wait("document.querySelector('#crSave').href.startsWith('blob:')")
        t.snap('croon-picture')
        t.click('#crDismiss')
        t.click('#crBack')
        t.wait("document.querySelector('#crTally').textContent.includes('3/36')")
        t.click('#crBack')
        t.click('#start')
        t.click('#ten')
        t.wait("!document.querySelector('#queue').disabled")
        t.click('#queue')
        t.wait("document.querySelector('button[data-v=auto]').getAttribute('aria-pressed')==='true'")
        t.snap('croon-classic')
        print('not found',[x for x,ok in hits if not ok])
        assert all(ok for path,ok in hits)
        print('PASS first sign, replay, practice, image and tracking')
