"""Pointer, rotation, opt-in haptic, unsupported recorder and renderer loss."""
from check import GAME,sys,engine,candidate,client,press,wait,enter,snap,launch,bounds
from features import local,unchanged,SETUP

def input_test(browser,assets):
    probe=SETUP+""";window.testHaptic=[];
    Object.defineProperty(navigator,'vibrate',{value:pattern=>{window.testHaptic.push(pattern);return true}});
    Object.defineProperty(window,'MediaRecorder',{value:undefined})"""
    with client(browser,GAME,assets,(390,844),flat=True,reduced=False,init=probe) as p:
        wait(p,'#smOpen:enabled');enter(p)
        press(p,'smHow');wait(p,'#smPulse')
        assert not p.evaluate('window.testHaptic.length')
        p.check('#smPulse');press(p,'smDismiss')
        assert local(p)['vibrate']
        stage=p.locator('#smWindow')
        box=stage.bounding_box()
        x=box['x']+box['width']*.57
        y=box['y']+box['height']*.55
        before=stage.screenshot()
        p.mouse.move(x,y);p.mouse.down()
        p.mouse.move(x-105,y+35,steps=10);p.mouse.up()
        p.wait_for_timeout(150)
        assert before!=stage.screenshot()
        p.select_option('#smRate','.5');press(p,'smRun')
        wait(p,'#smFlying')
        p.set_viewport_size({'width':844,'height':390})
        snap(p,'rotated')
        assert not bounds(p,'rotated')
        assert p.evaluate('AsobiRoom.pause()')
        at=p.inner_text('#smClock')
        p.wait_for_timeout(350)
        assert p.inner_text('#smClock')==at
        p.set_viewport_size({'width':390,'height':844})
        p.evaluate('AsobiRoom.resume()')
        wait(p,'#smResult')
        assert p.inner_text('#smTotal')=='980点'
        haptic=p.evaluate('testHaptic')
        assert haptic[0]==17 and haptic[-1]==[18,24,39],haptic
        press(p,'smReview');wait(p,'#smReplay')
        assert not p.is_visible('#smMovie')
        press(p,'smLeave');press(p,'smLeave');wait(p,'#smHome')
        for _ in range(3):
            press(p,'smLeave');wait(p,'#intro')
            assert p.locator('[data-asobi-next-picture]').count()==0
            press(p,'smOpen');wait(p,'#smHome')
            assert p.locator('#smMill').count()==1 and p.locator('#smPlate0').count()==1
        unchanged(p)
        print('PASS camera drag, rotate, pause, opt-in haptic calls, unsupported recorder, reentry',haptic)

def gpu(browser,assets):
    with client(browser,GAME,assets,(390,844),flat=False,reduced=True,init=SETUP) as p:
        p.on('pageerror',lambda e:print(e.stack))
        wait(p,'#smOpen:enabled')
        ok=p.evaluate("""()=>{
          const cvs=document.getElementById('desk');
          const gl=cvs.getContext('webgl2')||cvs.getContext('webgl');
          window.lostProbe=gl?.getExtension('WEBGL_lose_context');
          return !!lostProbe;
        }""")
        assert ok,'No WEBGL_lose_context extension'
        snap(p,'title-webgl-390')
        enter(p,11)
        snap(p,'fan')
        p.select_option('#smRate','.5')
        press(p,'smRun');wait(p,'#smFlying')
        p.evaluate('lostProbe.loseContext()')
        wait(p,'#notice')
        p.wait_for_timeout(340)
        p.evaluate('lostProbe.restoreContext()')
        p.wait_for_selector('#notice',state='hidden')
        if p.locator('asobi-controls dialog[open]').count():
            p.keyboard.press('Escape')
            p.wait_for_function('!AsobiRoom.clock.paused')
        else:p.evaluate('AsobiRoom.resume()')
        wait(p,'#smResult')
        assert p.inner_text('#smTotal')=='642点'
        press(p,'smLeave');press(p,'smTab4');enter(p,None)
        press(p,'smSwap');p.select_option('#smLens','socket')
        snap(p,'linked-gl')
        assert launch(p)=='1,952点'
        press(p,'smLeave');press(p,'smLeave');wait(p,'#intro')
        press(p,'watch');wait(p,'#result')
        assert 'お手本クリア' in p.inner_text('#message')
        unchanged(p)
        print('PASS WebGL loss, restore, linked presses and legacy demonstration')

if __name__=='__main__':
    assets=candidate()
    with engine() as browser:
        for mode in sys.argv[4:] or ['input_test','gpu']:globals()[mode](browser,assets)
