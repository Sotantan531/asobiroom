"""Real DOM controls, isolated local resources, no production API calls."""
import sys
from pathlib import Path
from check import candidate,client,engine,ready,screen,automate
from room_test import room,action

def cast(p,kind=0,spot=12):
    p.click('#dmKind'+str(kind))
    zone=p.locator('.dmPlate').bounding_box()
    x=zone['x']+zone['width']*(.5-(spot%5-2)*.275/.9)
    y=zone['y']+zone['height']*(.5+(spot//5-2)*.298/1.05)
    # Timestamp the second tap from the actual pointerup. Keep a
    # deterministic release for scoring tests on a loaded CI renderer.
    p.evaluate("""kind=>{
      const area=document.getElementById('dmAim');
      const speed=document.getElementById('dmSpeed');
      const dt=[695,785,715,670,690,750,655][kind]-
        Math.round(89*(+speed.value-speed.min)/(speed.max-speed.min));
      area.addEventListener('pointerup',e=>setTimeout(()=>{
        const tap=new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:645,isPrimary:true});
        Object.defineProperty(tap,'timeStamp',{value:e.timeStamp+dt});
        area.dispatchEvent(tap);
      },dt),{once:true});
    }""",kind)
    p.mouse.move(zone['x']+zone['width']/2,zone['y']+zone['height']/2)
    p.mouse.down()
    p.mouse.move(x,y,steps=3)
    p.mouse.up()

def enter(p):
    ready(p)
    p.click('#diamondOpen')
    p.wait_for_selector('#dmStart')

def inside(p):
    assert p.evaluate("""()=>[...document.querySelectorAll('.diamondBox button,.diamondBox select,.diamondBox input')].every(el=>{
        if(el.scrollWidth>el.clientWidth+2&&el.tagName==='BUTTON')return false;
        const r=el.getBoundingClientRect();const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        return (el===hit||el.contains(hit))&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;
    })"""),p.inner_text('#nightPanel')

def check_lamps(p,balls,strikes,outs,root='#nightPanel'):
    strip=p.locator(root+' .dmCount')
    strip.wait_for(state='visible')
    expected=f'{balls}ボール、{strikes}ストライク、{outs}アウト'
    assert strip.get_attribute('aria-label')==expected,strip.get_attribute('aria-label')
    actual=strip.evaluate("""el=>{
      const rect=el.getBoundingClientRect(),row=el.closest('.dmStatus,#nightReport');
      const line=row.getBoundingClientRect();
      if(row.scrollWidth>row.clientWidth+1||rect.left<0||rect.right>innerWidth||
          rect.top<0||rect.bottom>innerHeight||rect.left<line.left||rect.right>line.right)return null;
      return Array.from(el.children,g=>[g.dataset.count,...Array.from(g.children,i=>{
        const r=i.getBoundingClientRect(),s=getComputedStyle(i);
        if(r.width<10||r.height<10||Math.abs(r.width-r.height)>1)return null;
        return s.backgroundColor;
      })]);
    }""")
    dark='rgb(3, 17, 34)'
    assert actual==[['B']+['rgb(57, 235, 150)']*balls+[dark]*(3-balls),
                    ['S']+['rgb(255, 219, 66)']*strikes+[dark]*(2-strikes),
                    ['O']+['rgb(255, 87, 79)']*outs+[dark]*(2-outs)],actual

def layouts(browser,data):
    with client(browser,data,(390,844),flat=True) as p:
        ready(p)
        sizes=[(390,844),(320,568),(375,667),(430,932),(568,320),(844,390),(768,1024),(1366,768)]
        for i in range(2):
            for w,h in sizes:
                p.set_viewport_size(dict(width=w,height=h))
                if i==0:
                    screen(p,'home')
                    p.click('#diamondOpen')
                screen(p,'pitcher' if i else 'match')
                inside(p)
                if i:check_lamps(p,0,0,0)
                print('layout',i,w,h)
                if i==0:p.click('#dmBack')
            if not i:
                p.click('#diamondOpen')
                p.select_option('#dmSide','1')
                p.click('#dmStart')
                p.wait_for_selector('#dmThrow')

def cpu(browser,data):
    with client(browser,data,(390,844),flat=True) as p:
        enter(p)
        p.select_option('#dmSide','1')
        p.select_option('#dmLength','0')
        screen(p,'setup')
        p.click('#dmStart')
        for i in range(45):
            p.wait_for_selector('#dmThrow,#dmTitle,#stage[data-phase="windup"] #target:not([hidden]),#stage[data-phase="pitch"] #target:not([hidden])',timeout=90000)
            if p.is_visible('#dmTitle'):break
            if not p.is_visible('#dmThrow'):
                print('at bat',p.inner_text('#nightReport'))
                screen(p,'attack')
                p.wait_for_selector('#dmTitle',timeout=175000)
                break
            print('pitch',i,p.inner_text('#nightPanel').splitlines()[:2])
            p.select_option('#dmShift',str(i%2))
            cast(p,i%7,0 if i<4 else [6,8,16,18,12][i%5])
            p.wait_for_selector('#dmThrow',state='hidden')
            p.wait_for_function("()=>['flight','returning'].includes(document.querySelector('#stage').dataset.phase)",timeout=30000)
            if p.get_attribute('#stage','data-phase')=='flight':
                p.wait_for_timeout(1100)
                screen(p,'field'+str(i))
        print('result',p.inner_text('#nightPanel'))
        screen(p,'final')
        assert p.is_visible('#dmAgain')
        p.click('#dmAgain');p.wait_for_selector('#dmThrow')
        print('CPU restart OK')

def runthrough(browser,data):
    # Seed 5 produces an ordinary ground ball to short with a runner
    # still well short of first when the throw arrives.
    for width,height in [(390,844),(1280,800)]:
        with client(browser,data,(width,height),flat=width<600) as p:
            failures=[]
            p.on('pageerror',lambda err:failures.append(str(err)))
            enter(p)
            p.select_option('#dmSide','1')
            p.evaluate("""()=>document.getElementById('dmStart').addEventListener('click',()=>{
                const random=Math.random;
                Math.random=()=>{Math.random=random;return 4.5/2147483646};
            },{capture:true,once:true})""")
            p.click('#dmStart')
            p.wait_for_selector('#dmThrow')
            cast(p)
            p.wait_for_function("document.querySelector('#hint').textContent.includes('走者 ')",timeout=60000)
            assert 'ゴロアウト' in p.text_content('#popup')
            dot=p.locator('#dmBases circle').first
            assert dot.get_attribute('visibility')=='visible'
            pos=float(dot.get_attribute('cx'))
            assert pos<85
            screen(p,'force')
            p.wait_for_function("document.querySelector('#dmBases circle').getAttribute('visibility')==='hidden'")
            assert p.get_attribute('#stage','data-phase')=='flight'
            screen(p,'through')
            p.wait_for_selector('#dmThrow')
            check_lamps(p,0,0,1)
            assert '走者なし' in p.text_content('#nightPanel')
            screen(p,'one-out')
            assert not failures,failures
            print('Force before touch, through first, one out and bases empty',width,pos)

def dive(browser,data):
    # Pick a reproducible CPU seed at the start button. All pitching and
    # throwing goes through DOM input, with the real simulation running.
    with client(browser,data,(844,390),flat=True) as p:
        enter(p)
        p.select_option('#dmSide','1')
        p.select_option('#dmLength','0')
        p.evaluate("""()=>{
            const button=document.getElementById('dmStart');
            button.addEventListener('click',()=>{
                const random=Math.random;
                Math.random=()=>{Math.random=random;return 478.5/2147483646};
            },{capture:true,once:true});
        }""")
        p.tap('#dmStart')
        for n in range(5):
            p.wait_for_selector('#dmThrow')
            print('pitch',n,p.inner_text('#nightPanel').splitlines()[:2])
            check_lamps(p,n%4,0,0)
            if n==3:screen(p,'three-balls')
            cast(p,0,12 if n==4 else 0)
            p.wait_for_selector('#dmThrow',state='hidden')
        p.wait_for_selector('#dmBag2')
        p.keyboard.press('1')
        assert p.get_attribute('#dmBag1','aria-pressed')=='true'
        p.tap('#dmBag2')
        assert p.get_attribute('#dmBag2','aria-pressed')=='true'
        p.wait_for_timeout(550)
        p.screenshot(path=str(Path(sys.argv[3])/'dive.png'))
        p.wait_for_function("document.querySelector('#hint').textContent.includes('走者 ')")
        assert '飛び込み' in p.inner_text('#hint'),p.inner_text('#play')
        print('race',p.inner_text('#hint'))
        screen(p,'double')
        p.wait_for_selector('#dmThrow')
        check_lamps(p,0,0,2)
        screen(p,'two-outs')
        print('walk, defensive retargeting, diving double play OK')

def network(browser,data,swings=False,races=False,lamps=False):
    with room(browser,data) as hub:
        a=hub.page((390,844))
        ready(a)
        if swings:a.click('#strong')
        enter(a);a.click('#dmOnline')
        a.get_by_text('新しい部屋を作る',exact=False).click()
        a.get_by_text('招待リンクとQRコード',exact=True).click()
        url=a.locator('[data-next-modal] input[readonly]').input_value()
        assert url.endswith('.inning-duel')
        b=hub.page((900,540),url);b.wait_for_selector('#dmOnline');b.click('#dmOnline')
        action(b,'番号で参加').click()
        action(b,'準備完了').click()
        action(a,'準備完了').click()
        action(a,'対戦開始').click()
        for p in hub.pages:p.wait_for_function('AsobiNext.roomActive()')
        print('online ready')
        if lamps:
            # Two strikeouts then take three balls and three strikes.
            # Verify both sides of a real room, including the change of ends.
            for n in range(13):
                arm,bat=(b,a) if n<12 else (a,b)
                arm.wait_for_selector('#dmThrow',timeout=90000)
                if n==12:counts=(0,0,0)
                elif n<6:counts=(0,n%3,n//3)
                else:counts=(min(3,n-6),max(0,n-9),2)
                for p in (arm,bat):
                    check_lamps(p,*counts)
                print('count',n,counts)
                if n==12:
                    assert '1回裏' in arm.inner_text('#nightPanel')
                    break
                if n in [10,11]:
                    screen(arm,'mound-'+str(n))
                    screen(bat,'wait-'+str(n))
                cast(arm,0,0 if 6<=n<=8 else 12)
                bat.wait_for_selector('#stage[data-phase="windup"]',timeout=45000)
                check_lamps(bat,*counts,root='#nightStat')
                if n in [10,11]:screen(bat,'bat-'+str(n))
                arm.wait_for_selector('#stage[data-phase="windup"],#stage[data-phase="pitch"]',timeout=45000)
                check_lamps(arm,*counts,root='#nightStat')
            print('Both count strips, full count, strikeouts and side change OK')
            return
        if races:
            # Send four real contacts through the two-client room. The
            # swing helper operates the DOM, never the result or the bases.
            automate(a,aims=[-.06,-.02,-.06,-.02],deltas=[.002,.022,-.031,.022])
            for n,(bases,runs) in enumerate([('一塁',0),('一・三塁',0),('二塁',2),('一塁',3)]):
                b.wait_for_selector('#dmThrow',timeout=90000)
                cast(b)
                a.wait_for_selector('#stage[data-phase="flight"] #dmBases',timeout=30000)
                if n==1:
                    a.wait_for_function("document.querySelector('#dmBases circle:nth-child(2)').getAttribute('cx')*1<36",timeout=55000)
                    screen(a,'advance')
                    screen(b,'advance')
                for p in [a,b]:
                    p.wait_for_selector('#stage[data-phase="returning"],#stage[data-phase="waiting"] #nightPanel:not([hidden])',timeout=110000)
                b.wait_for_selector('#dmThrow',timeout=90000)
                status=b.inner_text('#nightPanel').splitlines()[:2]
                print('runner play',n,status)
                assert b.inner_text('.dmTraffic')==bases and str(runs)+' − 0' in status[0]
                for p in [a,b]:
                    assert p.text_content('#nightDetail').startswith(bases),(p.text_content('#nightDetail'),status)
                    assert p.text_content('#score')==str(runs)+' − 0'
            print('Shared score, first to third, first to home and second to home OK')
            return
        if swings:
            automate(a,aim=-.35,aims=[.32])
            automate(b,aim=-.35)
        split=4 if swings else 9
        for n in range(24):
            arm,bat=(b,a) if n<split else (a,b)
            arm.wait_for_selector('#dmThrow,#dmRoom',timeout=95000)
            if arm.is_visible('#dmRoom'):break
            print('pitch',n,arm.inner_text('#nightPanel').splitlines()[:2])
            if n==2 and not swings:
                arm.reload(wait_until='domcontentloaded');arm.wait_for_selector('#diamondOpen:enabled',state='attached')
                if not arm.is_visible('#dmOnline'):arm.click('#diamondOpen')
                arm.click('#dmOnline')
                action(arm,'この部屋に復帰').click()
                arm.wait_for_selector('#dmThrow')
                check_lamps(arm,0,2,0)
                screen(arm,'restored')
            if n in (0,split):
                screen(arm,'online')
                inside(arm)
            cast(arm,0 if swings else n%7,6 if n%2 and not swings else 12)
            arm.wait_for_selector('#dmThrow',state='hidden')
            if swings:
                bat.wait_for_selector('#stage[data-phase="flight"]',timeout=30000)
                if n in (1,4):
                    bat.wait_for_timeout(750)
                    screen(bat,'grounder')
                if n>0:
                    bat.wait_for_function("document.querySelector('#hint').textContent.includes('走者 ')",timeout=40000)
                    print('race',bat.inner_text('#hint'))
                    screen(bat,'throw')
            elif n==0:
                bat.wait_for_selector('#stage[data-phase="windup"]')
                bat.keyboard.press('Space')
        for p in [a,b]:
            p.wait_for_selector('#dmRoom',state='attached')
            print('end',p.inner_text('#nightPanel'))
            assert ('1 − 0' if swings else '引き分け') in p.inner_text('#nightPanel')
        print('two-way game OK')

def contact_game(browser,data):
    network(browser,data,True)

if __name__=='__main__':
    data=candidate()
    with engine() as browser:
        for test in sys.argv[4:] or ['layouts','cpu','dive','network','contact_game']:
            globals()[test](browser,data)
