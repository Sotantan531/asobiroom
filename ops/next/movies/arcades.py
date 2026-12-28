"""実際の競技・再生画面を操作するドライバー。セーブの事前作成なし。"""
import math
from holiday import ready
from nights import area


def tap(p,selector):
    control=p.locator(selector).first
    ready(p,control)
    control.click(force=True)


def select(p,selector,index):
    p.locator(selector).evaluate("""(e,n)=>{
      e.value=String(n);e.dispatchEvent(new Event('input',{bubbles:true}))
    }""",index)


def advance_until(p,condition,max_ms,step):
    for _ in range(math.ceil(max_ms/step)+1):
        if p.evaluate(condition):return
        p.clock.fast_forward(step)
    raise AssertionError('再生の開始に失敗 '+condition)


def trick(s):
    p=s.setup(1096,726,clock=True,seed=4344)
    s.goto()
    p.clock.fast_forward(168)
    for button in ['#tsDoor','#tsPick','#tsGate0','#tsNext']:tap(p,button)
    p.clock.fast_forward(184)
    if not p.locator('#finePanel').is_visible():tap(p,'#fineMode')
    for key,value in [('#angle','0'),('#force','134.4')]:
        p.locator(key).fill(value,force=True)
    p.locator('#force').blur()
    tap(p,'#cast')
    # The report element already exists behind the play scene. Wait for the
    # simulation to settle and for the actual results page to open.
    advance_until(p,"document.getElementById('app').dataset.page==='tsDesk'",30000,50)
    p.clock.fast_forward(380) # Let the native 330 ms score reveal finish.
    score=p.inner_text('#tsTotal')
    assert score=='1000',score
    tap(p,'#tsFilm')
    ready(p,p.locator('#tsSweep'))
    p.clock.fast_forward(82)
    area(s,'#tsSpot')
    s.hide('#tsDragTip,#tsHUD,#tsLensNote')
    select(p,'#tsSweep',10000)
    duration=p.inner_text('#tsWhen')
    # With a constant seek rate the two hoop crossings are gone in 0.6 s.
    # Give the first 22% roughly two seconds. Ease back to normal speed as
    # the hook takes the weight, and show the rest of the recorded swing.
    s.note('光の輪　第1ゲート',angle=0,power=134.4,score=1000,duration=duration,
           seek=[0,50,62,112])
    slow=.22/56
    normal=.78/56
    for i in range(113):
        ease=max(0,min(i-50,12))
        position=slow*i+(normal-slow)*(ease*ease/24+max(0,i-62))
        select(p,'#tsSweep',round(position*10000))
        p.clock.fast_forward(42)
        s.frame()
    assert p.inner_text('#tsWhen')==duration


def baseball(s):
    key='next/baseball-jackpot/lessons.js'
    # Observe the genuine practice draw, including the game's own random seed.
    anchor='const seed=crypto.getRandomValues(new Uint32Array(1))[0];'
    s.src.patch(key,anchor,anchor+'window.__moviePractice=seed;')
    p=s.setup(1240,444,clock=True,seed=128)
    s.goto()
    tap(p,'#pennant')
    ready(p,p.locator('#waveField[data-ready="1"]'))
    assert p.locator('#waveField').get_attribute('data-engine')=='webgl'
    tap(p,'#waveLesson')
    s.note('打撃練習を開く',practiceSeed=p.evaluate('__moviePractice'))
    for n in range(16):
        tap(p,'#wavePitch0')
        tap(p,'#waveCall1')
        ready(p,p.locator('#waveSwing'))
        p.clock.fast_forward(760)
        advance_until(p,"parseFloat(getComputedStyle(document.querySelector('#waveTiming')).getPropertyValue('--bat'))>=49",
            3200,10)
        p.keyboard.press('Space')
        advance_until(p,"document.getElementById('waveShell').dataset.screen==='receipt'",4600,155)
        result=p.inner_text('#waveTitle')
        s.note('青波カップの打撃練習',n=n+1,outcome=result,detail=p.inner_text('#waveIntro'))
        if '本塁打' in result or 'ホームラン' in result:break
        if n==15 and ('塁打' in result or 'ヒット' in result):break
        tap(p,'#waveBack')
    else:raise AssertionError('本塁打の場面がありません')
    tap(p,'#waveReview')
    p.clock.fast_forward(100)
    area(s,'#waveField')
    s.hide('#waveScore,#waveBug,#waveCaption')
    for i in range(95):
        if i in (0,28,51):
            p.locator('#waveLens').select_option(index={0:0,28:2,51:3}[i],force=True)
            s.note('打席のリプレイ',camera=p.locator('#waveLens option:checked').inner_text())
        select(p,'#waveSeek',round(i*1000/94))
        p.clock.fast_forward(42)
        s.frame()


def dungeon(s):
    p=s.setup(960,540,clock=True,seed=110)
    s.goto()
    tap(p,'#spire')
    ready(p,p.locator('#spireCanvas[data-ready]'))
    tap(p,'#spireStart')
    # This public map number combines a BURST roll, a wolf on route 1
    # and a successful critical with the caster's first spell.
    tap(p,'#spireJob1')
    p.locator('#spireSeed').fill('3223',force=True)
    tap(p,'#spireEnter')
    ready(p,p.locator('#spireCanvas[data-ready]'))
    control=p.locator('#spireCanvas')
    assert control.get_attribute('data-engine')=='webgl'
    rect=control.bounding_box()
    p.mouse.click(rect['x']+rect['width']*.22,rect['y']+rect['height']*.51)
    ready(p,p.locator('#spireSpin'))
    s.note('深層塔・最初の能力抽選',seed=3223)
    def play(i):
        if i==9:tap(p,'#spireSpin')
        if i==40:
            assert 'BURST' in p.inner_text('#spireMark')
            s.note('BURST 発動')
    s.collect(93,p.clock.fast_forward,play)
    assert p.locator('#spireShell').get_attribute('data-page')=='supply'
    tap(p,'#spireProceed')
    ready(p,p.locator('#spirePick1'))
    s.note('魔法を選択',enemy=p.inner_text('#spireTitle'))
    def act(i):
        if i==7:tap(p,'#spirePick1')
        if i==21:
            bonus=p.inner_text('.spBonus')
            assert '会心' in bonus,bonus
            s.note('会心の一撃',bonus=bonus)
    s.collect(36,p.clock.fast_forward,act)
    assert p.locator('#spireShell').get_attribute('data-page')=='loot'
    s.note('洞窟狼撃破',loot=p.inner_text('#spireTitle'))
    s.collect(17,p.clock.fast_forward)


def coast(s):
    p=s.setup(1440,960,clock=True,seed=1113)
    s.goto()
    # Match the six-reel window and the final town with the same 16:9 bounds.
    # The final camera still renders the complete town, including the beacon.
    s.css('#portSlot{inset:50% auto auto 50%!important;width:560px!important;'+
          'height:315px!important;transform:translate(-50%,-50%)}')
    tap(p,'#coastOpen')
    ready(p,p.locator('#portWorld[data-ready]'))
    tap(p,'#portNext')
    picks='letter friend dynamo repair prep0 shop cat wind bench keep beacon festival'.split()
    visits=0
    spun=False
    for _ in range(300):
        p.clock.fast_forward(324)
        mode=p.locator('#machine').get_attribute('data-phase')
        if mode=='end':break
        if mode=='harbor':
            target=f'[data-pick="{picks[visits]}"]:enabled'
            tap(p,target if p.locator(target).count() else '.portOption:enabled')
            tap(p,'#portNext')
            assert '件目' in p.inner_text('#portLead')
            tap(p,'#portNext')
            visits+=1
            if visits%4==0:s.note('灯台通りの進行',visits=visits)
        elif mode=='choice':tap(p,'#options [data-option="0"]')
        elif mode in ('ready','settled'):tap(p,'#action')
        elif mode=='spin' and not spun and p.locator('#bank').is_visible():
            box=p.locator('#bank').bounding_box()
            s.clip=(round(box['x']+box['width']/2)-280,round(box['y']+box['height']/2)-166,560,315)
            s.note('6つの能力リール',bank=box,crop=s.clip)
            tap(p,'#fast')
            def stop(i):
                if i==11:tap(p,'#action')
            s.collect(43,p.clock.fast_forward,stop)
            spun=True
            # The reel close-up is finished. Keep the remaining independent
            # town camera at native size while rendering less peripheral UI.
            p.set_viewport_size(dict(width=1080,height=660))
        elif mode=='start' and not spun:continue
        elif mode in ('start','spin','collect','reveal','between','film'):tap(p,'#skip')
        else:raise AssertionError(mode)
    assert mode=='end' and visits==12 and spun,(mode,visits,spun)
    tap(p,'#portRemember')
    ready(p,p.locator('#portWorld[data-ready]'))
    assert p.locator('#portWorld').get_attribute('data-engine')=='webgl'
    area(s,'#portWorld')
    s.hide('#portViewButtons,#portTip')
    x,y,w,h=s.clip
    assert (w,h)==(560,315),s.clip
    # Move back one notch so the lantern still fits in frame during the turn.
    p.locator('#portWorld').focus()
    p.keyboard.press('-')
    p.clock.fast_forward(134)
    start=(x+w*.78,y+h*.53)
    p.mouse.move(*start)
    p.mouse.down()
    s.note('灯台通りの記憶を回す',visits=visits)
    def drag(i):
        p.mouse.move(start[0]-i*2.16,start[1]-math.sin(i*math.pi/80)*11)
    s.collect(76,p.clock.fast_forward,drag)
    p.mouse.up()


def clip(s):
    return {'trick-shot':trick,'baseball-jackpot':baseball,'dungeon-jackpot':dungeon,'life-jackpot':coast}[s.name](s)
