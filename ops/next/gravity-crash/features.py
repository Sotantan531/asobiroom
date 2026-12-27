"""Playback, sharing, settings, saves and the monthly competition."""
from check import HERE,GAME,SIZES,screen,capture,client,ready,engine,candidate,select
from courses import book,save
from room_test import local_room,action
import json
import sys

def open_lab(page,tab=0):
    page.click('#gcOpen')
    page.click('#gcTab'+str(tab))

def launch(p):
    p.click('#gcLaunch')
    p.wait_for_selector('#control')
    p.wait_for_selector('#blocks button:enabled')

def previous(p):
    p.wait_for_function("()=>!!document.querySelector('#gcGradeSheet:not([hidden]) #gcReplay,#blocks button:enabled')")

def end(p):
    p.click('#gcHalt')
    p.wait_for_selector('#settings')
    p.click('#quit')
    p.wait_for_selector('#gcOpen')

def ready_result(p):
    launch(p)
    for i in [16,23,32]:
        select(p,i)
        previous(p)
    p.wait_for_selector('#gcReplay')

def submit(browser,data):
    with local_room(browser,GAME,data,capture) as hub:
        p=hub.page((390,844))
        ready(p)
        open_lab(p,1)
        launch(p)
        for turn in range(7):
            previous(p)
            if p.is_visible('#gcReplay'):break
            i=p.evaluate("""()=>+[...document.querySelectorAll('#blocks button:enabled')]
              .sort((a,b)=>(a.dataset.charge==='true')-(b.dataset.charge==='true')||a.dataset.price-b.dataset.price)[0].dataset.i""")
            select(p,i)
        p.wait_for_selector('#gcLeague')
        pts=book(p)['record']
        assert 0<pts<=3000
        p.click('#gcLeague')
        action(p,'この得点で参加する').click()
        action(p,'この月の参加を取り消す').wait_for()
        assert format(pts,',')+' 点' in p.locator('[data-next-modal] dialog').inner_text()
        screen(p,'league')
        action(p,'この月の参加を取り消す').click()
        action(p,'取り消しを確定').click()
        action(p,'この得点で参加する').wait_for()
        action(p,'閉じる').click()
        print('league complete',pts)

def controls(browser,data):
    init="""(()=>{
      sessionStorage.setItem('unrelated','retain');
      const saved='asobiroom.gravity-crash.audio.v1';
      localStorage.setItem(saved,JSON.stringify({music:false,volume:.38,muted:true}));
      globalThis.vibes=[];
      Object.defineProperty(navigator,'vibrate',{value:n=>{vibes.push(n);return true}});
    })();"""
    with client(browser,data,(390,844),flat=True,init=init,reduced=False) as p:
        ready(p)
        open_lab(p,2)
        for k,n in [('Pose',7),('wind',17),('dir',4),('quake',2),('slide',1),('moon',1),('tower',1),('ice',1),('blast',1)]:
            p.select_option('#gc'+k,str(n))
        p.tap('#gcRandomize')
        p.select_option('#gcSlot','2')
        p.tap('#gcSave')
        card=book(p)
        assert card['slots'][2]['wind']==17
        p.select_option('#gcwind','4')
        p.tap('#gcSave')
        assert p.inner_text('#gcSave')=='上書き確認' and book(p)==card
        p.tap('#gcLoad')
        assert p.input_value('#gcwind')=='17'
        launch(p)
        p.tap('#change')
        assert not p.is_visible('#footprints circle')
        p.tap('#change')
        assert p.is_visible('#footprints circle')
        p.tap('#gcHalt')
        assert p.is_visible('#gcHelpLab')
        p.check('#gcPulse')
        p.tap('#resume')
        assert p.evaluate('vibes')==[19]
        p.locator('#blocks button:enabled').first.focus()
        old=p.evaluate('document.activeElement.dataset.i')
        p.keyboard.press('ArrowRight')
        assert old!=p.evaluate('document.activeElement.dataset.i')
        p.keyboard.press('Enter')
        assert not p.is_disabled('#sink')
        p.tap('#sink')
        assert len(p.evaluate('vibes'))>1
        p.keyboard.press('KeyP')
        assert p.evaluate('AsobiRoom.clock.paused')
        p.keyboard.press('Escape')
        previous(p)
        for n in range(4):
            if p.is_visible('#gcAgain'):break
            p.locator('#blocks button:enabled').first.tap()
            p.tap('#sink')
            previous(p)
        assert '練習' in p.inner_text('#gcGradeSheet')
        assert not p.is_visible('#gcLeague')
        assert p.evaluate('AsobiNext.book().n')==0
        assert sum(book(p)['stars'])==0
        assert p.evaluate("sessionStorage.getItem('unrelated')")=='retain'
        assert p.evaluate("JSON.parse(localStorage.getItem('asobiroom.gravity-crash.audio.v1'))")==dict(music=False,volume=.38,muted=True)
        p.tap('#gcAgain')
        end(p)
        print('free settings, keyboard, pause and haptic calls OK')
    bad='localStorage.setItem('+json.dumps(save)+',"{bad-value");'
    with client(browser,data,(390,844),flat=True,init=bad) as p:
        ready(p)
        open_lab(p,2)
        assert p.is_disabled('#gcSave')
        p.click('#gcTab0')
        ready_result(p)
        assert p.evaluate('(key)=>localStorage.getItem(key)',save)=='{bad-value'
        print('malformed save quarantined')

def gallery(browser,data):
    for w,h in [(390,844),(1440,900)]:
        with client(browser,data,(w,h),flat=False,reduced=False) as p:
            p.set_default_timeout(90000)
            ready(p)
            screen(p,'new-title')
            for k,j,name in [(7,2,'tower'),(4,0,'orbit'),(3,1,'freeze')]:
                open_lab(p)
                p.click('#gcZone'+str(k))
                p.click('#gcLevel'+str(j))
                if k==7:screen(p,'facility')
                launch(p)
                if k==7:p.locator('[data-charge=true]:enabled').first.click()
                screen(p,name)
                end(p)
            print('WebGL scenery',w)

def themes(browser,data):
    with client(browser,data,(390,844),flat=True) as p:
        ready(p)
        for zone in [2,3,4,5]:
            open_lab(p)
            p.click('#gcZone'+str(zone))
            launch(p)
            screen(p,'bay'+str(zone))
            end(p)
            if zone==4:
                open_lab(p)
                p.click('#gcLevel1')
                launch(p)
                screen(p,'luna')
                end(p)
        print('4 scenic modules + moon')
    with client(browser,data,(1366,768),flat=True,init="localStorage.setItem('asobiroom-theme','light')") as p:
        ready(p)
        open_lab(p)
        screen(p,'light')
        ready_result(p)
        screen(p,'bright')

def sizes(browser,data):
    for w,h in SIZES:
        with client(browser,data,(w,h),flat=True) as p:
            ready(p)
            def check(selector):
                err=p.evaluate("""sel=>{
                  const inside=e=>{
                    const r=e.getBoundingClientRect();
                    return r.x>=-.6&&r.right<=innerWidth+.6&&r.y>=-.6&&r.bottom<=innerHeight+.6;
                  };
                  return [...document.querySelectorAll(sel)].filter(e=>!inside(e)||e.scrollWidth>e.clientWidth+3)
                    .map(e=>[e.id,e.scrollWidth,e.clientWidth,e.getBoundingClientRect().toJSON()]);
                }""",selector)
                assert not err,(w,h,selector,err)
            check('#gcOpen,#start')
            open_lab(p)
            check('#gcShop,#gcLaunch,#gcClose,#gcTabs,#gcBody')
            screen(p,'grid')
            p.click('#gcZone6')
            p.click('#gcLevel2')
            launch(p)
            check('#gcHalt,#blocks,#sink,#change,#team,#gcLabState,#control')
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
            if w<h:
                p.set_viewport_size({'width':h,'height':w})
                p.wait_for_timeout(160)
                check('#gcHalt,#blocks,#sink,#change,#team,#gcLabState')
            print('layout',w,h)

def still(p):
    assert p.locator('#gcPoster + .asobi-share-result button').count()==1
    p.locator('#gcPoster + .asobi-share-result').get_by_role('button',name='結果画像を保存').click()
    editor=p.get_by_role('dialog',name='結果画像を作る')
    image=editor.locator('img')
    size=editor.locator('select')
    for value,w,h in [('square',1080,1080),('tall',1080,1920),('wide',1200,630)]:
        if value!='square':size.select_option(value)
        image.wait_for()
        assert image.evaluate("async e=>{await e.decode();return [e.naturalWidth,e.naturalHeight]}")==[w,h]
        with p.expect_download() as data:
            editor.get_by_role('link',name='画像を保存').click()
        assert data.value.path().read_bytes()[:8]==bytes.fromhex('89504e470d0a1a0a')
        assert data.value.suggested_filename.endswith(value+'.png')
        if value=='tall':screen(p,'poster')
    editor.get_by_role('button',name='閉じる').click()

def verify_picture(p):
    p.wait_for_selector('canvas[data-asobi-next-picture]',state='attached')
    info=p.evaluate("""()=>{
      const c=document.querySelector('canvas[data-asobi-next-picture]');
      return [c.width,c.height,c.hidden,c.toDataURL().length];
    }""")
    assert info[0]>100 and info[1]>100 and info[2] and info[3]>9000,info
    print('isolated frame',info)

def rendering(browser,data):
    with client(browser,data,(390,844),flat=False) as p:
        ready(p)
        assert p.inner_text('#gcSpeedMode')=='描画設定'
        open_lab(p)
        ready_result(p)
        verify_picture(p)
        p.tap('#gcHome')
        assert not p.locator('canvas[data-asobi-next-picture]').count()
        p.tap('#gcSpeedMode')
        p.tap('#gcRenderer')
        assert not book(p)['light']
        with p.expect_navigation():
            p.tap('#gcRenderer')
        ready(p)
        assert p.inner_text('#gcSpeedMode')=='軽量描画'
        assert book(p)['light'] and book(p)['stars'][0]==3
        assert p.evaluate("!!document.querySelector('#scene canvas').getContext('2d')")
        p.tap('#gcSpeedMode')
        screen(p,'settings')
        p.tap('#gcVibe')
        assert book(p)['taps']
        p.tap('#gcRenderer')
        with p.expect_navigation():
            p.tap('#gcRenderer')
        ready(p)
        assert p.inner_text('#gcSpeedMode')=='描画設定'
        assert not book(p)['light']
        print('manual Canvas and automatic WebGL preferences OK')

def media(browser,data):
    with client(browser,data,(390,844),flat=True,reduced=False) as p:
        ready(p)
        open_lab(p)
        ready_result(p)
        assert p.evaluate('AsobiNext.book().n')==1
        screen(p,'medal')
        verify_picture(p)
        still(p)
        p.tap('#gcReplay')
        p.tap('#gcJump')
        for v in ['trip','plan','floor','orbit']:
            p.select_option('#gcCamera',v)
            p.locator('#gcSeek').focus()
            p.keyboard.press('ArrowRight')
            screen(p,'cam-'+v)
        p.select_option('#gcSpeed','.5' if p.locator('#gcSpeed option[value=".5"]').count() else '0.5')
        p.tap('#gcFreeze')
        p.wait_for_timeout(330)
        assert int(p.input_value('#gcSeek'))>15
        p.tap('#gcFilm')
        p.wait_for_selector('[data-next-modal] video')
        p.wait_for_function("""()=>{const v=document.querySelector('[data-next-modal]').shadowRoot.querySelector('video');return v.videoWidth===720&&v.videoHeight===1280}""")
        frames=p.evaluate("""async()=>{
          const c=document.createElement('canvas');
          c.width=72;c.height=128;
          const ctx=c.getContext('2d');
          const v=document.querySelector('[data-next-modal]').shadowRoot.querySelector('video');
          await v.play();
          const records=new Set();
          const end=performance.now()+4600;
          while(!v.ended&&performance.now()<end){
            await new Promise(requestAnimationFrame);
            ctx.drawImage(v,0,0,72,128);
            records.add(c.toDataURL());
          }
          return records.size;
        }""")
        print('video frames',frames)
        assert frames>4
        screen(p,'film')
        p.locator('[data-next-modal]').get_by_role('button',name='閉じる',exact=True).click()
        p.tap('#gcEnd')
        p.tap('#gcShare')
        url=p.locator('[data-next-modal] input[readonly]').input_value()
        assert '#ch=' in url
        print('SHARE',url)
    with client(browser,data,(1366,768),flat=True,query='#'+url.split('#')[1]) as p:
        ready(p)
        p.wait_for_selector('#gcDismiss')
        assert p.evaluate('AsobiNext.challenge().mode')=='inspection-0'
        assert not p.is_visible('#control')
        screen(p,'challenge')
        ready_result(p)
        assert '同点' in p.inner_text('#gcGradeSheet')
        assert book(p) is None
        print('repeated seeded challenge in second context, no stars')

if __name__=='__main__':
    assets=candidate()
    with engine() as browser:
        for mode in sys.argv[4:] or ['media','controls','themes','sizes','submit','rendering']:globals()[mode](browser,assets)
