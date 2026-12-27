"""Private fixtures, real controls. No traffic to public sites or production APIs."""
from check import (sys,Path,json,client,engine,GAME,candidate,wait,press,enter,launch,snap,
                   NEW,OLD,SAVED,SETUP,bounds)
import re
from parity import parity

# Recorded input sequence from a complete 12-machine test run. No scores
# are assigned by the harness and no game save is imported.
VECTORS=[[206,350,0,6],[206,327,0,22],[206,335,0,17],[205,352,0,10],
 [206,365,0,7],[206,374,-4,15],[206,378,0,4],[206,378,4,4],
 [205,350,0,22],[205,352,4,16],[205,375,-4,15],[205,327,0,9]]

def local(p):
    return p.evaluate('k=>JSON.parse(localStorage.getItem(k))',NEW)

def unchanged(p):
    assert p.evaluate('k=>localStorage.getItem(k)',OLD)==SAVED

def range_value(p,control,value):
    p.locator('#'+control).evaluate("""(el,v)=>{
      el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));
    }""",str(value))
    assert p.input_value('#'+control)==str(value)

def program(p,cmd):
    c,b,d,phase=cmd
    p.select_option('#smPush',str(c))
    p.select_option('#smBias',str(d))
    range_value(p,'smSpread',b)
    range_value(p,'smPhase',phase)

def current(p):
    return int(re.search(r'\b(\d\d)　',p.inner_text('#smHeading'))[1])-1

def hit(p,perfect=True):
    wait(p,'#smReady')
    k=current(p)
    if perfect:program(p,VECTORS[k])
    p.select_option('#smRate','2')
    return launch(p)

def shift(p,perfect=True):
    for i in range(3):
        value=hit(p,perfect)
        if i<2:press(p,'smAgain')
    return value

def ready(p):
    wait(p,'#smOpen:enabled')
    if not p.is_visible('#smMill'):press(p,'smOpen')
    wait(p,'#smHome')

def abort(p):
    press(p,'smLeave');wait(p,'#smConfirm')
    press(p,'smConfirm');wait(p,'#smHome')

def campaign(browser,assets):
    with client(browser,GAME,assets,(390,844),flat=True,init=SETUP) as p:
        p.on("pageerror",lambda error:print(error.stack))
        ready(p)
        parity(p.evaluate,p.wait_for_function)
        press(p,'smMetal');wait(p,'#smCatalog')
        assert p.locator('#smCatalog button:enabled').count()==1
        press(p,'smDismiss');press(p,'smHow')
        p.uncheck('#smPath');press(p,'smDismiss')
        assert local(p)['show'] is False
        press(p,'smHow');p.check('#smPath');press(p,'smDismiss')
        enter(p)
        assert p.input_value('#smPush')=='206' and p.input_value('#smSpread')=='350'
        for key in ['ArrowUp','ArrowRight','c']:p.keyboard.press(key)
        assert p.input_value('#smSpread')=='351' and p.input_value('#smPhase')=='7'
        assert p.input_value('#smLens')=='top'
        for key in ['ArrowDown','ArrowLeft','Space']:p.keyboard.press(key)
        wait(p,'#smFlying')
        assert not p.is_visible('#smRun')
        press(p,'smHow');wait(p,'#smPopup')
        frozen=p.inner_text('#smExtent')
        p.wait_for_timeout(510)
        assert p.inner_text('#smExtent')==frozen
        press(p,'smDismiss');wait(p,'#smResult')
        assert p.inner_text('#smTotal')=='980点'
        press(p,'smAgain');wait(p,'#smReady')
        assert '10 mm' in p.inner_text('#smClock')
        press(p,'smShadow');assert p.locator('#smShadow').get_attribute('aria-pressed')=='false'
        press(p,'smShadow');press(p,'smPost')
        assert '10 mm' not in p.inner_text('#smClock')
        press(p,'smSoon');assert '予想' not in p.inner_text('#smClock')
        press(p,'smLater');assert '予想' in p.inner_text('#smClock')
        press(p,'smRevert')
        snap(p,'ghost')
        range_value(p,'smSpread',405)
        assert p.is_disabled('#smLater')
        launch(p);print('second',p.inner_text('#smTotal'),p.inner_text('#smChange'))
        assert '前の保存' in p.inner_text('#smChange')
        press(p,'smLeave');wait(p,'#smArchive')
        press(p,'smArchive');wait(p,'#smReplay')
        assert p.inner_text('#smType')=='980点'
        press(p,'smLift');wait(p,'#smEdit:enabled')
        assert p.input_value('#smTime')=='350'
        range_value(p,'smTime',342);press(p,'smEdit');wait(p,'#smReady')
        assert p.input_value('#smSpread')=='342'
        abort(p)
        for k in range(1,12):
            enter(p,k)
            assert current(p)==k
            score=hit(p)
            print('completed',k+1,score)
            assert p.inner_text('#smBadge')=='★★★'
            if k==3:
                press(p,'smNext')
                assert p.locator('#smPlate4').get_attribute('aria-pressed')=='true'
            else:
                if k==11:
                    snap(p,'last')
                    press(p,'smReview');wait(p,'#smReplay')
                    for camera in ['front','top','ball','socket','side']:
                        p.select_option('#smLens',camera)
                        press(p,'smDrop')
                        if camera in ('ball','socket'):snap(p,'view-'+camera)
                    assert '異なる' not in p.inner_text('#smReading')
                    press(p,'smLeave');wait(p,'#smResult')
                press(p,'smLeave')
            wait(p,'#smHome')
            assert p.inner_text('#smBadge')==f'★{(k+1)*3}/36'
        press(p,'smMetal')
        assert p.locator('#smCatalog button:enabled').count()==5
        snap(p,'skins')
        p.locator('#smCatalog button:enabled').last.click()
        assert local(p)['alloy']==4
        before=local(p)
        assert all(r for r in before['lines'])
        p.reload();ready(p)
        assert p.inner_text('#smBadge')=='★36/36' and '紫紺' in p.inner_text('#smMetal')
        snap(p,'collection')
        press(p,'smPlate11');press(p,'smArchive');wait(p,'#smReplay')
        assert '異なる' not in p.inner_text('#smReading')
        press(p,'smShut')
        p.wait_for_function("document.getElementById('smTime').value==='205'")
        press(p,'smPause');p.wait_for_timeout(255)
        assert int(p.input_value('#smTime'))>205
        press(p,'smLeave');press(p,'smLeave')
        wait(p,'#intro')
        assert local(p)==before
        unchanged(p)
        print('PASS all 36 stars, album, ghost, replay, pause and reload')

def hands(browser,assets):
    with client(browser,GAME,assets,(390,844),flat=True,init=SETUP,query='#forge=0') as p:
        p.on('pageerror',lambda e: print(e.stack))
        wait(p,'#smHome')
        enter(p)
        press(p,'smLive')
        snap(p,'manual-guide')
        assert '計器' in p.inner_text('#smTip')
        p.select_option('#smRate','.25')
        press(p,'smRun')
        p.wait_for_function("document.querySelector('#smAct').dataset.hit==='yes'",polling='raf')
        assert p.inner_text('#smAct')=='閉じる'
        press(p,'smAct')
        p.wait_for_function("document.getElementById('smAct').innerText==='開く'")
        p.wait_for_function("document.querySelector('#smAct').dataset.hit==='yes'",polling='raf')
        p.keyboard.press('Space')
        wait(p,'#smResult')
        row=local(p)['lines'][0]
        print('manual',row,p.inner_text('#smTotal'))
        assert 205<=row[0]<=206 and 348<=row[1]<=354
        assert row[4]==1
        press(p,'smAgain');wait(p,'#smReady');press(p,'smLive')
        p.select_option('#smRate','2')
        press(p,'smRun');wait(p,'#smResult')
        assert p.inner_text('#smTotal')=='0点'
        assert local(p)['lines'][0]==row
        press(p,'smAgain');wait(p,'#smReady')
        # Keep the touch held while the fast-forward completes. The
        # result controls must never receive that pointer's click.
        press(p,'smRun');wait(p,'#smAct:enabled')
        p.wait_for_timeout(380)
        box=p.locator('#smAct').bounding_box()
        session=p.context.new_cdp_session(p)
        session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[
            {'x':box['x']+box['width']*.8,'y':box['y']+box['height']/2,'id':9}]})
        p.wait_for_timeout(420)
        assert p.is_visible('#smFlying')
        session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        wait(p,'#smResult')
        assert not p.is_visible('dialog[open]')
        unchanged(p)
        print('PASS live measured release and skip touch isolation')

def club(browser,assets):
    with client(browser,GAME,assets,(375,667),flat=True,init=SETUP,query='#forge=club') as p:
        wait(p,'#smSupply')
        p.select_option('#smPlayers','2')
        press(p,'smStart');wait(p,'#smReady')
        assert '1P' in p.inner_text('#smHeading')
        hit(p);press(p,'smAgain')
        assert '2P' in p.inner_text('#smHeading')
        p.reload();wait(p,'#smResume')
        press(p,'smStart');wait(p,'#smAbort')
        press(p,'smDismiss');press(p,'smResume');wait(p,'#smReady')
        order=[1]
        for i in range(1,6):
            order.append(int(p.inner_text('#smHeading')[0]))
            hit(p)
            if i<5:press(p,'smAgain')
        assert order==[1,2,2,1,1,2],order
        table=p.inner_text('#smTable');print('local',order,table)
        assert table.count('1位')==2
        assert p.evaluate("sessionStorage.getItem('asobiroom:next:steel-ball:table:v1')===null")
        assert p.evaluate("AsobiNext.book().n") == 0
        snap(p,'club')
        press(p,'smReview');wait(p,'#smReplay');assert p.locator('#smCards button').count()==6
        p.locator('#smCards button').first.click()
        assert p.inner_text('#smType')=='1P' and '異なる' not in p.inner_text('#smReading')
        press(p,'smLeave');press(p,'smAgain')
        wait(p,'#smHome')
        assert local(p) is None
        unchanged(p)

def classic(browser,assets):
    with client(browser,GAME,assets,(390,844),flat=True,init=SETUP) as p:
        wait(p,'#start:enabled');press(p,'watch');wait(p,'#result')
        assert 'お手本クリア' in p.inner_text('#message')
        print('demonstration',p.inner_text('#time'));unchanged(p)
        press(p,'again');wait(p,'#spread')
        assert p.inner_text('#kind')=='練習'
        press(p,'spread');press(p,'view')
        assert p.inner_text('#angle')=='斜め'
        press(p,'retry');wait(p,'#spread')
        press(p,'exit');press(p,'start')
        p.keyboard.press('ArrowRight');p.keyboard.press('r');p.keyboard.press('Space')
        wait(p,'#result')
        assert not p.is_visible('#time')
        press(p,'replay');wait(p,'#cursor')
        range_value(p,'cursor',8)
        assert p.locator('#playback').get_attribute('aria-label')=='再生'
        press(p,'back');press(p,'home')
        unchanged(p)
        assert local(p) is None
        print('PASS standard demonstration, practice, view, retry, key entry and rewind')

def storage(browser,assets):
    for mode in ['broken','future','quota']:
        oldraw='{' if mode=='broken' else '{"v":2,"best":5.4,"future":1}'
        newraw='{' if mode=='broken' else '{"v":2}'
        init=f"localStorage.setItem({OLD!r},{oldraw!r});"
        if mode=='quota':
            init+="Storage.prototype.setItem=()=>{throw new DOMException('quota','QuotaExceededError')}"
        else:init+=f"localStorage.setItem({NEW!r},{newraw!r});"
        with client(browser,GAME,assets,(390,844),flat=True,init=init) as p:
            wait(p,'#smOpen:enabled')
            p.evaluate("document.getElementById('sound').click()")
            ready(p);enter(p)
            launch(p)
            assert '保存' in p.inner_text('#smChange')
            assert p.evaluate('k=>localStorage.getItem(k)',NEW)==(None if mode=='quota' else newraw)
            assert p.evaluate('k=>localStorage.getItem(k)',OLD)==oldraw
            print('protected',mode,p.inner_text('#smChange'))
    for name in ('steel.css','foundry.js'):
        with client(browser,GAME,assets,(390,844),flat=True,init=SETUP) as p:
            wait(p,'#smOpen:enabled')
            p.route('**/next/steel-ball/'+name,lambda r:r.abort())
            press(p,'smOpen')
            p.wait_for_function("document.getElementById('smOpen').innerText.includes('再読込')")
            press(p,'start');wait(p,'#spread')
            press(p,'exit');unchanged(p)
            print('handled unavailable',name)

PAIRS=[[206,350,0,6],[206,378,-4,2],[205,350,0,7],
       [206,374,4,3],[206,374,4,18],[205,375,4,13]]

def twins(browser,assets):
    with client(browser,GAME,assets,(390,844),flat=True,init=SETUP,query='#forge=pair-0') as p:
        p.on('pageerror',lambda e:print(e.stack))
        wait(p,'#smPairs')
        assert '1' in p.inner_text('#smSpec')
        for i,cmd in enumerate(PAIRS):
            press(p,'smPair'+str(i))
            if i==2:snap(p,'coupling-menu')
            press(p,'smStart');wait(p,'#smReady')
            assert not p.is_visible('#smLive')
            program(p,cmd)
            assert int(p.inner_text('#smNorth').split()[1])==cmd[3]+1
            p.select_option('#smRate','2')
            press(p,'smSwap')
            assert p.inner_text('#smHeading').startswith('B')
            if i==0:
                press(p,'smRun');wait(p,'#smFlying')
                press(p,'smSwap')
                assert p.inner_text('#smHeading').startswith('A')
                snap(p,'coupling-gauges')
                wait(p,'#smResult')
            else:launch(p)
            assert p.inner_text('#smBadge')=='★★★',p.inner_text('#smResult')
            assert p.inner_text('#smGrade')=='両台精密！'
            assert p.locator('#smNumbers span').count()==2
            print('gears',i+1,p.inner_text('#smTotal'))
            if i==1:
                snap(p,'coupling-result')
                press(p,'smReview');wait(p,'#smReplay')
                assert p.locator('#smCards button').count()==2
                p.locator('#smCards button').first.click()
                assert '異なる' not in p.inner_text('#smReading')
                press(p,'smLift');wait(p,'#smEdit:enabled');press(p,'smEdit')
                wait(p,'#smReady')
                assert 'A 12 mm' in p.inner_text('#smTip') and 'B 7 mm' in p.inner_text('#smTip')
                assert p.input_value('#smSpread')=='378'
                snap(p,'coupling-review')
                assert launch(p)=='1,910点'
            press(p,'smNext')
            wait(p,'#smPairs')
        assert p.inner_text('#smBadge')=='★18/18'
        press(p,'smMetal')
        assert p.locator('#smCatalog button:enabled').count()==2
        p.locator('#smCatalog button:enabled').last.click()
        assert local(p)['alloy']==5 and not any(local(p)['lines'])
        base=local(p)
        p.reload();wait(p,'#smArchive')
        assert p.inner_text('#smBadge')=='★18/18' and '翡翠' in p.inner_text('#smMetal')
        press(p,'smArchive');wait(p,'#smReplay')
        assert '異なる' not in p.inner_text('#smReading')
        press(p,'smLift');wait(p,'#smEdit:enabled')
        press(p,'smEdit');wait(p,'#smReady')
        failures=[]
        for w,h in [(320,568),(568,320),(1366,768),(390,844)]:
            p.set_viewport_size({'width':w,'height':h})
            snap(p,'linked-'+str(w))
            failures+=bounds(p,'linked')
        assert not failures,failures
        press(p,'smLater')
        assert '予想差' not in p.inner_text('#smTip')
        abort(p);press(p,'smTab0');enter(p,3)
        assert p.is_visible('#smLive') and not p.is_visible('#smSwap')
        abort(p);unchanged(p)
        assert base==local(p)
        print('PASS all six paired presses, independent skin, stored two-world replay and adjustment')


if __name__=='__main__':
    assets=candidate()
    with engine() as browser:
        for mode in sys.argv[4:] or ['campaign','twins','hands','club','classic','storage']:globals()[mode](browser,assets)
