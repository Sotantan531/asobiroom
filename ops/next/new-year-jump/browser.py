"""Chromium integration checks for the isolated DEV build. No production traffic."""
from qa import run, matrix
from playwright.sync_api import expect
import json,re,sys,time

path='/dev/refresh/new-year-jump/'
save='asobiroom:next:save:jumper-lanterns:v1'
book='asobiroom:next:v1:new-year-jump'
classic='new-year-jump-v1'
mode=sys.argv[4]
def btn(p,label):
    return p.get_by_role('button',name=label,exact=True)
def click(p,label):
    btn(p,label).click()
def view(p,k):
    expect(p.locator('#fete')).to_have_attribute('data-view',k,timeout=18000)
def stored(p,key=save):
    return p.evaluate('key=>JSON.parse(localStorage.getItem(key))',key)
def boot(t,w,h,route='#festival',**opt):
    p=t.launch(path+route,w=w,h=h,**opt)
    p.on('console',lambda m:print(m.text[:120]) if m.type=='warning' and 'Festival' in m.text else None)
    if route=='#festival':view(p,'entry')
    else:expect(p.locator('#seasonOpen')).to_be_enabled()
    return p
def check(t,p,name):
    errors=p.evaluate("""()=>[...document.querySelectorAll('#fete,#fete .ft-panel,#fete button,#seasonOpen,.ft-count,.ft-scrub,.ft-row')].filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(n=>[n.className,n.scrollWidth,n.clientWidth])""")
    assert not errors,(name,errors)
    t.snap(p,name)
def layouts(t,sizes,gl):
    for w,h in sizes:
        p=boot(t,w,h,'',reduce=not gl)
        tag=str(w)+'x'+str(h)+('-gl' if gl else '')
        check(t,p,tag+'-usual')
        p.locator('#seasonOpen').click()
        view(p,'entry')
        p.wait_for_timeout(350)
        check(t,p,tag+'-entry')
        p.locator('[data-action=tour]').click()
        view(p,'tour')
        p.locator('.ft-months button').nth(3).click()
        check(t,p,tag+'-tour')
        click(p,'夜祭へ')
        p.locator('.ft-choice').nth(2).click()
        click(p,'4人')
        check(t,p,tag+'-four')
        click(p,'一斉にスタート')
        view(p,'play')
        check(t,p,tag+'-play')
        if max(w,h)<=1024:
            p.locator('.ft-pad').nth(0).tap()
        for k in 'askl':p.keyboard.press(k)
        assert p.locator('.ft-pad.tapped').count()==4
        check(t,p,tag+'-tap')
        click(p,'戻る')
        click(p,'夜祭へ')
        click(p,'通常版へ')
        expect(p.locator('#start')).to_be_visible()
        print(tag,'classic + entry + tour + party + keyboard/tap PASS')
        p.context.close()

def jump(p,delay=0,count=1,initiate=True):
    # Real elapsed time, use the displayed count before it goes dark.
    p.wait_for_function("()=>document.querySelector('.ft-pad:enabled')&&/^[0-9]+[.][0-9]{3}$/.test(document.querySelector('.ft-count output').textContent)")
    return p.evaluate("""({delay,count})=>{
        const remaining=Number(document.querySelector('.ft-count output').textContent)*1000;
        const pad=[...document.querySelectorAll('.ft-pad')];
        for(let i=0;i<count;i++)setTimeout(()=>pad[i].dispatchEvent(new PointerEvent('pointerdown',{button:0,bubbles:true})),remaining-300+delay+i*25);
        return remaining;
    }""",{'delay':delay,'count':count})
def modal(p,name):
    return p.locator('[data-next-modal]').get_by_role('button',name=name,exact=True)
def begin(p,index):
    p.locator('#fete .ft-choice').nth(index).click()
def flow(t):
    prev={'rulesVersion':2,'best':3,'plays':18,'titles':['ラッキーセブン'],'stages':[1,2]}
    p=boot(t,390,844,init="localStorage.setItem('new-year-jump-v1',JSON.stringify("+json.dumps(prev)+"))")
    p.locator('[data-action=tour]').tap()
    for n in range(12):
        p.locator('.ft-months button').nth(n).tap()
        check(t,p,'tour-'+str(n+1))
    p.locator('.ft-months button').nth(6).tap()
    p.locator('.ft-primary').tap()
    view(p,'play')
    print('first jump',jump(p,-70))
    view(p,'score')
    check(t,p,'solo')
    assert stored(p)['runs']==1 and stored(p)['months'][6]
    assert stored(p,book)['n']==1
    click(p,'もう一度')
    print('retry',jump(p))
    view(p,'score')
    click(p,'前のベストと')
    view(p,'replay')
    click(p,'0秒へ')
    check(t,p,'combined')
    click(p,'横から')
    check(t,p,'combined-side')
    click(p,'戻る')
    click(p,'挑戦状')
    p.locator('[data-next-modal] input').first.wait_for()
    challenge=p.locator('[data-next-modal] input').first.input_value()
    p2=t.launch(challenge.removeprefix(t.origin),w=320,h=568)
    view(p2,'invite')
    click(p2,'同じ条件で跳ぶ')
    p2.keyboard.press('Space')
    view(p2,'score')
    check(t,p2,'accept')
    assert not stored(p2) and not stored(p2,book)
    p2.context.close()
    p.reload()
    view(p,'entry')
    p.locator('.foot button').nth(1).click()
    view(p,'book')
    check(t,p,'book')
    click(p,'夜祭へ')
    begin(p,2)
    click(p,'4人')
    click(p,'一斉にスタート')
    print('4P',jump(p,-40,4))
    view(p,'score')
    check(t,p,'all')
    assert stored(p)['runs']==3 and stored(p)['items'].get('2')
    click(p,'スロー再生')
    click(p,'0秒へ')
    check(t,p,'movie')
    if btn(p,'動画').count():
        click(p,'動画')
        p.wait_for_timeout(6850)
        t.snap(p,'movie-file')
        assert p.locator('[data-next-modal] video').count()
    assert stored(p,classic)==prev
    assert stored(p,book)['n']==3
    print('solo, retry, compare, challenge, simultaneous 4P, records, reload PASS')
def practice(t):
    p=boot(t,1366,768,'#study-apex')
    view(p,'learn')
    click(p,'時計を見ながら跳ぶ')
    view(p,'play')
    p.evaluate("window.AsobiRoom.pause()")
    out=p.locator('.ft-count output')
    txt=out.text_content()
    p.wait_for_timeout(510)
    assert txt==out.text_content()
    p.evaluate("window.AsobiRoom.resume()")
    print('guided jump',jump(p))
    check(t,p,'training')
    view(p,'score')
    check(t,p,'learned')
    assert not stored(p,save) and not stored(p,classic) and not stored(p,book)
    click(p,'夜祭へ')
    click(p,'通常版へ')
    click(p,'年越しスタート')
    p.locator('#jump:enabled').wait_for()
    p.keyboard.press('Space')
    expect(p.locator('#retry')).to_be_visible()
    t.snap(p,'usual-end')
    p.locator('#watch').click()
    expect(p.locator('#review')).to_be_visible()
    p.locator('#goZero').click()
    t.snap(p,'usual-review')
    assert stored(p,classic)['plays']==1 and not stored(p,book)
    print('guided training, pause and classic PASS')
def league(t):
    p=boot(t,375,667)
    begin(p,0)
    click(p,'第1跳を始める')
    for n in range(3):
        view(p,'play')
        print('series',n,jump(p))
        view(p,'score')
        check(t,p,'series-'+str(n))
        if n==0:
            p.reload()
            view(p,'entry')
            begin(p,0)
            click(p,'第2跳を始める')
        if n==1:click(p,'第3跳へ')
    data=stored(p)
    assert data['best'] and not data['series'] and data['runs']==3 and stored(p,book)['n']==1
    click(p,'順位・任意登録')
    modal(p,'この得点で参加する').click()
    expect(p.locator('[data-next-modal] .score')).to_contain_text('1 位')
    t.snap(p,'league')
    modal(p,'この月の参加を取り消す').click()
    modal(p,'取り消しを確定').click()
    expect(p.locator('[data-next-modal] .log')).to_contain_text('取り消しました')
    print('real three-stage record',data['best'],'restore registration withdraw PASS')
def online(t):
    a,b,c=[boot(t,*size) for size in [(1366,768),(390,844),(375,667)]]
    for p in (a,b,c):begin(p,3)
    modal(a,'新しい部屋を作る（最大4人）').click()
    modal(a,'準備完了').wait_for()
    code=re.search(r'部屋番号\s+(\d{6})',a.locator('[data-next-modal] dialog').inner_text()).group(1)
    for p in (b,c):
        p.locator('[data-next-modal] input').first.fill(code)
        modal(p,'番号で参加').click()
        modal(p,'準備完了').wait_for()
    for p in (a,b,c):modal(p,'準備完了').click()
    modal(a,'対戦開始').click()
    for p in (a,b,c):view(p,'play')
    t.snap(b,'bell-wait')
    c.reload()
    view(c,'entry')
    begin(c,3)
    modal(c,'この部屋に復帰').click()
    view(c,'play')
    for p,i in [(a,0),(b,130),(c,-110)]:print('target',jump(p,i))
    t.snap(c,'bell-return')
    for p in (a,b,c):
        modal(p,'退出・終了').wait_for(timeout=20000)
        view(p,'score')
    t.snap(b,'bell-results')
    rows=[stored(p)['recent']['taps'] for p in [a,b,c]]
    assert rows[0]==rows[1]==rows[2] and all(-600<t<0 for t in rows[0]),rows
    print('three seat synchrony',rows[0])
    host=next(p for p in (a,b,c) if modal(p,'同じメンバーで再戦').count())
    modal(host,'同じメンバーで再戦').click()
    for p in (a,b,c):modal(p,'準備完了').wait_for()
    modal(host,'退出・終了').click()
    modal(host,'部屋を解散').click()
    for p in (a,b,c):
        expect(p.locator('[data-next-modal] .log')).to_contain_text('解散しました')
        p.locator('[data-next-modal] .close').click()
        view(p,'entry')
    print('reconnect, same record, rematch + dissolve PASS')

def watch(t):
    p=boot(t,320,568)
    p.evaluate("""() => {const base=performance.now();Date.now=()=>Math.round(Date.UTC(2026,11,31,14,59,51)+performance.now()-base)}""")
    begin(p,1)
    view(p,'real')
    check(t,p,'real-clock')
    p.locator('[data-boundary=year]').click()
    view(p,'play')
    print('new year',jump(p))
    assert p.evaluate("AsobiRoom.isLive()&&!AsobiRoom.pause()")
    view(p,'score')
    check(t,p,'2027')
    assert stored(p)['items'].get('3')
    assert '2027-01-01 00:00:00 JST' in p.locator('#fete').inner_text()
    print('Simulated JST clock crossing New Year and real input PASS')
    p.context.close()
    future='{"rulesVersion":17,"future":"retain"}'
    for content in (future,'{invalid',None):
        p=boot(t,375,667,'')
        p.evaluate("""([a,b,src])=>{
          localStorage.setItem(b,'{"v":4,"future":"retain"}');
          if(src!==null)localStorage.setItem(a,src)
        }""",[classic,save,content])
        p.reload()
        click(p,'年越しスタート')
        p.locator('#jump:enabled').wait_for()
        if content is None:
            p.evaluate('key=>localStorage.setItem(key,"changed in another tab")',classic)
            content='changed in another tab'
        p.keyboard.press('Space')
        p.locator('#retry').wait_for()
        assert p.evaluate("k=>localStorage.getItem(k)",classic)==content
        expect(p.locator('#newTitle')).to_contain_text('保護')
        p.goto(t.origin+path+'#festival')
        p.reload()
        view(p,'entry')
        p.locator('[data-action=tour]').click()
        p.locator('.ft-primary').click()
        p.keyboard.press('Space')
        click(p,'戻る')
        assert stored(p)['v']==4
        p.context.close()
    print('Classic newer, invalid, concurrent and festival unknown version retained PASS')
def guide(t):
    import base64,gzip,subprocess
    name='/guides/new-year-jump/index.html'
    mime,raw=t.features[name]
    source="""import {featureOverlay} from './ops/next/gateway.mjs';
      import fs from 'node:fs';
      globalThis.revision='local';
      const path='/guides/new-year-jump/index.html',url='https://local.invalid'+path;
      const res=await featureOverlay(new Request(url),path,new Response(fs.readFileSync(0)));
      process.stdout.write(await res.text());"""
    html=subprocess.run(['node','--input-type=module','-e',source],check=True,input=gzip.decompress(base64.b64decode(raw)),capture_output=True).stdout
    url='/dev/platform/features'+name
    t.custom[url]=(html,mime)
    p=t.launch(url,w=390,h=844)
    p.locator('#quick-practice a').click()
    view(p,'learn')
    p.locator('a.ft-guide').click()
    p.wait_for_url('**/guides/new-year-jump/**')
    print('Guide return PASS')

with run(arena=mode in ['league','online'],webgl=mode=='gl') as t:
    if mode=='online':online(t)
    if mode=='watch':watch(t)
    if mode=='guide':guide(t)
    if mode=='flow':flow(t)
    if mode=='league':league(t)
    if mode=='practice':practice(t)
    if mode=='matrix':layouts(t,matrix,False)
    if mode=='gl':layouts(t,[(390,844),(1366,768),(844,390)],True)
    if mode=='first':layouts(t,[(390,844),(1366,768),(568,320),(320,568)],False)
