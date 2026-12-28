"""Normal browser clock and delivered events. No DEV clock or writable profile."""
import json
import re
import time
from portal_fixture import cases, sample, mount, activate, click, quick, shot


def wait_prompt(p,number=None):
    p.wait_for_function("""n=>{
      const s = document.getElementById('stage');
      const order = document.getElementById('number').textContent;
      return s.dataset.phase==='play'&&!document.querySelector('dialog').open&&
        (n===null||order==='星 '+n+'/10');
    }""",arg=number,timeout=140000)


def keys(p,word):
    value=p.evaluate(r"""reading=>{
      const keyMap=Object.fromEntries([...document.querySelectorAll('#keys button')].map(b=>[b.textContent,b]))
      for(const key of reading.normalize('NFD')){
        const node=key==='\u3099'?document.querySelector('#dak'):key==='\u309a'?document.querySelector('#han'):keyMap[key]
        node.click()
      }
      const value=document.querySelector('output').textContent
      if(value===reading)document.getElementById('go').click()
      return value
    }""",word)
    assert value==word,(word,value)


def store(p):
    return p.evaluate('Object.fromEntries(Object.entries(localStorage))')


def original(p,root,saved=None):
    assert 'test' not in mount
    if saved is not None:
        p.add_init_script('''{
           const old='''+json.dumps(saved,ensure_ascii=True)+''';
           for(const [key,value] of Object.entries(old)) if(localStorage.getItem(key)===null)
             localStorage.setItem(key,value)
        }''')
    p.goto(root+mount)
    p.locator('#to-study').wait_for()
    assert p.evaluate("!window.kt && !!window.AsobiNext")


def daily(browser,root,out):
    with sample(browser,root,out,w=390,h=844,ready=False) as (p,_):
        original(p,root)
        route=p.evaluate("""async()=>{
          const {bank}=await import('./questions.mjs')
          const {itinerary}=await import('./voyages.js')
          return itinerary(bank)
        }""")
        activate(p,'daily')
        click(p,'#launch-route')
        t0=time.monotonic()
        for i,q in enumerate(route['questions'],1):
            wait_prompt(p,i)
            keys(p,q['reading'])
            print('Live question',i,'released after',round(time.monotonic()-t0,2),'s',flush=True)
        p.locator('#result.victory').wait_for()
        p.wait_for_function("AsobiNext.book()?.history?.length===1")
        score=int(p.locator('.route-score').inner_text().split()[0].replace(',',''))
        assert 12400<=score<=14000
        data=store(p)
        assert 'kt.records' not in data and 'kt.history' not in data
        progress=[json.loads(data['kt.atlas.v1.words.'+str(n)])['data'] for n in [1,2,3,4]]
        assert list(map(len,progress))==[3,3,3,1]
        for q in route['questions']:
            rec=progress[q['level']-1][q['id']]
            assert rec['plays']==rec['solved']==rec['step']==1 and not rec['misses']
        state=json.loads(data['kt.atlas.v1.days'])['data']
        assert state==[dict(day=route['day'],crew=1,plays=1,clears=1,best=score)]
        areas=json.loads(data['kt.atlas.v1.beacons'])['data']
        assert sum(areas)==8 and all(areas[c*4+i]==2 for i,c in enumerate(route['path']))
        book=p.evaluate('AsobiNext.book()')
        assert book['n']==book['wins']==1 and book['best']=={}
        entry=book['history'][0]
        assert entry['mode']=='traveler-route' and entry['score']==score
        shot(p,out,'actual-day')
        click(p,'#review-cmd button:has-text("旅の一枚")')
        p.locator('#letter button.orange:enabled').wait_for()
        assert not p.locator('#letter input[type="checkbox"]').is_checked()
        p.locator('#letter input[type="checkbox"]').check()
        p.locator('#letter button.orange:enabled').wait_for()
        p.locator('#letter input[type="checkbox"]').uncheck()
        p.locator('#letter button.orange:enabled').wait_for()
        click(p,'#letter>button')
        click(p,'#result .back')
        p.reload()
        p.locator('#to-study').wait_for()
        activate(p,'daily')
        assert str(score) in p.locator('.route-facts').inner_text()
        quick(p,'#atlas-back')
        activate(p,'study')
        assert p.locator('.book-total b').all_text_contents()==['10 / 459','10','0','0']
        click(p,'#atlas-back')
        activate(p,'gallery')
        assert '4 / 16' in p.locator('.gallery-total span').inner_text()
        assert store(p)==data
        print('Verified saved daily score and independent log',score,flush=True)


def lesson(browser,root,out):
    prior={
      'kt.history':json.dumps(['kt-桜','kt-学校']),
      'kt.records':json.dumps({0:dict(clears=4,reached=10,perfect=2,fastest=42.3),
                                'missed':['kt-桜','kt-学校','kt-次回作']},ensure_ascii=False),
      'kt.gentle':'true','kt.quality':'1',
      'asobiroom-player-v1':json.dumps({'name':'端末内の旅人','xp':123,'loggedOut':False},ensure_ascii=False),
      'asobiroom-photo':'untouched'
    }
    with sample(browser,root,out,ready=False) as (p,_):
        original(p,root,prior)
        p.locator('#mode').select_option('2')
        assert p.locator('#names input').first.input_value()=='端末内の旅人'
        click(p,'#journal')
        assert p.locator('#missed .study-this').count()==2
        click(p,'#missed [data-word="kt-桜"] .study-this')
        wait_prompt(p)
        assert p.locator('#number').inner_text()=='練習'
        click(p,'#pause')
        assert p.locator('#study-help').is_visible()
        click(p,'#study-help button:nth-child(2)')
        click(p,'#resume')
        p.keyboard.type('sakura')
        p.keyboard.press('Enter')
        p.locator('#result.victory').wait_for()
        key='kt.atlas.v1.words.1'
        one=json.loads(store(p)[key])['data']['kt-桜']
        assert one['lessons']==1 and not one['solved'] and not one['step'] and one['best'] is None
        click(p,'#retry')
        wait_prompt(p)
        for c in 'さくら':
            p.locator('#keys button').filter(has_text=re.compile('^'+c+'$')).tap()
        click(p,'#go')
        p.locator('#result.victory').wait_for()
        shot(p,out,'live-lesson')
        saved=store(p)
        assert all(saved[k]==v for k,v in prior.items())
        assert set(saved)==set(prior)|{key}
        two=json.loads(saved[key])['data']['kt-桜']
        assert two['lessons']==2 and two['solved']==two['step']==1 and two['best']<16000
        assert all('端末' not in v for k,v in saved.items() if k.startswith('kt.'))
        p.reload()
        click(p,'#journal')
        assert p.locator('#missed .study-this').count()==2
        click(p,'#from-missed')
        p.locator('.word-row').first.wait_for()
        assert p.locator('.word-row').count()==2
        assert p.locator('.book-total b').all_text_contents()==['2 / 459','1','1','0']


def broken(browser,root,out):
    prior={'kt.history':'[null','kt.records':'{"v":99,"future":true}',
           **{'kt.atlas.v1.words.'+str(n):'bad' for n in range(1,5)},
           'kt.atlas.v1.beacons':'{"v":3,"data":[]}'}
    with sample(browser,root,out,ready=False) as (p,_):
        original(p,root,prior)
        activate(p,'study')
        assert p.locator('.atlas-notice').is_visible()
        click(p,'#atlas-back')
        p.locator('#mode').select_option('2')
        click(p,'#courses button')
        wait_prompt(p)
        p.locator('#ready').wait_for()
        click(p,'#ready')
        wait_prompt(p)
        p.locator('#result').wait_for()
        assert 'GAME OVER' in p.locator('#result h2').inner_text()
        assert 'タブ' in p.locator('#accolades').inner_text()
        assert all(store(p)[k]==v for k,v in prior.items())
        shot(p,out,'future-format')
        click(p,'#result .back')
        activate(p,'study')
        assert p.locator('.book-total b').all_text_contents()==['1 / 459','0','1','0']


def previews(browser,root,out):
    with sample(browser,root,out,w=390,h=844,ready=False) as (p,_):
        for scene in ['kana','names',0,1,2,3]:
            p.goto(root+mount+'?scene='+str(scene))
            wait_prompt(p)
            if scene=='kana':
                keys(p,'あいうえお')
                p.wait_for_function("document.querySelector('output').textContent===''")
                keys(p,'さくら')
                p.wait_for_function("document.getElementById('number').textContent.startsWith('3 /')")
            elif scene=='names':
                assert p.locator('output').inner_text()=='おだのぶなが'
                click(p,'#go')
                p.wait_for_function("document.getElementById('number').textContent.startsWith('4 /')")
                wait_prompt(p)
                assert p.locator('#kind').inner_text()=='地名'
                keys(p,'びわこ')
                p.wait_for_function("document.getElementById('number').textContent.startsWith('5 /')")
            else:
                assert p.locator('output').inner_text()
                if scene==3:
                    quick(p,'#go')
                    p.locator('#result.victory').wait_for()
                    assert '対象外' in p.locator('#trophies').inner_text()
                    assert p.locator('#review-cmd button').count()==0
                else:shot(p,out,'live-scene-'+str(scene))
            assert not store(p),store(p)


if __name__=='__main__':
    cases(dict(daily=daily,lesson=lesson,broken=broken,previews=previews))
