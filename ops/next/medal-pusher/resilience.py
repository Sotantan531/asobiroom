"""Controlled edge cases. The test harness remains fully disconnected."""
from check import sys,candidate,engine,client,GAME,press,ready,wait,snap,OLD,NEW
from features import guide,keep
import json

def saves(browser,assets):
    for malformed in ['{"v":3,"private":27}','[bad']:
        init=';'.join('localStorage.setItem('+json.dumps(k)+','+json.dumps(malformed)+')' for k in [OLD,NEW])
        with client(browser,GAME,assets,(375,667),flat=True,init=init) as p:
            ready(p);press(p,'parkGate')
            assert p.inner_text('#protection')
            press(p,'decoration')
            press(p,'backDoor');press(p,'start');wait(p,'#play')
            press(p,'dropL')
            p.wait_for_function('Number(document.querySelector("#score").textContent)>0')
            press(p,'finish');wait(p,'#results')
            assert p.inner_text('#saveInfo')
            for k in [OLD,NEW]:
                assert p.evaluate('(k)=>localStorage.getItem(k)',k)==malformed
            print('malformed retained',malformed)
    broken='Object.defineProperty(window,"localStorage",{get(){throw new DOMException("blocked","SecurityError")}})'
    with client(browser,GAME,assets,(390,844),flat=True,init=broken) as p:
        ready(p);press(p,'start');wait(p,'#play');press(p,'dropL')
        p.wait_for_function('Number(document.querySelector("#score").textContent)>0')
        press(p,'finish');wait(p,'#results');snap(p,'nosave')
        assert p.inner_text('#saveInfo')
        press(p,'visit');assert p.inner_text('#protection')
        print('storage unavailable',p.inner_text('#protection'))

def fallback(browser,assets):
    init='window.Worker=class{constructor(){throw new Error("worker blocked")}}'
    with client(browser,GAME,assets,(390,844),flat=True,init=init) as p:
        ready(p);press(p,'start');wait(p,'#play')
        press(p,'dropL')
        p.wait_for_function('Number(document.querySelector("#score").textContent)>0')
        press(p,'finish');press(p,'quit');wait(p,'#paradeGate:enabled')
        press(p,'paradeGate');press(p,'startNight');wait(p,'#play')
        guide(p,1)
        p.wait_for_function('Number(document.querySelector("#score").textContent)>=440')
        snap(p,'main-thread')
        press(p,'finish');press(p,'quit');wait(p,'#start:enabled')
        assert keep(p)['stats']['runs']==0
        print('main-thread physical fallback, no partial score')
    with client(browser,GAME,assets,(430,932),flat=True) as p:
        ready(p);press(p,'start');wait(p,'#play')
        p.mouse.move(0,0)
        assert p.evaluate('AsobiRoom.active')
        p.keyboard.down('a')
        p.wait_for_function('document.querySelector("#dropL").classList.contains("held")')
        p.evaluate('AsobiRoom.pause()')
        assert not p.evaluate('document.querySelector("#dropL").classList.contains("held")')
        p.keyboard.up('a')
        p.evaluate('AsobiRoom.resume()')
        press(p,'finish');press(p,'quit');wait(p,'#paradeGate:enabled')
        press(p,'paradeGate');press(p,'startNight');wait(p,'#play')
        p.wait_for_function('document.querySelector("#starter").hidden')
        press(p,'finish');wait(p,'#resume')
        assert not any(p.is_visible('#'+n) for n in ['lookBack','print','report','invite','monthly'])
        print('held inputs released and unfinished competition hidden')

def gl(browser,assets):
    with client(browser,GAME,assets,(390,844),flat=False) as p:
        ready(p);press(p,'start');wait(p,'#play')
        p.evaluate('''()=>{
          const c=document.querySelector('#canvas');
          const gl=c.getContext('webgl2');
          const ext=gl.getExtension('WEBGL_lose_context');
          c.addEventListener('webglcontextlost',()=>{window.testLost=true;setTimeout(()=>ext.restoreContext(),220)},{once:true});
          c.addEventListener('webglcontextrestored',()=>window.testRestored=true,{once:true});
          ext.loseContext();
        }''')
        p.wait_for_function('window.testLost&&window.testRestored')
        p.keyboard.press('Escape')
        p.evaluate('AsobiRoom.resume()')
        p.wait_for_timeout(300)
        snap(p,'restored')
        print('context restored',p.evaluate('AsobiRoom.clock.paused'))

if __name__=='__main__':
    assets=candidate()
    with engine() as browser:
        if sys.argv[4]=='gl':gl(browser,assets)
        else:saves(browser,assets);fallback(browser,assets)
