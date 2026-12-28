"""Legacy controls, real backup compatibility, practice, growth and sprint."""
from check import GAME,client,engine,candidate,ready,automate,screen
from layouts import bounds
import json
import sys

BEST='asobiroom-impact-best-v2'
CARD='asobiroom:next:nightLeague:v1'
LEGACY='{"score":8250,"total":972,"hrs":7,"maxSpeed":187}'
PREFS='asobiroom-impact-settings'

def get(p,key):
    return p.evaluate('key=>localStorage.getItem(key)',key)

def phase(p,state):
    p.wait_for_function("s=>document.getElementById('stage').dataset.phase===s",arg=state)

def options(p):
    p.keyboard.press('KeyP')
    p.locator('button[data-click="pause"]').click()
    p.wait_for_selector('#options[open]')

def legacy(browser,assets):
    setup="""if(!localStorage.getItem('asobiroom-impact-best-v2')){
      localStorage.setItem('asobiroom-impact-best-v2','%s');
      localStorage.setItem('asobiroom:next:nightLeague:v1','{"v":99}');
    }"""%LEGACY
    with client(browser,assets,(390,844),flat=True,init=setup) as p:
        ready(p)
        assert '8,250' in p.inner_text('#best')
        p.tap('#nightOpen')
        assert p.is_visible('.nlError')
        p.tap('#nightClose')
        p.select_option('#mode','practice')
        p.select_option('#stadiumSelect','dome')
        p.select_option('#hand','-1')
        p.select_option('#meet','A')
        p.tap('#start')
        p.wait_for_selector('#cursor')
        old=p.locator('#cursor').bounding_box()['x']
        p.keyboard.press('ArrowRight')
        p.wait_for_timeout(250)
        assert p.locator('#cursor').bounding_box()['x']>old
        phase(p,'windup')
        p.keyboard.press('Space')
        phase(p,'returning')
        assert p.inner_text('#left')=='∞'
        options(p)
        p.select_option('#meet','C')
        p.select_option('#power','D')
        p.tap('#resume')
        phase(p,'waiting')
        p.tap('#field')
        options(p)
        p.tap('#leavePractice')
        phase(p,'menu')
        assert get(p,BEST)==LEGACY
        assert json.loads(get(p,PREFS))['practice']['power']=='D'
        p.select_option('#mode','hard')
        p.tap('#start')
        p.wait_for_selector('#cursor')
        assert p.inner_text('#modeLabel')=='HARD'
        p.wait_for_selector('#legacyReplay-9',timeout=130000)
        assert p.locator('#shotResults li').count()==10
        assert p.inner_text('#finalScore')=='0'
        assert get(p,BEST)==LEGACY
        assert p.evaluate('AsobiNext.book().n')==0
        assert get(p,CARD)=='{"v":99}'
        p.locator('#legacyReplay-3').scroll_into_view_if_needed()
        screen(p,'unchanged')
        p.tap('#legacyReplay-3')
        phase(p,'studio')
        p.tap('#nightHit')
        p.select_option('#nightLens','barrel')
        screen(p,'left')
        bounds(p)
        p.keyboard.press('Escape')
        p.wait_for_selector('#again')
        p.tap('#again')
        phase(p,'waiting')
        assert p.inner_text('#left')=='10'
        options(p)
        p.tap('#leave')
        p.tap('#leave')
        p.wait_for_selector('#nightOpen')
        p.reload()
        ready(p)
        assert get(p,BEST)==LEGACY and get(p,CARD)=='{"v":99}'
        print('Legacy left-handed practice, keys, pause, hard, replay, retry and future data intact')

def rookie(browser,assets):
    with client(browser,assets,(390,844),flat=True) as p:
        ready(p)
        automate(p)
        p.tap('#nightOpen')
        p.tap('#night-rookie')
        wind=p.inner_text('.nlWind')
        p.tap('#nightGo')
        p.wait_for_selector('#nightReport')
        assert p.inner_text('#chain')==wind
        p.wait_for_selector('#nightAgain',timeout=180000)
        print(p.inner_text('#nightBody'))
        assert '課題クリア' in p.inner_text('#nightHeading')
        assert p.evaluate('AsobiNext.book().n')==1
        assert get(p,BEST)==None
        card=json.loads(get(p,CARD))
        assert card['clears']==1 and card['power']==0
        p.tap('#nightReplay-0')
        phase(p,'studio')
        p.tap('#nightHit')
        for name in ('barrel','broadcast','upper','wall','follow'):
            p.select_option('#nightLens',name)
            bounds(p)
            if name=='barrel':screen(p,'meet')
        p.select_option('#nightRateReplay','.25')
        p.wait_for_timeout(560)
        p.tap('#nightPause')
        assert p.inner_text('#nightPause')=='再生'
        p.locator('#nightSeek').focus()
        p.keyboard.press('End')
        p.wait_for_timeout(350)
        assert p.input_value('#nightSeek')=='1000'
        screen(p,'ground')
        p.tap('#nightEnd')
        p.tap('#nightBack')
        assert p.input_value('#nightNode')=='1'
        p.tap('#nightTrain-power')
        assert p.is_disabled('#nightTrain-power')
        assert p.is_disabled('#nightTrain-meet')
        assert json.loads(get(p,CARD))['power']==1
        assert p.evaluate('AsobiNext.book().n')==1
        screen(p,'promoted')
        p.reload()
        ready(p)
        p.tap('#nightOpen')
        p.tap('#night-rookie')
        assert p.input_value('#nightNode')=='1'
        assert 'パワー D' in p.inner_text('#nightTrain-power')
        print('Rookie progression, five replay angles, seek, speed, promotion and reload OK')

def rush(browser,assets):
    with client(browser,assets,(768,1024),flat=True) as p:
        ready(p)
        p.select_option('#hand','-1')
        p.click('#strong')
        automate(p,aims=[.94])
        p.click('#nightOpen')
        p.click('#night-rush')
        p.select_option('#nightPark','2')
        p.click('#nightGo')
        p.wait_for_selector('#target')
        screen(p,'dome-pitch')
        p.wait_for_selector('#nightAgain',timeout=220000)
        print(p.inner_text('#nightBody'))
        assert p.locator('#nightRows li').count()==5
        assert '天井に接触' in p.inner_text('#nightRows')
        assert all('200 km/h' in t for t in p.locator('#nightRows li').all_inner_texts())
        assert all(x==200 for x in p.evaluate('checkStrokes.records.map(x=>x.speed)'))
        mark=json.loads(get(p,CARD))['rush']
        assert 0<mark<=20
        assert not p.locator('#nightLeague').count()
        screen(p,'sprint')
        p.click('#nightReplay-0')
        p.click('#nightHit')
        p.select_option('#nightLens','barrel')
        screen(p,'left-hit')
        p.select_option('#nightLens','wall')
        p.evaluate("""()=>{const bar=document.getElementById('nightSeek');
          bar.value='577';bar.dispatchEvent(new Event('input'));}""")
        screen(p,'dome')
        p.click('#nightEnd')
        p.click('#nightAgain')
        phase(p,'waiting')
        assert p.inner_text('#left')=='5'
        assert p.evaluate('AsobiNext.book().n')==1
        print('200 km/h × 5, dome, left-handed contact, retry OK',mark)

if __name__=='__main__':
    assets=candidate()
    with engine() as b:
        for fn in sys.argv[4:] or ['legacy','rookie','rush']:
            globals()[fn](b,assets)
