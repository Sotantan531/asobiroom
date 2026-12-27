"""Local candidate smoke test with the shared WebKitGTK / Firefox lab."""
from lab_browser import check,fixture
import sys,time

with fixture(*sys.argv[1:3]) as (url,visits),check(sys.argv[4],sys.argv[3]) as t:
    t.size(390,844)
    path=url+'/dev/refresh/labs/baseball-jackpot/'
    t.visit(path)
    t.wait("document.getElementById('pennant')?.hidden===false")
    t.snap('title')
    t.click('#pennant')
    t.wait("document.querySelector('#waveField')?.dataset.ready==='1'",32)
    print('renderer',t.js("document.querySelector('#waveField').dataset.engine"))
    t.snap('cup')
    t.click('#waveStart')
    t.click('#waveTrain');t.click('#waveDrill1');t.snap('camp')
    t.click('#waveNext');t.click('#waveTrain');t.click('#waveDrill0')
    t.click('#waveNext');t.click('#wavePlay')
    t.snap('at-bat')
    t.click('#waveCall0')
    t.wait("document.getElementById('waveShell')?.dataset.screen==='receipt'")
    t.click('#waveReview');t.click('#waveImpact')
    t.snap('replay')
    key='asobiroom.dev.baseball-jackpot.pennant.v1'
    before=t.js("localStorage.getItem('"+key+"')")
    assert before and t.js("localStorage.getItem('asobiroom.baseball-jackpot.career.v1')===null")
    t.click('#waveClose')
    t.size(1366,768)
    t.visit(path)
    t.wait("document.querySelector('#pennant')?.hidden===false")
    t.click('#pennant')
    t.wait("document.querySelector('#waveField')?.dataset.ready==='1'",32)
    t.click('#waveStart')
    assert t.js("localStorage.getItem('"+key+"')")==before
    t.snap('resume')
    t.click('#waveCoach');t.click('#waveConfirm')
    t.wait("document.getElementById('waveShell')?.dataset.screen==='receipt'")
    assert t.js("localStorage.getItem('"+key+"')")!=before
    t.snap('half')
    print('missing',[x for x,ok in visits if not ok])
    assert all(ok for path,ok in visits)
    print('PASS title / two drills / play / impact / replay / resize / reload / coach')
