"""Test the four-file preview delta against the portal's own player and room client."""
from pathlib import Path
import json
import sys
from check import engine,ready,screen,package,client,automate
from match_test import contact_game,network,layouts,cpu,dive
from room_test import room
from extra import legacy

def contest(browser,data):
    with client(browser,data,(390,844),flat=True,reduced=False) as p:
        ready(p)
        assert p.locator('#nightOpen').count()==0
        p.tap('#strong')
        p.tap('#start')
        p.wait_for_selector('#dmStyle')
        p.tap('#dmStyle')
        assert p.inner_text('#dmStyle')=='ミート'
        p.keyboard.press('KeyX')
        assert p.inner_text('#dmStyle')=='強振'
        p.evaluate("""()=>{
            window.phases=[];
            const s=document.querySelector('#stage');
            new MutationObserver(ms=>{for(const m of ms)phases.push(m.oldValue)}).observe(s,
              {attributes:true,attributeFilter:['data-phase'],attributeOldValue:true});
        }""")
        automate(p,aim=-.35,aims=[-.35,.27,.32,-.35,.32,-.35,.30,.30,-.35,-.35])
        screen(p,'bat')
        p.wait_for_function("()=>document.getElementById('left').textContent==='9'",timeout=45000)
        p.wait_for_selector('#stage[data-phase="flight"]')
        screen(p,'flight')
        p.wait_for_selector('#stage[data-phase="returning"]',timeout=18000)
        initial=p.evaluate('phases')
        assert 'flight' in initial and 'replay' not in initial,initial
        p.wait_for_selector('#stage[data-phase="flight"]',timeout=22000)
        p.wait_for_function("()=>parseFloat(document.querySelector('#liveDistance')?.textContent)>55 || document.querySelector('#stage').dataset.phase!=='flight'",timeout=20000)
        screen(p,'drive')
        p.wait_for_selector('#again',timeout=200000)
        history=p.locator('#shotResults li').all_inner_texts()
        print('contest',history)
        assert len(history)==10
        events=p.evaluate('phases')
        print('flight states',events.count('flight'),'replays',events.count('replay'))
        assert events.count('flight')==10
        assert 0<events.count('replay')==sum('ホームラン' in row for row in history)<10
        screen(p,'scorecard')
        p.tap('#legacyReplay-1')
        p.wait_for_selector('#stage[data-phase="studio"]')
        p.tap('#nightHit')
        for lens in ('bench','infield'):
            p.select_option('#nightLens',lens)
            assert p.input_value('#nightLens')==lens
            screen(p,lens)
        p.tap('#nightEnd')
        p.wait_for_selector('#again')
        p.tap('#again')
        p.wait_for_selector('#dmStyle')
        assert p.inner_text('#left')=='10'
        print('contest, tracking all contacts, HR replay and restart OK')

def graphics(browser,data):
    with client(browser,data,(1280,800),flat=False) as p:
        errors=[]
        p.on('console',lambda msg:errors.append(msg.text[:240]) if msg.type=='error' else None)
        ready(p)
        screen(p,'intro')
        p.click('#diamondOpen');p.select_option('#dmSide','1');p.click('#dmStart')
        p.wait_for_selector('#dmThrow')
        screen(p,'pitcher')
        print('WebGL selected',p.is_hidden('#projection'),'errors',errors)
        assert not errors
        button=p.locator('#dmThrow').bounding_box()
        p.mouse.move(button['x']+button['width']/2,button['y']+button['height']/2)
        p.mouse.down()
        p.wait_for_timeout(710)
        p.mouse.up()
        p.wait_for_selector('#stage[data-phase="windup"]')
        p.wait_for_selector('#dmThrow',timeout=65000)
        print('hold/release pitch completed')

def accuracy(browser,data):
    with client(browser,data,(1366,768),flat=True) as p:
        ready(p)
        p.click('#start')
        p.wait_for_selector('#dmStyle')
        z=p.locator('#zone').bounding_box()
        x=z['x']+.75*z['width'];y=z['y']+.33*z['height']
        p.mouse.move(x,y)
        p.wait_for_function("""([x,y])=>{const r=document.querySelector('#cursor').getBoundingClientRect();
             return Math.hypot(r.x+r.width/2-x,r.y+r.height/2-y)<5}""",arg=[x,y],timeout=6000)
        screen(p,'mouse')
        print('direct mouse aim OK')
    with client(browser,data,(390,844),flat=True) as p:
        ready(p)
        p.tap('#diamondOpen');p.select_option('#dmSide','1');p.tap('#dmStart')
        p.wait_for_selector('#dmThrow')
        p.tap('#dmKind3')
        p.tap('.dmPlate',position={'x':14,'y':18})
        assert '高め' in p.inner_text('.dmCourse')
        p.tap('#dmThrow')
        assert p.inner_text('#dmThrow')=='リリース'
        p.keyboard.press('Escape')
        assert p.inner_text('#dmThrow')=='投球開始'
        p.tap('#dmThrow')
        p.wait_for_timeout(180)
        screen(p,'release')
        p.tap('#dmThrow')
        p.wait_for_selector('#stage[data-phase="windup"]')
        screen(p,'stride')
        p.wait_for_selector('#dmThrow',timeout=60000)
        p.keyboard.press('1')
        p.keyboard.press('Space')
        p.wait_for_timeout(270)
        p.keyboard.press('Space')
        p.wait_for_selector('#stage[data-phase="windup"]')
        print('touch pitch, cancel, keyboard pitch OK')

if __name__=='__main__':
    files,features=package('homerun-impact',True)
    report=json.loads(Path(sys.argv[1]).with_name('report.json').read_text())
    data=(files,features)
    with engine() as browser:
        for test in sys.argv[4:] or ['links','contact','restore']:
            if test=='links':
                with room(browser,data) as hub:
                    p=hub.page((390,844),hub.home+'?from=library')
                    p.on('pageerror',lambda err:print(str(err)))
                    p.wait_for_url(hub.base+report['page']+'?from=library')
                    ready(p)
                    assert p.locator('meta[name="asobi-baseball-build"]').get_attribute('content')==report['gameRevision']
                    assert p.locator('meta[name=robots]').get_attribute('content').startswith('noindex')
                    screen(p,'preview')
                    p.tap('#diamondOpen')
                    p.wait_for_selector('#dmOnline')
                    p.tap('#dmBack')
                    p.wait_for_selector('#start:enabled')
                    p.tap('#start')
                    p.wait_for_selector('#target')
                    print('Authenticated shell fixture, catalog link, build and contest OK')
            elif test=='legacy':legacy(browser,data)
            elif test=='contest':contest(browser,data)
            elif test=='graphics':graphics(browser,data)
            elif test=='accuracy':accuracy(browser,data)
            elif test=='layouts':layouts(browser,data)
            elif test=='cpu':cpu(browser,data)
            elif test=='dive':dive(browser,data)
            elif test=='contact':
                contact_game(browser,data)
            elif test=='races':network(browser,data,swings=True,races=True)
            elif test=='restore':
                network(browser,data)
            else:raise KeyError(test)
