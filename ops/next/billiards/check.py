"""Local rendering and gameplay using the selected DEV client. See QA.md."""
from pathlib import Path
import json
import subprocess
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'bowling'))
from offline import ROOT, capture, client, engine, package

GAME='billiards'
SIZE=[(1920,1080),(1440,900),(1366,768),(768,1024),(1024,768)]
for w,h in [(320,568),(375,667),(390,844),(393,852),(430,932)]:
    SIZE.extend([(w,h),(h,w)])

def candidate():
    files,features=package(GAME,False)
    extra=subprocess.check_output(['node','--input-type=module','-e',"""
import {build,inject} from './ops/next/build.mjs';
const html=(await import('node:fs')).readFileSync(0,'utf8');
process.stdout.write(JSON.stringify({...await build({},[]),'billiards/index.html':inject(html,'billiards')}));
"""],input=files['billiards/index.html'].encode(),cwd=ROOT)
    files.update(json.loads(extra))
    return files,features

def ready(p):
    p.wait_for_function("!document.documentElement.hasAttribute('data-asobi-boot') && !!document.querySelector('#startButton')?.onclick")
    p.wait_for_timeout(180)

def start(p,n):
    if not p.locator('#studioChapter').is_visible():
        p.click('#studioOpen')
    p.select_option('#studioChapter',str((n-1)//10))
    p.click('[data-lesson="'+str(n)+'"]')
    p.wait_for_selector('#studioBegin:enabled')

def shoot_course(p,n=None,miss=False):
    """Use the authored demo values through the precision form. No game hook."""
    p.wait_for_selector('#studioDial:enabled')
    return p.evaluate(r"""async ({n,miss})=>{
      const el=id=>document.getElementById(id);
      n=n??Number(el('statusMessage').textContent.match(/No. (\d+)/)?.[1]);
      if(!n)throw Error('Unknown stage');
      const {exampleLayout}=await import('/dev/refresh/next/billiards/atlas.js');
      const layout=exampleLayout(n);
      const shot=miss?{aim:0,power:9,x:0,y:0,lift:0}:layout.sample;
      el('studioDial').click();
      for(const [key,value] of Object.entries(shot)){
        const input=el('dial'+key);
        input.value=value;
        input.dispatchEvent(new Event('input',{bubbles:true}));
      }
      el('dialFire').click();
      return n;
    }""",{'n':n,'miss':miss})

def layout_ok(p,buttons=False):
    result=p.evaluate("""buttons=>{
      const overflow=[];
      for(const x of document.querySelectorAll('#studioDialog[open],aside,body,#studioDialog[open] button')){
        if(x.clientWidth&&x.scrollWidth>x.clientWidth+2)overflow.push(x.id||x.textContent);
      }
      if(buttons)for(const x of document.querySelectorAll('#studioOpen,#studioTools button,#studioRule input,#view,#powerTrack,#aimLeft,#aimRight')){
        if(x.clientWidth){
          const r=x.getBoundingClientRect();
          if(r.x<-.1||r.right>innerWidth+1||r.y<0||r.bottom>innerHeight+1)overflow.push([x.id,r]);
        }
      }
      return overflow;
    }""",buttons)
    assert not result,result

def layouts(b,a):
    for i,size in enumerate(SIZE):
        with client(b,GAME,a,size,flat=i not in (1,9)) as p:
            ready(p)
            w,h=size
            layout_ok(p,True)
            if i in (1,5,6,9):
                capture(p,'billiards-title-'+str(w))
            p.click('#studioOpen')
            p.wait_for_selector('#studioChapter')
            assert p.locator('[data-lesson]').count()==10
            layout_ok(p)
            if i in (1,5,6,9):
                capture(p,'billiards-gallery-'+str(w))
            p.click('#editMenu')
            layout_ok(p)
            if i in (1,5,6,9):
                capture(p,'billiards-editor-'+str(w))
            p.click('#studioClose')
            start(p,94)
            layout_ok(p,True)
            if i in (1,5,6,9):
                capture(p,'billiards-level-'+str(w))
            p.click('#studioDial')
            layout_ok(p)
            p.click('#studioClose')
            if i in (1,9):
                p.click('#view')
                p.click('#studioGuide')
                p.click('#guideYes')
                p.click('#guideApply')
                p.wait_for_timeout(250)
                capture(p,'billiards-flight-'+str(w))
                p.click('#studioBegin')
                p.wait_for_selector('#shotMap')
                assert p.inner_text('#studioHeading')=='ショット成功'
                assert p.inner_text('.studioScore')=='★☆☆'
                layout_ok(p)
                capture(p,'billiards-result-'+str(w))
            print('layout OK',w,h,flush=True)

def lessons(b,a):
    with client(b,GAME,a,(844,390),flat=True) as p:
        ready(p)
        for i in range(10):
            n=i*10+(i+1)
            start(p,n)
            assert shoot_course(p)==n
            p.wait_for_selector('#shotMap')
            assert p.inner_text('.studioScore')=='★★★'
            assert p.evaluate("AsobiNext.book().n")==i+1
            p.click('#leaveTable')
            print('chapter cleared',n,flush=True)
        p.click('#studioClose')
        p.reload(wait_until='domcontentloaded')
        ready(p)
        p.wait_for_function("document.querySelector('#studioProgress').textContent.includes('10 / 100')")
        p.click('#studioOpen')
        assert '30 / 300' in p.inner_text('.studioTabs')
        p.click('#cupMenu')
        ids=[int(node.inner_text()) for node in p.locator('#poolFive b').all()]
        p.click('#poolAccept')
        for i,n in enumerate(ids):
            assert p.is_hidden('#studioGuide')
            if i==2:
                shoot_course(p,n,miss=True)
                p.wait_for_selector('#shotMap')
                assert not p.locator('#nextTable').count()
                p.click('#retryPool')
            shoot_course(p,n)
            p.wait_for_selector('#shotMap')
            if i!=4:
                assert not p.locator('#cupRank').count()
                p.click('#nextTable')
        assert p.inner_text('.studioScore')=='4700 点'
        assert p.is_visible('#cupRank')
        p.wait_for_function("AsobiNext.book().n===11")
        assert p.evaluate("AsobiNext.book().best['cue-cup'].score")==4700
        capture(p,'billiards-cup')
        p.click('#leaveTable')
        assert '4700' in p.inner_text('#cupMenu')
        print('monthly cup real attempts OK',ids,flush=True)

def controls(b,a):
    keys=['asobiroom.billiards.audio.v1','asobiroom.catalog.favorites.v1','asobiroom.dev.pool.studio.v1']
    values=['{"music":false,"sfx":true}','["billiards"]','damaged-v1']
    init='for (const [k,v] of Object.entries('+json.dumps(dict(zip(keys,values)))+'))localStorage.setItem(k,v);'
    with client(b,GAME,a,(390,844),flat=True,init=init) as p:
        ready(p)
        p.tap('#studioOpen')
        p.wait_for_selector('#studioDialog [role=alert]')
        p.tap('#quickShot')
        p.tap('#studioInfo')
        p.tap('#returnToShot')
        p.tap('#studioBegin')
        p.wait_for_selector('#shotMap')
        assert p.inner_text('.studioScore')=='★★★'
        assert p.evaluate('keys=>keys.map(k=>localStorage.getItem(k))',keys)==values
        p.evaluate("document.querySelector('#shotReplay').click();document.querySelector('#filmPause').click();")
        p.tap('#filmCamera')
        p.tap('#filmRate')
        p.locator('#filmScrub').fill('480')
        assert p.input_value('#filmScrub')=='480'
        p.tap('#stopReplay')
        p.tap('#shotMovie')
        p.locator('[data-next-modal] video').wait_for()
        p.wait_for_function("""()=>document.querySelector('[data-next-modal]')?.shadowRoot.querySelector('video')?.videoHeight===1280""")
        capture(p,'billiards-highlight')
        p.locator('[data-next-modal]').get_by_text('閉じる').click()
        p.tap('#nextTable')
        p.keyboard.press('ArrowRight')
        p.keyboard.press('Shift+ArrowLeft')
        p.keyboard.press('Space')
        p.wait_for_selector('#shotMap')
        p.tap('#leaveTable')
        p.tap('#studioClose')
        # Regression checks on both untouched standard events.
        for game in ['8','9']:
            p.tap('[data-mode="'+game+'"]')
            p.tap('[data-player=local]')
            p.tap('#startButton')
            p.tap('#skipCoin')
            p.wait_for_selector('#aimLeft:enabled')
            assert game+'-BALL' in p.inner_text('#gameModeBadge')
            assert p.is_hidden('#studioTools')
            p.keyboard.press('Space')
            p.wait_for_selector('#replay:not([hidden])',timeout=40000)
            p.keyboard.press('Escape')
            p.wait_for_selector('#pauseOverlay[open]')
            p.tap('#menuButton')
        print('touch, keyboard, film, malformed save, 8/9-ball OK',flush=True)

def custom(b,a):
    with client(b,GAME,a,(390,844),flat=True) as p:
        ready(p)
        p.tap('#studioOpen')
        p.tap('#editMenu')
        p.tap('#editorAdd')
        assert p.input_value('#editorId')=='2'
        x,y=p.input_value('#editorX'),p.input_value('#editorZ')
        p.locator('#designerBoard').focus()
        p.keyboard.press('ArrowRight')
        assert (x,y)!=(p.input_value('#editorX'),p.input_value('#editorZ'))
        p.tap('#studioUndo')
        p.tap('#studioRedo')
        p.tap('#editorRemove')
        p.fill('#editorX','88')
        p.tap('#editorApply')
        assert '58.5' in p.inner_text('#editorMessage')
        p.tap('#studioUndo')
        p.tap('#studioRedo')
        p.tap('[data-copy="0"]')
        assert '保存しました' in p.inner_text('#editorMessage')
        p.tap('#editorAdd')
        p.tap('[data-copy="0"]')
        assert '置き換える' in p.inner_text('#editorMessage')
        p.tap('[data-read="0"]')
        p.tap('#editorPlay')
        p.tap('#studioBegin')
        p.wait_for_selector('#sendShot')
        assert p.inner_text('.studioScore')=='★★★'
        p.tap('#sendShot')
        link=p.locator('[data-next-modal] input[readonly]').input_value()
        assert '#ch=' in link
    with client(b,GAME,a,(1366,768),flat=True,query='#'+link.split('#')[1]) as p:
        ready(p)
        p.wait_for_selector('#poolAccept')
        assert '挑戦状' in p.inner_text('#studioHeading') and p.is_visible('#startOverlay')
        assert p.evaluate("AsobiNext.challenge().mode")=='cue-design'
        p.click('#poolAccept')
        p.click('#studioBegin')
        p.wait_for_selector('#shotMap')
        assert '同記録' in p.inner_text('#studioDialog')
        assert p.evaluate('AsobiNext.book().n')==1
        print('editor, save slots and fresh-context challenge URL OK',flush=True)

if __name__=='__main__':
    a=candidate()
    with engine() as b:
        for test in sys.argv[4:] or ['layouts','lessons','custom','controls']:
            {'layouts':layouts,'lessons':lessons,'custom':custom,'controls':controls}[test](b,a)
