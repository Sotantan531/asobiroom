"""python -B ops/next/shogi/browser.py PRIVATE_REFRESH_JSON PRIVATE_FEATURES_MJS LOCAL_SCREENSHOTS"""
import json
import os
from pathlib import Path
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'table-core'))
from isolated import Suite, snapshot, expect

KEY='asobiroom.dev.shogi.study.v1'
SIZES=[(320,568),(568,320),(390,844),(844,390),(1366,768),(1440,900),(1920,1080),(768,1024),(1024,768)]
for w,h in [(375,667),(393,852),(430,932)]:
    SIZES.extend([(w,h),(h,w)])


def layout(page):
    issues=page.evaluate("""()=>{
      const issues=[];
      for(const e of document.querySelectorAll('.panel:not([hidden]),#scene,.salon-row button')){
        const r=e.getBoundingClientRect();
        if(!r.width||!r.height)continue;
        if(r.x<-1||r.right>innerWidth+1||r.y<-1||r.bottom>innerHeight+1||e.scrollWidth>e.clientWidth+2||
           e.id!=='result'&&e.scrollHeight>e.clientHeight+2)
          issues.push([e.id,r.x,r.y,r.width,r.height,e.scrollWidth,e.scrollHeight]);
      }
      return issues;
    }""")
    assert not issues, issues


def point(p,i,phone=False):
    x,y=p.evaluate("""async i=>{
      const {camera}=await import('/dev/refresh/shogi/movement.js?v=20261220');
      const {point}=await import('/dev/refresh/shogi/craft.js?v=20261220');
      const b=document.querySelector('#scene').getBoundingClientRect();
      const [x,y]=camera(b.width,b.height,1.296,0).xy(...point(i));
      return [x+b.x,y+b.y];
    }""",i)
    (p.touchscreen.tap if phone else p.mouse.click)(x,y)


def wait_board(p):
    p.evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))')


def layouts(suite,browser,out,size,gl=True):
    w,h=size
    phone=min(size)<600
    with suite.tab(browser,'shogi',size) as p:
        tag=str(w)+'x'+str(h)
        tap=p.tap if phone else p.click
        def shot(name):
            if w in (320,568,390,844,1366):
                snapshot(p,out/(tag+'-'+name+'.png'))
            layout(p)
        expect(p.locator('#start')).to_be_enabled()
        expect(p.locator('#loading')).to_be_hidden()
        if gl:
            expect(p.locator('#pieces')).to_be_visible()
        shot('home')
        tap('#shogiTsume')
        p.select_option('#salonList','0')
        tap('#tsumeHint')
        shot('tsume')
        point(p,11,phone)
        expect(p.locator('#salonComment')).to_contain_text('正解')
        tap('#tsumeRetry')
        tap('#tsumeAnswer')
        tap('#salonEnd')
        expect(p.locator('#salonComment')).to_contain_text('詰み')
        shot('proof')
        tap('#salonExit')
        tap('#shogiOpening')
        tap('#salonNext')
        tap('#salonNext')
        expect(p.locator('#salonComment')).to_contain_text('角道')
        shot('opening')
        tap('#salonEdit')
        tap('#editClear')
        p.select_option('#editPiece','G')
        tap('#editAdd')
        expect(p.locator('#editHands')).to_contain_text('金')
        tap('#editRemove')
        wait_board(p)
        point(p,33,phone)
        shot('edit')
        tap('#editApply')
        tap('#salonSave')
        expect(p.locator('#salonComment')).to_contain_text('保存しました')
        assert json.loads(p.evaluate('k=>localStorage.getItem(k)',KEY))['items'][0]['origin'].split()[0]=='4k4/9/9/6G2/9/9/9/9/4K4'
        tap('#salonExit')
        p.select_option('#timeControl','180/30')
        tap('label:has([value=local])')
        tap('#start')
        expect(p.locator('#near time')).to_be_visible()
        shot('play')
        wait_board(p)
        point(p,56,phone)
        point(p,47,phone)
        expect(p.locator('#turn')).to_contain_text('後手')
        tap('#undo')
        expect(p.locator('#turn')).to_contain_text('先手')
        tap('#record')
        expect(p.locator('#lines')).to_contain_text('開始局面')
        tap('#close')
        tap('#resign')
        tap('#confirmResign')
        expect(p.locator('#resultReason')).to_contain_text('投了')
        tap('#retry')
        expect(p.locator('#turn')).to_contain_text('先手')
        print('PASS viewport / input / puzzle / editor / timer / undo / retry',size,flush=True)


def match(suite,browser,out,size):
    phone=min(size)<600
    with suite.tab(browser,'shogi',size) as p:
        tap=p.tap if phone else p.click
        tap('label:has([value=local])')
        tap('#start')
        wait_board(p)
        # Seven real legal moves including two declined promotions and a
        # captured gold dropped for mate. No game functions are overridden.
        line=[(56,47),(4,13),(64,24),(5,4),(24,4),(6,15),('G',14)]
        for n,(start,end) in enumerate(line,1):
            expect(p.locator('#resign')).to_be_enabled()
            if isinstance(start,str):
                tap('#bottomHand [data-drop='+start+']')
            else:
                point(p,start,phone)
            point(p,end,phone)
            if n in (3,5):
                tap('#promoteNo')
            if n<7:
                expect(p.locator('#moves')).to_have_text(str(n)+'手')
        expect(p.locator('#resultReason')).to_contain_text('詰み')
        tag=str(size[0])
        snapshot(p,out/(tag+'-mate.png'))
        before=p.evaluate('k=>localStorage.getItem(k)',KEY)
        record=json.loads(before)['items'][0]
        assert record['moves']==['7g7f','5a5b','8h3c','4a5a','3c5a','3a3b','G*4b'],record
        tap('#prev')
        tap('#next')
        tap('#shogiReview')
        expect(p.locator('#salonPly')).to_contain_text('7手目')
        expect(p.locator('#salonComment')).not_to_contain_text('比較しています')
        snapshot(p,out/(tag+'-review.png'))
        layout(p)
        tap('#salonBegin')
        tap('#salonAuto')
        expect(p.locator('#salonPly')).to_contain_text('1手目')
        tap('#salonAuto')
        tap('#salonBegin')
        wait_board(p)
        point(p,60,phone)
        point(p,51,phone)
        expect(p.locator('#salonTitle')).to_have_text('分岐検討')
        expect(p.locator('#salonTry')).to_be_enabled()
        tap('#salonTry')
        tap('#salonRevert')
        tap('#salonEnd')
        expect(p.locator('#salonPly')).to_contain_text('7手目')
        tap('#salonFile')
        with p.expect_download() as download:
            tap('#salonDownload')
        text=Path(download.value.path()).read_text()
        assert 'G*4b' in text and '7手目' in text
        tap('#salonImport')
        p.fill('#salonTextArea',text.replace('G*4b','P*1a'))
        tap('#salonTextApply')
        expect(p.locator('#salonTextStatus')).to_contain_text('合法')
        p.fill('#salonTextArea',text)
        tap('#salonTextApply')
        expect(p.locator('#salonPly')).to_contain_text('7手目')
        tap('#salonExit')
        tap('#retry')
        p.reload()
        tap('#shogiArchive')
        expect(p.locator('#salonPly')).to_contain_text('7手目')
        assert p.evaluate('k=>localStorage.getItem(k)',KEY)==before
        print('PASS full 7-move mate / capture / drop / review / branch / USI / reload',size,flush=True)


def more(suite,browser,out):
    with suite.tab(browser,'shogi',(390,844)) as p:
        p.click('#shogiTsume')
        p.select_option('#salonList','20')
        wait_board(p)
        point(p,29,True)
        point(p,2,True)
        expect(p.locator('#salonPly')).to_contain_text('2手目')
        p.tap('#salonHand [data-type=B]')
        point(p,10,True)
        expect(p.locator('#salonComment')).to_contain_text('正解')
        p.select_option('#salonList','40')
        wait_board(p)
        point(p,31,True)
        point(p,14,True)
        expect(p.locator('#salonPly')).to_contain_text('2手目')
        p.tap('#salonHand [data-type=G]')
        point(p,23,True)
        expect(p.locator('#salonPly')).to_contain_text('4手目')
        p.tap('#salonHand [data-type=L]')
        point(p,14,True)
        expect(p.locator('#salonComment')).to_contain_text('正解')
        snapshot(p,out/'tsume-five.png')
        p.tap('#salonExit')
        p.tap('#shogiArchive')
        p.tap('#salonEdit')
        p.tap('#editSFEN')
        p.fill('#salonTextArea','9/4k4/9/9/2P6/2P6/9/9/4K4 b - 1')
        p.tap('#salonTextApply')
        expect(p.locator('#salonTextStatus')).to_contain_text('二歩')
        p.tap('#salonTextClose')
        p.tap('#editBack')
        p.tap('#salonExit')
        p.select_option('#timeControl','0/10')
        p.tap('#start')
        expect(p.locator('#near time')).to_contain_text('秒読')
        p.tap('#record')
        const=p.text_content('#near time')
        p.wait_for_timeout(1400)
        assert p.text_content('#near time')==const
        p.tap('#close')
        expect(p.locator('#resultReason')).to_contain_text('時間切れ')
        print('PASS 3- and 5-ply puzzles, nifu rejected, byoyomi pause and flag fall',flush=True)
    with suite.tab(browser,'shogi',(1366,768),motion=True) as p:
        p.locator('#level').press('End')
        p.click('#start')
        p.wait_for_timeout(400)
        point(p,56)
        point(p,47)
        expect(p.locator('#moves')).to_have_text('2手')
        expect(p.locator('#undo')).to_be_enabled()
        p.click('#undo')
        p.locator('#scene').focus()
        p.keyboard.press('ArrowLeft')
        p.keyboard.press('Enter')
        p.keyboard.press('ArrowUp')
        p.keyboard.press('Enter')
        expect(p.locator('#moves')).to_have_text('2手')
        expect(p.locator('#undo')).to_be_enabled()
        snapshot(p,out/'cpu.png')
        print('PASS level 20, unchanged motion, undo and keyboard CPU',flush=True)


def run():
    suite=Suite(sys.argv[1],sys.argv[2],['shogi'])
    out=Path(sys.argv[3])
    engine=os.getenv('BROWSER','chromium')
    with suite.browser(engine) as b:
        for size in SIZES[int(os.getenv('START',0)):int(os.getenv('END',len(SIZES)))]:
            layouts(suite,b,out,size)
        if os.getenv('VIEWS_ONLY'):
            return
        if not os.getenv('EXTRA_ONLY'):
            match(suite,b,out,(1366,768))
            match(suite,b,out,(390,844))
        more(suite,b,out)
    with suite.browser(engine,gl=False) as b:
        layouts(suite,b,out/'cpu-drawing',(375,667),gl=False)


if __name__=='__main__':
    run()
