"""Local browser candidate with the shared WebKitGTK and Firefox lab."""
from lab_browser import check,fixture
import sys

with fixture(*sys.argv[1:3]) as (url,visits),check(sys.argv[4],sys.argv[3]) as t:
    path=url+'/dev/refresh/labs/dungeon-jackpot/'
    def stage(name):
        t.wait("document.getElementById('spireShell')?.dataset.page==='"+name+"'",32)
    def openSpire():
        t.wait("document.getElementById('spire')?.hidden===false")
        t.click('#spire')
        t.wait("document.querySelector('#spireCanvas')?.dataset.ready==='1'",32)
        print('renderer',t.js("document.querySelector('#spireCanvas').dataset.engine"))
    t.size(390,844)
    t.visit(path)
    t.wait("document.getElementById('spire')?.hidden===false")
    t.snap('title')
    openSpire();t.snap('gate')
    t.click('#spireStart');stage('order')
    t.js("document.getElementById('spireSeed').value='1'")
    t.click('#spireEnter');stage('route')
    t.snap('doors')
    t.click('#spireMap');t.snap('paths');t.click('#spireBack')
    t.click('#spirePick0');t.click('#spireSpin');stage('supply')
    t.snap('power')
    t.click('#spireBag');t.click('#spireApplyKit')
    t.click('#spireProceed');stage('duel');t.snap('slime')
    t.click('#spirePick1');stage('duel')
    key='asobiroom.dev.dungeon-jackpot.abyss.v1'
    before=t.js("localStorage.getItem('"+key+"')")
    assert before and t.js("localStorage.getItem('asobiroom.dungeon-jackpot.career.v1')===null")
    t.click('#spireClose')
    t.size(1366,768)
    t.visit(path)
    openSpire();t.click('#spireStart');stage('duel')
    assert t.js("localStorage.getItem('"+key+"')")==before
    t.snap('resume')
    t.click('#spirePick0')
    t.wait("document.getElementById('spireShell').dataset.page!=='clash'")
    assert t.js("localStorage.getItem('"+key+"')")!=before
    print('missing',[x for x,ok in visits if not ok])
    assert all(ok for path,ok in visits)
    print('PASS title, tower, paths, spin, gear, battle, resume, old save unchanged')
