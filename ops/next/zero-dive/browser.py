"""Only candidate files, controlled clocks and local ephemeral contexts."""
from qa import run,matrix
from pathlib import Path
import sys,json,re

path='/dev/refresh/zero-dive/'
key='asobiroom:next:save:zero-dive-survey:v1'
stats='zero_dive_stats_v3'
used='zero_dive_used_ids_v2'
book='asobiroom:next:v1:zero-dive'
get=lambda p,k=key:p.evaluate('key=>JSON.parse(localStorage.getItem(key))',k)
stage=lambda p:p.locator('#researchVessel')
el=lambda p,selector:stage(p).locator(selector)
def press(p,id,touch=False):
    b=el(p,'#'+id)
    (b.tap if touch else b.click)()
def read(p,id):
    return el(p,'#'+id).inner_text()
def check(p,screen):
    el(p,'#console[data-page="'+screen+'"]').wait_for(state='visible')
    dims=stage(p).evaluate("""host=>{
        const root=host.shadowRoot,keys=['#side','#console','#panel','header','h1','button','p','#answer'];
        return [...root.querySelectorAll(keys.join(','))].filter(n=>n.offsetWidth&&
            n.scrollWidth>n.clientWidth+2).map(n=>[n.id,n.scrollWidth,n.clientWidth,n.innerText.slice(0,40)]);
    }""")
    assert not dims,(screen,dims)
def launch(t,route='',size=(390,844),**kw):
    p=t.launch(path+route,w=size[0],h=size[1],**kw)
    if route:stage(p).wait_for()
    else:p.locator('#startModal [data-survey]').wait_for()
    return p

def layouts(t):
    for w,h in matrix:
        phone=max(w,h)<=1024
        p=launch(t,'',(w,h))
        tag=f'{w}x{h}-'
        assert not any('/next/zero-dive/' in u for u in t.visits[t.visits.index(path):]) if (w,h)==matrix[0] else True
        t.snap(p,tag+'classic')
        b=p.locator('#startModal [data-survey]')
        (b.tap if phone else b.click)()
        check(p,'menu')
        t.snap(p,tag+'menu')
        press(p,'expedition',phone);check(p,'map')
        press(p,'take',phone);check(p,'photo')
        t.snap(p,tag+'camera')
        press(p,'focus0');press(p,'shutter',phone);check(p,'caught')
        assert 'ハンドウイルカ' in read(p,'panel')
        press(p,'returnScan');press(p,'back')
        check(p,'menu')
        press(p,'album');press(p,'species0');check(p,'inspect');press(p,'back');press(p,'back')
        press(p,'depart',phone);check(p,'play')
        t.snap(p,tag+'play')
        press(p,'plus',phone);press(p,'minus',phone)
        p.keyboard.press('ArrowRight')
        for _ in range(11):p.keyboard.press('ArrowRight')
        check(p,'play')
        assert read(p,'digits').endswith('0'*12)
        t.snap(p,tag+'twelve')
        press(p,'submit',phone);check(p,'judgment')
        t.snap(p,tag+'solution')
        assert '正しい桁' in read(p,'panel') or '正解！' in read(p,'panel')
        press(p,'advance');check(p,'play')
        assert len(get(p)['pause']['attempts'])==1
        press(p,'back');press(p,'back')
        assert not stage(p).is_visible()
        assert p.locator('#startModal').is_visible()
        p.context.close()
        print('PASS',tag,flush=True)

if __name__=='__main__':
    if 'matrix' in sys.argv:
        with run() as t:layouts(t)

def wait3(p):
    p.wait_for_function("""()=>document.querySelector('#researchVessel').shadowRoot.querySelector('#quality').textContent.includes('3D')""",timeout=58000)

def wait_frame(p):
    return p.evaluate("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")

def webgl(t):
    p=launch(t,'#survey',(1366,768),reduce=False)
    p.set_default_timeout(50000)
    wait3(p);check(p,'menu')
    t.snap(p,'1366-menu-gl')
    press(p,'vessels');check(p,'dock')
    for i in range(3):
        wait_frame(p)
        t.snap(p,'1366-dock'+str(i))
        press(p,'next')
    press(p,'back')
    press(p,'depart');press(p,'plus')
    press(p,'camera');check(p,'photo')
    wait_frame(p)
    t.snap(p,'1366-photo-gl')
    press(p,'focus1')
    press(p,'shutter')
    check(p,'caught')
    assert 'トビウオ' in read(p,'panel')
    t.snap(p,'1366-caught-gl')
    press(p,'returnScan');check(p,'play')
    assert '× 1' in read(p,'added')
    press(p,'back')
    press(p,'album');press(p,'species1')
    check(p,'inspect')
    el(p,'#stored').wait_for()
    b=el(p,'#water').bounding_box()
    start=b['x']+b['width']*.5
    y=b['y']+b['height']*.5
    p.mouse.move(start,y);p.mouse.down();p.mouse.move(start+53,y,steps=4);p.mouse.up()
    t.snap(p,'1366-inspect-gl')
    press(p,'quality');wait_frame(p)
    print('eco',read(p,'quality'))
    press(p,'quality');wait_frame(p)
    assert read(p,'quality')=='2D'
    press(p,'quality');wait3(p)
    press(p,'back');press(p,'back')
    p.set_viewport_size({'width':390,'height':844});wait_frame(p)
    t.snap(p,'390-menu-gl')
    press(p,'depart');check(p,'play')
    t.snap(p,'390-play-gl')
    press(p,'camera');check(p,'photo')
    t.snap(p,'390-snap-gl')
    p.set_viewport_size({'width':844,'height':390});wait_frame(p)
    check(p,'photo');t.snap(p,'844-snap-gl')
    stage(p).evaluate("""host=>host.shadowRoot.querySelectorAll('#water canvas')[1]
      .getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()""")
    p.wait_for_function("()=>document.querySelector('#researchVessel').shadowRoot.querySelector('#quality').textContent==='2D'")
    press(p,'focus0');press(p,'shutter');check(p,'caught')
    assert 'ハンドウイルカ' in read(p,'panel')
    print('PASS 3D on PC + viewport rotation, 3 vessels, photo + drag, fallback after GPU loss')
    p.context.close()

if __name__=='__main__' and 'webgl' in sys.argv:
    with run(webgl=True) as t:webgl(t)

def apply_answer(p,n):
    check(p,'play')
    start=int(read(p,'added').split('×')[-1])
    for i in range(abs(n-start)):p.keyboard.press('0' if n>start else 'Backspace')
    assert int(read(p,'added').split('×')[-1])==n
    press(p,'submit')
    check(p,'judgment')

def journey(t):
    bank=json.loads((t.output/'questions.json').read_text())
    legacy={'plays':14,'answered':32,'correct':30,'best':3,'perQuestion':{'1':{'tries':3,'right':2},'116':{'tries':8,'right':8}},'extra':['before']}
    p=launch(t,'#study-revisit',(375,667),init=f"""if(!localStorage.getItem('{stats}'))localStorage.setItem('{stats}', JSON.stringify({json.dumps(legacy)}));""")
    check(p,'play')
    assert read(p,'question')==bank['1']['q']
    apply_answer(p,bank['1']['z']);press(p,'advance');check(p,'finish')
    assert get(p,stats)==legacy and not get(p,book)
    p.reload();check(p,'empty')
    assert '今は復習する問題' in read(p,'panel')
    press(p,'units')
    for i,(qid,start,n) in enumerate([('441',3,1),('22',4,5),('574',5,8)]):
        check(p,'play')
        assert read(p,'question')==bank[qid]['q']
        assert read(p,'added').endswith(str(start))
        t.snap(p,'units-'+str(i))
        apply_answer(p,n)
        assert '正解！' in read(p,'panel')
        press(p,'advance')
    check(p,'finish')
    assert get(p,stats)==legacy and not get(p,book)
    assert el(p,'#guide').get_attribute('href').endswith('/guides/zero-dive/index.html#quick-practice')
    press(p,'menu');check(p,'menu');press(p,'daily')
    check(p,'play')
    paused=get(p)['pause']
    route=paused['ids']
    assert len(set(route))==10
    for i,qid in enumerate(route):
        check(p,'play')
        q=bank[str(qid)]
        assert read(p,'question')==q['q']
        if i==2:
            press(p,'back');press(p,'fresh');check(p,'confirm')
            press(p,'cancel');assert len(get(p)['pause']['attempts'])==2
            p.goto(t.origin+path+'#survey')
            p.reload();check(p,'menu')
            press(p,'depart');check(p,'play')
            assert read(p,'question')==q['q']
        apply_answer(p,q['z'])
        assert '正解！' in read(p,'panel')
        press(p,'advance')
    check(p,'finish');t.snap(p,'perfect')
    assert get(p,stats)==legacy
    assert get(p,book)['n']==1 and get(p,book)['wins']==1
    assert get(p)['dives']==1 and not get(p)['pause']
    press(p,'share')
    url=p.locator('[data-next-modal] input').input_value()
    assert url.startswith(t.origin+path+'#ch=')
    p.locator('[data-next-modal] .close').click()
    other=launch(t,url.split(path)[1],(1440,900))
    press(other,'join')
    for i,qid in enumerate(route):
        assert read(other,'question')==bank[str(qid)]['q']
        n=bank[str(qid)]['z']
        apply_answer(other,(n+1)%13 if i==1 else n);press(other,'advance')
    check(other,'finish');assert 'あと100点' in read(other,'panel')
    assert get(other,book)['n']==1 and get(other,book)['wins']==0
    other.context.close()
    print('PASS legacy review, exact 3 guide starts, pause, return, 10/10, shared route replay, real 9/10')
    press(p,'menu');press(p,'expedition')
    for z in range(11):
        press(p,'area'+str(z));check(p,'map')
        press(p,'take');check(p,'photo')
        wait_frame(p)
        if z in (2,5,7,9,10):t.snap(p,'photo-'+str(z))
        for i in [0,1]:
            press(p,'focus'+str(i))
            press(p,'shutter')
            check(p,'caught')
            assert '中心ぴったり' in read(p,'panel')
            el(p,'#message').get_by_text('図鑑にこの写真を残しました。',exact=False).or_(el(p,'#message:has-text("図鑑にこの写真")')).first.wait_for()
            if z==6 and i==0:
                with p.expect_download() as dl:press(p,'saveFrame')
                dest=t.output/'jelly.png'
                dl.value.save_as(dest)
                assert dest.read_bytes()[:8]==bytes.fromhex('89504e470d0a1a0a')
            if i==0:
                press(p,'shootAgain');wait_frame(p)
            else:press(p,'returnScan')
    assert len(get(p)['shots'])==22
    press(p,'back');press(p,'vessels')
    press(p,'prev');press(p,'adopt');el(p,'#adopt:disabled').wait_for()
    assert get(p)['ship']==2
    press(p,'menu');press(p,'album')
    check(p,'index');t.snap(p,'index-full')
    press(p,'species12');check(p,'inspect')
    el(p,'#stored').wait_for()
    t.snap(p,'inspect-jelly')
    p.reload();press(p,'album');press(p,'species12')
    el(p,'#stored').wait_for()
    assert get(p)['ship']==2 and len(get(p)['shots'])==22
    assert get(p,stats)==legacy and get(p,book)['n']==1
    p.context.close()
    print('PASS 22 new species, isolated photo store and reload, JPEG/PNG action, ship switching, no XP on photos')

def regress(t):
    before='{"v":3,"extra":"legacy","plays":5,"answered":10,"correct":8,"best":8,"perQuestion":{"1":{"tries":2,"right":1,"custom":3}}}'
    p=launch(t,'',(390,844),init=f"localStorage.setItem('{stats}', '{before}');")
    assert p.locator('#ship').evaluate('n=>n.complete&&n.naturalWidth>0')
    p.locator('#startBtn').tap()
    if p.locator('#skipLaunch').is_visible():p.locator('#skipLaunch').click()
    for i in range(10):
        p.locator('#goBtn').wait_for()
        p.wait_for_function("()=>document.querySelector('.frame').inert===false && document.querySelector('#questionNo').textContent==='"+str(i+1)+"'")
        p.locator('#plusBtn').click()
        p.locator('#goBtn').click()
        p.locator('#answerNext').wait_for()
        assert p.locator('#digitHint').inner_text()
        if i==0:t.snap(p,'classic-feedback')
        p.locator('#answerNext').click()
    p.locator('#resultModal').wait_for()
    t.snap(p,'classic-result')
    d=get(p,stats)
    assert d['plays']==6 and d['finished']==1 and d['answered']==20 and d['extra']=='legacy' and d['best']>=8
    assert d['perQuestion']['1']['custom']==3
    p.locator('#resultModal [data-survey]').click();check(p,'menu')
    press(p,'back');p.locator('#restartBtn').click()
    assert get(p,stats)['plays']==7
    p.context.close()
    print('PASS standard 10 questions + retry, prior stats and extension keys intact')
    problem=f"""localStorage.setItem('{stats}', '{{');localStorage.setItem('{used}', '{{');localStorage.setItem('{key}', '{{');"""
    p=launch(t,'#survey',(568,320),init=problem)
    check(p,'menu')
    assert el(p,'#warn').is_visible()
    press(p,'depart');apply_answer(p,3)
    for field in (key,stats,used):assert p.evaluate('s=>localStorage.getItem(s)',field)=='{'
    p.context.close()
    p=launch(t,'#survey',(320,568),init="""const write=Storage.prototype.setItem;
       Storage.prototype.setItem=function(k,v){if(k.includes('zero-dive-survey'))throw new DOMException('full','QuotaExceededError');return write.call(this,k,v);}""")
    press(p,'depart');check(p,'play')
    assert el(p,'#warn').is_visible()
    apply_answer(p,4)
    assert not get(p)
    p.context.close()
    print('PASS corrupt records protected, simulated quota loss and visible notice')

if __name__=='__main__':
    if 'trip' in sys.argv:
        with run() as t:journey(t)
    if 'legacy' in sys.argv:
        with run() as t:regress(t)
