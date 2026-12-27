"""Unmodified local game modes, live turns, camera and original result."""
from check import screen,client,engine,candidate,ready

def leave(p):
    # Original game-specific controls can be moved into the shared menu.
    p.evaluate("document.querySelector('#menu').click()")
    p.wait_for_selector('#settings')
    p.click('#quit')
    p.wait_for_selector('#start:enabled')

def enter(p,mode,pose='0'):
    p.select_option('#pose',pose)
    p.select_option('#mode',mode)
    p.click('#start')
    p.wait_for_selector('#blocks .block:enabled',timeout=150000)
    assert not p.is_visible('#gcLabState')
    assert not p.locator('[data-price]').count()
    assert p.inner_text('#change')=='CHANGE'
    print('legacy',mode,pose,p.inner_text('#poseLabel'))

def step(p):
    p.locator('#blocks button:enabled').first.click()
    assert not p.is_disabled('#sink')
    p.click('#sink')
    p.wait_for_function("()=>!!document.querySelector('#blocks button:enabled, #result:not([hidden])')",timeout=110000)

def lab(browser,data):
    with client(browser,data,(390,844),flat=True) as p:
        ready(p);enter(p,'lab')
        screen(p,'legacy')
        p.evaluate("document.querySelector('#view').click()")
        p.wait_for_selector('body.first-person')
        p.keyboard.press('KeyE')
        screen(p,'cockpit')
        p.evaluate("document.querySelector('#view').click()")
        for n in range(64):
            step(p)
            if p.is_visible('#result'):break
        p.wait_for_selector('#gcLegacy')
        p.wait_for_selector('canvas[data-asobi-next-picture]',state='attached')
        text=p.inner_text('#gcCause')
        assert '重心' in text
        print('legacy collapse',text)
        p.click('#gcLegacy')
        p.click('#gcJump')
        p.select_option('#gcCamera','plan')
        screen(p,'legacy-replay')
        p.click('#gcEnd')
        p.click('#retry')
        p.wait_for_selector('#blocks button:enabled',timeout=150000)
        leave(p)
        assert p.evaluate('AsobiNext.book().n')==0
        p.click('#gcOpen');p.click('#gcLaunch')
        p.wait_for_selector('#blocks button:enabled')
        p.click('#gcHalt');p.click('#quit')
        enter(p,'cpu')
        p.locator('#blocks button:enabled').first.click()
        p.click('#sink')
        p.wait_for_function("()=>!!document.querySelector('#change:enabled, #result:not([hidden])')",timeout=95000)
        if p.is_visible('#control'):
            p.click('#change')
            p.wait_for_function("()=>document.querySelector('#who').textContent.includes('CPU')")
            screen(p,'cpu')
            p.wait_for_function("()=>!!document.querySelector('#blocks button:enabled,#result:not([hidden])')",timeout=95000)
            print('CPU returned control',p.inner_text('#who'))
        if p.is_visible('#result'):p.click('#back')
        else:leave(p)

def diagonal(browser,data):
    with client(browser,data,(1366,768),flat=True) as p:
        ready(p);enter(p,'local','8')
        screen(p,'diagonal')
        step(p)
        if p.is_visible('#control'):
            p.click('#change')
            p.wait_for_function("()=>document.querySelector('#who').textContent.includes('RED')")
            assert p.locator('#blocks button:enabled').count()>0
            print('diagonal local handoff OK')
            leave(p)
        else:p.click('#back')
        p.wait_for_selector('#gcOpen')
        assert p.evaluate('AsobiNext.book().n')==0

if __name__=='__main__':
    with engine() as browser:
        assets=candidate()
        lab(browser,assets)
        diagonal(browser,assets)
