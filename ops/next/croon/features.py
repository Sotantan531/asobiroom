"""Croon, instrumented with a local input chart only. No remote traffic."""
from check import (sys, Path, json, candidate, engine, GAME, client, wait, enter, press,
                   slide, token, state, standard, snap, launch, idle, NEW, OLD, SAVED, SETUP)
import subprocess
from functools import lru_cache
from parity import parity


@lru_cache(maxsize=1)
def chart():
    return json.loads(subprocess.check_output(['node', str(Path(__file__).with_name('lookup.mjs')), sys.argv[1]]))


def shoot(p,kind='hit'):
    name=p.inner_text('#crTag')
    choices=chart()[name]
    cmd=choices.get(kind,choices['hit'])
    token(p,cmd)
    launch(p)
    return cmd


def win(p,kind='hit'):
    commands=[]
    while state(p)=='Live':
        assert len(commands)<6
        commands.append(shoot(p,kind))
    wait(p,'#crResult')
    assert '突破！' in p.inner_text('#crGrade')
    print('won',p.inner_text('#crHeading'),p.inner_text('#crTotal'),commands)
    return commands


def local(p):
    return p.evaluate("k=>JSON.parse(localStorage.getItem(k))",NEW)


def check_identity(p):
    assert p.evaluate('k=>localStorage.getItem(k)',OLD)==SAVED


def campaign(browser,assets):
    with client(browser,GAME,assets,(390,844),flat=True,init=SETUP) as p:
        p.on("pageerror",lambda error:print(error.stack))
        wait(p,'#crOpen:enabled');press(p,'crOpen')
        wait(p,'#crIntro');press(p,'crPaint')
        assert p.locator('#crCollection button:enabled').count()==1
        press(p,'crDismiss')
        press(p,'crHelp');wait(p,'#crGuide')
        p.locator('#crTrail').uncheck()
        press(p,'crDismiss')
        p.wait_for_function("!document.getElementById('crPopup').open")
        assert local(p)['trail'] is False
        press(p,'crGo');wait(p,'#crFire:enabled')
        assert p.input_value('#crPower')=='2' and p.input_value('#crTilt')=='-4'
        for key in ['ArrowUp','d','ArrowRight','c']:
            p.keyboard.press(key)
        assert p.input_value('#crPower')=='3' and p.input_value('#crTilt')=='-3' and p.input_value('#crCamera')=='top'
        assert p.locator('#crTooth3').get_attribute('aria-pressed')=='true'
        for key in ['ArrowDown','a','ArrowLeft','Space']:
            p.keyboard.press(key)
        assert p.is_disabled('#crTilt')
        press(p,'crHelp')
        frozen=p.inner_text('#crDiagnostic')
        p.wait_for_timeout(430)
        assert p.inner_text('#crDiagnostic')==frozen
        press(p,'crDismiss')
        idle(p)
        assert '★★★' in p.inner_text('#crGrade')
        press(p,'crRetry')
        assert p.is_enabled('#crPower')
        p.select_option('#crSpeed','4')
        for i in range(4):
            shoot(p,'miss')
            if not i:
                assert p.is_visible('#crGhost')
                assert p.locator('#crGhost').get_attribute('aria-pressed')=='true'
                press(p,'crGhost')
                assert p.locator('#crGhost').get_attribute('aria-pressed')=='false'
        assert p.inner_text('#crTotal')=='0点'
        assert '前の保存' in p.inner_text('#crRecord')
        press(p,'crBack')
        wait(p,'#crArchive')
        press(p,'crArchive')
        assert '赤穴へ' in p.inner_text('#crShot')
        press(p,'crBack')
        for n in range(1,12):
            enter(p,n)
            commands=win(p,'contact')
            assert '★★★' in p.inner_text('#crGrade')
            if n==3:
                press(p,'crNext')
                assert p.locator('#crSign4').get_attribute('aria-pressed')=='true'
            else:
                if n==11:
                    press(p,'crReview');press(p,'crNearest')
                    assert p.locator('#crShots button').count()==len(commands)
                    p.locator('#crShots button').first.click()
                    slide(p,'crPosition',172)
                    p.wait_for_function("document.getElementById('crTime').textContent==='0.17秒'")
                    if p.is_visible('#crTouch'):
                        press(p,'crTouch')
                        p.wait_for_function("+document.querySelector('#crPosition').value>172")
                    press(p,'crTrain')
                    assert p.is_visible('#crGhost')
                    before=local(p)
                    shoot(p)
                    assert '1回' in p.inner_text('#crStage')
                    assert local(p)==before
                    press(p,'crBack');wait(p,'#crReplay');press(p,'crBack')
                press(p,'crBack')
            wait(p,'#crIntro')
            assert p.inner_text('#crTally')==f'★{(n+1)*3}/36'
        press(p,'crPaint')
        assert p.locator('#crCollection button:enabled').count()==5
        snap(p,'collection',390)
        for n in [1,2,3,0,4]:
            if n!=1:
                press(p,'crPaint')
                wait(p,'#crCollection')
            p.locator('#crCollection button').nth(n).click()
            p.wait_for_function("!document.getElementById('crPopup').open")
            assert local(p)['finish']==n
        snap(p,'complete',390)
        check_identity(p)
        p.reload()
        wait(p,'#crOpen:enabled');press(p,'crOpen')
        wait(p,'#crIntro')
        assert p.inner_text('#crTally')=='★36/36'
        assert local(p)['finish']==4
        assert not p.is_checked('#crTrail')
        press(p,'crArchive')
        wait(p,'#crReplay')
        assert p.locator('#crShots button').count()==1
        press(p,'crBack')
        wait(p,'#crIntro')
        press(p,'crTab2')
        before=local(p)
        for n in range(6):
            p.select_option('#crMachine',str(n))
            p.select_option('#crPlate',str(n//2))
            p.select_option('#crRate',str(n%3))
            p.select_option('#crDirection','1' if n%2==0 else '-1')
            enter(p,None)
            p.select_option('#crSpeed','4')
            snap(p,'machine'+str(n),390)
            win(p)
            assert not p.is_visible('#crLeague')
            press(p,'crBack')
            assert local(p)==before
        press(p,'crTab1')
        enter(p,None);win(p)
        assert p.is_visible('#crLeague')
        assert local(p)!=before
        snap(p,'monthly',390)
        check_identity(p)



def recover(browser,assets):
    test_data=['{"v":19}','{bad','{"v":1,"stars":{"0":[9999]}}']
    for data in test_data:
        init=SETUP+f";localStorage.setItem({NEW!r},{data!r})"
        with client(browser,GAME,assets,(375,667),flat=True,reduced=True,init=init) as p:
            p.on("pageerror",lambda error:print(error.stack))
            wait(p,'#crOpen:enabled');press(p,'crOpen');wait(p,'#crIntro')
            assert p.inner_text('#crNote')
            enter(p,0);launch(p)
            assert p.evaluate("k=>localStorage.getItem(k)",NEW)==data
            press(p,'crReview')
            assert p.inner_text('#crPlay')=='再生'
            slide(p,'crPosition',0);press(p,'crPlay')
            assert p.inner_text('#crPlay')=='停止'
            check_identity(p)

    print('protected malformed data and manual replay')


def changes(browser,assets):
    with client(browser,GAME,assets,(375,667),flat=True,query='#clock=11',init=SETUP) as p:
        p.on("pageerror",lambda error:print(error.stack))
        wait(p,'#crIntro')
        assert p.locator('#crSign11').get_attribute('aria-pressed')=='true'
        enter(p,None)
        target=chart()[p.inner_text('#crTag')]['hit']
        token(p,target)
        p.select_option('#crCamera','close')
        r=p.locator('#crWindow').bounding_box()
        p.mouse.move(r['x']+55,r['y']+63);p.mouse.down()
        p.mouse.move(r['x']+80,r['y']+100);p.mouse.up()
        press(p,'crFire')
        p.set_viewport_size({'width':667,'height':375})
        p.wait_for_timeout(800)
        snap(p,'close',667)
        idle(p)
        assert p.inner_text('#crStage')=='1 / 3 段'
        p.select_option('#crCamera','all')
        p.set_viewport_size({'width':320,'height':568})
        standard(p,'all');snap(p,'all',320)
        p.select_option('#crCamera','plate')
        p.select_option('#crSpeed','4')
        win(p)
        press(p,'crBack');press(p,'crBack')
        for i in range(8):
            enter(p,i)
            press(p,'crBack')
            wait(p,'#crAbort');press(p,'crAbort')
            wait(p,'#crIntro');press(p,'crBack')
            wait(p,'#crOpen')
            assert not p.locator('[data-asobi-next-picture]').count()
        check_identity(p)

    print('rotation, challenge deep link and repeated entry OK')


def recovery(browser,assets):
    init=SETUP+""";globalThis.vibes=[];
      Object.defineProperty(navigator,'vibrate',{value:x=>{vibes.push(x);return true}});
    """
    with client(browser,GAME,assets,(568,320),flat=True,init=init,reduced=False) as p:
        wait(p,'#crOpen:enabled')
        assert not p.evaluate("performance.getEntriesByType('resource').some(e=>e.name.endsWith('/workshop.js')||e.name.endsWith('/interior.css'))")
        assert p.locator('#cr').count()==0
        for name in ('calibrate.js','interior.css'):
            p.route('**/next/croon/'+name,lambda r:r.abort(),times=1)
            press(p,'crOpen')
            p.wait_for_function("document.querySelector('#crOpen').innerText.includes('再読込')")
            assert p.is_enabled('#start') and not p.locator('#cr').count()
            with p.expect_navigation():press(p,'crOpen')
            wait(p,'#crOpen:enabled')
        wait(p,'#crOpen:enabled');press(p,'crOpen')
        wait(p,'#crIntro');press(p,'crHelp')
        p.locator('#crPulse').check()
        assert p.evaluate('vibes')==[20]
        press(p,'crDismiss')
        p.wait_for_function("!document.getElementById('crPopup').open")
        enter(p)
        snap(p,'wrap',568)
        parity(p.evaluate,lambda exp,t:p.wait_for_function(exp,timeout=t*1000))
        p.keyboard.press('KeyP')
        assert p.evaluate('AsobiRoom.clock.paused')
        p.keyboard.press('ArrowRight')
        assert p.locator('#crTooth2').get_attribute('aria-pressed')=='true'
        p.keyboard.press('Escape')
        assert not p.evaluate('AsobiRoom.clock.paused')
        p.keyboard.press('KeyC')
        assert p.input_value('#crCamera')=='top'
        p.keyboard.press('Space')
        idle(p)
        wait(p,'#crResult')
        assert p.evaluate('vibes.includes(10) && vibes.some(v=>v[0]===16)')
        assert p.inner_text('#crTotal')=='1,760点'
        press(p,'crRetry')
        assert p.inner_text('#crGhost')=='保存の跡'
        assert p.locator('#crGhost').get_attribute('aria-pressed')=='false'
        press(p,'crGhost')
        assert p.locator('#crGhost').get_attribute('aria-pressed')=='true'
        check_identity(p)
        print('module error recovery, haptics, pause and keyboard and saved ghost OK')


def main():
    mode=sys.argv[4] if len(sys.argv)>4 else 'all'
    assets=candidate()
    if mode in ('all','changes','campaign'):assert len(chart())==108
    with engine() as browser:
        for testcase in [campaign,changes,recover,recovery]:
            if mode in (testcase.__name__, 'all'):
                testcase(browser,assets)
    print('Croon feature checks',mode,'OK')


if __name__=='__main__':
    main()
