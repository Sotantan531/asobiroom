"""Use only the built DEV candidate and loopback workerd; no public requests."""
import json,re,sys,time
from qa import matrix,run
route='/dev/refresh/next/gymkhana/index.html'
book='asobiroom:gymkhana:harbour:v1'
legacy='asobi-gymkhana-best'
scores='asobiroom:next:v1:gymkhana'
suite=sys.argv[4]
gl='gl' in sys.argv
tag='gl' if gl else 'chart'

def tap(p,selector):
    area=p.locator(selector) if isinstance(selector,str) else selector
    area.tap() if p.evaluate('navigator.maxTouchPoints>0') else area.click()

def wait(p,selector,limit=45000):
    p.locator(selector).first.wait_for(timeout=limit)

def saved(p,key=book):
    return p.evaluate('k=>localStorage.getItem(k)',key)

def state(p):
    return json.loads(saved(p) or '{}')

def size(p,where):
    result=p.evaluate("""()=>{
      const body=document.documentElement;
      const all=[...document.querySelectorAll('#quay :is(button,h2,h3,small,select,summary,.garage-grid,.dossier),#yard button')].filter(n=>n.clientHeight);
      const cut=all.filter(n=>n.scrollWidth>n.clientWidth+2&&!n.closest('.marks')).map(n=>[n.id||n.tagName,n.innerText.slice(0,25),n.clientWidth,n.scrollWidth]);
      const overflow=body.scrollWidth>innerWidth+1;
      const stage=document.getElementById('stage');
      return {w:innerWidth,h:innerHeight,cut,overflow,area:[stage.clientWidth,stage.clientHeight]};
    }""")
    assert not result['overflow'] and not result['cut'],(where,result)
    assert min(result['area'])>190
    return result

def snap(t,p,name):
    p.wait_for_timeout(155)
    size(p,name)
    t.snap(p,tag+'-'+name)

def open_page(t,w=390,h=844,hash_='',init=None):
    p=t.launch(route+hash_,w=w,h=h,init=init)
    p.set_default_timeout(32000)
    wait(p,'#portDrive' if hash_ else '#portStart')
    p.wait_for_selector('html[data-asobi-room="gymkhana"]',state='attached')
    if gl:
        if hash_:assert p.evaluate("!!document.querySelector('#stage canvas:not([hidden])').getContext('webgl2')")
        else:wait(p,'#portEndless')
    else:assert not p.locator('#portEndless').count()
    return p

def drive(p):
    tap(p,'#portDrive')
    wait(p,'#telemetry:not([hidden])')
    p.wait_for_function("Number(document.querySelector('#elapsed').innerText)>.5")

def finished(p):
    wait(p,'#portFilm',72000)
    return p.locator('.port-result').inner_text()

def basic(t):
    p=open_page(t,init="localStorage.setItem('asobi-gymkhana-best','9345')")
    snap(t,p,'garage-390')
    assert '9345'==saved(p,legacy)
    tap(p,'#portStart')
    snap(t,p,'card-390')
    drive(p)
    tap(p,'#abort');wait(p,'#portResume')
    last=p.inner_text('#elapsed')
    p.wait_for_timeout(460)
    assert p.inner_text('#elapsed')==last
    tap(p,'#portResume')
    tap(p,'#cameraRoll')
    snap(t,p,'run-390')
    tap(p,'#cameraRoll');tap(p,'#cameraRoll')
    result=finished(p)
    print('first run',result)
    assert '9.539' in result and '★★★' in result
    assert state(p)['starts']==1 and state(p)['medals'][0]==3
    assert json.loads(saved(p,scores))['n']==1
    snap(t,p,'finish-390')
    tap(p,'#portFilm');wait(p,'#portPlayFilm')
    tap(p,'#portPlayFilm')
    p.wait_for_function("Number(document.querySelector('#portSeek').value)>8")
    tap(p,'#portPlayFilm');tap(p,'#portAngle')
    tap(p,p.locator('.marks button').first)
    t1=p.locator('.lens strong').text_content()
    snap(t,p,'compare-390')
    tap(p,p.locator('.marks button').last)
    assert t1!=p.locator('.lens strong').text_content()
    tap(p,'#portStill');wait(p,'[data-next-modal] canvas')
    p.keyboard.press('Escape')
    tap(p,'#portFilmBack')
    tap(p,'#portRetry')
    wait(p,'#telemetry:not([hidden])')
    tap(p,'#abort');tap(p,'#portReset')
    wait(p,'#telemetry:not([hidden])')
    assert state(p)['starts']==1
    tap(p,'#abort')
    tap(p,p.locator('#pit button').last)
    tap(p,'#portSettings')
    assert p.locator('.paints button:enabled').count()==2
    tap(p,p.locator('.paints button').nth(1))
    p.wait_for_function("!!document.querySelector('.paints button:nth-child(2)[aria-pressed=true]')")
    assert state(p)['color']==1
    tap(p,'#portBack')
    p.reload()
    wait(p,'#portHistory')
    tap(p,'#portHistory')
    tap(p,'.port-link')
    wait(p,'#portPlayFilm')
    snap(t,p,'loaded-390')
    assert '9345'==saved(p,legacy)
    assert state(p)['starts']==1
    p.context.close()
    print('Integrated career, pause, retry, film, paint and persistence PASS')

def practice(t):
    p=open_page(t,1366,768)
    tap(p,'#portSchool')
    tap(p,'#portCourse4')
    p.select_option('.dossier select','3')
    drive(p)
    snap(t,p,'school-1366')
    finished(p)
    assert not saved(p) and not saved(p,scores)
    tap(p,'#portExit')
    tap(p,'#portDesign')
    wait(p,'#portTest:enabled')
    snap(t,p,'editor-1366')
    tap(p,'#portPlus')
    frame=p.locator('#designCanvas').bounding_box()
    left=frame['x']+frame['width']*.5
    top=frame['y']+frame['height']*.1
    p.mouse.move(left,top);p.mouse.down()
    p.mouse.move(left+frame['width']*.08,top,steps=12);p.mouse.up()
    tap(p,'#portSavePlan')
    wait(p,'.blueprints button')
    key=state(p)['plans'][0]
    assert len(key)==10 and not saved(p,scores)
    tap(p,'#portTest')
    assert '6門' in p.locator('.port-kicker').inner_text()
    tap(p,'#portBack')
    p.reload();wait(p,'#portDesign');tap(p,'#portDesign')
    assert p.locator('.blueprints button').count()==2
    tap(p,'#portBack')
    tap(p,'#portRace');tap(p,'#portToday');drive(p)
    p.keyboard.down('ArrowRight');p.keyboard.down('Shift')
    p.wait_for_function("parseFloat(document.querySelector('#meter i').style.left)>85")
    p.keyboard.up('Shift');p.keyboard.up('ArrowRight')
    p.keyboard.press('c')
    p.keyboard.press('r')
    p.wait_for_function("document.querySelector('#elapsed').textContent==='0.000'")
    assert state(p)['starts']==0
    p.context.close()
    print('Unscored specific gate, design, drag, save and keyboard steering PASS')

def layout(t):
    for w,h in (matrix if not gl else [(390,844),(1366,768),(568,320),(320,568),(768,1024),(1024,768)]):
        p=open_page(t,w,h)
        geo=size(p,'garage')
        snap(t,p,'garage-'+str(w))
        tap(p,'#portTour')
        width=geo['w']
        tap(p,p.locator('.port-tabs button').last)
        assert p.locator('.district-list button').count()==6
        size(p,'tour')
        tap(p,'#portCourse24')
        size(p,'card')
        tap(p,'#portDrive')
        wait(p,'#turnBox')
        tap(p,'#cameraRoll')
        snap(t,p,'tower-'+str(w))
        tap(p,'#abort')
        size(p,'pit')
        tap(p,p.locator('#pit button').last)
        tap(p,'#portSettings')
        snap(t,p,'settings-'+str(w))
        tap(p,'#portBack')
        tap(p,'#portDesign')
        snap(t,p,'edit-'+str(w))
        print('matrix',w,h,geo['area'],width)
        p.context.close()
    print('Layouts PASS')

def interaction(t):
    p=open_page(t)
    tap(p,'#portTour');tap(p,'#portCourse2');drive(p)
    client=p.context.new_cdp_session(p)
    def contact(event,x=160):
        client.send('Input.dispatchTouchEvent',dict(type=event,touchPoints=[] if event=='touchEnd' else [dict(x=x,y=530,id=1)]))
    contact('touchStart');contact('touchMove',90)
    p.wait_for_function("parseFloat(document.querySelector('#meter i').style.left)<25")
    contact('touchMove',225)
    p.wait_for_function("parseFloat(document.querySelector('#meter i').style.left)>75")
    contact('touchEnd')
    p.wait_for_function("parseFloat(document.querySelector('#meter i').style.left)===50")
    p.set_viewport_size({'width':844,'height':390})
    snap(t,p,'rotated')
    p.evaluate('AsobiRoom.pause()')
    old=p.locator('#elapsed').text_content()
    p.wait_for_timeout(380)
    assert p.locator('#elapsed').text_content()==old
    p.evaluate('AsobiRoom.resume()')
    p.wait_for_function("last=>document.querySelector('#elapsed').textContent!==last",arg=old)
    for _ in range(3):
        tap(p,'#abort')
        wait(p,'#portResume',3000)
        assert p.locator('#pit button').count()==3
        tap(p,'#portResume')
        assert not p.locator('#pit button').count()
        p.wait_for_timeout(180)
    tap(p,'#abort');tap(p,p.locator('#pit button').last)
    assert not saved(p)
    client.send('HeapProfiler.collectGarbage')
    blocks=[]
    for j in range(10):
        tap(p,'#portStart');tap(p,'#portDrive');tap(p,'#abort');tap(p,p.locator('#pit button').last)
        if j in (0,5,9):
            client.send('HeapProfiler.collectGarbage')
            blocks.append((client.send('Runtime.getHeapUsage')['usedSize'],client.send('Memory.getDOMCounters')))
    print('repeated navigation',blocks)
    assert blocks[-1][1]['nodes']<blocks[0][1]['nodes']+120
    assert blocks[-1][1]['jsEventListeners']<blocks[0][1]['jsEventListeners']+12
    p.context.close()
    print('Touch steering, orientation, clock and repeated play PASS')

def modal(p):return p.locator('[data-next-modal] dialog[open]').last
def choose(p,label):tap(p,modal(p).get_by_role('button',name=label))

def photo(t):
    from PIL import Image
    import zxingcpp
    p=open_page(t)
    tap(p,'#portStart');drive(p);finished(p)
    tap(p,'#portPhoto')
    wait(p,'dialog[open] canvas')
    for name,sz in [('正方形',(1080,1080)),('縦長',(1080,1920)),('横長',(1200,630))]:
        choose(p,name)
        with p.expect_download() as out:choose(p,'画像を保存')
        path=t.output/('race-'+tag+'-'+str(sz[0])+'x'+str(sz[1])+'.png')
        out.value.save_as(path)
        with Image.open(path) as im:
            assert im.size==sz
            codes=zxingcpp.read_barcodes(im)
            assert codes and codes[0].text==t.origin+route
            assert len(im.convert('RGB').resize((144,96)).getcolors(20000))>250
        print(name,sz,path.stat().st_size,codes[0].text)
    snap(t,p,'share-390')
    p.context.grant_permissions(['clipboard-read','clipboard-write'])
    choose(p,'挑戦状のURLをコピー')
    p.wait_for_timeout(165)
    link=p.evaluate('navigator.clipboard.readText()')
    assert link.startswith(t.origin+route+'#ch=') and 'token' not in link
    p.context.close()
    second=open_page(t,hash_=link[link.index('#'):])
    assert '9.539' in second.locator('.dossier').inner_text()
    drive(second);finished(second)
    assert '目標達成' in second.locator('.dossier').inner_text()
    assert not saved(second) and not saved(second,scores)
    second.context.close()
    print('Three exports, decodable QR, challenge, no visitor records PASS')

def lost_context(t):
    p=open_page(t)
    tap(p,'#portStart');drive(p)
    assert p.evaluate("document.querySelectorAll('#stage canvas').length===1")
    p.evaluate("""()=>{
        window.testLost=document.querySelector('#stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context');
        window.testLost.loseContext()
    }""")
    p.wait_for_function("!!document.querySelector('#stage canvas[data-yard][hidden]')")
    p.wait_for_function("!!document.querySelector('#stage canvas:not([hidden])').getContext('2d')")
    p.evaluate("window.testLost.restoreContext()")
    assert '9.539' in finished(p)
    tap(p,'#portExit')
    wait(p,'#portEndless')
    tap(p,'#portStart');drive(p)
    assert p.evaluate("!!document.querySelector('#stage canvas:not([hidden])').getContext('webgl2')")
    snap(t,p,'restored')
    p.context.close()
    print('WebGL context loss during a turn, same course clock and hardware view recovery PASS')

def classic(t):
    p=open_page(t,1366,768,init="localStorage.setItem('asobi-gymkhana-best','340003')")
    tap(p,'#portEndless')
    wait(p,'#yard #pauseBtn')
    assert not p.evaluate('!!window.__gymTest')
    p.keyboard.down('a')
    p.wait_for_timeout(460);p.keyboard.up('a')
    tap(p,'#pauseBtn');wait(p,'#startBtn')
    snap(t,p,'classic-pause')
    tap(p,'#startBtn')
    p.wait_for_timeout(420)
    tap(p,'#retryBtn')
    snap(t,p,'classic-1366')
    p.set_viewport_size({'width':390,'height':844})
    snap(t,p,'classic-390')
    p.wait_for_function("localStorage.getItem('asobiroom:next:v1:gymkhana')!==null",timeout=116000)
    snap(t,p,'classic-result')
    assert json.loads(saved(p,scores))['history'][0]['mode']=='endless'
    assert not saved(p) and saved(p,legacy)=='340003'
    tap(p,'#yardBack')
    wait(p,'#portStart')
    p.context.close()
    print('Original endless mode, controls, clock expiry, existing best PASS')

def damaged(t):
    for bad in ['{','{"v":4,"starts":123}']:
        values="localStorage.setItem('asobiroom:gymkhana:harbour:v1',"+json.dumps(bad)+");localStorage.setItem('asobi-gymkhana-best','unknown');"
        p=open_page(t,init=values)
        tap(p,'#portStart');drive(p)
        assert '9.539' in finished(p)
        assert saved(p)==bad and saved(p,legacy)=='unknown'
        assert '更新できません' in p.locator('.dossier').inner_text()
        p.context.close()
    print('Invalid and future saves untouched PASS')

def leaderboard(t):
    p=open_page(t);requests=[]
    p.on('request',lambda r:requests.append(r.post_data_json) if r.url.endswith('/next/league') else None)
    tap(p,'#portRace');tap(p,'#portMonth');drive(p);finished(p)
    assert not requests
    tap(p,'#portLeague')
    choose(p,'この得点で参加する')
    modal(p).get_by_text('記録を更新しました。').wait_for()
    data=requests[-1]
    assert data['proof']['t'] and data['action']=='submit' and data['mode']=='wharf-cup'
    snap(t,p,'league')
    choose(p,'この月の参加を取り消す');choose(p,'取り消しを確定')
    modal(p).get_by_text('この得点で参加する').wait_for()
    assert requests[-1]['action']=='withdraw'
    p.context.close()
    print('Monthly time replay, explicit consent only and withdrawal PASS')

def online(t):
    def enter(w,h,code=''):
        p=open_page(t,w,h)
        tap(p,'#portRace');tap(p,'#portOnline')
        if not code:choose(p,re.compile('新しい部屋を作る'))
        else:
            modal(p).locator('input[type=text]').first.fill(code)
            choose(p,'番号で参加')
        modal(p).get_by_text('準備を確認').wait_for()
        return p
    h=enter(1366,768)
    code=re.search('部屋番号　([0-9]{6})',modal(h).text_content())[1]
    party=[h,enter(390,844,code),enter(320,568,code),enter(768,1024,code)]
    for p in party:choose(p,'準備完了')
    choose(h,'対戦開始')
    for p in party:
        wait(p,'#telemetry:not([hidden])')
        assert p.evaluate('AsobiRoom.isLive() && !AsobiRoom.pause()')
    h.wait_for_function("Number(document.querySelector('#elapsed').textContent)>2")
    guest=party[1]
    guest.reload();wait(guest,'#portRace')
    tap(guest,'#portRace');tap(guest,'#portOnline')
    choose(guest,'この部屋に復帰')
    wait(guest,'#telemetry:not([hidden])')
    snap(t,guest,'reconnected')
    times=[]
    for p in party:
        modal(p).get_by_text('対戦結果',exact=True).wait_for(timeout=52000)
        p.wait_for_function("k=>JSON.parse(localStorage.getItem(k)||'{}').starts===1",arg=book)
        assert len(state(p)['recent'])==1
        times.append(state(p)['recent'][0]['score'])
        assert modal(p).inner_text().count('1位')==4
    assert len(set(times))==1
    snap(t,h,'sprint-results')
    print('Four verified times',times)
    choose(h,'同じメンバーで再戦')
    for p in party:modal(p).get_by_text('準備を確認').wait_for()
    for p in party:p.context.close()
    print('Four independent seats, resumed controls, tie and rematch PASS')

cases={'basic':basic,'layout':layout,'school':practice,'input':interaction,'context':lost_context,'classic':classic,'saves':damaged,
       'league':leaderboard,'sprint':online,'photo':photo}
with run(arena=suite in ('league','sprint'),webgl=gl) as t:
    cases[suite](t)
