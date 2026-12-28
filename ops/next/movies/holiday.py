"""動く的を狙う射的、夜祭4人同時跳び、実際に当てたレアの開封リプレイ。"""
from studio import step_ms


def ready(p,locator):
    for _ in range(120):
        if locator.count() and locator.is_enabled() and locator.is_visible():return
        p.clock.fast_forward(40)
        p.wait_for_timeout(18)
    raise RuntimeError('Waiting for an actionable game control',locator)


def western(s):
    game='next/gunman/controls.js'
    anchor='initAudio();width();current={plan,onShot,duel,network};'
    s.src.patch(game,anchor,anchor+'window.__moviePlan=structuredClone(plan);')
    p=s.setup(800,450,clock=True)
    s.goto('#express')
    find=lambda selector:p.locator('#westernExpress').locator(selector)
    for target in ('#rangeGuide','#swap','#train'):
        key=find(target)
        ready(p,key)
        if target=='#train':
            for _ in range(30):
                if '3D' in find('#quality').inner_text():break
                p.clock.fast_forward(80)
            assert '3D' in find('#quality').inner_text()
        key.click(force=True)
    plan=p.evaluate('__moviePlan')
    assert plan['station']==4 and plan['swap']>=980
    advance=p.clock.fast_forward
    if plan['delay']>1920:advance(plan['delay']-1920)
    s.note('夕映え急行・交換する的の練習',plan=plan)
    fired=swapped=False
    first=hit=None
    for i in range(144):
        advance(step_ms(i))
        if not fired and find('#sign').get_attribute('data-step')=='go':
            index=find('#pads').evaluate("""p=>{
              const shape=p.getRootNode().querySelector('#cue').textContent.trim().slice(-1);
              return [...p.querySelectorAll('b')].findIndex(n=>n.textContent===shape)
            }""")
            assert 0<=index<3,index
            if first is None:first=index
            elif first!=index and not swapped:
                swapped=i
                s.note('印の移動',old=first,new=index)
            if swapped and i-swapped==5:
                p.keyboard.press('fgh'[index])
                hit=i
                fired=True
                s.note('移動先を押す',key='fgh'[index])
        s.frame()
        if fired and i-hit>=15:break
    result=find('#cue').inner_text()
    assert fired and 'ms' in result,result
    s.note('命中',cue=result)


def festival(s):
    p=s.setup(864,486,clock=True,seed=1023)
    s.goto('#festival')
    choice=p.locator('#fete .ft-choice')
    ready(p,choice.nth(2))
    p.clock.fast_forward(300)
    choice.nth(2).click(force=True)
    for label in ('4人','一斉にスタート'):
        p.get_by_role('button',name=label,exact=True).click(force=True)
    assert p.locator('#fete').get_attribute('data-view')=='play'
    start=round(float(p.inner_text('.ft-count output'))*1000)
    assert start>4500
    advance=p.clock.fast_forward
    advance(start-2120)
    s.note('夜祭の一斉ジャンプ',participants=4,initial=start)
    def press(i):
        if 42<=i<46:
            button='askl'[i-42]
            p.keyboard.press(button)
            s.note('踏み切り',key=button)
        if i==55:
            assert p.locator('.ft-pad.tapped').count()==4
            assert '空中でお祝い' in p.inner_text('#fete')
    s.collect(87,advance,press)
    advance(500)
    assert p.locator('#fete').get_attribute('data-view')=='score'
    s.note('夜祭の個人順位',result=p.inner_text('#fete')[:160])


def newyear(s):
    p=s.setup(896,560,clock=True,seed=4362)
    s.clip=(0,56,896,504)
    s.goto()
    open_gift=p.locator('#open')
    ready(p,open_gift)
    p.clock.fast_forward(800)
    # In the isolated browser, play until a high rarity is actually rolled.
    # The game decides the result of each draw and stores it in its own ledger.
    for n in range(1,151):
        open_gift.click(force=True)
        if p.locator('#skip').is_visible():
            p.locator('#skip').click(force=True)
        else:
            p.clock.fast_forward(3050)
        ready(p,p.locator('#replayGift'))
        rarity=p.inner_text('#rarity')
        if rarity in ('UR','SSR','SECRET'):break
    else:raise RuntimeError('No rare gift in this run')
    ledger="JSON.parse(localStorage.getItem('asobiroom.otoshidama.dev.v1')).pulls"
    assert p.evaluate(ledger)==n
    name=p.inner_text('#name')
    s.note('お年玉の当選',gift=name,tier=rarity,count=n)
    p.locator('#replayGift').click(force=True)
    s.collect(104,p.clock.fast_forward)
    assert p.inner_text('#name')==name and p.evaluate(ledger)==n
    s.note('実際に引いた景品を再生',gift=name,tier=rarity)


def clip(s):
    return {'gunman':western,'new-year-jump':festival,'otoshidama-gacha':newyear}[s.name](s)
