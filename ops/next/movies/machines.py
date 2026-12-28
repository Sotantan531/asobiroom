"""Clockwork, steel, demolition and the skyline. Record real in-game replays."""
from nights import area
from reel import literal, frames, scrub, scan, select


def input_value(p,key,value):
    p.locator('#'+key).evaluate("""(node,n)=>{
      node.value=String(n);
      if(node.value!==String(n))throw Error('Invalid setting '+n);
      node.dispatchEvent(new Event('input',{bubbles:true}));
      node.dispatchEvent(new Event('change',{bubbles:true}));
    }""",value)


def focus(s,selector):
    frames(s.p,4)
    area(s,selector)
    return s.clip


def press(p,id):
    p.click('#'+id+':enabled')


def launch(s,first,w=1264,h=652):
    p=s.setup(w,h,seed=103288)
    s.goto()
    p.wait_for_selector('#'+first+':enabled',timeout=70000)
    return p


def steel(s):
    p=launch(s,'smOpen')
    press(p,'smOpen')
    press(p,'smPlate11')
    press(p,'smStart')
    p.wait_for_selector('#smReady')
    vector=literal('steel-ball/features.py','VECTORS')[11]
    squeeze,release,bias,phase=vector
    select(p,'smPush',str(squeeze))
    select(p,'smBias',str(bias))
    input_value(p,'smSpread',release)
    input_value(p,'smPhase',phase)
    s.note('第12台',settings=vector,heading=p.inner_text('#smHeading'))
    press(p,'smRun')
    p.wait_for_selector('#smResult',timeout=115000)
    s.note('着地',result=p.inner_text('#smResult')[:160])
    assert '992' in p.inner_text('#smResult')
    press(p,'smReview')
    p.wait_for_selector('#smReplay')
    end=int(p.get_attribute('#smTime','max'))
    focus(s,'#smWindow')
    scan(s,'smTime',0,end,110)


def croon(s):
    p=launch(s,'crOpen')
    sign=0
    press(p,'crOpen')
    press(p,'crSign'+str(sign))
    press(p,'crGo')
    p.wait_for_selector('#crLive')
    # Match an actual impact from the current game physics to the visible
    # dials. Never set the outcome; play through the release and landing.
    token=p.evaluate("""async sign=>{
      const {clockFace,describe}=await import('/dev/refresh/next/croon/stars.js');
      const {solve}=await import('/dev/refresh/next/croon/mechanics.js');
      const [stage]=clockFace(sign).boards;
      if(describe(stage)!==document.getElementById('crTag').textContent)throw Error('Unexpected workshop');
      for(let cmd=0;cmd<648;cmd++){
        const shot=solve(stage,cmd);
        if(shot.won&&shot.contacts>0)return cmd;
      }
      throw Error('No legal contact found');
    }""",sign)
    input_value(p,'crPower',token%6+1)
    input_value(p,'crTilt',token//6%9-4)
    press(p,'crTooth'+str(token//54))
    s.note('星時計工房　銀玉を発射',command=token,board=p.inner_text('#crTag'))
    press(p,'crFire')
    p.wait_for_selector('#crResult',timeout=125000)
    assert '突破！' in p.inner_text('#crGrade')
    s.note('公転ピンに当てて突破',result=p.inner_text('#crResult')[:160])
    press(p,'crReview')
    p.wait_for_selector('#crReplay')
    focus(s,'#crWindow')
    end=int(p.get_attribute('#crPosition','max'))
    scan(s,'crPosition',max(0,end-5600),end,114)


def gravity(s):
    p=launch(s,'gcOpen',1152,650)
    for item in ['gcOpen','gcZone7','gcLevel2','gcLaunch']:press(p,item)
    p.wait_for_selector('#control')
    for move in range(9):
        p.wait_for_function("""!!document.querySelector(
          '#gcGradeSheet:not([hidden]) #gcReplay,#blocks button:enabled')""",timeout=160000)
        if p.is_visible('#gcReplay'):break
        button=p.locator('[data-charge=true]:enabled' if move==0 else '#blocks button:enabled').first
        s.note('沈下',index=button.get_attribute('data-i'),charge=button.get_attribute('data-charge'))
        button.click()
        press(p,'sink')
    assert p.is_visible('#gcReplay')
    s.note('判定',result=p.inner_text('#gcGradeSheet')[:168])
    press(p,'gcReplay')
    press(p,'gcJump')
    focus(s,'#scene')
    s.note('崩壊点',position=p.input_value('#gcSeek'),camera=p.input_value('#gcCamera'))
    scan(s,'gcSeek',0,1000,116)


def release(p):
    return p.evaluate("""()=>new Promise((ok,reject)=>{
      const button=document.getElementById('skDrop'),gauge=document.getElementById('skGauge');
      const start=performance.now();
      function watch(){
        if(performance.now()-start>63000)return reject(new Error('No release window'));
        if(!button.disabled&&gauge.dataset.grade==='perfect'){
          button.click();
          ok(performance.now()-start);
        }else requestAnimationFrame(watch);
      }
      requestAnimationFrame(watch);
    })""")


def skyline(s):
    p=launch(s,'skOpen',864,562)
    press(p,'skOpen')
    press(p,'skGo')
    p.wait_for_selector('#skDrop:enabled')
    for i in range(6):
        s.note('目盛りが中央に入ったところで投下',floor=i+1,wait=release(p))
        p.wait_for_function("""document.getElementById('skLive').hidden ||
            !document.getElementById('skDrop').disabled""",timeout=50000)
    p.wait_for_selector('#skReplay')
    assert '★★★' in p.inner_text('#skRank')
    s.note('６階の建設を完了',total=p.inner_text('#skTotal'))
    press(p,'skReplay')
    p.wait_for_selector('#skClip')
    s.hide('#skClip,#skBanner')
    focus(s,'#scene')
    end=int(p.get_attribute('#skPosition','max'))
    scan(s,'skPosition',max(0,end-4875),end,116)


def clip(s):
    {'gravity-crash':gravity,'steel-ball':steel,'croon':croon,'sky-stack':skyline}[s.name](s)
