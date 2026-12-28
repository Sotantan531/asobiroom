"""Run 8 actual events in Chromium on loopback with a private SQLite DO.
The test clock alone changes for upcoming dates. Browser input, stage
simulation, per-stroke validation and elapsed times stay real.
"""
import argparse,json,runpy,subprocess
from contextlib import contextmanager
from datetime import date,timedelta
from pathlib import Path
from time import time
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
PREFIX='/dev/platform/grand-prix/'
KEY='asobiroom.grand-prix.daily.v1'
PENDING='asobiroom.gp.daily.pending.v1'
ATTEMPT='asobiroom.gp.daily.attempt.v1'
INSTALL='asobiroom.gp.daily.install.v1'
SPORTS=['bowling','billiards','kyudo']
ORDER=['bowling','new-year-jump','otoshidama-gacha','kyudo','crystal-pop','billiards','gunman','darts']
SIZES=[(1920,1080),(1440,900),(1366,768),(768,1024),(1024,768),(320,568),
       (375,667),(390,844),(393,852),(430,932),(568,320),(667,375),(844,390),(852,393),(932,430)]
HOME="""<!doctype html><html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{--ap-top:#fff;--ap-bg:#eef2f8;--ap-edge:#cdd8e5;--ap-ink:#14283e;
--ap-brand:#1154af;--ap-wash:#e9f4ff;--ap-faint:#495f76;--ap-font:system-ui,sans-serif}
body{font:16px/1.5 var(--ap-font)}
</style></head>
<body><button id="question">今日の一問</button>
<script src="/dev/refresh/dev-quiz.js"></script><script>
document.querySelector('#question').onclick=()=>{
  const modal=document.querySelector('#devQuiz');
  modal.showModal();
  modal.querySelector('details').open=true;
  modal.scrollTop=0;
};
</script></body></html>"""

@contextmanager
def local_day(day):
    server=subprocess.Popen(['node','grand-prix/test-daily-local.mjs',day],cwd=ROOT,
                            stdout=subprocess.PIPE,encoding='utf-8')
    try:
        line=server.stdout.readline().strip()
        assert line.startswith('http://127.0.0.1:'),line
        yield line
    finally:
        server.terminate()
        try:server.wait(timeout=10)
        except subprocess.TimeoutExpired:server.kill();server.wait()

def source(preview,quiz,control=None,candidate=None):
    if candidate:
        metrics=runpy.run_path(str(ROOT/'grand-prix/test-daily-metrics.py'))
        files=metrics['versions'](preview,control,candidate)[1]
    else:
        bundle=runpy.run_path(str(ROOT/'grand-prix/test-bundle.py'))
        files=bundle['assets'](preview)[1]
    files['/dev/quiz-test']=(HOME.encode(),'text/html;charset=utf-8')
    patched=subprocess.check_output(['node','grand-prix/test-daily-assets.mjs',str(quiz.resolve())],cwd=ROOT)
    if candidate:assert files['/dev/refresh/dev-quiz.js'][0]==patched
    files['/dev/refresh/dev-quiz.js']=(patched,'text/javascript;charset=utf-8')
    for tile in (ROOT/'thumbs').glob('*-tile.webp'):
        files['/dev/platform/features/thumbs/'+tile.name]=(tile.read_bytes(),'image/webp')
    return files

def dims(page):
    return page.evaluate("""()=>{
      const bad=[];
      if(document.documentElement.scrollWidth>innerWidth+1)bad.push('document');
      for(const n of document.querySelectorAll('#daily button, #daily select, #daily summary, #daily p, #daily h2, #daily h3, #daily strong, .gp-puzzle svg, #devQuiz button, #devQuiz a, #devQuiz, #dailyRecovery button')){
        const {x,width}=n.getBoundingClientRect();
        if(!width)continue;
        if(x<-.5||x+width>innerWidth+.5||(n.clientWidth&&n.scrollWidth>n.clientWidth+2))
          bad.push([n.id||n.className||n.textContent.slice(0,24),x,width,n.scrollWidth,n.clientWidth]);
      }
      return bad;
    }""")

def game_before(frame,event):
    expect(frame.locator('body')).to_have_attribute('data-track',event)
    if event=='crystal-pop':
        expect(frame.locator('#moves')).to_have_text('5')
        return frame.evaluate('game.board.map(p=>p.c)')
    if event in SPORTS:
        expect(frame.locator('body')).to_have_attribute('data-phase','aim')
        expect(frame.locator('#timerHint')).to_contain_text('0時更新')
        return frame.locator(dict(kyudo='#rangeWind',bowling='#pinCall',billiards='#destination')[event]).inner_text()
    if event=='darts':
        expect(frame.locator('#ammo')).to_have_text('残り3投')
        return frame.locator('#mode').inner_text()
    if event=='new-year-jump':
        expect(frame.locator('#jump')).to_be_visible()
        return frame.evaluate('stageId') if frame.evaluate('typeof stageId!=="undefined"') else event
    return event

def play_sport(page,frame,event,index=0,touch=False):
    def push(selector):
        control=frame.locator(selector)
        control.tap() if touch else control.click()
    expect(frame.locator('body')).to_have_attribute('data-phase','aim')
    if event=='bowling':
        right='10' in frame.locator('#pinCall').text_content()
        frame.locator('#gameCanvas').focus()
        for _ in range(7-index*2):page.keyboard.press('Shift+Arrow'+('Right' if right else 'Left'))
        push('#rollButton')
    elif event=='billiards':push('#stroke')
    else:
        push('#drawGuide')
        expect(frame.locator('#shoot')).to_be_enabled()
        page.wait_for_timeout(3550)
        push('#shoot')

def play_simple(page,frame,event,touch):
    if event=='crystal-pop':
        for _ in range(5):
            for _ in range(240):
                if frame.evaluate('!game.busy'):break
                page.wait_for_timeout(100)
            else:raise AssertionError('Board did not settle')
            moves=frame.evaluate('game.possible()')
            rect=frame.locator('#board').bounding_box()
            for pos in moves:
                x=rect['x']+rect['width']*(pos%7+.5)/7
                y=rect['y']+rect['height']*(pos//7+.5)/7
                if touch:page.touchscreen.tap(x,y)
                else:page.mouse.click(x,y)
            page.wait_for_timeout(200)
    elif event=='darts':
        cdp=page.context.new_cdp_session(page) if touch else None
        try:
            for i in range(3):
                expect(frame.locator('#ammo')).to_have_text('残り'+str(3-i)+'投')
                if touch:
                    rect=frame.locator('#stage').bounding_box()
                    x=rect['x']+rect['width']*(.50+.08*i)
                    y=rect['y']+rect['height']/2
                    when=time()-.08
                    for kind,dy,dt in [('touchStart',.34,0),('touchMove',.12,.05),('touchEnd',None,.055)]:
                        points=[] if dy is None else [dict(x=x,y=y+dy*min(rect['width'],rect['height']))]
                        cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=points,timestamp=when+dt))
                else:
                    page.keyboard.press('ArrowRight')
                    page.keyboard.press('Space',delay=270+140*i)
        finally:
            if cdp:cdp.detach()
    elif event=='gunman':
        expect(frame.locator('#arena')).to_have_attribute('data-phase','go')
        page.wait_for_timeout(225)
        if touch:frame.locator('#world').tap(position={'x':36,'y':140})
        else:page.keyboard.press('Space')
    elif event=='new-year-jump':
        page.wait_for_timeout(1640)
        if touch:frame.locator('#jump').tap()
        else:page.keyboard.press('Space')

class Trip:
    def __init__(self,browser,origin,day,event,touch,files,args):
        self.origin=origin
        self.day=day
        self.event=event
        self.files=files
        self.args=args
        self.touch=touch
        self.hits=[]
        self.posts=[]
        self.lost=set()
        self.errors=[]
        self.capture_name=('legacy-' if args.current_pair else '')+event+'-'+('390' if touch else '1366')
        self.ctx=browser.new_context(
            viewport={'width':390,'height':844} if touch else {'width':1366,'height':768},
            reduced_motion='reduce',locale='ja-JP',timezone_id='Asia/Tokyo' if touch else 'America/New_York',
            is_mobile=touch,has_touch=touch,service_workers='block')
        self.ctx.route('**/*',self.serve)
        self.ctx.route_web_socket('**/*',lambda ws:ws.close())
        page=self.page=self.ctx.new_page()
        page.set_default_timeout(35000)
        page.on('pageerror',lambda e:self.errors.append(str(e)))
        page.on('console',lambda msg:self.errors.append(msg.text) if msg.type=='error' else None)
        page.add_init_script("""(()=>{
          const base=Date.now.bind(Date),offset=Date.parse('"""+day+"""T12:00:00+09:00')-base();
          Date.now=()=>base()+offset;
        })();""")

    def serve(self,route):
        r=route.request;url=urlsplit(r.url)
        path=url.path
        self.hits.append(path)
        if r.url.startswith(self.origin+'/'):
            if r.method=='GET':
                if path.endswith('/'):path+='index.html'
                if path in self.files:
                    raw,mime=self.files[path]
                    return route.fulfill(body=raw,content_type=mime)
            if r.method=='POST' and path==PREFIX+'daily' and not url.query:
                m=r.post_data_json
                assert len(r.post_data_buffer)<=1024
                assert set(m)<=set('action day id token ticket score moves index move envelope'.split())
                self.posts.append(m)
                action=m['action']
                if self.touch and action in ('stroke','submit') and action not in self.lost:
                    self.lost.add(action)
                    if action!='stroke' or self.event!='kyudo':
                        # Let the solver accept it, then drop the response.
                        reply=route.fetch()
                        assert reply.ok,(action,reply.status)
                    # Kyudo loses the first packet before it reaches the DO.
                    return route.fulfill(status=200,content_type='application/json',body='{')
                return route.continue_()
        self.errors.append(r.url);route.abort()

    def push(self,selector):
        self.page.tap(selector) if self.touch else self.page.click(selector)

    def shots(self,action):
        return [m for m in self.posts if m['action']==action]

    def snap(self,label,full=True):
        if self.args.images:
            self.page.screenshot(path=self.args.images/(self.capture_name+'-'+label+'.png'),full_page=full)
        bad=dims(self.page)
        assert not bad,(self.day,self.event,label,bad)

    def matrix(self,label):
        old=self.page.viewport_size
        for w,h in SIZES:
            self.page.set_viewport_size({'width':w,'height':h})
            self.page.wait_for_timeout(80)
            if w in (320,568,768,1366) or dims(self.page):self.snap(label+str(w))
            assert not dims(self.page),(label,w,dims(self.page))
        self.page.set_viewport_size(old)

    def quiz(self):
        p=self.page
        p.goto(self.origin+'/dev/quiz-test')
        self.push('#question')
        expect(p.locator('#devQuiz[open] .daily-select option')).to_have_count(18)
        if self.args.matrix:
            lessons=0
            for i in range(18):
                p.select_option('.daily-select',str(i))
                p.locator('.daily-answers button').first.click()
                expect(p.locator('.daily-response')).not_to_be_empty()
                lessons+=p.locator('.daily-practice').count()
                assert not dims(p),dims(p)
            assert lessons==5
            self.snap('old-quiz')
        assert not any('/daily-puzzle.' in key for key in self.hits)
        self.push('#gpQuizToggle')
        host=p.locator('#gpQuizPanel')
        expect(host.locator('.gp-options button')).to_have_count(2)
        expect(host.locator('small')).to_contain_text(self.day)
        self.question=p.evaluate("async()=>await (await import('/dev/platform/grand-prix/daily-puzzle.mjs')).question()")
        assert self.question['day']==self.day and self.question['id']==self.event
        self.snap('question')
        host.locator('.gp-options button').first.click()
        link=host.locator('.gp-practice')
        expect(link).to_have_attribute('href',PREFIX+'#daily-practice='+self.day)
        self.snap('answer')
        if self.args.matrix:self.matrix('quiz')
        self.push('#gpQuizToggle')
        expect(p.locator('#quickPlay')).to_be_visible()
        p.get_by_text('閉じる',exact=True).click()
        self.push('#question')
        self.push('#gpQuizToggle')
        host.locator('.gp-options button').last.click()
        expect(link).to_be_visible()
        link.click()
        expect(p.locator('#practice')).to_be_checked()
        expect(p.locator('#startDaily')).to_be_enabled()
        assert not self.posts
        self.snap('practice')

    def prepare(self):
        p=self.page
        if self.touch:self.quiz()
        else:
            p.goto(self.origin+PREFIX+'#daily')
            expect(p.locator('#startDaily')).to_be_enabled()
            self.snap('intro')
            self.push('#practice')
        assert not self.posts
        expect(p.locator('#dailyEnter')).to_be_hidden()
        if self.args.matrix:self.matrix('intro')
        expected=p.evaluate("async()=>(await import('./daily.mjs')).challenge()")
        assert expected['id']==self.event and expected['day']==self.day
        self.seed=expected['seed']
        self.initial=self.event
        if self.args.current_pair:
            expect(p.locator('.day-expansion')).to_contain_text('12月30日')
            self.push('.daily-week summary')
            expect(p.locator('.daily-week')).to_contain_text('ボウリング')
            self.snap('rollout')
            self.push('.daily-week summary')
        else:assert not p.locator('.day-expansion').count()
        if self.event=='otoshidama-gacha':
            if self.touch:
                assert int(p.locator('#dailyContent select').input_value())==self.question['art']['envelope']
            p.select_option('#dailyContent select','1')
        if self.event!='otoshidama-gacha':
            self.push('#startDaily')
            f=p.frames[-1]
            self.initial=game_before(f,self.event)
            if self.touch:
                art=self.question['art']
                assert self.question['seed']==self.seed
                if self.event=='crystal-pop':assert self.initial==art['board']
                if self.event=='bowling':assert str(art['pins'][0]) in self.initial
                if self.event=='kyudo':assert art['speed'] in self.initial
                if self.event=='billiards':assert art['pocket']['name'] in self.initial
            assert f.evaluate('AsobiGrandPrix.daily&&!AsobiGrandPrix.online')
            assert f.evaluate('AsobiGrandPrix.seed')==self.seed
            self.push('#interrupt')
            expect(p.locator('#practice')).to_be_checked()
        self.push('#practice')
        self.push('#dailyRefresh')
        expect(p.locator('#dailyResults')).to_contain_text('端末')
        assert len(self.posts)==1 and self.posts[0]=={'action':'board','day':self.day}
        assert not p.evaluate('Object.keys(localStorage).length')
        self.push('#dailyEnter')
        expect(p.locator('#startDaily')).to_contain_text('公開')
        expect(p.locator('#practice')).to_be_disabled()
        self.snap('entry')
        self.push('#startDaily')
        frame=p.frames[-1]
        if self.event!='otoshidama-gacha':
            assert game_before(frame,self.event)==self.initial
            assert frame.evaluate('AsobiGrandPrix.seed')==self.seed
            self.snap('play',False)
        return frame

    def reload(self,index):
        p=self.page
        p.reload()
        expect(p.locator('#dailyResume')).to_be_visible()
        assert p.evaluate('key=>!!sessionStorage.getItem(key)',ATTEMPT)
        self.snap('held')
        self.push('#dailyResume')
        expect(p.locator('#startDaily')).to_contain_text('再開')
        self.push('#startDaily')
        frame=p.frames[-1]
        expect(frame.locator('body')).to_have_attribute('data-phase','aim')
        expect(frame.locator('#sportCounter')).to_contain_text(str(index+1)+' /')
        assert frame.evaluate('AsobiGrandPrix.prior.length')==index
        return frame

    def sport(self,frame):
        p=self.page
        event=self.event
        count=4 if event=='kyudo' else 3
        for index in range(count):
            play_sport(p,frame,event,index,self.touch)
            if not index and self.touch:
                expect(p.locator('#dailyRecovery')).to_be_visible()
                self.snap('retry',False)
                if event=='bowling':
                    self.push('#dailyRecovery button[value=again]')
                    expect(frame.locator('#award')).to_be_visible()
                    self.push('#interrupt')
                else:self.push('#dailyRecovery button[value=pause]')
                frame=self.reload(1)
                receipts=self.shots('stroke')
                assert len(receipts)==(1 if event=='billiards' else 2)
                assert receipts[0]==receipts[-1]
                continue
            expect(frame.locator('#award')).to_be_visible()
            if index==count-1:self.snap('shot',False)
            if self.touch:frame.locator('#proceed').tap()
            else:frame.locator('#proceed').click()

    def result(self,expected_count):
        p=self.page
        notice=p.locator('#dailyNotice')
        if self.touch:
            expect(notice).to_contain_text('再送')
            assert len(self.shots('submit'))==1
            assert p.evaluate('key=>!!sessionStorage.getItem(key)',PENDING)
            p.reload()
            expect(p.locator('#dailyRetry')).to_be_visible()
            self.push('#dailyRetry')
        expect(notice).to_contain_text('記録を確認しました')
        expect(p.locator('#dailyResults')).to_contain_text('あなた')
        assert self.shots('submit')[0]==self.shots('submit')[-1]
        assert len(self.shots('submit'))==(2 if self.touch else 1)
        final=self.shots('submit')[0]
        assert not p.evaluate('keys=>keys.some(k=>sessionStorage.getItem(k))',[PENDING,ATTEMPT])
        assert p.evaluate('key=>localStorage.getItem(key)',INSTALL) not in json.dumps(self.posts)
        expect(p.locator('#dailyResults p').first).to_contain_text(str(expected_count)+'台')
        expect(p.locator('#dailyContent')).to_contain_text('参加バッジ獲得')
        records=p.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)['records']
        assert len(records)==1 and records[0]['scores']==[final['score']]
        self.push('#dailyHall summary')
        self.snap('ranking')
        if self.args.matrix:self.matrix('ranking')
        self.push('#dailyQuizOpen')
        expect(p.locator('.gp-options button')).to_have_count(2)
        p.locator('.gp-options button').first.click()
        self.push('.gp-practice')
        expect(p.locator('#practice')).to_be_checked()
        self.snap('practice-again')
        p.reload()
        expect(p.locator('#startDaily')).to_be_enabled()
        self.push('#dailyRefresh')
        expect(p.locator('#dailyResults')).to_contain_text('あなた')
        assert not self.errors,self.errors
        return final['token'],self.seed,final['score'],self.initial

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('preview',type=Path)
    parser.add_argument('quiz',type=Path)
    parser.add_argument('--images',type=Path)
    parser.add_argument('--bundle-pair',type=Path,nargs=2,default=[None,None])
    parser.add_argument('--browser',default='/usr/bin/chromium')
    parser.add_argument('--matrix',action='store_true')
    parser.add_argument('--quiz-only',action='store_true')
    parser.add_argument('--desktop',action='store_true')
    parser.add_argument('--current-pair',action='store_true')
    parser.add_argument('--mobile',action='store_true')
    parser.add_argument('--event',nargs='+',choices=ORDER,default=ORDER)
    args=parser.parse_args()
    files=source(args.preview,args.quiz,*args.bundle_pair)
    if args.images:args.images.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        expect.set_options(timeout=35000)
        browser=pw.chromium.launch(executable_path=args.browser,args=['--disable-webgl'])
        group=['otoshidama-gacha','gunman'] if args.current_pair else args.event
        for event in group:
            offset=group.index(event)-2 if args.current_pair else ORDER.index(event)
            day=str(date(2026,12,30)+timedelta(days=offset))
            with local_day(day) as origin:
                attempts=[]
                for mobile in ([True] if args.quiz_only or args.mobile else [False] if args.desktop else [False,True]):
                    trip=Trip(browser,origin,day,event,mobile,files,args)
                    try:
                        if args.quiz_only:
                            trip.quiz()
                            print('PASS quiz',day,event)
                            continue
                        f=trip.prepare()
                        if event in SPORTS:trip.sport(f)
                        else:play_simple(trip.page,f,event,mobile)
                        attempts.append(trip.result(len(attempts)+1))
                        print('PASS',day,event,trip.capture_name,'score',attempts[-1][2],
                              'requests',len(trip.posts),'lost',sorted(trip.lost))
                    except Exception:
                        print('FAIL',day,event,trip.capture_name,trip.errors)
                        if args.images:trip.page.screenshot(path=args.images/(trip.capture_name+'-failure.png'))
                        raise
                    finally:trip.ctx.close()
                if len(attempts)==2:
                    assert attempts[0][0]!=attempts[1][0] and attempts[0][1]==attempts[1][1]
                    assert attempts[0][3]==attempts[1][3]
        browser.close()

if __name__=='__main__':main()
