"""Local only. Use the real collection catalogue. All saves are disposable browser contexts."""
from qa import run, matrix
from playwright.sync_api import expect
import json,re,sys,time

path='/dev/refresh/otoshidama-gacha/'
ledger='asobiroom.otoshidama.dev.v1'
save='asobiroom:next:save:new-year-fair:v1'
book='asobiroom:next:v1:otoshidama-gacha'
task=sys.argv[4]
def read(p,key=save):
    return p.evaluate('key=>JSON.parse(localStorage.getItem(key))',key)
def page(p,k):
    expect(p.locator('#fair')).to_have_attribute('data-page',k,timeout=17000)
def launch(t,w=390,h=844,part='',**kw):
    p=t.page(w=w,h=h,**kw)
    p.on('console',lambda msg:print('warn',msg.text[:218]) if msg.type=='warning' and ('市' in msg.text or '3D' in msg.text) else None)
    p.goto(t.origin+path+part,wait_until='domcontentloaded')
    if part=='#fair':page(p,'street')
    elif part=='#study-delivery':page(p,'route')
    else:expect(p.locator('#pass')).to_be_enabled(timeout=13000)
    return p
def seed(ids=range(1,9),qty=4):
    state={'pulls':len(ids)*qty,'money':1876,'futureField':'keep me',
           'found':{str(id):{'count':qty,'first':1644270000000+id,'legacy':True} for id in ids}}
    return "if(!localStorage.getItem('"+ledger+"'))localStorage.setItem('"+ledger+"',JSON.stringify("+json.dumps(state)+"))"
def click(p,text):
    p.locator('#fair').get_by_role('button',name=text,exact=True).click()
def stall(p,name):
    p.locator('#fair .fy-stall').filter(has_text=name).first.click()
def snap(t,p,name):
    problems=p.evaluate("""()=>[...document.querySelectorAll('#fair,#fair button,.fy-panel,.fy-packages,.fy-grid,.fy-main,.fy-row,#pass,#replayGift')].filter(n=>n.clientWidth>0&&n.scrollWidth>n.clientWidth+2).map(n=>[n.className,n.scrollWidth,n.clientWidth])""")
    t.snap(p,name)
    assert not problems,(name,problems)
def layouts(t,sizes,gl=False):
    for w,h in sizes:
        name=f'{w}x{h}'+('-gl' if gl else '')
        p=launch(t,w,h,reduce=not gl)
        snap(t,p,name+'-original')
        e=p.locator('#pass')
        if max(w,h)<=1024:e.tap()
        else:e.focus();p.keyboard.press('Enter')
        page(p,'street')
        p.wait_for_timeout(400)
        snap(t,p,name+'-street')
        assert p.locator('.fy-camera canvas').get_attribute('data-driver')==('gl' if gl else 'paper')
        stall(p,'三つの封');snap(t,p,name+'-bags')
        p.locator('.fy-envelope').nth(1).click()
        page(p,'gift')
        assert read(p,ledger)['pulls']==1
        snap(t,p,name+'-prize')
        click(p,'市に戻る')
        stall(p,'配達便');stall(p,'見習い稽古')
        page(p,'route');click(p,'ヒント')
        snap(t,p,name+'-route')
        click(p,'配達する')
        assert p.locator('.fy-running').inner_text().startswith('2 / 6')
        click(p,'‹ 戻る');click(p,'‹ 戻る');click(p,'‹ ガチャへ')
        expect(p.locator('#open')).to_be_enabled()
        p.context.close()
        print(name,'title, season, 3D release, puzzle, gesture & return PASS')
def run_tasks():
    gl=task=='gl'
    with run(webgl=gl,arena=task in ['delivery','postcards','league']) as t:
        if task in ['gl','matrix','quick']:
            layouts(t,[(390,844),(1366,768)] if gl or task=='quick' else matrix,gl)
        else:globals()[task](t)

def flow(t):
    p=launch(t,390,844,init=seed([2,16,32,61,74,80,97,99,100],10))
    before=read(p,ledger)
    p.locator('#pass').tap()
    page(p,'street')
    snap(t,p,'390-shelf')
    stall(p,'飾り棚');page(p,'cabinet')
    p.locator('.fy-slots button').nth(1).click()
    p.locator('.fy-prize').nth(3).click()
    click(p,'選んだ場所に飾る')
    p.wait_for_function('key=>JSON.parse(localStorage.getItem(key))?.shelf[1]===80',arg=save)
    click(p,'お気に入り')
    p.wait_for_function('key=>JSON.parse(localStorage.getItem(key))?.pinned.includes(80)',arg=save)
    click(p,'新しい順に並べる')
    p.wait_for_function('key=>JSON.parse(localStorage.getItem(key))?.shelf.every(Boolean)',arg=save)
    click(p,'店構えを替える')
    p.locator('.fy-paint button').nth(3).click();click(p,'解放する')
    p.wait_for_function('key=>JSON.parse(localStorage.getItem(key))?.color===3',arg=save)
    page(p,'paint')
    p.wait_for_timeout(150)
    snap(t,p,'390-moon')
    click(p,'左回転')
    with p.expect_download() as result:click(p,'写真を保存')
    data=result.value.path().read_bytes()
    assert data[:4]==b'\x89PNG' and 1200==int.from_bytes(data[16:20],'big')==int.from_bytes(data[20:24],'big') and len(data)>8000
    result.value.save_as(t.output/'postcard.png')
    click(p,'‹ 戻る');click(p,'‹ 戻る')
    page(p,'street')
    assert read(p,ledger)==before
    print('shelf, favorite, paint and 1200 square PASS')
    stall(p,'年賀状');click(p,'版を作る');click(p,'福札1枚で作る');page(p,'post')
    assert read(p)['plates']==[80] and read(p,ledger)==before
    p.reload()
    expect(p.locator('#pass')).to_be_enabled()
    assert read(p)['color']==3
    p.locator('#open').tap()
    p.locator('#replayGift').wait_for()
    after=read(p,ledger)
    assert after['pulls']==before['pulls']+1 and after['futureField']=='keep me'
    for i,v in before['found'].items():
        assert after['found'][i]['first']==v['first'] and after['found'][i]['legacy'] is True
    p.locator('#replayGift').tap();p.locator('#replayGift').wait_for()
    assert after==read(p,ledger)
    expect(p.locator('#award')).to_contain_text('再生中')
    snap(t,p,'390-replay')
    p.locator('#pass').tap();page(p,'street')
    p.set_viewport_size({'width':844,'height':390})
    stall(p,'福の手帳');click(p,'直近の開封を見る');page(p,'log')
    assert len(read(p)['picks'])==1
    click(p,'‹ 戻る');click(p,'‹ 戻る')
    for i in [2,2,0,1,0]:
        stall(p,'三つの封');page(p,'opening')
        p.locator('.fy-envelope').nth(i).click()
        page(p,'gift')
        click(p,'市に戻る')
    assert read(p,ledger)['pulls']==after['pulls']+5
    assert len(read(p)['picks'])==6
    p.set_viewport_size({'width':1366,'height':768})
    snap(t,p,'1366-shelf')
    print('original ledger, replay, picks, 5 releases, resize PASS')
    p.context.close()
def hints(p,n):
    for _ in range(n):
        click(p,'ヒント');click(p,'配達する')
def deliverySolo(t):
    p=launch(t,390,844,'#study-delivery')
    hints(p,6);page(p,'receipt')
    expect(p.locator('.fy-running')).to_contain_text('1000 pt')
    assert not read(p,book) and not read(p) and not read(p,ledger)
    snap(t,p,'practice')
    click(p,'挑戦状')
    link=p.locator('[data-next-modal] input').first.input_value()
    q=launch(t,320,568,link.removeprefix(t.origin+path))
    page(q,'route')
    hints(q,6);page(q,'receipt')
    assert '目標達成' in q.locator('.fy-running').inner_text()
    assert not read(q) and not read(q,book)
    q.context.close()
    p.locator('[data-next-modal] .close').click()
    click(p,'‹ 戻る');stall(p,'十二の街道')
    for i in range(12):
        if i==0:
            p.locator('.fy-stall').first.click()
            hints(p,2);click(p,'一手戻す');click(p,'‹ 戻る')
            expect(p.locator('.fy-panel')).to_contain_text('1軒済み')
            p.reload();page(p,'route')
            click(p,'‹ 戻る');p.locator('.fy-panel .fy-main-action').first.click()
            assert '2 / 6' in p.locator('.fy-running').inner_text()
            hints(p,5)
        else:
            click(p,'次の街道');page(p,'route');hints(p,6)
        page(p,'receipt')
        p.wait_for_function('([key,i])=>JSON.parse(localStorage.getItem(key)).best[i]===1000',arg=[save,i])
        assert not read(p)['pending']
    snap(t,p,'towns-won')
    assert read(p)['total']==12
    click(p,'‹ 戻る');stall(p,'今日の便');hints(p,6)
    page(p,'receipt')
    click(p,'‹ 戻る');stall(p,'配達日誌')
    snap(t,p,'daily')
    assert read(p)['days'][0]['score']==1000 and read(p,book)['n']==13
    click(p,'再現練習');hints(p,6);page(p,'receipt')
    assert read(p)['total']==13 and not read(p,ledger)
    print('guided practice, share, 12 towns, undo, reload, daily, practice separation PASS')
    p.context.close()
def modal(p,label):
    return p.locator('[data-next-modal]').get_by_role('button',name=label,exact=True)
def league(t):
    p=launch(t,375,667,'#fair')
    stall(p,'配達便');stall(p,'月間便');click(p,'最初の家へ')
    assert p.locator('.fy-route-commands button').count()==0
    for i in range(6):
        p.locator('.fy-packages button:enabled').first.click()
        click(p,'配達する')
    page(p,'receipt')
    assert '/dev/platform/next/league' not in t.visits
    click(p,'順位・任意登録')
    modal(p,'この得点で参加する').click()
    modal(p,'この月の参加を取り消す').wait_for()
    t.snap(p,'league')
    modal(p,'この月の参加を取り消す').click()
    modal(p,'取り消しを確定').click()
    expect(p.locator('[data-next-modal] .log')).to_contain_text('取り消しました')
    print('voluntary monthly registration, computed score, withdrawal PASS')

def open_room(p,cards):
    if cards:
        stall(p,'年賀状')
        if not read(p) or not read(p)['plates']:
            for _ in range(2):
                click(p,'版を作る')
                click(p,'福札1枚で作る')
                page(p,'post')
        click(p,'交換室へ')
    else:stall(p,'みんなで配達')
def group(t,n,cards=False):
    seats=[launch(t,*size,'#fair',init=seed(range(k*6+1,k*6+5))) for k,size in
           enumerate([(1366,768),(390,844),(320,568),(768,1024)][:n])]
    a=seats[0]
    for p in seats:open_room(p,cards)
    modal(a,'新しい部屋を作る（最大'+('2' if cards else '4')+'人）').click()
    modal(a,'準備完了').wait_for()
    code=re.search(r'部屋番号\s+(\d{6})',a.locator('[data-next-modal] dialog').inner_text()).group(1)
    for p in seats[1:]:
        p.locator('[data-next-modal] input').first.fill(code)
        modal(p,'番号で参加').click()
        modal(p,'準備完了').wait_for()
    for p in seats:modal(p,'準備完了').click()
    modal(a,'対戦開始').click()
    for p in seats:page(p,'exchange' if cards else 'route')
    return seats
def backTo(p,where,cards):
    p.reload()
    page(p,'street')
    open_room(p,cards)
    modal(p,'この部屋に復帰').click()
    page(p,where)
def again(seats):
    for p in seats:modal(p,'退出・終了').wait_for()
    a=next(p for p in seats if modal(p,'同じメンバーで再挑戦').count())
    modal(a,'同じメンバーで再挑戦').click()
    for p in seats:modal(p,'準備完了').wait_for()
    modal(a,'退出・終了').click()
    modal(a,'部屋を解散').click()
    for p in seats:
        expect(p.locator('[data-next-modal] .log')).to_contain_text('解散しました')
        p.locator('[data-next-modal] .close').click()
        page(p,'street')
def delivery(t):
    seats=group(t,4)
    for n in range(6):
        if n==3:
            backTo(seats[0],'route',False)
            snap(t,seats[0],'four-back')
        for i,p in enumerate(seats):
            expect(p.locator('.fy-running')).to_contain_text(str(n+1)+' / 6')
            count=8-n if i==n%4 else 0
            expect(p.locator('.fy-packages button:enabled')).to_have_count(count)
        p=seats[n%4]
        p.locator('.fy-packages button:enabled').first.click()
        if n in (1,2):snap(t,p,'turn-'+str(n))
        click(p,'配達する')
    rows=[]
    for p in seats:
        page(p,'receipt')
        modal(p,'退出・終了').wait_for()
        rows.append(p.locator('.fy-running').inner_text())
        assert read(p)['total']==1 and read(p,book)['n']==1
    assert len(set(rows))==1,rows
    snap(t,seats[1],'four-results')
    again(seats)
    print('four seat delivery, turns, reload after three deliveries, host, rematch, dissolve PASS',rows)
def postcards(t):
    a,b=group(t,2,True)
    before=[read(p,ledger) for p in (a,b)]
    a.locator('.fy-prize').first.click()
    expect(b.locator('.fy-card').last).to_contain_text('100円')
    b.locator('.fy-prize').first.click()
    click(a,'この組で承認')
    expect(b.locator('.fy-card').last).to_contain_text('承認済み')
    assert not read(b)['received'] and not read(a)['received']
    b.locator('.fy-prize').last.click()
    expect(a.locator('.fy-card').first).to_contain_text('未承認')
    snap(t,b,'exchanged-offer')
    backTo(b,'exchange',True)
    expect(b.locator('.fy-card').last).to_contain_text('100円')
    click(b,'この組で承認')
    click(b,'承認を取り消す')
    expect(a.locator('.fy-card').last).to_contain_text('未承認')
    assert not read(b)['received'] and not read(a)['received']
    click(a,'この組で承認');click(b,'この組で承認')
    for p in [a,b]:modal(p,'退出・終了').wait_for()
    snap(t,b,'exchanged')
    assert set(read(a)['received'])=={'9'} and set(read(b)['received'])=={'4'}
    assert [read(p,ledger) for p in (a,b)]==before
    again([a,b])
    print('two offers, changed plate, revoked confirmation, reconnect, two explicit consents, no original items exchanged PASS')

def integrity(t):
    p=launch(t,390,844,init=seed(range(1,101),3))
    prior=read(p,ledger)
    assert len(prior['found'])==100
    p.locator('#shelf').click()
    expect(p.locator('#film-library')).to_be_visible()
    p.locator('#close').click()
    for k,size in [('ten',10),('hundred',100)]:
        old=read(p,ledger)
        p.locator('#'+k).click()
        p.locator('#skip-all').click()
        p.locator('#ten-dialog[open]').wait_for()
        assert p.locator('#ten-results button').count()==size
        p.locator('#ten-close').click()
        current=read(p,ledger)
        assert current['pulls']==old['pulls']+size
        assert sum(item['count'] for item in current['found'].values())==current['pulls']
        assert all(item['legacy'] for item in current['found'].values())
    p.locator('#pass').click()
    page(p,'street')
    assert len(read(p)['picks'])==64 and all(read(p)['gifts'])
    stall(p,'福の手帳')
    assert p.locator('.fy-marked[data-full=true]').count()==12
    snap(t,p,'full')
    for n in [0,4,11]:
        p.locator('.fy-marked').nth(n).click();page(p,'collection')
        expect(p.locator('.fy-panel .fy-main-action')).to_be_enabled()
        click(p,'‹ 戻る')
    click(p,'‹ 戻る');click(p,'‹ ガチャへ')
    before=read(p,ledger)
    q=p.context.new_page()
    q.goto(t.origin+path)
    expect(q.locator('#pass')).to_be_enabled()
    for source in (q,p,q):
        source.locator('#open').click()
        source.locator('#replayGift').wait_for()
    assert read(p,ledger)['pulls']==before['pulls']+3
    print('10 and 100 real pulls, preserved entries, 64 recent, 12 collections, multi-tab PASS')
    p.context.close()
    for raw in ['{"pulls":1,"money":0,"found":{},"version":9}','{invalid','{"pulls":0,"money":0,"found":{"1":{"count":-1}}}']:
        p=launch(t,320,568)
        p.evaluate('([k,raw,book])=>{localStorage.setItem(k,raw);localStorage.setItem(book,JSON.stringify({v:34,old:true}))}',[ledger,raw,save])
        p.reload()
        p.locator('#open:enabled').click()
        p.locator('#replayGift').wait_for()
        expect(p.locator('#notice')).to_contain_text('保護')
        assert p.evaluate('k=>localStorage.getItem(k)',ledger)==raw
        assert read(p)=={'v':34,'old':True}
        p.context.close()
    print('fail closed on future, malformed and invalid saves PASS')
    p=launch(t,390,844)
    p.route('**/next/otoshidama-gacha/fair.css',lambda r:r.abort())
    p.locator('#pass').click()
    expect(p.locator('#notice')).to_contain_text('読み込めません')
    expect(p.locator('#app')).not_to_have_attribute('inert','')
    p.unroute('**/next/otoshidama-gacha/fair.css')
    p.locator('#pass').click();page(p,'street')
    assert not read(p,ledger)
    p.context.close()
    print('stylesheet failure retains original and succeeds on explicit retry PASS')

run_tasks()
