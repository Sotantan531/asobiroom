"""Real game inputs only. No mutation of scores, table state or internal timers."""
from check import (sys, Path, json, engine,candidate,client,GAME,wait,press,snap,ready,
                   OLD,NEW,SAVED,SETUP,SCREEN)
def keep(p,key=NEW):
    return p.evaluate('(k)=>JSON.parse(localStorage.getItem(k))',key)

def verifyOld(p,guard=True):
    value=keep(p,OLD)
    assert value['extra']==17 and value['sound'] is False
    assert value['best']>=37
    if guard:assert value==json.loads(SAVED)

def guide(p,limit=6):
    # Read the visible targets and operate both range controls. This follows
    # the same path as the keyboard, range and touch handlers in controls.js.
    p.evaluate("""limit=>{
      let previous='',n=0;
      const get=id=>document.getElementById(id);
      function follow(){
        if(!get('results').hidden||n>=limit)return;
        requestAnimationFrame(follow);
        if(get('play').hidden||!get('starter').hidden)return;
        const targets=['L','R'].map(s=>get('target'+s).textContent);
        if(targets.some(v=>!v.startsWith('目標')))return;
        const pair=targets.join();
        if(pair===previous)return;
        previous=pair;
        n++;
        for(const [i,s] of ['L','R'].entries()){
          const a=get('aim'+s);
          if(a.disabled)continue;
          a.value=targets[i].match(/-?[0-9]+/)[0];
          a.dispatchEvent(new Event('input',{bubbles:true}));
          get('drop'+s).click();
        }
      }
      follow();
    }""",limit)

def finished(p):
    p.wait_for_selector('#results',timeout=165000)
    print('score',p.inner_text('#results').replace('\n',' '))
    assert '照合できません' not in p.inner_text('#results')
    score=int(p.inner_text('#tally').replace(',',''))
    return score

def month(browser,assets):
    with client(browser,GAME,assets,(390,844),flat=True,init=SETUP) as p:
        ready(p);press(p,'paradeGate');press(p,'startNight');wait(p,'#play')
        guide(p)
        p.wait_for_function('Number(document.querySelector("#score").textContent)>0',timeout=24000)
        snap(p,'month-390');print('first',p.inner_text('#play').replace('\n',' '))
        press(p,'view');snap(p,'tilt-390');press(p,'view');snap(p,'top-390')
        press(p,'finish');wait(p,'#resume')
        snap(p,'stopped-390')
        assert not p.is_visible('#invite') and not p.is_visible('#monthly')
        assert keep(p)==None
        verifyOld(p)
        press(p,'resume');wait(p,'#play');guide(p)
        p.set_viewport_size({'width':844,'height':390});snap(p,'month-844')
        p.set_viewport_size({'width':390,'height':844})
        n=finished(p);snap(p,'closing-390')
        v=keep(p);print('verified score',n,json.dumps(v,ensure_ascii=False))
        assert n>=2100 and n==v['best']['score'] and v['stats']['runs']==1
        assert v['stats']['pairs']>=4 and v['stats']['gates']>=1
        assert all(k in v['earned'] for k in ['light','balloon'])
        assert p.is_visible('#invite') and p.is_visible('#monthly')
        assert not p.is_visible('#resume')
        p.click('#report summary')
        assert p.locator('#report tbody tr').count()==8
        assert '160点' in p.inner_text('#report') and p.inner_text('#hint')
        snap(p,'rows-390')
        p.click('#report summary')
        p.wait_for_function('AsobiNext.book().n===1')
        verifyOld(p)
        press(p,'visit');snap(p,'night-award')
        assert not p.is_disabled('#equip')
        press(p,'equip');assert keep(p)['coat']!='original'
        press(p,'backDoor');press(p,'retry');wait(p,'#play')
        p.wait_for_selector('#starter',state='hidden')
        press(p,'finish');press(p,'quit');wait(p,'#start:enabled')
        verifyOld(p)
        assert keep(p)['stats']['runs']==1
        press(p,'start');wait(p,'#play');assert p.inner_text('#left')=='300'
        assert p.inner_text('#score')=='0'
        assert p.is_visible('#refill')
        assert p.evaluate('AsobiNext.book().n===1')

def regular(browser,assets):
    with client(browser,GAME,assets,(1366,768),flat=True,init=SETUP,reduced=False) as p:
        ready(p);press(p,'start');wait(p,'#play')
        for k in ['Shift+w','Shift+e']:p.keyboard.press(k)
        assert p.input_value('#aimL')=='10' and p.input_value('#aimR')=='-10'
        p.keyboard.down('a');p.keyboard.down('d')
        p.wait_for_function('Number(document.querySelector("#left").textContent)<298',timeout=22000)
        p.wait_for_timeout(1800);p.keyboard.up('a');p.keyboard.up('d')
        snap(p,'regular-1366')
        p.wait_for_function('JSON.parse(localStorage.getItem("'+NEW+'"))?.stats?.left>=3',timeout=35000)
        print('played',keep(p))
        assert p.evaluate('AsobiRoom.pause()')
        unchanged=p.inner_text('#play');p.wait_for_timeout(550)
        assert unchanged==p.inner_text('#play')
        p.evaluate('AsobiRoom.resume()')
        press(p,'finish');wait(p,'#results')
        print(p.inner_text('#results'))
        score=int(p.inner_text('#tally'));assert score>0
        assert p.is_visible('#lookBack')
        stored=keep(p);assert {'bloom','ticket','signal'}<=set(stored['earned'])
        press(p,'visit');snap(p,'unlocked')
        press(p,'equip');assert keep(p)['coat']!='original'
        press(p,'visitPark');snap(p,'actual')
        assert '自分の' in p.inner_text('#previewStamp')
        press(p,'exhibit');assert '見本' in p.inner_text('#previewStamp')
        press(p,'toLeft');press(p,'still');press(p,'nextRide')
        press(p,'exitTour');press(p,'backDoor')
        press(p,'resume');wait(p,'#play')
        assert int(p.inner_text('#score'))>=score
        snap(p,'coated')
        press(p,'finish');press(p,'retry');wait(p,'#play')
        assert int(p.inner_text('#score'))==0
        assert p.evaluate('AsobiNext.book().n===1')
        press(p,'finish');press(p,'quit');wait(p,'#start:enabled')
        verifyOld(p,False)
        raw=keep(p);p.reload();ready(p);assert keep(p)==raw
        press(p,'parkGate');assert '星の刻印' not in p.inner_text('#wearing')
        press(p,'restore');assert keep(p)['coat']=='original'
        for i in range(4):
            p.locator('#chapters button').nth(i).click()
            for j in range(6):
                p.locator('#discs button').nth(j).click()
                assert p.locator('#discs button').nth(j).inner_text()==p.inner_text('#awardName')
                assert p.inner_text('#criteria') and p.inner_text('#attained')
            snap(p,'chapter'+str(i))
        print('unlocked',raw)
if __name__=='__main__':
    assets=candidate()
    with engine() as browser:
        if sys.argv[4] in ('month','campaign'):month(browser,assets)
        if sys.argv[4] in ('regular','campaign'):regular(browser,assets)
