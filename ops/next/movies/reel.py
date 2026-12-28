"""Capture actual recorded plays using the in-game replay scrubbers."""
import ast
from offline import NEXT

WIDTH,HEIGHT=736,414


def frames(p,n=2):
    p.evaluate("""n=>new Promise(resolve=>{
      function tick(){if(--n<=0)resolve();else requestAnimationFrame(tick)}
      requestAnimationFrame(tick)
    })""",n)


def scrub(p,element,value):
    return p.evaluate("""([id,value])=>{
      const seek=document.getElementById(id);
      if(!seek||seek.disabled||seek.max<1)throw new Error('Missing replay control: '+id);
      seek.value=String(value);
      seek.dispatchEvent(new Event('input',{bubbles:true}));
      return Number(seek.value)
    }""",[element,round(value)])


def select(p,element,value):
    p.evaluate("""([id,value])=>{
      const el=document.getElementById(id);
      el.value=value;
      if(el.value!==value)throw Error('Missing camera '+value);
      el.dispatchEvent(new Event('change',{bubbles:true}));
    }""",[element,value])


def clip_box(s,id,w=WIDTH,h=HEIGHT):
    rect=s.p.locator('#'+id).bounding_box()
    assert rect and rect['width']>=w-.25 and rect['height']>=h-.25,rect
    x=round(rect['x']+(rect['width']-w)/2)
    y=round(rect['y']+(rect['height']-h)/2)
    assert min(x,y)>=0 and x+w<=s.p.viewport_size['width'] and y+h<=s.p.viewport_size['height']
    s.clip=(x,y,w,h)
    s.note('実際のリプレイ範囲',element=id,crop=s.clip)


def fill_surface(s,id,top=60):
    # Ask the existing resize observer for a 16:9 viewport. Only the
    # playback controls are hidden. No camera or physics substitute.
    s.css(f"""#{id}{{position:fixed!important;top:{top}px!important;left:16px!important;
    right:auto!important;bottom:auto!important;width:{WIDTH}px!important;height:{HEIGHT}px!important;
    min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;
    margin:0!important;padding:0!important;border:0!important;border-radius:0!important;
    z-index:150000!important;overflow:hidden!important;}}
    #{id}>:not(canvas){{visibility:hidden!important}}""")
    s.p.evaluate("dispatchEvent(new Event('resize'))")
    frames(s.p,4)
    clip_box(s,id)


def scan(s,id,first,last,n,*,immediate=False,camera=None):
    p=s.p
    end=int(p.get_attribute('#'+id,'max'))
    assert 0<=first<last<=end,(id,first,last,end)
    s.note('リプレイ範囲',control=id,first=first,last=last,maximum=end,frames=n)
    for i in range(n):
        pos=round(first+(last-first)*i/(n-1))
        if camera:camera(i,pos)
        scrub(p,id,pos)
        if not immediate:frames(p)
        s.frame()


def literal(file,key):
    source=ast.parse((NEXT/file).read_text(encoding='utf8'))
    for item in source.body:
        if isinstance(item,ast.Assign) and key in [getattr(t,'id',None) for t in item.targets]:
            return ast.literal_eval(item.value)
    raise KeyError(key)


def darts(s):
    p=s.setup(1088,816)
    s.goto()
    p.wait_for_function("!document.documentElement.hasAttribute('data-asobi-boot') && !!document.getElementById('led-DB')")
    if not p.locator('#flightMode').is_visible():
        p.click('#clubButton')
    p.select_option('#flightMode','club-clock')
    p.click('#flightPlay')
    p.wait_for_function("!paused() && typeof DartClub !== 'undefined' && DartClub.active()")
    # Same public play path as the game. First twenty clock shots must land
    # in the target numbers. The final throw uses the ordinary flight model.
    assert p.evaluate("""()=>{
      for(let n=1;n<=20;n++){
        play(...polar(130,rad*nums.indexOf(n)));
        if(busy)finishPause();
      }
      return scores[0];
    }""")==20
    p.evaluate(literal('darts/check.py','AIM'),[25,2])
    p.wait_for_function("!flight && impacts.length===21")
    result=p.evaluate("({region:impacts.at(-1).h.key,shot:impacts.at(-1).shot,points:scores[0]})")
    assert result['region']=='DB' and result['points']==21,result
    s.note('時計回りの最後にブルへ投擲',**result)
    p.get_by_role('button',name='3Dリプレイ').click()
    p.wait_for_selector('#flightFilm[data-engine=webgl]')
    p.wait_for_function("!document.getElementById('flightToggle').disabled")
    scrub(p,'flightScrub',0)
    s.css("""#flightFilm{position:fixed!important;z-index:200000!important;top:54px!important;
      left:84px!important;width:880px!important;height:660px!important;
      max-width:none!important;max-height:none!important;pointer-events:none!important}""")
    frames(p)
    clip_box(s,'flightFilm',880,495)
    scan(s,'flightScrub',0,1000,98,immediate=True)


def bowling(s):
    p=s.setup(1136,689,seed=73)
    hundred=s.label.endswith('-hundred')
    position,speed=(-4,9.6) if hundred else (-5,7.4)
    s.goto()
    p.wait_for_selector('#newGame:enabled')
    p.select_option('#modeSetting','hundred' if hundred else 'solo')
    p.wait_for_function("!document.documentElement.hasAttribute('data-asobi-boot')")
    p.click('#newGame')
    p.wait_for_selector('main[data-screen=ready]')
    assert p.inner_text('#pinsCount')==('100' if hundred else '10')
    if not hundred:p.select_option('#ballWeight','15')
    p.evaluate("""([position,manualSpeed])=>{
      for (const [id,v] of Object.entries({position,manualAim:0,manualSpeed,manualSpin:0})){
        const knob=document.getElementById(id);knob.value=v;knob.dispatchEvent(new Event('input'));
      }
    }""",[position,speed])
    p.click('#rollButton')
    p.wait_for_selector('main[data-screen=rolling]')
    p.wait_for_function("document.querySelector('main').dataset.screen!=='rolling'",timeout=180000)
    if p.locator('#skipWait').is_visible():p.click('#skipWait')
    if hundred:
        p.wait_for_selector('#resultReplay')
        pins=int(p.inner_text('.result-number').split()[0])
        assert 80<=pins<=100,pins
        s.note('100ピン・ラッシュ',pins=pins,position=position,angle=0,speed=speed,spin=0)
        p.click('#resultReplay')
    else:
        p.wait_for_selector('main[data-screen=ready]')
        result=p.inner_text('#status')
        assert 'ストライク' in result,result
        s.note('10ピン戦の初投',result=result,position=position,angle=0,speed=speed,spin=0,weight=15)
        p.click('#replay')
    scrub(p,'clubScrub',0)
    fill_surface(s,'viewport')
    end=int(p.get_attribute('#clubScrub','max'))
    scan(s,'clubScrub',0,min(114 if hundred else 90,end),106 if hundred else 89)


def hanger(s):
    p=s.setup(992,621,seed=21)
    course=12
    s.goto()
    p.wait_for_function("!document.documentElement.hasAttribute('data-asobi-boot') && !!document.querySelector('#washOpen')?.onclick")
    if not p.locator('#wash-travel').is_visible():p.click('#washOpen')
    p.click('[data-class="%d"]'%(course%3))
    p.click('[data-venue="%d"]'%(course//3))
    p.wait_for_selector('#washInfo')
    if not p.is_visible('#finePanel'):p.click('#fineMode')
    shot=p.evaluate("""async course=>{
      const {examples}=await import('/dev/refresh/next/hanger-toss/catalog.js');
      const [a,v]=examples[course];
      for(const [id,value] of [['angle',a],['force',v]]){
        const input=document.getElementById(id);
        input.value=value;
        input.dispatchEvent(new Event('input',{bubbles:true}));
      }
      document.getElementById('cast').click();
      return [a,v]
    }""",course)
    p.wait_for_selector('#washReplay')
    result=p.inner_text('#washResult')[:120]
    assert '成功' in result,result
    s.note('第%d会場の実投'%(course+1),shot=shot,result=result)
    p.click('#washReplay')
    scrub(p,'washSeek',0)
    s.hide('#cinema')
    fill_surface(s,'scene')
    select(p,'washLens','follow')
    scan(s,'washSeek',0,1000,104)


def billiards(s):
    p=s.setup(1220,756)
    s.goto()
    p.wait_for_function("!document.documentElement.hasAttribute('data-asobi-boot') && !!document.querySelector('#startButton')?.onclick")
    if not p.locator('#studioChapter').is_visible():p.click('#studioOpen')
    p.select_option('#studioChapter','9')
    p.click('[data-lesson="94"]')
    p.wait_for_selector('#studioBegin:enabled')
    p.wait_for_selector('#studioDial:enabled')
    shot=p.evaluate("""async()=>{
      const el=id=>document.getElementById(id);
      const {exampleLayout}=await import('/dev/refresh/next/billiards/atlas.js');
      const shot=exampleLayout(94).sample;
      el('studioDial').click();
      for(const [key,value] of Object.entries(shot)){
        const input=el('dial'+key);
        input.value=value;
        input.dispatchEvent(new Event('input',{bubbles:true}));
      }
      el('dialFire').click();
      return shot
    }""")
    p.wait_for_selector('#shotMap')
    assert p.inner_text('.studioScore')=='★★★'
    s.note('No.94',shot=shot,stars=3)
    p.click('#shotReplay')
    p.wait_for_selector('#filmScrub')
    scrub(p,'filmScrub',0)
    fill_surface(s,'worldWrap')
    scan(s,'filmScrub',0,1000,96)


def homerun(s):
    p=s.setup(960,620,touch=True,seed=1943)
    s.goto()
    p.wait_for_selector('#start:enabled')
    p.wait_for_selector('#nightOpen:enabled')
    p.evaluate((NEXT/'homerun-impact/strokes.js').read_text(encoding='utf8'))
    p.evaluate("window.checkStrokes.on=true")
    p.tap('#strong')
    p.tap('#nightOpen')
    p.tap('#night-clutch')
    p.select_option('#nightPark','1')
    p.tap('#nightGo')
    p.wait_for_selector('#nightReplay-0',timeout=155000)
    s.note('サヨナラを狙う',heading=p.inner_text('#nightHeading'),shots=p.evaluate('checkStrokes.records'))
    assert '逆転サヨナラ' in p.inner_text('#nightHeading')
    p.tap('#nightReplay-0')
    p.tap('#nightHit')
    frames(p)
    contact=int(p.input_value('#nightSeek'))
    s.note('インパクト',cursor=contact)
    fill_surface(s,'stage')
    select(p,'nightLens','barrel')
    scan(s,'nightSeek',max(0,contact-113),contact+30,45)
    select(p,'nightLens','follow')
    scan(s,'nightSeek',contact+31,898,54)


def clip(s):
    drivers={'bowling':bowling,'darts':darts,'billiards':billiards,
        'hanger-toss':hanger,'homerun-impact':homerun}
    drivers[s.name](s)
