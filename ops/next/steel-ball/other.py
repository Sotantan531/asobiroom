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
        t.wait("!!document.querySelector('#smOpen:enabled')",60)
        t.snap('steel-ball-title')
        t.click('#smOpen')
        t.wait("!!document.querySelector('#smMill:not([hidden])')")
        t.snap('steel-ball-case')
        parity(t.js,t.wait)
        t.click('#smStart')
        t.wait("!!document.querySelector('#smRun:enabled')")
        t.snap('steel-ball-rig')
        t.click('#smRun')
        t.wait("!document.querySelector('#smResult').hidden",42)
        t.snap('steel-ball-result')
        result=t.js("document.querySelector('#smTotal').innerText")
        print('first line',result)
        assert '980' in result
        t.wait("AsobiNext.book().n===1")
        t.click('#smReview')
        t.click('#smLift')
        t.wait("!!document.querySelector('#smEdit:enabled')")
        t.snap('steel-ball-review')
        t.click('#smEdit')
        t.wait("!document.querySelector('#smShadow').hidden")
        t.click('#smPost')
        t.snap('steel-ball-adjust')
        t.click('#smRun')
        t.wait("!document.querySelector('#smResult').hidden",42)
        t.size(1366,768)
        t.click('#smPhoto')
        t.wait("document.querySelector('#smSave').href.startsWith('blob:')")
        t.snap('steel-ball-picture')
        t.click('#smDismiss')
        t.click('#smLeave')
        t.wait("document.querySelector('#smBadge').textContent.includes('3/36')")
        t.click('#smLeave')
        t.click('#watch')
        t.wait("!document.querySelector('#result').hidden",45)
        assert 'お手本クリア' in t.js("document.querySelector('#message').textContent")
        t.snap('steel-ball-classic')
        print('not found',[x for x,ok in hits if not ok])
        assert all(ok for path,ok in hits)
        print('PASS precision, replay, adjust, image and classic')
