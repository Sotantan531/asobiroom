"""Local rendering and gameplay using the selected DEV client. See QA.md."""
from pathlib import Path
import json
import subprocess
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'bowling'))
from offline import ROOT, capture, client, engine, package

GAME='hanger-toss'
SIZE=[(1920,1080),(1440,900),(1366,768),(768,1024),(1024,768)]
for w,h in [(320,568),(375,667),(390,844),(393,852),(430,932)]:
    SIZE.extend([(w,h),(h,w)])

def candidate():
    files,features=package(GAME,False)
    extra=subprocess.check_output(['node','--input-type=module','-e',"""
import {build,inject} from './ops/next/build.mjs';
const html=(await import('node:fs')).readFileSync(0,'utf8');
process.stdout.write(JSON.stringify({...await build({},[]),'hanger-toss/index.html':inject(html,'hanger-toss')}));
"""],input=files['hanger-toss/index.html'].encode(),cwd=ROOT)
    files.update(json.loads(extra))
    return files,features

def ready(p):
    p.wait_for_function("!document.documentElement.hasAttribute('data-asobi-boot') && !!document.querySelector('#washOpen')?.onclick")
    p.wait_for_timeout(150)

def begin(p,i):
    if not p.locator('#wash-travel').is_visible():
        p.click('#washOpen')
    p.click('[data-class="'+str(i%3)+'"]')
    p.click('[data-venue="'+str(i//3)+'"]')
    p.wait_for_selector('#washInfo')

def throw(p,i=0,miss=False):
    p.wait_for_selector('#washInfo')
    if not p.is_visible('#finePanel'):
        p.click('#fineMode')
    return p.evaluate("""async ({i,miss})=>{
      const {examples}=await import('/dev/refresh/next/hanger-toss/catalog.js');
      const [a,v]=miss?[83,39]:examples[i];
      for(const [id,value] of [['angle',a],['force',v]]){
        const input=document.getElementById(id);
        input.value=value;
        input.dispatchEvent(new Event('input',{bubbles:true}));
      }
      document.getElementById('cast').click();
      return [a,v];
    }""",{'i':i,'miss':miss})

def smoke(b,a):
    for w,h in ((390,844),(1440,900),(320,568),(568,320)):
        with client(b,GAME,a,(w,h),flat=w in [320,568],reduced=w==320) as p:
            p.on('console',lambda msg: print(msg.type,msg.text[:190]) if msg.type in ['error','warning'] else None)
            ready(p)
            p.wait_for_timeout(1550)
            def shot(tag):capture(p,'hanger-toss-'+tag+'-'+str(w))
            shot('title')
            p.click('#washOpen')
            shot('gallery')
            p.click('#wash-make')
            shot('editor')
            p.click('#wash-travel')
            begin(p,0)
            p.wait_for_timeout(550)
            shot('stage')
            p.click('#fineMode')
            shot('dial')
            throw(p)
            p.wait_for_selector('#washReplay')
            print(w,p.inner_text('#washResult'))
            shot('result')
            p.click('#washReplay')
            p.click('#washPause')
            p.wait_for_timeout(200)
            shot('follow')
            p.click('#skip')
            p.click('#washList')
            begin(p,26)
            p.wait_for_timeout(400)
            shot('space')
            print('OK',w,flush=True)


def bounds(p,hud=False):
    errors=p.evaluate("""hud=>{
      const errors=[];
      const all='#washOpen,#washDesk[open],#washDesk[open] button,#washDesk[open] select,#washResult,#washCuts,#washCuts button,#washCuts select';
      for(const x of document.querySelectorAll(all)) {
        if(x.clientWidth>0&&x.scrollWidth>x.clientWidth+2)errors.push([x.id||x.textContent,x.scrollWidth,x.clientWidth]);
      }
      if(hud)for(const x of document.querySelectorAll('#hud button,#hud input,#washPlace,#washLeft,#challenge,#washWind')){
        if(!x.clientWidth)continue;
        const r=x.getBoundingClientRect();
        if(r.left<-.1||r.top<-.1||r.right>innerWidth+.5||r.bottom>innerHeight+.5)errors.push([x.id,r]);
      }
      return errors;
    }""",hud)
    assert not errors,errors

def layouts(b,a):
    for w,h in SIZE:
        with client(b,GAME,a,(w,h),flat=True) as p:
            ready(p)
            bounds(p)
            p.click('#washOpen')
            bounds(p)
            p.click('#wash-make')
            bounds(p)
            p.click('#wash-rally')
            bounds(p)
            p.click('#wash-travel')
            begin(p,26)
            p.click('#fineMode')
            bounds(p,True)
            if w in (320,568,390,844,768):capture(p,'hanger-toss-fit-'+str(w))
            p.click('#washInfo')
            bounds(p)
            p.click('#washExit')
            if w==390:
                p.set_viewport_size({'width':844,'height':390})
                p.wait_for_timeout(240)
                bounds(p,True)
            print('layout OK',w,h)

def campaign(b,a):
    with client(b,GAME,a,(390,844),flat=True) as p:
        ready(p)
        for i in range(27):
            if i==0:begin(p,0)
            else:p.click('#washNext')
            if i%3==1:capture(p,'hanger-toss-venue-'+str(i//3+1))
            power=throw(p,i)
            p.wait_for_selector('#washReplay')
            assert '★★★' in p.inner_text('#washResult'),[i,power,p.inner_text('#washResult')]
            if i in (4,8,11,20,26):
                p.click('#washResult summary')
                p.wait_for_selector('#washResult canvas')
                capture(p,'hanger-toss-analysis-'+str(i))
            print('cleared',i,power)
        p.click('#washList')
        assert '81 / 81' in p.inner_text('.washTotal')
        assert p.evaluate('AsobiNext.book().n')==27
        print('27 courses and 81 stars OK')

def maker(b,a):
    init="""localStorage.setItem('trick-shot-room-hanger-01-v1','{"best":10101,"history":[]}');"""
    with client(b,GAME,a,(390,844),flat=True,init=init) as p:
        ready(p)
        p.tap('#washOpen')
        p.tap('#wash-make')
        p.tap('#washSave')
        assert '保存しました' in p.inner_text('#washBody')
        p.locator('#wash-distance').focus()
        p.keyboard.press('End')
        assert p.input_value('#wash-distance')=='510'
        p.tap('#washRead')
        assert p.input_value('#wash-distance')=='194'
        p.tap('#washTry')
        p.tap('#washInfo')
        assert not p.locator('#washExample').count()
        p.tap('#washExit')
        throw(p)
        p.wait_for_selector('#washShare')
        p.tap('#washShare')
        link=p.locator('[data-next-modal] input[readonly]').input_value()
        assert '#ch=' in link
        assert p.evaluate("JSON.parse(localStorage.getItem('trick-shot-room-hanger-01-v1')).best")==10101
    with client(b,GAME,a,(1366,768),flat=True,query='#'+link.split('#')[1]) as p:
        ready(p)
        assert not p.is_visible('#washInfo')
        assert p.evaluate('AsobiNext.challenge().mode')=='rack-maker'
        p.click('#washAccept')
        throw(p)
        p.wait_for_selector('#washShare')
        assert '達成' in p.inner_text('#washResult')
        p.click('#washList')
        assert p.input_value('#wash-distance')=='194'
        print('slot, saved history, isolated challenge OK')

def controls(b,a):
    init="""localStorage.setItem('asobiroom:next:washline:v1','{');"""
    with client(b,GAME,a,(390,844),flat=True,init=init,reduced=False) as p:
        ready(p)
        begin(p,0)
        p.tap('#washInfo')
        p.tap('#washExample')
        assert '118.7' in p.inner_text('#washBody')
        p.tap('#washExit')
        p.tap('#fineMode')
        p.fill('#force','118.7')
        p.tap('#cast')
        p.wait_for_selector('#washReplay')
        assert '★' in p.inner_text('#washResult') and '★★' not in p.inner_text('#washResult')
        assert p.evaluate("localStorage.getItem('asobiroom:next:washline:v1')")=='{'
        p.tap('#washReplay')
        p.evaluate("""()=>{
          const seek=document.querySelector('#washSeek');
          seek.value='520';
          seek.dispatchEvent(new Event('input',{bubbles:true}));
        }""")
        assert p.inner_text('#washPause')=='再生'
        for lens in ['bar','lead','room','follow']:
            p.select_option('#washLens',lens)
            p.wait_for_timeout(150)
            bounds(p)
        p.select_option('#washSpeed','0.25')
        p.tap('#washFilm')
        p.wait_for_selector('[data-next-modal] video')
        p.wait_for_function("""()=>{const v=document.querySelector('[data-next-modal]').shadowRoot.querySelector('video');return v.videoWidth===720&&v.videoHeight===1280}""")
        capture(p,'hanger-toss-highlight')
        p.locator('[data-next-modal]').get_by_role('button',name='閉じる',exact=True).click()
        p.tap('#washList')
        begin(p,12)
        wind=p.inner_text('#washWind')
        p.tap('#washMoving')
        p.wait_for_timeout(670)
        assert wind!=p.inner_text('#washWind')
        p.tap('#washMoving')
        p.tap('#viewMode')
        assert p.inner_text('#viewMode')=='俯瞰視点'
        p.tap('#viewMode')
        p.tap('#camMode')
        p.tap('#camPlus')
        p.tap('#camReset')
        p.tap('#camMode')
        p.keyboard.press('Escape')
        p.wait_for_selector('#resume')
        p.tap('#resume')
        p.wait_for_selector('#washInfo')
        p.mouse.move(181,555)
        p.mouse.down()
        p.mouse.move(233,518,steps=4)
        p.mouse.up()
        p.wait_for_selector('#washAgain')
        p.tap('#washAgain')
        assert 'あと 2' in p.inner_text('#washLeft')
        assert p.is_visible('#finePanel')
        print('assisted cap, bad save, replay, MediaRecorder, pause and drag OK')

def legacy(b,a):
    with client(b,GAME,a,(844,390),query='?level=1',flat=True) as p:
        ready(p)
        p.tap('#start')
        p.tap('#fineMode')
        p.fill('#force','134.4')
        p.tap('#cast')
        p.wait_for_selector('#washLegacy')
        assert p.evaluate("JSON.parse(localStorage.getItem('trick-shot-room-hanger-01-v1')).history.length")==1
        assert not p.evaluate('AsobiNext.book().n')
        p.tap('#replay')
        p.wait_for_selector('#washLegacy')
        p.tap('#washLegacy')
        p.wait_for_selector('#washCuts')
        p.tap('#skip')
        p.tap('#retry')
        p.wait_for_selector('#hud')
        p.keyboard.press('Escape')
        p.wait_for_selector('#quit')
        p.tap('#quit')
        begin(p,0)
        throw(p)
        p.wait_for_selector('#washList')
        p.tap('#washList')
        p.tap('#washExit')
        assert p.evaluate("JSON.parse(localStorage.getItem('trick-shot-room-hanger-01-v1')).history.length")==1
        print('legacy clear, retry, replay, tour and storage isolation OK')

if __name__=='__main__':
    a=candidate()
    with engine() as b:
        for name in sys.argv[4:] or ['layouts','legacy','maker','controls','campaign','smoke']:
            globals()[name](b,a)
