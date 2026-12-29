"""Isolated cartography checks. Use the real plan and DOM, scripted progression."""
import sys
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

import os
from verify import new_page, ERRORS, SIZES


def survey(browser, out):
    p = new_page(browser, True, 'window.AudioContext=undefined')
    p.set_viewport_size(dict(width=812, height=375))
    p.evaluate("""()=>{
        document.getElementById('world').style.background='#192535';
        test.show('menu',test.expose());
    }""")
    cue = p.locator('#quietCaptions')
    assert cue.is_visible()
    assert cue.get_attribute('aria-pressed')=='true'
    assert p.evaluate('test.ux.prefs.captionMode')=='auto'
    assert p.evaluate('test.ux.prefs.captions') is True
    cue.tap()
    assert p.evaluate('test.ux.prefs.captions') is False
    cue.tap()
    assert p.evaluate('test.ux.prefs.captions') is True
    if out:
        p.screenshot(path=out/'muted.png')
    cue.tap()
    assert p.evaluate('test.ux.prefs.captions') is False
    p.evaluate("""()=>{
        test.play();
        test.set({time:1});
    }""")
    q = p.locator
    assert q('#miniature').is_hidden()
    q('#objective').tap()
    assert q('#atlas').is_visible()
    assert q('#mapRoom').text_content() == '1階　大聖堂'
    if out:
        p.screenshot(path=out/'start.png')
    p.keyboard.press('m')
    assert q('#hud').is_visible()
    assert p.evaluate("test.expose().time")==1
    q('#pause').tap()
    q('#pauseSettings').tap()
    q('[data-pane=picturePrefs]').tap()
    q('select[name=chart]').select_option('always')
    q('[data-pane=audioPrefs]').tap()
    assert q('select[name=captionMode]').input_value()=='off'
    q('select[name=captionMode]').select_option('on')
    assert p.evaluate('test.ux.prefs.captions') is True
    q('#options [data-close]').tap()
    q('#openAtlas').tap()
    assert q('#chartBack').text_content() == '一時停止へ戻る'
    q('#chartBack').tap()
    assert q('#pauseMenu').is_visible()
    q('#resume').tap()
    # Both openings are 11 m off axis. Even on the 74 px inset the
    # symbols should have an open middle, with a coloured stop each side.
    result = p.evaluate("""()=>{
        const s=test.expose();
        const z=s.player.z, t=s.time;
        test.set({player:{...s.player,z:3}, time:t+.2});
        const canvas=document.querySelector('#miniature canvas');
        const w=canvas.width;
        const ctx=canvas.getContext('2d');
        const image=ctx.getImageData(0,0,w,w).data;
        const ink=(x,y)=>{
          const u=Math.round(w*(.5+x/25)),v=Math.round(w*(.5+y/25));
          let count=0;
          for(let j=v-2;j<=v+2;j++)for(let i=u-2;i<=u+2;i++){
            const k=(j*w+i)*4;
            if(image[k]>187&&image[k+1]>158&&image[k+2]<192)count++;
          }
          return count>3;
        };
        const marks=[-11,11].map(x=>[-1.46,0,1.46].map(y=>ink(x,y)));
        test.set({player:{...s.player,z}, time:t});
        return marks;
    }""")
    assert result == [[True, False, True]]*2, result
    q('#miniature').tap()
    assert q('#atlas').is_visible()
    q('#more').tap()
    assert not q('#less').is_disabled()
    q('#whole').tap()
    assert q('#less').is_disabled()
    # The world origin is near the centre of level 1, inside the nave.
    q('#folio').tap()
    assert q('#unpin').is_visible()
    q('[data-story="2"]').tap()
    assert q('#pinInfo').text_content()=='目印　1階'
    assert q('#floorTabs .pinned').get_attribute('data-story') == '1'
    assert q('#lockLegend').is_hidden()
    q('#chartBack').tap()
    if out:
        p.screenshot(path=out/'bearing.png')
    p.keyboard.press('m')
    q('#unpin').tap()
    assert q('#floorTabs .pinned').count() == 0
    assert q('#unpin').is_hidden()
    p.keyboard.press('Escape')
    assert q('#hud').is_visible()
    p.evaluate("""async()=>{
        const {buildMap}=await import('./world/map.js');
        const m=buildMap();
        test.set({level:'easy',area:'彫像展示回廊',visited:new Set(m.rooms.map(o=>o.id)),
          player:{...test.expose().player,x:-14,z:2,y:0,room:'procession'},fragments:new Set([0,2]),found:2, time:7.45});
    }""")
    if out:
        p.screenshot(path=out/'mini.png')
    p.evaluate("""()=>{
        const p=test.expose().player;
        test.event('stoneFoot',{x:p.x+3,y:p.y+3.45,z:p.z+3,id:0,material:'stone'});
        test.event('escape',{});
    }""")
    assert q('#stoneSound').is_visible()
    if out:
        p.screenshot(path=out/'caption.png')
    p.evaluate("test.set({time:8.12})")
    assert q('#stoneSound').is_hidden()
    p.evaluate("""async()=>{
        const {buildMap}=await import('./world/map.js');
        const m=buildMap();
        for(const d of m.doors)if(d.lock==='key')test.event('locked',{...d,needs:'key',text:'古い鍵が必要だ'});
        test.event('locked',{...m.sites.find(q=>q.id==='winch'),needs:'gear',text:'歯車が欠けている'});
    }""")
    results=[]
    for w,h in SIZES:
        p.set_viewport_size(dict(width=w, height=h))
        pad=(44,21,0) if 800<=w<=940 and h<=450 else (0,0,0)
        if w<h and w<=430:
            pad=(0,34,47)
        p.evaluate("""([l,b,t])=>{
            for(const [name,v] of Object.entries({left:l,right:l,top:t,bottom:b})){
              document.body.style.setProperty('--'+name,v+'px');
            }
        }""",pad)
        p.keyboard.press('m')
        for level in [1,2,0]:
            q('[data-story="%d"]'%level).tap()
            p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
            assert q('#chartBack').is_visible()
            assert q('#lockLegend').is_visible() == (level!=2)
            if level!=2:
                assert q('#lockLegend span').text_content()=='未解除'
            issues=p.evaluate("""()=>{
              const by=id=>document.getElementById(id);
              const rect=id=>by(id).getBoundingClientRect();
              const outer=rect('atlas'),issues=[];
              for(const id of ['chart','folio','mapIndex','chartBack','floorTabs','mapScale','mapLegend','pinInfo']){
                const t=rect(id);
                if(t.x<outer.x-1||t.right>outer.right+1||t.y<outer.y-1||t.bottom>outer.bottom+1||t.width<24||t.height<8)
                  issues.push([id,'clips',t.toJSON()]);
                if(by(id).scrollWidth>by(id).clientWidth+1)issues.push([id,'wide',t.width,by(id).scrollWidth]);
              }
              const itinerary=by('itinerary');
              if(itinerary.scrollHeight>itinerary.clientHeight+2)issues.push(['guide clipped',itinerary.scrollHeight,itinerary.clientHeight]);
              if(getComputedStyle(by('chartBack'),'::before').display!=='none'){
                const button=by('chartBack'), range=document.createRange();
                range.selectNodeContents(button);
                if(range.getBoundingClientRect().width>rect('chartBack').width*.63)
                  issues.push(['button ornaments over text',range.getBoundingClientRect().width,rect('chartBack').width]);
              }
              if(rect('folio').height<135)issues.push(['folio','short',rect('folio').height]);
              for(const [a,b] of [['chart','mapIndex'],['floorTabs','itinerary'],['itinerary','chartFoot'],['chartFoot','chartBack']]){
                const u=rect(a),v=rect(b);
                if(Math.min(u.right,v.right)-Math.max(u.x,v.x)>1&&Math.min(u.bottom,v.bottom)-Math.max(u.y,v.y)>1)
                  issues.push(['overlap',a,b]);
              }
              return issues;
            }""")
            if issues:
                print('issues',w,h,level,issues,flush=True)
            results.append(dict(w=w,h=h,page=level,issues=issues))
            if out and (w in [667,812,1366,320,390,1920] and (level==1 or w==1366)):
                p.screenshot(path=out/('floor%d-%dx%d.png'%(level,w,h)))
        p.keyboard.press('m')
        assert q('#hud').is_visible()
    p.set_viewport_size(dict(width=844,height=390))
    p.evaluate("test.set({key:true,gear:true})")
    p.keyboard.press('m')
    assert q('#lockLegend span').text_content()=='解錠可'
    q('[data-story="0"]').tap()
    assert q('#lockLegend span').text_content()=='作動可'
    p.keyboard.press('m')
    p.evaluate("""async()=>{
        const {buildMap}=await import('./world/map.js');
        for(const d of buildMap().doors)if(d.lock==='key')test.event('unlock',d);
        test.event('lever',{id:'winch'});
    }""")
    p.evaluate("test.set({altar:true,lever:true,escape:true,level:'normal',time:63.5})")
    p.keyboard.press('m')
    assert q('#lockLegend').is_hidden()
    q('[data-story="0"]').tap()
    assert q('#lockLegend').is_hidden()
    if out:
        p.screenshot(path=out/'complete.png')
    p.keyboard.press('m')
    p.keyboard.press('Escape')
    p.keyboard.press('m')
    p.keyboard.press('Escape')
    assert q('#pauseMenu').is_visible()
    p.keyboard.press('Escape')
    assert q('#hud').is_visible()
    # Loss review cannot resume a dead run, change the recorded level,
    # or transfer a pin to the next randomized attempt.
    p.evaluate("test.finish(false)")
    assert q('#end.loss').is_visible() and q('#share').is_hidden()
    q('#trail').tap()
    assert q('#atlas[open]').is_visible()
    assert q('#atlasTitle').text_content()=='最後の足跡'
    assert q('#compassLabel').text_content()=='終点'
    assert q('#mapClue').text_content().startswith('逃げ道')
    q('[data-story="1"]').tap()
    q('#folio').tap()
    assert q('#unpin').is_visible()
    if out:
        p.screenshot(path=out/'review.png',animations='disabled')
    q('#chartBack').tap()
    assert q('#end.loss').is_visible() and q('#pauseMenu').is_hidden()
    q('#nextLevel').tap()
    assert q('[data-level=nightmare]').is_disabled()
    p.keyboard.press('m')
    assert q('#atlas').is_hidden()
    q('[data-level=easy]').tap()
    assert 'NORMAL' in q('#report').inner_text() and 'EASY' in q('#retry').inner_text()
    if out:
        p.screenshot(path=out/'next.png',animations='disabled')
    q('#retry').tap()
    p.evaluate("test.play()")
    assert p.evaluate("test.expose().level")=='easy'
    q('#objective').tap()
    assert q('#unpin').is_hidden()
    assert q('#compassLabel').text_content()=='現在地' and q('#atlasTitle').text_content()=='聖堂の地図'
    q('#chartBack').tap()
    p.evaluate("test.finish(true)")
    assert q('#trail').is_hidden() and q('#nextLevel').is_hidden()
    p.keyboard.press('m')
    assert q('#atlas').is_hidden() and q('#share').is_visible()
    p.reload()
    p.wait_for_function('!!window.test')
    assert p.evaluate('test.ux.prefs.chart')=='always'
    assert p.evaluate('test.ux.prefs.captionMode')=='on'
    assert p.evaluate('test.ux.prefs.captions') is True
    p.close()
    # A desktop user who was steering with the mouse should have the same
    # controls on return. A user of drag-only controls is never auto-locked.
    p = new_page(browser, False, 'window.AudioContext=undefined')
    p.evaluate('test.play()')
    p.keyboard.press('m')
    p.keyboard.press('m')
    assert p.evaluate("document.pointerLockElement===null")
    p.mouse.click(364,242)
    p.wait_for_function("document.pointerLockElement?.id==='hud'",timeout=2400)
    p.keyboard.down('w')
    p.keyboard.press('m')
    p.wait_for_function("document.pointerLockElement===null && document.querySelector('#atlas').open")
    assert not p.evaluate('!!test.ux.input.keys.KeyW')
    p.keyboard.up('w')
    p.keyboard.press('m')
    p.wait_for_function("document.pointerLockElement?.id==='hud'",timeout=2400)
    p.keyboard.press('p')
    p.wait_for_function("document.pointerLockElement===null && document.querySelector('#pauseMenu').open")
    p.locator('#resume').click()
    p.wait_for_function("document.pointerLockElement?.id==='hud'",timeout=2400)
    p.close()
    if out:
        (out/'surfaces.json').write_text(json.dumps(results,indent=2))
    assert not ERRORS, ERRORS
    assert all(not r['issues'] for r in results)
    print('PASS 3 floor tabs in',len(SIZES),'viewports, pin, zoom, HUD, pause, keyboard and setting persistence')


if __name__=='__main__':
    out=Path(sys.argv[1]) if len(sys.argv)>1 else None
    if out:
        out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'))
        survey(b,out)
        b.close()
