"""Playwright integration with the genuine client and NEXT book / challenge URL.
A local, in-memory clock driver advances actual deliveries synchronously between
renderings; on ordinary DEV there is no driver. No fabricated match outcomes.
"""
from offline import engine, client, package, capture, ROOT
from check import GAME, KEY, launch
from playwright.sync_api import expect


def integrated():
    files, assets=package(GAME,False)
    for path in (ROOT/'ops/next/core').iterdir():
        if path.suffix in ['.js','.css']:
            files['next/core/'+path.name]=path.read_text()
    html=files['bowling/index.html']
    files['bowling/index.html']=html.replace('<head>', '<head><script src="/dev/refresh/next/core/start.js" data-game="bowling"></script>')
    files['bowling/game.js'] += """
    globalThis.__drive = (finish=true) => {
      let n=0;
      while(state!=='ended' && n++<25) {
        if (state==='ready') bowl(manual());
        while(state==='rolling') tick(.05);
        if(waiting()) skip();
        if(!finish) break;
      }
      return {state, total:match.card.total, rolls:club.shots.length, wear:club.wear.map(t=>t?.passes),oil:club.oil};
    };"""
    return files, assets


if __name__=='__main__':
    pkg=integrated()
    with engine() as browser, client(browser,GAME,pkg,(1024,768),flat=True) as p:
        launch(p,'solo')
        p.evaluate("localStorage.setItem('asobiroom-bowling-best','233')")
        p.click('[data-club=tour]')
        expect(p.locator('#modeSetting')).to_have_value('tour')
        scores=[]
        for i,oil in enumerate(['house','short','long']):
            if i==1:
                p.click('#endSettings')
                p.reload()
                launch(p,'tour')
                expect(p.locator('#clubNote')).to_contain_text('続きから')
            p.click('#newGame' if i<2 else '#again')
            result=p.evaluate('__drive()')
            scores.append(result['total'])
            assert result['state']=='ended'
            assert result['wear'][0]==result['rolls'] and result['oil']==oil
            save=p.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
            assert save['resume']==(scores if i<2 else [])
            assert p.evaluate("localStorage.getItem('asobiroom-bowling-best')")=='233'
            print('PASS tour',i+1,result,flush=True)
            capture(p,'bowling-tour-'+str(i+1))
        assert save['best']['tour']==sum(scores)
        p.wait_for_function("AsobiNext.book().n===1")
        p.get_by_text('縦動画を保存',exact=True).click()
        video=p.locator('[data-next-modal] video')
        expect(video).to_be_visible(timeout=25000)
        expect(video).to_have_js_property('videoWidth',720,timeout=12000)
        expect(video).to_have_js_property('videoHeight',1280)
        with p.expect_download() as received:
            p.get_by_text('動画を保存',exact=True).click()
        file=received.value
        assert file.path().stat().st_size>10000
        print('PASS export 720x1280',file.path().stat().st_size,flush=True)
        video.evaluate('v=>v.currentTime=0.4')
        p.wait_for_timeout(700)
        capture(p,'bowling-movie')
        p.locator('[data-next-modal] button.close').click()
        p.get_by_text('挑戦状を送る',exact=True).click()
        url=p.get_by_label('招待URL').input_value()
        assert '#ch=' in url
        p.goto(url)
        p.reload()
        p.wait_for_function("typeof window.__drive==='function'")
        expect(p.locator('#modeSetting')).to_have_value('tour')
        expect(p.locator('#clubNote')).to_contain_text('挑戦記録 '+str(sum(scores)))
        expect(p.locator('main')).to_have_attribute('data-screen','menu')
        p.click('[data-club=hundred]')
        expect(p.locator('#clubDuel')).to_be_visible()
        p.select_option('#modeSetting','practice')
        p.click('#newGame')
        p.click('#scoreDetails')
        p.check('#laneLabOn')
        capture(p,'bowling-lab')
        p.click('#closeScore')
        p.evaluate("document.querySelector('#manualSpin').value=.35")
        for i in range(3):
            result=p.evaluate('__drive(false)')
            assert result['state']=='ready' and result['wear'][0]==i+1
        p.click('#oil')
        p.click('#shotMetrics')
        capture(p,'bowling-wear')
        expect(p.locator('.laneReport')).to_contain_text('計3投')
        expect(p.locator('.laneReport')).to_contain_text('360 rpm')
        p.click('#closeScore')
        p.click('#replay')
        p.click('#stopReplay')
        assert p.evaluate('club => AsobiNext.book().n')==1
        print('PASS resume / cumulative score / no PB leakage / manual invitation / practice wear / replay',flush=True)
