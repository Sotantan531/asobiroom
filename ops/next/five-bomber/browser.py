import sys,re,os,json,time
from qa import run,matrix
game='/dev/refresh/next/five-bomber/index.html'
suite=sys.argv[4]
def click(p,k):
    node=p.locator(k) if isinstance(k,str) else k
    node.tap() if p.evaluate('navigator.maxTouchPoints') else node.click()
def load(t,w=390,h=844,route='',init=None):
    p=t.page(w,h,init=init,reduce=True)
    p.on('console',lambda msg:print('warn',msg.text[:320]) if msg.type=='warning' else None)
    p.goto(t.origin+game+route,wait_until='domcontentloaded')
    p.locator('#start-btn' if route=='#classic' else '#railway:not([hidden])').wait_for()
    p.wait_for_selector('html[data-asobi-room="five-bomber"]',state='attached')
    return p
def answer(p,word):
    f=p.locator('#railWord')
    f.fill(word)
    f.press("Enter")
def snap(t,p,name):
    p.wait_for_timeout(95)
    t.snap(p,name)
def opening(t):
    for w,h in [(390,844),(1366,768),(320,568),(568,320)]:
        p=load(t,w,h)
        print('home',w,p.evaluate('[innerHeight,document.documentElement.scrollHeight,document.body.innerText.slice(0,60)]'))
        snap(t,p,'home-'+str(w))
        click(p,'#railStart')
        snap(t,p,'run-'+str(w))
        answer(p,'月')
        click(p,'#railTicket')
        snap(t,p,'tile-'+str(w))
        print('play',w,p.evaluate('[innerHeight,document.documentElement.scrollHeight,document.body.innerText.slice(0,136)]'))
        p.context.close()

def dictionary():
    with open(sys.argv[1],encoding='utf8') as f:
        html=json.load(f)['next/five-bomber/index.html']
    bank=json.JSONDecoder().raw_decode(html.split('const bank=')[1])[0]
    return {q['q']:[a['term'] for a in q['answers']] for q in bank}

key='asobiroom:five-bomber:constellation:1'
pb='asobiroom_five_bomber_best'
def read(p,k=key):
    return p.evaluate('(k)=>localStorage.getItem(k)',k)
def save(p):
    return json.loads(read(p))
def solve(p,terms,first=0,num=5):
    values=terms[p.locator('#railQuestion').text_content()]
    for word in values[first:first+num]:answer(p,word)
def wait(p,s):
    p.locator(s).first.wait_for(timeout=7000)
def recap(p):
    wait(p,'#railReplay')
def stars(p):
    return sum(save(p)['stars'])
def check_size(p,check_h=False):
    w,h,W,H=p.evaluate('[innerWidth,innerHeight,document.documentElement.scrollWidth,document.documentElement.scrollHeight]')
    assert W<=w+1,(w,h,W,H)
    if check_h:assert H<=h+3,(w,h,W,H)
def flow(t):
    terms=dictionary()
    p=load(t)
    click(p,'#railStart')
    assert '曜日' in p.locator('#railQuestion').text_content()
    word=p.locator('#railWord')
    word.fill('月')
    word.dispatch_event('compositionstart')
    word.press('Enter')
    assert not p.locator('.r-picked .r-lit').count()
    word.evaluate("""el=>{el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}));el.form.requestSubmit()}""")
    assert not p.locator('.r-picked .r-lit').count()
    p.wait_for_timeout(80)
    word.press('Enter')
    assert p.locator('.r-picked .r-lit').count()==1
    answer(p,'ゲツヨウビ')
    assert 'もうつなが' in p.locator('#railStatus').text_content()
    answer(p,'山')
    assert word.input_value()=='山'
    word.fill('火ようび')
    click(p,'#railPause')
    wait(p,'#railResume')
    click(p,'#railResume')
    assert word.input_value()=='火ようび'
    click(p,'#railAnswer')
    answer(p,'スイ')
    answer(p,'木曜')
    answer(p,'きんようび')
    recap(p)
    assert stars(p)==3 and save(p)['arrivals']==1
    snap(t,p,'success-390')
    click(p,'.r-favorite')
    p.wait_for_function('(k)=>JSON.parse(localStorage.getItem(k)).favorite.length===1',arg=key)
    click(p,'#railReplay')
    slider=p.locator('.r-scrub')
    slider.focus();slider.press('End')
    assert p.locator('.r-picked .r-lit').count()==5
    click(p,'#railAgain')
    click(p,'.r-review')
    solve(p,terms)
    recap(p)
    assert save(p)['arrivals']==1
    click(p,'#railReturnReport')
    click(p,'#railHome')
    click(p,'#railBook')
    click(p,'#railPaint1')
    p.wait_for_function('(k)=>JSON.parse(localStorage.getItem(k)).paint===1',arg=key)
    wait(p,'#railPaint1[aria-pressed="true"]')
    assert p.locator('#railPaint2').is_disabled()
    p.locator('input[type="number"]').fill('170')
    click(p,'#railBody form button')
    p.wait_for_function('(k)=>JSON.parse(localStorage.getItem(k)).otherBest===170',arg=key)
    snap(t,p,'handbook-390')
    assert read(p,pb) is None
    click(p,'.r-file')
    click(p,'#railPhoto')
    wait(p,'dialog[open] canvas')
    p.keyboard.press('Escape')
    p.reload()
    wait(p,'#railMap')
    assert save(p)['paint']==1 and save(p)['favorite']==[0]
    click(p,'#railMap')
    click(p,'#railLine9')
    check_size(p)
    snap(t,p,'map-390')
    click(p,'#railStation99')
    solve(p,terms)
    recap(p)
    assert stars(p)==6
    click(p,'#railHome')
    click(p,'#railGuide')
    click(p,'#railLearner')
    assert '曜日' in p.locator('#railQuestion').text_content()
    click(p,'#railTicket')
    click(p,'#railHelp')
    assert p.locator('#railHelp').is_disabled()
    caption=p.locator('.r-puzzle strong').text_content()
    click(p,'#railHome')
    click(p,'#railResume')
    assert caption==p.locator('.r-puzzle strong').text_content()
    click(p,'#railReveal')
    click(p,'#railSkip')
    assert p.locator('.r-skipped').count()==1
    assert stars(p)==6
    click(p,'#railPause')
    click(p,'#railAbort')
    click(p,'#railFriends')
    click(p,'#railLocal5')
    for j in range(3):
        for i,v in enumerate(terms[p.locator('#railQuestion').text_content()][:5]):
            assert str(i+1)+'P' in p.locator('.r-quiz').text_content()
            answer(p,v)
        if j<2:
            wait(p,'#railNext')
            assert not p.locator('.r-review').count()
            click(p,'#railNext')
    recap(p)
    assert save(p)['arrivals']==3 and stars(p)==6 and save(p)['recent'][0]['seats']==5
    click(p,'#railHome')
    click(p,'#railDaily')
    click(p,'#railGo')
    for j in range(3):
        n=int(p.locator('.r-timer').text_content().split()[0])
        assert 1<=n<=40,n
        solve(p,terms)
    recap(p)
    assert save(p)['recent'][0]['points']==1800
    click(p,'#railRetry')
    wait(p,'#railWord')
    click(p,'#railHome');click(p,'#railAbort')
    click(p,'#railOriginal')
    click(p,'#railOpen');wait(p,'#railStart')
    print('IME, aliases, two pauses, replay, 5 seats, ticket, daily, practice, paint, review and save PASS')
    p.context.close()

def campaign(t):
    terms=dictionary()
    p=load(t)
    click(p,'#railStart')
    seen=set()
    for i in range(100):
        title=p.locator('#railQuestion').text_content()
        assert title not in seen,title
        seen.add(title)
        solve(p,terms)
        recap(p)
        assert stars(p)==(i+1)*3,(i,title,save(p)['recent'][0])
        if i%10==9:
            print(i+1,title,stars(p))
        if i<99:click(p,'#railNext')
    p.reload();wait(p,'#railBook')
    click(p,'#railBook')
    click(p,'#railPaint6')
    wait(p,'#railPaint6[aria-pressed="true"]')
    assert len(save(p)['recent'])==24 and save(p)['arrivals']==100
    snap(t,p,'all-stars')
    click(p,'#railHome')
    snap(t,p,'complete')
    print('100 unique stations, 300 stars, last train after reload PASS, save chars',len(read(p)))
    p.context.close()

def classic(t):
    terms=dictionary()
    for w,h,count,level,mark in [(1366,768,5,'mixed',0),(390,844,10,'hard',230),(320,568,5,'easy',240),(568,320,10,'easy',0)]:
        if os.environ.get('FIVE_WIDTH') and w!=int(os.environ['FIVE_WIDTH']):continue
        init="if(!localStorage.getItem('"+pb+"'))localStorage.setItem('"+pb+"','"+str(mark)+"')"
        p=load(t,w,h,'#classic',init)
        click(p,'#railRules')
        click(p,'#rules-close')
        click(p,'#railSound')
        assert 'OFF' in p.locator('#railSound').text_content()
        click(p,'#railSound')
        snap(t,p,'classic-'+str(w))
        if count==10:click(p,'[data-mode="hyper"]')
        p.locator('#difficulty').select_option(level)
        click(p,'#start-btn')
        click(p,'#railQuit')
        click(p,'#railStop [value="back"]')
        for i in range(3):
            wait(p,'#answer-input:enabled')
            title=p.locator('#question-text').text_content()
            if i==0:
                snap(t,p,'classic-play-'+str(w));check_size(p)
                p.locator('#answer-input').fill('架空の項目')
                p.locator('#answer-input').press('Enter')
                assert p.locator('#answer-input').input_value()=='架空の項目'
            for j,v in enumerate(terms[title][:count]):
                f=p.locator('#answer-input')
                f.fill(v)
                if w<800 and j==0:click(p,'#answer-btn')
                else:f.press('Enter')
            wait(p,'#next-btn')
            assert p.locator('#result-total').text_content()==str((i+1)*count*10)
            assert p.locator('.fb-why').text_content()
            if i==2:snap(t,p,'classic-final-'+str(w))
            click(p,'#next-btn' if i<2 else '#result-menu')
        wait(p,'#railOpen')
        assert int(read(p,pb))==max(mark,30*count)
        assert read(p) is None
        click(p,'#start-btn')
        click(p,'#railQuit')
        click(p,'#railStop [value="quit"]')
        click(p,'#railOpen')
        wait(p,'#railStart');check_size(p)
        print('classic',w,h,'total',30*count,'best',read(p,pb),'PASS')
        p.context.close()

def damage(t):
    terms=dictionary()
    for wrong in ['{',json.dumps({'v':2}),'null']:
        init="localStorage.setItem('"+key+"',"+json.dumps(wrong)+");localStorage.setItem('"+pb+"','3000')"
        p=load(t,init=init)
        assert '保護' in p.locator('#railStatus').text_content()
        click(p,'#railStart')
        solve(p,terms)
        recap(p)
        assert read(p)==wrong and read(p,pb)=='3000'
        click(p,'#railHome')
        click(p,'#railOriginal')
        click(p,'#start-btn')
        for v in terms[p.locator('#question-text').text_content()][:5]:
            f=p.locator('#answer-input');f.fill(v);f.press('Enter')
        wait(p,'#next-btn')
        assert read(p)==wrong and read(p,pb)=='3000'
        p.context.close()
    print('Invalid train and legacy records retained PASS')

if suite in ['opening','flow','classic','damage','campaign']:
    with run() as t:globals()[suite](t)

def dimensions(t):
    for w,h in matrix:
        p=load(t,w,h)
        check_size(p)
        start=p.locator('#railStart').bounding_box()
        assert start and start['y']+start['height']<=h,(w,h,start)
        click(p,'#railStart')
        check_size(p)
        bottom=p.locator('#railAnswer').bounding_box()
        assert bottom and bottom['y']+bottom['height']<=h+1,(w,h,bottom)
        click(p,'#railTicket');check_size(p)
        p.set_viewport_size(dict(width=h,height=w))
        p.wait_for_timeout(80)
        check_size(p)
        click(p,'#railHome');click(p,'#railAbort')
        click(p,'#railFriends');check_size(p)
        click(p,'#railHome')
        click(p,'#railMap');check_size(p)
        print('matrix',w,h,round(start['y']+start['height']),round(bottom['y']+bottom['height']))
        p.context.close()

def photo(t):
    from PIL import Image
    terms=dictionary()
    p=load(t)
    click(p,'#railStart')
    solve(p,terms)
    recap(p)
    click(p,'#railPhoto')
    wait(p,'dialog[open] canvas')
    for name,size in [('正方形',(1080,1080)),('縦長',(1080,1920)),('横長',(1200,630))]:
        click(p,p.get_by_role('button',name=name,exact=True))
        with p.expect_download() as out:
            click(p,p.get_by_role('button',name='画像を保存',exact=True))
        path=t.output/('ticket-'+str(size[0])+'x'+str(size[1])+'.png')
        out.value.save_as(path)
        with Image.open(path) as im:
            assert im.size==size
            assert len(im.convert('RGB').resize((160,120)).getcolors(20000))>500
        print('ticket',size,path.stat().st_size)
    snap(t,p,'photo-390')
    p.context.grant_permissions(['clipboard-read','clipboard-write'])
    click(p,p.get_by_role('button',name='招待URLをコピー'))
    p.wait_for_timeout(130)
    url=p.evaluate('navigator.clipboard.readText()')
    assert url.startswith(t.origin+game+'#') and 'token' not in url
    p.context.close()
    other=load(t,route=url[url.index('#'):])
    click(other,'#railGo')
    solve(other,terms)
    recap(other)
    assert '引き分け' in other.locator('#railBody').text_content()
    print('two isolated contexts, same course and invite PASS')
    other.context.close()

def modal(p):return p.locator('[data-next-modal] dialog[open]').last
def choose(p,label):
    click(p,modal(p).get_by_role('button',name=label))
def openroom(t,mode,w=390,h=844,code=None):
    p=load(t,w,h)
    click(p,'#railFriends');click(p,'#rail'+mode)
    if not code:
        choose(p,re.compile('新しい部屋を作る'))
    else:
        modal(p).locator('input[type=text]').first.fill(code)
        choose(p,'番号で参加')
    modal(p).get_by_text('準備を確認').wait_for()
    return p
def seats(t,mode,count):
    terms=dictionary()
    host=openroom(t,mode,1366,768)
    code=re.search('部屋番号　([0-9]{6})',modal(host).text_content())[1]
    members=[host]
    for j in range(1,count):
        members.append(openroom(t,mode,code=code))
    modal(host).get_by_text(re.compile(str(count)+' / 5人')).wait_for()
    for p in members:choose(p,'準備完了')
    choose(host,'対戦開始')
    for p in members:wait(p,'#railQuestion')
    snap(t,members[-1],mode+'-station-390')
    snap(t,host,mode+'-station-1366')
    def reconnect(p):
        p.reload()
        wait(p,'#railFriends')
        click(p,'#railFriends');click(p,'#rail'+mode)
        choose(p,'この部屋に復帰')
        wait(p,'#railQuestion')
    if mode=='Crew':
        for i in range(15):
            p=members[i%count]
            wait(p,'#railWord')
            if i==7:
                reconnect(p)
                wait(p,'#railWord')
                assert p.locator('.r-lit').count()==2
            answer(p,terms[p.locator('#railQuestion').text_content()][i%5])
    else:
        for i in range(3):
            for j,p in enumerate(members):
                if i==1 and j==1:
                    solve(p,terms,num=3)
                    reconnect(p)
                    wait(p,'#railWord')
                    assert p.locator('.r-lit').count()==3
                    solve(p,terms,first=3,num=2)
                else:solve(p,terms)
    for p in members:
        modal(p).get_by_text('協力結果' if mode=='Crew' else '対戦結果',exact=True).wait_for()
        p.wait_for_function('(k)=>JSON.parse(localStorage.getItem(k)||"{}").arrivals===1',arg=key)
        assert save(p)['recent'][0]['points']==1800 and stars(p)==0
        assert not p.locator('.r-review').count()
    snap(t,members[-1],mode+'-arrival')
    choose(host,'同じメンバーで再挑戦' if mode=='Crew' else '同じメンバーで再戦')
    for p in members:modal(p).get_by_text('準備を確認').wait_for()
    for p in members:p.context.close()
    print(mode,count,'separate contexts, reload, verified score and rematch PASS')

if suite in ['dimensions','photo']:
    with run() as t:globals()[suite](t)
if suite=='race':
    with run(arena=True) as t:seats(t,'Race',2)
if suite=='crew':
    with run(arena=True) as t:seats(t,'Crew',5)

if suite=='league':
    terms=dictionary()
    with run(arena=True) as t:
        p=load(t)
        requests=[]
        p.on('request',lambda req: requests.append(req.post_data_json) if req.url.endswith('/next/league') else None)
        click(p,'#railCup')
        click(p,'#railGo')
        for j in range(3):solve(p,terms)
        recap(p)
        assert not requests
        click(p,'#railPost')
        choose(p,'この得点で参加する')
        modal(p).get_by_text('記録を更新しました。').wait_for()
        assert requests[-1]['score']==1800 and len(requests[-1]['proof']['turns'])==15
        assert requests[-1]['action']=='submit' and all(isinstance(v,int) for pair in requests[-1]['proof']['turns'] for v in pair)
        snap(t,p,'monthly')
        choose(p,'この月の参加を取り消す')
        choose(p,'取り消しを確定')
        modal(p).get_by_text('この得点で参加する').wait_for()
        assert requests[-1]['action']=='withdraw'
        print('Monthly, opt-in only, command list without text and withdrawal PASS')
        p.context.close()
if suite=='expiry':
    with run() as t:
        p=load(t,route='#daily')
        click(p,'#railGo')
        q=p.locator('#railQuestion').text_content()
        first=dictionary()[q][0]
        answer(p,first)
        click(p,'#railPause')
        wait(p,'#railResume')
        before=p.locator('.r-timer').text_content()
        p.wait_for_timeout(1600)
        assert before==p.locator('.r-timer').text_content()
        click(p,'#railResume')
        p.wait_for_function("q=>document.querySelector('#railQuestion').textContent!==q",arg=q,timeout=48000)
        assert int(p.locator('.r-timer').text_content().split()[0])>=38
        p.locator('#railReplay').wait_for(timeout=96000)
        assert save(p)['recent'][0]['points']==100 and stars(p)==0
        assert len(p.locator('.r-chips').all())==3
        snap(t,p,'expiry')
        print('three real-time 40s expiries and pause, partial answers PASS')
        p.context.close()
