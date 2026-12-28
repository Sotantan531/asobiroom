"""Play the whole new local course via touch. All files come from disk."""
from pathlib import Path
from urllib.parse import urlsplit,unquote
import argparse,json,time
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
BASE='http://localhost/dev/platform/'
KEY='asobiroom.grand-prix.v1'
STROKES='asobiroom.grand-prix.strokes.v1'
COURSES='asobiroom.grand-prix.courses.v1'
ARCHIVE='asobiroom.grand-prix.archive.v1'
PREFS='asobiroom.grand-prix.stadium.v1'
parser=argparse.ArgumentParser()
parser.add_argument('--browser',default='/usr/bin/chromium')
parser.add_argument('--images',type=Path)
parser.add_argument('--gl',action='store_true')
args=parser.parse_args()
TAG='roll-gl-' if args.gl else 'roll-cpu-'
errors=[]
def serve(route):
    u=route.request.url
    path=(ROOT/unquote(urlsplit(u).path).removeprefix('/dev/platform/')).resolve()
    if path.is_dir():path=path/'index.html'
    if u.startswith(BASE) and route.request.method=='GET' and path.is_relative_to(ROOT) and path.is_file():
        return route.fulfill(path=path)
    errors.append(u)
    route.abort()

def play(browser):
    ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,
                            locale='ja-JP',service_workers='block')
    ctx.route('**/*',serve)
    ctx.route_web_socket('**/*',lambda ws:ws.close())
    page=ctx.new_page()
    cdp=ctx.new_cdp_session(page)
    page.set_default_timeout(45000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.on('dialog',lambda d:d.accept())
    page.add_init_script('''if(window===top){
      window.gpAwards=[];
      document.addEventListener('asobi-grand-prix',e=>window.gpAwards.push(e.detail))
    }''')

    def read(key):
        return page.evaluate('k=>JSON.parse(localStorage.getItem(k))',key)
    def capture(tag):
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if args.images:page.screenshot(path=args.images/(TAG+tag+'.png'),full_page=page.locator('#stage').is_hidden())
    def touch(kind,x=0,y=0,stamp=None):
        params={'type':'touch'+kind,'touchPoints':[] if kind in ['End','Cancel'] else [{'x':x,'y':y}]}
        if stamp is not None:params['timestamp']=stamp
        cdp.send('Input.dispatchTouchEvent',params)
    def start():
        page.tap('#start')
        f=page.frames[-1]
        expect(f.locator('body')).to_have_attribute('data-phase','aim')
        return f
    def pass_turn():
        page.get_by_text('パス',exact=True).tap()
    def show_result(f):
        expect(f.locator('#award')).to_be_visible()
        print('SHOT',f.locator('#sportResult').inner_text(),flush=True)
    def bowling(f):
        for i in range(3):
            if i==0:
                f.tap('#sportSetup')
                f.check('#mute')
                f.select_option('#fps','30')
                f.tap('#sportOptions .action')
                assert read(PREFS)['fps']==30 and read(PREFS)['mute']
            pin=f.locator('#pinCall').text_content()
            f.locator('#gameCanvas').focus()
            for _ in range(7-i*2):page.keyboard.press('Shift+Arrow'+('Right' if '10' in pin else 'Left'))
            if i==0:
                r=f.locator('#gameCanvas').bounding_box()
                x=r['x']+r['width']*.54
                t=time.time()-.395
                for j in range(9):
                    touch('Start' if not j else 'Move',x,r['y']+r['height']*(.8-.075*j),t+.045*j)
                touch('End',stamp=t+.37)
            else:f.tap('#rollButton')
            show_result(f)
            if i==0:
                row=read(STROKES)['rows'][0]
                assert row['id']=='bowling' and len(row['moves'])==1
                assert len(read(KEY)['turns'])==0
                capture('swipe')
                page.reload()
                page.tap('#restore')
                expect(page.locator('#content')).to_contain_text('1投の操作を復元')
                f=start()
                expect(f.locator('#sportCounter')).to_contain_text('2 / 3')
                continue
            f.tap('#proceed')
    def pool(f):
        for i in range(3):
            if i==0:
                pad=f.locator('#spinPad').bounding_box()
                page.touchscreen.tap(pad['x']+pad['width']*.65,pad['y']+pad['height']*.4)
                f.tap('#spinReset')
                track=f.locator('#powerTrack').bounding_box()
                x=track['x']+track['width']/2
                for j in range(6):
                    touch('Start' if not j else 'Move',x,track['y']+track['height']*(.05+j*.095))
                touch('End')
            else:f.tap('#stroke')
            show_result(f)
            if i==0:
                page.tap('#interrupt')
                expect(page.locator('#content')).to_contain_text('1球の操作を復元')
                f=start()
                expect(f.locator('#sportCounter')).to_contain_text('2 / 3')
                continue
            f.tap('#proceed')
    def archery(f):
        for i in range(4):
            if i==0:
                rect=f.locator('#gameCanvas').bounding_box()
                sw,sh=rect['width'],rect['height']
                x=rect['x']+sw*.29;y=rect['y']+sh*.73
                d=max(48,min(126,min(sw,sh)*.18))
                touch('Start',x,y)
                for k,(dx,dy,ms) in enumerate([(0,-1.05,1350),(.65,0,980),(.53,.75,1770)]):
                    for j in range(1,7):
                        page.wait_for_timeout(ms/6)
                        touch('Move',x+d*dx*j/6,y+d*dy*j/6)
                    x+=d*dx;y+=d*dy
                    if k==1:capture('left-handed')
                expect(f.locator('#shoot')).to_be_enabled()
                page.wait_for_timeout(3300)
                touch('End')
            else:
                f.tap('#drawGuide')
                expect(f.locator('#shoot')).to_be_enabled()
                page.wait_for_timeout(3100)
                f.tap('#shoot')
            show_result(f)
            if i==0:
                page.set_viewport_size({'width':844,'height':390})
                capture('rotate')
                page.set_viewport_size({'width':390,'height':844})
            f.tap('#proceed')
    try:
        page.goto(BASE+'grand-prix/')
        legacy={'version':1,'course':['gunman','new-year-jump'],'names':['最初','次'],'team':False,
                'turns':[{'i':0,'score':2510,'retired':False}],'round':0,'seed':812}
        page.evaluate('''([key,old])=>{
          localStorage.setItem(key,JSON.stringify(old));
          localStorage.setItem('outside-save','保持');
        }''',[KEY,legacy])
        page.reload()
        page.tap('#restore')
        expect(page.locator('#content')).to_contain_text('次 さんの番')
        page.tap('#back')
        page.locator('#pool button').first.tap()
        expect(page.locator('.game-guide h2')).to_have_text('弓道')
        page.tap('.game-guide .primary')
        page.locator('#picks .reorder').nth(1).tap()
        assert page.locator('#picks select').first.input_value()!='kyudo'
        course=['bowling','gunman','kyudo']
        for i,id in enumerate(course):page.locator('#picks select').nth(i).select_option(id)
        page.tap('#shelfLocal summary')
        page.fill('#shelfLocal input','春の交流会')
        page.tap('#shelfLocal .book-save button')
        assert read(COURSES)['rows']==[dict(title='春の交流会',course=course)]
        assert read(KEY)==legacy
        page.reload()
        page.tap('#shelfLocal summary')
        page.locator('#shelfLocal .book-record button').filter(has_text='春の交流会').tap()
        page.select_option('#mode','team')
        page.locator('#names input').first.fill('外に出さない')
        capture('course')
        page.tap('#create')
        assert read(KEY)['team'] and read(KEY)['course']==course
        print('PASS v1 restore, rule cards, rotation, saved course and team',flush=True)
        bowling(start())
        for _ in range(3):pass_turn()
        assert len(read(KEY)['turns'])==4 and read(STROKES)['rows']==[]
        page.select_option('.next-event select','billiards')
        page.tap('#content .primary')
        pass_turn()
        pool(start())
        pass_turn();pass_turn()
        assert read(KEY)['course']==['bowling','billiards','kyudo']
        page.tap('#content .primary')
        archery(start())
        for _ in range(3):pass_turn()
        expect(page.locator('.podium')).to_contain_text('チーム A 優勝')
        expect(page.locator('.gp-films')).to_be_visible()
        assert '外に出さない' not in page.locator('#shareText').text_content()
        awards=page.evaluate('window.gpAwards')
        assert len(awards)==1
        detail=awards[0]
        assert detail['local'] and detail['completed'] and detail['recorded']==3
        assert detail['retired']==0 and not detail['spectator'] and detail['players']==4
        assert detail['id']==read(KEY)['tournament'] and len(detail['id'])==36
        assert set(detail)=={'id','players','team','course','recorded','local','completed','retired','spectator'}
        page.tap('.gp-picture summary')
        expect(page.locator('.live-picture')).to_have_attribute('aria-pressed','true')
        for size in ['portrait','landscape','square']:
            page.select_option('.gp-picture select',size)
            expect(page.locator('.gp-picture .save')).to_have_attribute('download','asobiroom-grand-prix-'+size+'.png')
            if args.images:
                with page.expect_download() as dl:page.tap('.gp-picture .save')
                dl.value.save_as(args.images/(TAG+size+'.png'))
        capture('prize')
        for event in ['bowling','billiards','kyudo']:
            page.tap('[data-sport="'+event+'-best"]')
            expect(page.locator('.gp-replay')).to_have_attribute('data-phase','done')
            page.tap('.gp-replay header button')
        page.reload()
        page.tap('#restore')
        expect(page.locator('.podium')).to_be_visible()
        assert page.evaluate('window.gpAwards')==awards
        page.tap('#shuffle')
        assert read(KEY)['tournament']!=detail['id']
        assert len(read(ARCHIVE)['games'])==1 and '外に出さない' not in str(read(ARCHIVE))
        assert page.evaluate('localStorage.getItem("outside-save")')=='保持'
        assert not errors,errors
        print('PASS 10 strokes, touch, reload, interrupt, results, anonymous event, 3 images and 3 full replays',flush=True)
    except:
        print('FAIL',errors,flush=True)
        if args.images:page.screenshot(path=args.images/(TAG+'diagnosis.png'))
        raise
    finally:ctx.close()

with sync_playwright() as pw:
    expect.set_options(timeout=45000)
    flags=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if args.gl else ['--disable-webgl']
    browser=pw.chromium.launch(executable_path=args.browser,args=flags)
    play(browser)
    browser.close()
