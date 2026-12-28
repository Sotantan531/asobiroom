"""Crossing, end-to-end sharing, network failures and preserved demo links."""
import base64
import json
import re
import struct
from urllib.parse import urlsplit
from portal_fixture import cases,sample,mount,activate,state,step,start,fire,click,quick,shot,wait,enter
from menu_checks import layout,resize


def transitions(p,out,n,capture=False):
    now=state(p)
    if now['phase']=='travel':
        assert n in (0,3,6,9)
        before=step(p,0,'travel')
        assert before['stats']['area']==max(0,n//3-1)
        dt=825 if n==0 else 1225
        half=step(p,dt,'travel')
        assert half['stats']['area']==n//3 and half['left'] is None
        prompt=p.locator('#arrival b').text_content()
        assert prompt==('星読みの大鯨' if n==9 else 'LEVEL '+str(1+n//3))
        if capture:shot(p,out,'crossing-'+str(n))
        if n==3:
            click(p,'#pause')
            step(p,9000,'pause')
            click(p,'#resume')
        step(p,dt,'intro')
    intro=state(p,'intro')
    assert intro['index']==n
    if n==9:
        step(p,2690,'intro')
        if capture:shot(p,out,'star-keeper')
        row=step(p,1310,'play')
    else:row=step(p,2400,'play')
    assert row['mission']=='route' and row['left']==16000 and row['stats']['area']==n//3
    return row


def card(p,out):
    click(p,'#review-cmd button:has-text("旅の一枚")')
    p.locator('#letter canvas').wait_for()
    p.locator('#letter button.orange:enabled').wait_for()
    assert not p.locator('#letter input[type=checkbox]').is_checked()
    for n,dims in enumerate([(1080,1080),(1080,1920),(1200,630)]):
        if n: p.locator('.press-sizes button').nth(n).click()
        p.locator('#letter button.orange:enabled').wait_for()
        qr=p.evaluate("""async n=>{
          const canvas=document.querySelector('#letter canvas'), {width:w,height:h}=canvas;
          const {matrix}=await import('/dev/refresh/next/core/qr.js');
          const data=matrix(location.origin+location.pathname);
          if(data.length!==41)return false;
          const step=[4,6,3][n],size=step*49;
          const x=w-size-(n===2?23:44),y=h-size-(n===2?21:42);
          const color=canvas.getContext('2d').getImageData(x,y,size,size).data;
          for(let r=0;r<49;r++)for(let c=0;c<49;c++){
            const expected=Boolean(data[r-4]?.[c-4]);
            const b=color[4*((r*step+1)*size+c*step+1)];
            if((b<26)!==expected)return false;
          }
          return true;
        }""",n)
        assert qr,n
        with p.expect_download() as event:click(p,'#letter button.orange')
        path=out/('card-'+str(n)+'.png')
        event.value.save_as(path)
        png=path.read_bytes()
        assert png[:8]==bytes.fromhex('89504e470d0a1a0a') and struct.unpack('>II',png[16:24])==dims
        assert b'127.0.0.1' not in png
        print('Image',dims,len(png),'QR grid verified',flush=True)
    shot(p,out,'letter')
    p.keyboard.press('Escape')
    assert p.locator('#result').is_visible() and p.locator('#stage canvas:not(.effects)').count()==1


def crossing(browser,root,out):
    with sample(browser,root,out,w=390,h=844) as (p,_):
        p.locator('#mode').select_option('5')
        p.locator('#names input').first.fill('テスト一番')
        activate(p,'daily')
        click(p,'#launch-route')
        wait(p,'travel')
        courses=[];seen=[];points=0
        for n in range(10):
            q=transitions(p,out,n,True)
            courses.append(q['course'])
            seen.append(q['word'])
            assert q['lives']==(5 if n<=1 else 4)
            if n==1:
                step(p,16000,'hit')
                step(p,1200,'ready')
                assert 'プレイヤー2' in p.locator('#turn h2').text_content()
                click(p,'#ready');wait(p,'intro')
                before=start(p)
                assert before['word']==q['word'] and before['course']==q['course']
            if n==4:
                fire(p,'ああああああ',False)
            ms=15999 if n==2 else n*233
            step(p,ms,'play')
            if n in (0,3,6,9):
                enter(p,q['reading'])
                step(p,269,'play')
                shot(p,out,'reading-'+str(n))
                quick(p,'#go');step(p,500,'win')
                ms+=269
            else:fire(p)
            points+=1000+(0 if n in (1,4) else 240)+(16000-ms-(500 if n==4 else 0))//100
            if n==9:
                step(p,2200,'win')
                shot(p,out,'burst')
                step(p,2300,'result')
            else:step(p,1500)
        assert len(set(courses))==4 and len(set(seen))==10
        assert p.locator('#team p').count()==5 and p.locator('#review>div').count()==10
        assert p.locator('.route-score').inner_text()==f'{points:,} 点'
        print('Five travelers:',courses,'score',points,flush=True)
        shot(p,out,'route-result')
        click(p,'#review-cmd button:has-text("挑戦状")')
        link=p.locator('[data-next-modal] input')
        link.wait_for()
        url=link.input_value()
        assert url.startswith(root+mount+'#ch=')
        invite=json.loads(base64.urlsafe_b64decode(urlsplit(url).fragment[3:]+'==='))
        assert invite['params']['crew']==5 and invite['score']==points and invite['mode']=='traveler-route'
        assert 'テスト' not in json.dumps(invite,ensure_ascii=False)
        click(p,'[data-next-modal] button.close')
        card(p,out)
        click(p,'#retry')
        retry=wait(p,'travel')
        assert retry['index']==0 and retry['lives']==5 and retry['course']==courses[0]
        assert retry['word']==seen[0]
        assert not p.evaluate("Object.keys(localStorage).some(k=>k.startsWith('kt.')||k.startsWith('asobiroom:next'))")
    # A separate authenticated context receives only the URL. No saved state,
    # no shared browser cache, and no practice result recorded.
    with sample(browser,root,out,w=844,h=390,ready=False) as (p,_):
        p.goto(root+mount+'?test=1'+url[url.index('#'):])
        p.locator('#to-invite').wait_for()
        activate(p,'invite')
        assert str(points) in p.locator('.route-facts').inner_text()
        assert '対象外' in p.locator('.route-sheet').inner_text()
        click(p,'#launch-route')
        wait(p,'travel')
        for n,word in enumerate(seen):
            row=transitions(p,out,n)
            assert row['word']==word and row['course']==courses[n] and row['lives']==5
            fire(p)
            step(p,4500 if n==9 else 1500)
        assert '達成' in p.locator('#accolades').inner_text()
        assert '対象外' in p.locator('#accolades').inner_text()
        assert p.locator('#review-cmd button').count()==0
        shot(p,out,'challenge-result')
        click(p,'#result .back')
        activate(p,'study')
        assert p.locator('.book-total b').all_text_contents()==['0 / 459','0','0','0']
        click(p,'#atlas-back')
        activate(p,'daily')
        assert '未挑戦' in p.locator('.route-facts').inner_text()
        assert not p.evaluate('localStorage.length')
        altered=invite.copy()
        altered['seed']+=13
        invalid='#ch='+base64.urlsafe_b64encode(json.dumps(altered).encode()).decode().strip('=')
        p.goto(root+mount+'?test=1&fresh=1'+invalid)
        p.wait_for_function('!!window.kt')
        assert p.locator('#to-invite').is_hidden()


def failure(browser,root,out):
    with sample(browser,root,out,w=844,h=390) as (p,err):
        block=re.compile(r'/ship[0-3]\.glb$')
        activate(p,'daily')
        p.route(block,lambda route:route.abort('failed'))
        click(p,'#launch-route')
        p.locator('#load button:has-text("もう一度読み込む")').wait_for()
        assert '読み込めません' in p.locator('#load').inner_text()
        p.unroute(block)
        click(p,'#load button:has-text("もう一度読み込む")')
        wait(p,'travel')
        for n in range(3):
            q=transitions(p,out,n)
            if n==2:
                p.route(block,lambda route:route.abort('failed'))
            fire(p)
            step(p,1500)
        assert state(p,'loading')['index']==3
        assert '次のエリア' in p.locator('#load').inner_text()
        before=state(p,'loading')
        step(p,80000,'loading')
        assert p.locator('#load button').count()==2
        p.unroute(block)
        click(p,'#load button:has-text("もう一度読み込む")')
        wait(p,'travel')
        after=transitions(p,out,3)
        assert after['lives']==before['lives']==5 and after['word']==before['word']
        assert after['course']!=before['course']
        assert after['left']==16000
        assert err and all(isinstance(k,str) and 'Failed to load resource' in k for k in err),err
        print('Expected network aborts',len(err),flush=True)
        err.clear()


def dates(browser,root,out):
    with sample(browser,root,out,w=1366,h=768,touch=False) as (p,_):
        p.evaluate("Date.now=()=>Date.parse('2026-08-01T14:59:59.500Z')")
        activate(p,'daily')
        assert '2026.08.01' in p.locator('.route-sheet').inner_text()
        p.evaluate("Date.now=()=>Date.parse('2026-08-01T15:00:01.500Z')")
        p.wait_for_function("document.querySelector('.route-sheet').innerText.includes('2026.08.02')")
        click(p,'#launch-route')
        row=wait(p,'travel')
        p.evaluate("Date.now=()=>Date.parse('2026-08-02T15:00:01.500Z')")
        for n in range(5):
            state_now=start(p)
            assert state_now['day']==row['day'] and state_now['word']==row['word']
            step(p,16000,'hit')
            step(p,1200,'result' if n==4 else 'ready')
            if n!=4:
                quick(p,'#ready'); wait(p,'intro')
        assert '2026.08.02' in p.locator('#route').inner_text()
        click(p,'#retry')
        p.locator('.route-sheet').wait_for()
        assert '2026.08.03' in p.locator('.route-sheet').inner_text()
        assert '未挑戦' in p.locator('.route-facts').inner_text()
        click(p,'#launch-route')
        assert wait(p,'travel')['day']==row['day']+1


def layouts(browser,root,out):
    issues={}
    with sample(browser,root,out) as (p,_):
        activate(p,'daily')
        click(p,'#launch-route')
        wait(p,'travel')
        for n in range(10):
            q=transitions(p,out,n)
            if n==9:
                step(p,7300,'play')
                enter(p,q['reading'])
                step(p,265,'play')
                issues['boss']=layout(p,out,'boss')
                quick(p,'#go');step(p,500,'win')
            else: fire(p)
            step(p,4500 if n==9 else 1500)
        issues['crossing']=layout(p,out,'crossing')
        resize(p,390,844)
        click(p,'#review-cmd button:has-text("旅の一枚")')
        p.locator('#letter button.orange:enabled').wait_for()
        issues['print']=layout(p,out,'print')
        assert not any(issues.values()),issues


if __name__=='__main__':
    cases(dict(crossing=crossing,failure=failure,dates=dates,layouts=layouts))
