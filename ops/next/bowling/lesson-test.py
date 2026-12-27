"""Direct guide practice. No injected score. Uses the same offline clock
driver as tour-test.py to exercise all five balls per lesson."""
from pathlib import Path
from runpy import run_path
from playwright.sync_api import expect
from offline import engine, client, capture, ORIGIN
from check import GAME, KEY
import json

guide='/dev/platform/features/guides/bowling/index.html'
pkg=run_path(str(Path(__file__).with_name('tour-test.py')))['integrated']()
pkg[0]['bowling/game.js'] += '\nglobalThis.__pins=()=>match.challenge.current.pins.slice();'
saved={'v':1,'best':{'tour':431},'split':4,'resume':[88],'unlocked':[],'skin':0}
seed=f"""if(!localStorage.getItem('{KEY}'))localStorage.setItem('{KEY}',JSON.stringify({json.dumps(saved)}));"""
with engine() as b:
    for suffix,index,pins in [('10',0,[10]),('split',9,[7,10])]:
        for size in [(320,568),(390,844),(568,320),(1440,900)]:
            with client(b,GAME,pkg,size,flat=True,init=seed,query='#study-'+suffix) as p:
                expect(p.locator('#newGame')).to_be_enabled()
                p.wait_for_function("!document.documentElement.hasAttribute('data-asobi-boot')")
                expect(p.locator('main')).to_have_attribute('data-screen','menu')
                expect(p.locator('#modeSetting')).to_have_value('split')
                expect(p.locator('#splitChoice')).to_have_value(str(index))
                back=p.get_by_role('link',name='攻略ガイドに戻る')
                expect(back).to_have_attribute('href',guide)
                assert p.evaluate("key=>JSON.parse(localStorage.getItem(key))",KEY)==saved
                capture(p,'bowling-study-'+suffix+'-'+str(size[0]))
                p.click('#newGame')
                expect(p.locator('#pinsCount')).to_have_text(str(len(pins)))
                assert p.evaluate('__pins()')==pins
                if size[0]==390:
                    capture(p,'bowling-practice-'+suffix)
                    result=p.evaluate('__drive()')
                    assert result['state']=='ended' and result['rolls']==5
                    remember=p.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
                    assert remember['resume']==[88] and remember['split']==4 and remember['best']['tour']==431
                    p.get_by_role('button',name='攻略ガイドに戻る').click()
                    p.wait_for_url(ORIGIN+guide,wait_until='domcontentloaded')
                    assert p.locator('h1').count()>=1
                print('PASS lesson',suffix,size,flush=True)
