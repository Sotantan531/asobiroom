"""The same tab re-enters the real board, portrait and landscape."""
from check import candidate,engine,client,GAME,press,ready,wait
from benchmark import footprint

with engine() as browser,client(browser,GAME,candidate(),(390,844),flat=True,reduced=False) as p:
    ready(p)
    cdp=p.context.new_cdp_session(p)
    cdp.send('Performance.enable')
    samples=[]
    for i in range(12):
        press(p,'parkGate');press(p,'visitPark')
        press(p,'nextRide');press(p,'exitTour');press(p,'backDoor')
        press(p,'start');wait(p,'#play')
        press(p,'dropL');press(p,'dropR')
        if i in [2,7]:p.set_viewport_size({'width':844,'height':390})
        if i in [3,8]:p.set_viewport_size({'width':390,'height':844})
        p.wait_for_timeout(500)
        press(p,'finish');wait(p,'#results')
        if p.is_visible('#lookBack'):
            press(p,'lookBack');press(p,'aspect');press(p,'closeFilm')
        if p.is_visible('#print'):
            press(p,'print');wait(p,'#png:enabled');press(p,'closePlate')
        press(p,'quit');wait(p,'#start:enabled')
        assert not p.locator('canvas[data-asobi-next-picture]').count()
        assert p.locator('#paper').evaluate('c=>c.width===1&&c.height===1')
        if i in [2,5,8,11]:
            p.wait_for_timeout(340)
            data=footprint(cdp);print(i+1,data)
            samples.append(data)
    growth=samples[-1]['heapMiB']-samples[0]['heapMiB']
    assert growth<3 and samples[-1]['listeners']<=samples[0]['listeners']+8
    print('12 complete sessions, heap delta (MiB)',round(growth,2))
