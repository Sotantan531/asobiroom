"""Run the same approved candidate over the Firefox and WebKitGTK loopback."""
from lab_browser import check,fixture
from check import candidate,GAME,NEW
from pathlib import Path
from tempfile import TemporaryDirectory
import sys,json

with TemporaryDirectory() as tmp:
    build=Path(tmp)/'fixture.json'
    build.write_text(json.dumps(candidate()[0]))
    with fixture(build,sys.argv[2]) as (origin,hits),check(sys.argv[4],sys.argv[3]) as t:
        t.size(390,844)
        t.visit(origin+'/dev/refresh/'+GAME+'/')
        t.wait("!!document.querySelector('#start:enabled')",80)
        print('renderer',t.js("document.querySelector('#canvas').dataset.display"))
        t.snap('medal-pusher-title')
        t.click('#parkGate')
        t.snap('medal-pusher-book')
        t.click('#visitPark')
        t.snap('medal-pusher-skyline')
        t.click('#nextRide');t.click('#nextRide')
        t.snap('medal-pusher-wheel')
        t.click('#exitTour');t.click('#backDoor')
        t.click('#start')
        t.wait("!document.querySelector('#play').hidden")
        for k in ['L','R']:
            t.click('#drop'+k)
        t.wait("Number(document.querySelector('#score').textContent)>0",55)
        t.snap('medal-pusher-board')
        t.click('#finish')
        t.snap('medal-pusher-end')
        t.click('#visit')
        t.wait("!!document.querySelector('#equip:enabled')")
        t.click('#equip')
        t.snap('medal-pusher-engraved')
        assert t.js('JSON.parse(localStorage.getItem('+json.dumps(NEW)+')).coat')!='original'
        t.click('#backDoor')
        t.click('#print')
        t.wait("!!document.querySelector('#png:enabled')&&document.querySelector('#paper').width>900&&document.querySelector('#paper').offsetWidth>0",25)
        t.snap('medal-pusher-picture')
        t.click('#closePlate')
        t.click('#lookBack')
        t.click('#aspect')
        t.snap('medal-pusher-replay')
        t.click('#closeFilm')
        t.click('#quit')
        t.wait("!!document.querySelector('#paradeGate:enabled')")
        t.click('#paradeGate')
        t.click('#startNight')
        t.wait("!document.querySelector('#play').hidden&&!document.querySelector('#starter').hidden",35)
        t.wait("document.querySelector('#starter').hidden",20)
        t.js("""(()=>{for(const s of ['L','R']){
          const slider=document.querySelector('#aim'+s);
          slider.value=document.querySelector('#target'+s).textContent.match(/-?[0-9]+/)[0];
          slider.dispatchEvent(new Event('input'));
          document.querySelector('#drop'+s).click();
        }return true})()""")
        t.wait("Number(document.querySelector('#score').textContent)>=440",80)
        t.snap('medal-pusher-stage')
        t.click('#finish');t.click('#resume')
        t.size(844,390);t.snap('medal-pusher-landscape')
        if t.js("document.querySelector('#canvas').dataset.display")== 'three':
            assert t.js('''(()=>{const gl=document.querySelector('#canvas').getContext('webgl2');
                const [, ,width,height]=gl.getParameter(gl.VIEWPORT);
                return width===gl.drawingBufferWidth&&height===gl.drawingBufferHeight})()''')
        t.click('#finish');t.click('#quit')
        print('not found',[x for x,ok in hits if not ok])
        assert all(ok for path,ok in hits)
        print('PASS classic, awarded stamp, photo, replay, first lights, pause, resume')
