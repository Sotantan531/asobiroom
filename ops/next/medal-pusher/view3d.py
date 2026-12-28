"""Native WebGL path in headless Chromium. No injected render state."""
from check import engine,client,candidate,ready,GAME,snap,press,wait
from features import guide,keep
from media import picture

assets=candidate()
with engine() as browser:
    with client(browser,GAME,assets,(390,844),flat=False,reduced=True) as p:
        ready(p)
        assert p.get_attribute('#canvas','data-display')=='three'
        snap(p,'3d-title-390')
        press(p,'parkGate');press(p,'visitPark')
        snap(p,'3d-park-390')
        press(p,'nextRide');press(p,'nextRide')
        press(p,'toLeft');snap(p,'3d-ferris')
        press(p,'nextRide');press(p,'toRight');snap(p,'3d-pony')
        press(p,'exitTour');press(p,'backDoor')
        press(p,'paradeGate');press(p,'startNight');wait(p,'#play')
        guide(p)
        p.wait_for_function('Number(document.querySelector("#score").textContent)>=440',timeout=70000)
        snap(p,'3d-light')
        press(p,'view');snap(p,'3d-view')
        press(p,'finish');wait(p,'#results');press(p,'quit')
        wait(p,'#start:enabled')
        assert keep(p)==None
        press(p,'start');wait(p,'#play')
        for k in ('a','d'):p.keyboard.down(k)
        p.wait_for_function('Number(document.querySelector("#score").textContent)>=1',timeout=60000)
        for k in ('a','d'):p.keyboard.up(k)
        snap(p,'3d-earned')
        press(p,'finish');wait(p,'#results')
        print('earned',keep(p))
        picture(p,'3d',False)
        press(p,'visit');press(p,'equip');press(p,'backDoor');press(p,'resume')
        wait(p,'#play')
        assert keep(p)['coat']!='original'
        snap(p,'3d-applied')
        print('PASS native WebGL, moving targets, engraving, actual camera snapshots and QR')
