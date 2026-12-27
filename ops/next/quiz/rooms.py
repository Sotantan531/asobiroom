from browser import page,ctl,matches,choices,pit
from qa import run
import sys

def room(t,game,coop):
    a=page(t,game,1366,768,'#studio')
    matches(a,'select')
    a.locator('[data-quiz] [data-tab=multi]').click()
    label='通信協力' if coop else '通信対戦'
    a.locator('[data-quiz]').get_by_text(label,exact=True).click()
    a.get_by_text('新しい部屋を作る',exact=False).click()
    a.get_by_text('招待リンクとQRコード',exact=True).click()
    modal=lambda p:p.locator('[data-next-modal]')
    def button(p,name):return modal(p).get_by_role('button',name=name,exact=True)
    dest=modal(a).locator('input[readonly]').input_value()
    assert ('#nr=' in dest and dest.endswith('.relay' if coop else '.duel'))
    b=page(t,game,390,844,dest[dest.index('#'):])
    ctl(b,'options').get_by_text('招待された部屋に入る',exact=True).tap()
    button(b,'番号で参加').tap()
    button(b,'準備完了').tap()
    button(a,'準備完了').click()
    button(a,'対戦開始').click()
    pages=[a,b]
    for p in pages:matches(p,'play')
    tag=game+('-relay' if coop else '-duel')
    print('started',tag)
    def sample(p):
        return p.evaluate("""()=>{
          const root=document.querySelector('[data-quiz]').shadowRoot;
          const all=['index','theme','ask','pair','score'].map(k=>root.getElementById(k).textContent);
          const tiles=[...root.querySelectorAll('#answers button span')].map(s=>s.textContent);
          const active=[...root.querySelectorAll('#answers button')].map((b,i)=>b.disabled?-1:i).filter(i=>i>=0);
          return {all,tiles,active};
        }""")
    def ready(p):
        p.wait_for_function("""()=>{const r=document.querySelector('[data-quiz]').shadowRoot;
        return r.querySelector('#answers button:enabled')||!r.querySelector('#result').hidden}""",timeout=30000)
    def play(p,slot):
        b=ctl(p,'answers').locator('button').nth(slot)
        if p.viewport_size['width']<500:b.tap()
        else:b.click()
    for n in range(31):
        active=pages[n%2] if coop else a
        ready(active)
        if ctl(active,'result').is_visible():break
        if not coop:ready(b)
        s=sample(active)
        if n%3==0:print('step',n,s['all'][0],s['all'][-1])
        for p in pages:
            # The next player's controls can become enabled one frame before
            # the partner's feedback has closed. Wait for the shared state.
            p.wait_for_function("""data=>{const r=document.querySelector('[data-quiz]').shadowRoot;
              return ['index','theme','ask','pair','score'].every((k,i)=>r.getElementById(k).textContent===data[i])}""",arg=s['all'])
            assert sample(p)['tiles']==s['tiles']
        if coop:
            assert not sample(pages[1-n%2])['active']
            if n==1:
                b.reload(wait_until='domcontentloaded')
                ctl(b,'options').get_by_text('招待された部屋に入る',exact=True).tap()
                modal(b).locator('button').filter(has_text='復帰').first.click()
                matches(b,'play')
                ready(b)
                assert sample(b)==s,(sample(b),s)
                t.snap(b,tag+'-resume')
        slot=s['active'][0]
        play(active,slot)
        if not coop:
            play(b,slot)
            if n==1:
                b.reload(wait_until='domcontentloaded')
                ctl(b,'options').get_by_text('招待された部屋に入る',exact=True).tap()
                modal(b).locator('button').filter(has_text='復帰').first.click()
                matches(b,'play')
                ready(b)
                t.snap(b,tag+'-resume')
        if n==0:t.snap(active,tag+'-answer')
    else:raise Exception('never finished')
    for p in pages:
        modal(p).get_by_text('対戦結果',exact=True).wait_for(timeout=24000)
        p.wait_for_function('AsobiNext.book().n===1')
        assert p.evaluate("!Object.keys(localStorage).some(k=>k.includes('-quiz:v1')&&k.includes('next:save:'))")
        rows=modal(p).locator('li').all_text_contents()
        assert len(rows)==2 and all(('1位' in txt)==(not coop) and '点' in txt for txt in rows),rows
    scores=[p.evaluate('AsobiNext.book().history[0].score') for p in pages]
    assert scores[0]==scores[1]
    t.snap(b,tag+'-result')
    print('PASS',tag,'reloaded, proofs verified, end',scores,n)
    for p in pages:p.context.close()

if __name__=='__main__':
    with run(arena=True) as t:
        for game in (pit,choices):
            if len(sys.argv)>4 and game not in sys.argv:continue
            for coop in (True,False):room(t,game,coop)
