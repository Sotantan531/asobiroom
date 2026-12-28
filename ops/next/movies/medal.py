"""Actual release, chain and payout at a three-dimensional cabinet.

The normal game loop and worker both run. Wall-clock stepping is done by
Chromium so SwiftShader doesn't drop the decisive edge frames.
"""
from nights import area
from studio import step_ms


def until(p,selector,timeout):
    for _ in range(timeout):
        if p.locator(selector).count():return
        p.clock.fast_forward(40)
        p.wait_for_timeout(60)
    raise AssertionError('Never reached '+selector)


def clip(s):
    p=s.setup(880,621,clock=True,seed=2725)
    s.goto()
    until(p,'#start:enabled',100)
    assert p.get_attribute('#canvas','data-display')=='three'
    p.locator('#start').evaluate('e=>e.click()')
    until(p,'#play:not([hidden])',100)
    p.clock.fast_forward(30)
    s.hide('#play,#sound,#toast')
    area(s,'#canvas')
    # The upper strip is the slot display. Keep the pusher, the blue/red
    # split and the front edge of the lower tray inside the same frame.
    box=p.locator('#canvas').bounding_box()
    x,y,w,h=s.clip
    s.clip=(x,min(round(box['y']+box['height']-h),y+56),w,h)
    s.note('手前の払い出し口を収める',crop=s.clip)
    for code in ['a','d']:p.keyboard.down(code)
    s.note('左右から同時に投入')
    def count():
        values=p.evaluate("""()=>['left','score','ballCount','status'].map(k=>document.getElementById(k).textContent)""")
        return {k:v for k,v in zip(['supply','score','balls','line'],values)}
    before=count()
    balances=[]
    for i in range(128):
        if i in (27,62,99):
            p.locator('#view').evaluate('e=>e.click()')
            s.note('台の視点を切り替え',view={27:'斜め',62:'上',99:'正面'}[i])
        if i==93:
            for code in ['a','d']:p.keyboard.up(code)
        p.clock.fast_forward(step_ms(i))
        if i%24==0:s.note('メダル回収',**count())
        balances.append(int(p.text_content('#left').strip().replace(',','')))
        if i>=10:s.frame()
    result=count()
    s.note('終了前',**result)
    def number(row,key):
        return int(row[key].strip().replace(',',''))
    assert number(result,'score')>number(before,'score'),result
    # Payouts replenish the supply and may more than offset the inserts.
    assert any(a>b for a,b in zip(balances,balances[1:])),balances
