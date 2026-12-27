"""Native WebKitGTK and Firefox BiDi against an integrated local candidate."""
from lab_browser import check,fixture
import sys
with fixture(*sys.argv[1:3]) as (origin,visits),check(sys.argv[4],sys.argv[3]) as t:
    def stage(name):
        t.wait("document.getElementById('app')?.dataset.page==='"+name+"'",48)
    url=origin+'/dev/refresh/labs/trick-shot-room/'
    t.size(390,844);t.visit(url);stage('menu')
    print('gpu',t.js("!document.querySelector('#view').hidden"))
    t.snap('menu')
    t.click('#tsDoor');stage('tsDesk');t.snap('home')
    t.click('#tsPick');t.click('#tsGate0')
    t.click('#tsNext');stage('play');t.snap('aim')
    t.click('#fineMode')
    t.js("(()=>{const f=document.getElementById('force');f.value='134.4';f.dispatchEvent(new Event('input'));f.dispatchEvent(new Event('change'));return true})()")
    t.click('#cast');stage('tsDesk')
    t.wait("document.getElementById('tsTotal').textContent==='1000'")
    t.snap('score')
    t.click('#tsFilm');stage('tsLens');t.snap('hook')
    t.click('#tsTickBack');t.click('#tsPose');t.click('#tsPose')
    t.snap('overview')
    t.click('#tsSave')
    t.wait("document.querySelector('#tsSave').textContent==='保管済'")
    t.click('#tsExit');stage('tsDesk')
    t.size(1366,768);t.visit(url);stage('menu')
    t.click('#tsDoor');stage('tsDesk')
    t.click('#tsVault');t.snap('vault')
    t.click('#tsView0');stage('tsLens');t.snap('restored')
    t.click('#tsExit');stage('tsDesk')
    t.click('#tsBack');t.click('#tsResume');t.click('#tsRecall');stage('play')
    assert t.js("document.querySelector('#force').value")=='134.4'
    t.snap('adjust')
    t.click('#tsPause');t.click('#quit');stage('tsDesk')
    assert t.js("localStorage.getItem('trick-shot-room-hanger-01-v1')===null")
    print('missing',[x for x,ok in visits if not ok])
    assert all(ok for path,ok in visits)
    print('PASS title, mission, 1000, replay, archive, resume, standard save unchanged')
