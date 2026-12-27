"""Run under isolated lab_browser WebKitGTK or Firefox/BiDi."""
from lab_browser import check,fixture
from check import candidate
from pathlib import Path
from tempfile import TemporaryDirectory
import sys,json

with TemporaryDirectory() as tmp:
    build=Path(tmp)/'fixture.json'
    build.write_text(json.dumps(candidate()[0]))
    with fixture(build,sys.argv[2]) as (origin,hits),check(sys.argv[4],sys.argv[3]) as t:
        t.size(390,844)
        t.visit(origin+'/dev/refresh/gravity-crash/')
        t.wait("!!document.querySelector('#gcOpen:enabled')",65)
        t.snap('gravity-title')
        t.click('#gcOpen')
        t.wait("!!document.querySelector('#gcShop[open]')")
        t.snap('gravity-shop')
        t.click('#gcLaunch')
        t.wait("!!document.querySelector('#blocks button:enabled')")
        t.snap('gravity-first')
        for k in (16,23,32):
            t.wait("!!document.querySelector('#blocks button:enabled')",70)
            t.click('#blocks button[data-i="'+str(k)+'"]')
            t.click('#sink')
        t.wait("!!document.querySelector('#gcReplay')",70)
        t.wait("""JSON.parse(localStorage.getItem('asobiroom:next:gravity:lab:v1'))?.stars?.[0]===3""")
        assert '1,700' in t.js("document.querySelector('#gcGradeSheet').innerText")
        t.snap('gravity-score')
        t.click('#gcReplay')
        t.click('#gcJump')
        t.snap('gravity-review')
        t.click('#gcEnd')
        t.click('#gcHome')
        t.size(1366,768)
        t.click('#gcOpen')
        t.click('#gcZone4')
        t.click('#gcLaunch')
        t.wait("!!document.querySelector('#blocks button:enabled')",40)
        t.snap('gravity-orbit')
        print('not found',[x for x,ok in hits if not ok])
        assert all(ok for path,ok in hits)
        print('PASS 3-star trial, replay, resize and low gravity')
