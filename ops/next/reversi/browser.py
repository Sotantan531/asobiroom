"""python -B ops/next/reversi/browser.py REFRESH_JSON FEATURES_MJS SCREENSHOT_DIR
All IO is intercepted. Only local Chromium contexts and local DEV fixtures.
"""
import json
import os
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'table-core'))
from isolated import Suite, snapshot, expect

KEY='asobiroom.dev.reversi.study.v1'
PUZZLE='asobiroom.dev.reversi-puzzle.study.v1'
TEST_SIZES=[(1920,1080),(1440,900),(1366,768),(768,1024),(1024,768)]
for w,h in [(320,568),(375,667),(390,844),(393,852),(430,932)]:
    TEST_SIZES.extend([(w,h),(h,w)])


def layout(page):
    failures=page.evaluate("""()=>{
      let bad=[];
      for(const e of document.querySelectorAll('.panel:not([hidden]), #scene, .desk-row button')){
        const r=e.getBoundingClientRect();
        if(!r.width || !r.height) continue;
        if(r.x<-1 || r.right>innerWidth+1 || r.y<-1 || r.bottom>innerHeight+1 ||
             e.clientWidth+2<e.scrollWidth || (e.id!=='result' && e.clientHeight+2<e.scrollHeight))
          bad.push([e.id,r.x,r.y,r.width,r.height,e.scrollWidth,e.scrollHeight]);
      }
      return bad;
    }""")
    assert not failures, failures


def first_move(p):
    p.keyboard.press('h')
    p.keyboard.press('Enter')


def position(p, i):
    return p.evaluate("""async i=>{
      const {projection,spot}=await import('/dev/refresh/reversi/motion.js?v=20261220');
      const box=document.querySelector('#scene').getBoundingClientRect();
      const view=projection(box.width,box.height,1.224,0);
      const [x,y]=view.xy(...spot(i));
      return [x+box.left,y+box.top];
    }""",i)


def saved(p):
    return p.evaluate('k=>localStorage.getItem(k)',KEY)


def check(suite, browser, size, out, gl=True):
    w,h=size
    mobile=min(size)<600
    with suite.tab(browser,'reversi',size) as p:
        tap=p.tap if mobile else p.click
        tag=str(w)+'x'+str(h)
        expect(p.locator('#start')).to_be_enabled()
        expect(p.locator('#loading')).to_be_hidden()
        if gl:
            expect(p.locator('#table')).to_be_visible()
        capture=w in (320,568,390,1366,844,1024)
        def snap(name):
            if capture:
                snapshot(p,out/(tag+'-'+name+'.png'))
            layout(p)
        snap('home')
        tap('#dailyOpen')
        expect(p.locator('#dailyGoal')).to_contain_text('勝てる')
        snap('puzzle')
        tap('#dailyReplay')
        expect(p.locator('#studyAuto')).to_have_text('停止')
        tap('#studyEnd')
        expect(p.locator('#studyComment')).to_contain_text('双方最善')
        snap('solution')
        tap('#dailyRetry')
        tap('#dailyHint')
        tap('#dailyHint')
        # Use the hint to find the square, not a substitute move handler.
        tip=p.inner_text('#studyComment')
        index=(int(tip[1])-1)*8+ord(tip[0])-65
        x,y=position(p,index)
        (p.touchscreen.tap if mobile else p.mouse.click)(x,y)
        expect(p.locator('#studyComment')).to_contain_text('正解')
        assert p.evaluate('k=>!!localStorage.getItem(k)',PUZZLE)
        tap('#dailyNext')
        tap('#studyClose')
        expect(p.locator('#dailyOpen')).to_contain_text('✓')
        assert saved(p) is None
        tap('#studyOpen')
        first_move(p)
        expect(p.locator('#studyPly')).to_contain_text('D3')
        expect(p.locator('#studyComment')).to_contain_text('好手')
        snap('analysis')
        tap('#studySuggest')
        expect(p.locator('#studyPly')).not_to_contain_text('D3')
        tap('#studyFiles')
        tap('#recordSave')
        expect(p.locator('#recordNote')).to_contain_text('保存しました')
        tap('#sheetClose')
        tap('#studyRevert')
        expect(p.locator('#studyPly')).to_have_text('初期配置')
        tap('#studyClose')
        tap('#cameraOpen')
        p.select_option('#woodChoice','ebony')
        tap('#cameraFlip')
        p.locator('#zoom').press('End')
        expect(p.locator('#zoomText')).to_have_text('180%')
        tap('#cameraReset')
        snap('camera')
        tap('#cameraClose')
        p.locator('label:has(input[value=local])').click()
        tap('#start')
        expect(p.locator('#status')).to_contain_text('黒の番')
        snap('play')
        x,y=position(p,19)
        (p.touchscreen.tap if mobile else p.mouse.click)(x,y)
        expect(p.locator('#status')).to_contain_text('白の番')
        tap('#undo')
        expect(p.locator('#status')).to_contain_text('黒の番')
        tap('#viewOptions')
        tap('#cameraTop')
        tap('#cameraClose')
        first_move(p)
        expect(p.locator('#status')).to_contain_text('白の番')
        p.keyboard.press('Escape')
        tap('#studyOpen')
        expect(p.locator('#studyPly')).to_contain_text('1手目')
        tap('#studyClose')
        tap('#resume')
        expect(p.locator('#status')).to_contain_text('白の番')
        assert len(json.loads(saved(p))['items'])==1
        print('PASS view / controls / study / return', tag, flush=True)


def complete(suite,browser,out,size):
    mobile=min(size)<600
    with suite.tab(browser,'reversi',size) as p:
        tap=p.tap if mobile else p.click
        tap('label:has(input[value=local])')
        tap('#start')
        p.wait_for_function("document.querySelector('#status').textContent.includes('番')")
        for n in range(1,61):
            first_move(p)
            p.wait_for_function("""n=>{
              if(document.body.dataset.page==='result') return true;
              return document.querySelector('#moves').textContent.includes('第'+n+'手') &&
                !document.querySelector('#undo').disabled;
            }""",arg=n)
            if p.evaluate("document.body.dataset.page==='result'"):
                break
        assert p.evaluate("document.body.dataset.page==='result'")
        state=saved(p)
        row=json.loads(state)['items'][0]
        assert row['kind']=='local' and len(row['moves'])==n
        tag=str(size[0])
        snapshot(p,out/(tag+'-result.png'))
        tap('#studyResult')
        expect(p.locator('#studyComment')).not_to_contain_text('比較しています')
        snapshot(p,out/(tag+'-report.png'))
        layout(p)
        tap('#studySwing')
        tap('#studyBegin')
        tap('#studyAuto')
        expect(p.locator('#studyPly')).to_contain_text('1手目')
        tap('#studyAuto')
        tap('#studyEnd')
        tap('#studyFiles')
        with p.expect_download() as info:
            tap('#recordExport')
        text=Path(info.value.path()).read_text()
        assert text.count('枚返し')==n and 'D3' in text
        tap('#sheetClose')
        tap('#studyClose')
        tap('#highlight')
        tap('#highlight')
        tap('#retry')
        expect(p.locator('#status')).to_contain_text('黒の番')
        assert saved(p)==state
        p.reload()
        tap('#studyOpen')
        expect(p.locator('#studyPly')).to_contain_text(str(n)+'手目')
        assert saved(p)==state
        print('PASS full match, playback, export, retry, reload',size,n,'moves',flush=True)


def cpu(suite,browser,out):
    with suite.tab(browser,'reversi',(390,844),motion=True) as p:
        p.locator('#difficulty').press('End')
        expect(p.locator('#levelOut')).to_contain_text('20')
        p.click('#start')
        p.wait_for_timeout(400)
        first_move(p)
        expect(p.locator('#moves')).to_contain_text('第2手')
        expect(p.locator('#undo')).to_be_enabled()
        snapshot(p,out/'cpu.png')
        p.click('#undo')
        expect(p.locator('#moves')).to_have_text('最初の一手')
        p.set_viewport_size({'width':844,'height':390})
        first_move(p)
        expect(p.locator('#moves')).to_contain_text('第2手')
        expect(p.locator('#undo')).to_be_enabled()
        print('PASS CPU level 20, undo, rotation and normal motion',flush=True)


def corrupt(suite,browser):
    with suite.tab(browser,'reversi',(375,667)) as p:
        p.evaluate("k=>localStorage.setItem(k,'{bad')",KEY)
        p.click('#studyOpen')
        first_move(p)
        p.click('#studyFiles')
        p.click('#recordSave')
        expect(p.locator('#recordNote')).to_contain_text('保存できない')
        assert saved(p)=='{bad'
        print('PASS malformed archive untouched',flush=True)


def run():
    suite=Suite(sys.argv[1],sys.argv[2],['reversi'])
    out=Path(sys.argv[3])
    quick=os.getenv('QUICK')
    start=int(os.getenv('START',0))
    engine=os.getenv('BROWSER','chromium')
    with suite.browser(engine) as b:
        for size in ([(320,568),(568,320),(390,844),(1366,768)] if quick else TEST_SIZES[start:]):
            check(suite,b,size,out)
        if os.getenv('VIEWS_ONLY'):
            return
        complete(suite,b,out,(1366,768))
        complete(suite,b,out,(390,844))
        cpu(suite,b,out)
        corrupt(suite,b)
    with suite.browser(engine,gl=False) as b:
        check(suite,b,(375,667),out/'cpu-drawing',False)


if __name__=='__main__':
    run()
