"""Sky Stack browser evidence. Use a fresh profile for each independent check."""
from check import SIZES, SAVE, screen, client, engine, candidate, album, desk, launch, drop, finish, advance, abort
import json
import sys

def fits(p,selector):
    issues=p.evaluate("""selector=>{
      const visible=e=>!!e.getClientRects().length;
      const inside=e=>{
        const r=e.getBoundingClientRect();
        return r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1;
      };
      return [...document.querySelectorAll(selector)].filter(visible)
        .filter(e=>!inside(e)||e.scrollWidth>e.clientWidth+3)
        .map(e=>[e.id,e.scrollWidth,e.clientWidth,e.getBoundingClientRect().toJSON()]);
    }""",selector)
    assert not issues,(p.viewport_size,selector,issues)
    assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")

def layout(browser,data):
    for w,h in SIZES:
        with client(browser,data,(w,h)) as p:
            fits(p,'#start,#skOpen,#history,#logo')
            desk(p)
            for tab in [1,2,3,0]:
                p.click('#skTab'+str(tab))
                fits(p,'#skDesk,#skTabs button,#skGo,#skBody,#skMap button,#skClose,#skHow')
            p.select_option('#skDistrict','5')
            p.click('#skSite2')
            fits(p,'#skSites,#skBody,#skDesk')
            p.click('#skPanorama')
            fits(p,'#skPan,#skMap button,#skArchive')
            p.click('#skPanorama')
            screen(p,'city-menu')
            launch(p)
            controls='#skFloor,#skScore,#skPlace,#skStop,#skAssist,#skJudge,#skKeys button,#skHint'
            fits(p,controls)
            screen(p,'day')
            if w<h:
                p.set_viewport_size({'width':h,'height':w})
                p.wait_for_timeout(150)
                fits(p,controls)
            print('layout',w,h)

def offline(browser,data):
    with client(browser,data,(390,844)) as p:
        assert not p.evaluate("performance.getEntriesByType('resource').some(e=>e.name.endsWith('/town.js'))")
        p.route('**/next/sky-stack/lift.js',lambda r:r.abort(),times=1)
        p.click('#skOpen')
        p.wait_for_function("document.querySelector('#skOpen').innerText.includes('再読込')")
        assert p.is_enabled('#start')
        with p.expect_navigation():p.click('#skOpen')
        desk(p)
        launch(p)
        abort(p)
        assert p.evaluate('AsobiNext.book().n')==0
        print('lazy fetch blocked, explicit recovery, legacy start unaffected')

def controls(browser,data):
    old={'history':[{'score':42,'time':1710000000000,'combo':11}],'best':42,'sound':False}
    init="""(()=>{
      localStorage.setItem('sky-stack-v1',JSON.stringify(%s));
      globalThis.vibes=[];
      Object.defineProperty(navigator,'vibrate',{value:x=>{vibes.push(x);return true}});
    })();"""%json.dumps(old)
    with client(browser,data,(390,844),init=init,reduced=False) as p:
        assert p.inner_text('#menuBest')=='42'
        desk(p)
        p.tap('#skHow')
        p.check('#skPulse')
        p.check('#skChime')
        p.tap('#skDismiss')
        assert p.evaluate('vibes')==[19]
        assert album(p)['chime']
        p.tap('#skTab2')
        p.fill('#skSeed','0');assert p.is_disabled('#skGo')
        p.fill('#skSeed','2147483648');assert p.is_disabled('#skGo')
        p.fill('#skSeed','600');assert not p.is_disabled('#skGo')
        p.tap('#skShuffle')
        p.select_option('#skGoal','3')
        p.select_option('#skWind','18')
        p.uncheck('#skGuide')
        launch(p)
        p.keyboard.press('KeyP')
        assert p.evaluate('AsobiRoom.clock.paused')
        a=p.evaluate('AsobiRoom.clock.performance.now()');p.wait_for_timeout(310)
        assert p.evaluate('AsobiRoom.clock.performance.now()')==a
        p.keyboard.press('Escape')
        p.keyboard.press('KeyC')
        assert p.inner_text('#skCam')=='横から'
        p.keyboard.press('KeyF')
        assert p.inner_text('#skFocus')=='集中中'
        p.wait_for_function('''()=>Math.abs(parseFloat(document.querySelector('#skGauge').style.getPropertyValue('--cursor'))-50)<10''')
        p.keyboard.press('Space')
        assert not p.is_enabled('#skDrop')
        assert not advance(p)
        p.tap('#skFocus')
        p.wait_for_function('''()=>Math.abs(parseFloat(document.querySelector('#skGauge').style.getPropertyValue('--cursor'))-50)<10''')
        p.touchscreen.tap(182,374)
        assert not p.is_enabled('#skDrop')
        assert not advance(p)
        assert p.is_disabled('#skFocus')
        drop(p)
        assert advance(p)
        assert len(p.evaluate('vibes'))>=4
        assert '練習' in p.inner_text('#skBest')
        assert p.is_visible('#skSend') and not p.is_visible('#skLeague')
        assert p.evaluate('AsobiNext.book().n')==0
        assert not any(album(p)['plots'])
        assert p.evaluate('JSON.parse(localStorage.getItem("sky-stack-v1"))')==old
        p.tap('#skRetry')
        abort(p)
        p.tap('#skClose')
        assert p.inner_text('#menuBest')=='42'
        p.tap('#history')
        assert '42階' in p.inner_text('#recordList')
        p.tap('#closeHistory')
        print('free controls, touch + keyboard, settings, pause, classic save OK')
    raw='localStorage.setItem('+json.dumps(SAVE)+',"{future");'
    with client(browser,data,(390,844),init=raw) as p:
        desk(p)
        assert p.is_visible('#skAlert')
        launch(p)
        drop(p,True);advance(p)
        assert p.evaluate('(key)=>localStorage.getItem(key)',SAVE)=='{future'
        assert '保護' in p.inner_text('#skSaveNote')
        print('malformed save retained')

def images(p,source,decode=False):
    p.click(source)
    for mode,w,h in [('square',1080,1080),('tall',1080,1920),('wide',1200,630)]:
        p.select_option('#skRatio',mode)
        p.wait_for_selector('#skSave')
        assert p.locator('#skCanvas').evaluate("e=>[e.width,e.height]")==[w,h]
        with p.expect_download() as result:p.click('#skSave')
        assert result.value.path().read_bytes()[:8]==bytes.fromhex('89504e470d0a1a0a')
        assert result.value.suggested_filename=='sky-stack-'+mode+'.png'
        if decode:
            from PIL import Image
            import zxingcpp
            with Image.open(result.value.path()) as image:
                assert image.size==(w,h)
                code=zxingcpp.read_barcode(image)
                assert code and code.text=='http://localhost/dev/refresh/labs/sky-stack/#town=5'
                print('QR',code.text)
        screen(p,'card-'+source[3:]+'-'+mode)
        print('PNG',mode,w,h)
    p.click('#skDismiss')
    p.wait_for_selector('#skSave:not([href])',state='attached')

def qr(browser,data):
    with client(browser,data,(1366,768),query='#town=5') as p:
        p.wait_for_selector('#skGo')
        assert p.input_value('#skDistrict')=='5'
        p.click('#skPanorama')
        images(p,'#skPicture',True)
        p.click('#skPanorama')
        launch(p)
        drop(p,True)
        assert advance(p)
        images(p,'#skPhoto',True)

def recording(p,control,vertical=True):
    p.click(control)
    p.wait_for_selector('[data-next-modal] video')
    p.wait_for_function("""()=>document.querySelector('[data-next-modal]').shadowRoot.querySelector('video')?.videoWidth>0""")
    frames=p.evaluate("""async()=>{
      const c=document.createElement('canvas');
      c.width=72;c.height=128;
      const ctx=c.getContext('2d');
      const v=document.querySelector('[data-next-modal]').shadowRoot.querySelector('video');
      await v.play();
      const records=new Set();
      const end=performance.now()+3900;
      while(!v.ended&&performance.now()<end){
        await new Promise(requestAnimationFrame);
        ctx.drawImage(v,0,0,72,128);
        records.add(c.toDataURL());
      }
      return [v.videoWidth,v.videoHeight,records.size];
    }""")
    assert frames[2]>4,frames
    if vertical:assert frames[:2]==[720,1280],frames
    screen(p,'video-'+control[3:])
    p.locator('[data-next-modal]').get_by_role('button',name='閉じる',exact=True).click()
    print('video',frames)

def media(browser,data):
    with client(browser,data,(390,844),reduced=True) as p:
        desk(p)
        launch(p)
        value=finish(p,6)
        screen(p,'record')
        assert '★★★' in p.inner_text('#skRank')
        assert p.evaluate('AsobiNext.book().n')==1
        assert p.locator('canvas[data-asobi-next-picture]').evaluate('e=>e.toDataURL().length')>15000
        previous=album(p)
        p.tap('#skAnalyze')
        assert p.locator('.sk-review').count()==6
        screen(p,'analysis')
        p.locator('.sk-review').nth(3).get_by_role('button',name='ここで練習').tap()
        assert p.inner_text('#skFloor').startswith('3 /')
        drop(p);assert not advance(p)
        drop(p,True);assert not advance(p)
        p.tap('#skStop')
        assert p.is_visible('#skReplay')
        assert album(p)==previous and p.evaluate('AsobiNext.book().n')==1
        p.tap('#skAnalyze')
        p.locator('.sk-review').nth(4).get_by_role('button',name='この階を再生').tap()
        assert p.inner_text('#skStep').startswith('5階')
        p.tap('#skCloseClip')
        print('drills, replay selection, preservation OK')
        images(p,'#skPhoto')
        p.click('#skReplay')
        for i in range(3):
            p.click('#skLater')
            p.click('#skAngle')
            screen(p,'angle-'+str(i))
        p.click('#skHit')
        p.select_option('#skRate','0.5')
        point=int(p.input_value('#skPosition'))
        p.click('#skHold')
        p.wait_for_timeout(480)
        p.click('#skHold')
        assert int(p.input_value('#skPosition'))>point
        recording(p,'#skFilm')
        p.click('#skCloseClip')
        p.click('#skSend')
        url=p.locator('[data-next-modal] input[readonly]').input_value()
        assert '#ch=' in url
        p.locator('[data-next-modal]').get_by_role('button',name='閉じる',exact=True).click()
        p.click('#skExit')
        assert not p.locator('canvas[data-asobi-next-picture]').count()
        p.click('#skPanorama')
        p.click('#skRotate')
        images(p,'#skPicture')
        p.click('#skPanorama')
        p.click('#skClose')
        p.reload()
        desk(p)
        assert p.inner_text('#skCount')=='1/18 棟'
        print('record and skyline preserved',value)
    with client(browser,data,(1366,768),query='#'+url.split('#')[1]) as p:
        p.wait_for_selector('#skIncoming')
        assert not p.is_visible('#skLive')
        screen(p,'incoming')
        launch(p)
        compare=finish(p,6)
        assert '同点' in p.inner_text('#skBest') and compare==value
        assert p.evaluate('AsobiNext.book().n')==0 and album(p) is None
        print('new independent challenge',compare)

def classic(browser,data):
    with client(browser,data,(390,844),reduced=False) as p:
        p.tap('#start')
        p.wait_for_selector('#hud')
        p.wait_for_timeout(1430)
        p.touchscreen.tap(192,418)
        assert p.inner_text('#score')=='1'
        p.wait_for_timeout(230)
        p.keyboard.press('Space')
        p.wait_for_selector('#review')
        assert p.inner_text('#finalScore')=='1'
        p.tap('#review')
        recording(p,'#skSaveLegacy',False)
        p.tap('#leave')
        p.tap('#retry')
        p.wait_for_selector('#hud')
        p.evaluate("document.querySelector('#quit').click()")
        assert p.inner_text('#menuBest')=='1'
        desk(p)
        p.tap('#skClose')
        assert p.evaluate('JSON.parse(localStorage.getItem("sky-stack-v1")).best')==1
        assert album(p) is None and p.evaluate("AsobiNext.book().n")==0
        print('classic floor, score, replay, restart and saves')

if __name__=='__main__':
    data=candidate()
    with engine() as browser:
        for mode in sys.argv[4:] or ['layout','controls','classic','media','offline']:globals()[mode](browser,data)
