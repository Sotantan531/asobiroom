"""Actual preview routes in an isolated browser, with outbound requests blocked."""
from qa import run,matrix
from pathlib import Path
import sys,json
from datetime import date

url='/dev/refresh/next/world/index.html'
key='asobiroom:world:v1'
task=sys.argv[4]
game='asobiroom:next:v1:kyudo'

def init_trial(t):
    assets=json.loads(Path(sys.argv[5]).read_text())
    t.files.update(assets)
    t.custom['/dev/platform/icon-192.png']=(Path('icon-192.png').read_bytes(),'image/png')
    t.files.pop('next/world/sunroom.mp3',None)
    audio=assets['next/world/sunroom.mp3']
    t.custom['/dev/refresh/next/world/sunroom.mp3']=(bytes(audio['data']),'audio/mpeg')

def touch(p,sel):
    loc=p.locator(sel)
    if p.evaluate('navigator.maxTouchPoints'):loc.tap()
    else:loc.click()

def visit(t,w=1366,h=768,script='',motion=False):
    p=t.launch(url,w=w,h=h,init=script or None,reduce=not motion)
    p.wait_for_selector('#markers button')
    if task not in ('flat','damage','lost'):
        p.wait_for_selector('#take',timeout=36000)
        p.wait_for_function('document.querySelector("#world").width>300')
    return p

def notes(p):return p.evaluate("k=>JSON.parse(localStorage.getItem(k))",key)

def smoke(t):
    for w,h in [(1366,768),(390,844),(320,568),(568,320)]:
        p=visit(t,w,h)
        t.snap(p,'gate-'+str(w))
        assert not boundaries(p),boundaries(p)
        assert p.locator('#chart').is_hidden()
        assert p.locator('.zones button').count()==8
        touch(p,'#markers [data-go="1"]')
        p.wait_for_selector('#games')
        assert p.locator('#games a').count()==6
        t.snap(p,'area-'+str(w))
        assert notes(p)['visits']==[1]
        touch(p,'#openBook')
        t.snap(p,'book-'+str(w))
        touch(p,'#journal [data-close]')
        touch(p,'#take')
        p.wait_for_selector('#print a[download]')
        t.snap(p,'postcard-'+str(w))
        with p.expect_download() as receipt:
            touch(p,'#print a[download]')
        assert Path(receipt.value.path()).read_bytes()[:8]==b'\x89PNG\r\n\x1a\n'
        touch(p,'#picture [data-close]')
        assert not p.evaluate("k=>localStorage.getItem(k)",game)
        p.context.close()
        print('smoke',w,h)

def boundaries(p):
    return p.evaluate("""()=>{
        const marks=Array.from(document.querySelectorAll('#markers .land'));
        const rects=marks.map(m=>m.getBoundingClientRect());
        const failed=[];
        for(let i=0;i<marks.length;i++){
            const r=rects[i];
            if(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('button')!==marks[i])
                failed.push('blocked'+i);
            for(let j=0;j<i;j++){
                const q=rects[j];
                if(Math.max(r.left,q.left)<Math.min(r.right,q.right)-1&&Math.max(r.top,q.top)<Math.min(r.bottom,q.bottom)-1)
                    failed.push('overlap'+i+'-'+j);
            }
        }
        return failed;
    }""")

def flat(t):
    for w,h in matrix:
        p=visit(t,w,h)
        p.wait_for_function("document.querySelector('#world').hidden")
        assert p.locator('#take').is_hidden()
        p.wait_for_timeout(90)
        t.snap(p,'flat-'+str(w))
        problems=boundaries(p)
        assert not problems,(w,h,problems)
        hrefs=set()
        for i in range(8):
            target='#markers [data-go="'+str(i)+'"]'
            touch(p,target)
            assert p.locator('#games a').count()==6
            for link in p.locator('#games a').all():
                hrefs.add(link.get_attribute('href'))
        assert len(hrefs)==48
        assert len(notes(p)['visits'])==8
        assert not any(v.endswith('.mp3') for v in t.visits)
        p.context.close()
        print('48 destinations',w,h)

def damage(t):
    p=visit(t,script="Object.defineProperty(navigator,'connection',{value:{saveData:true}});localStorage.setItem('asobiroom:world:v1','{bad');")
    assert p.locator('#warning').is_visible()
    assert not any('/vendor/three-' in k for k in t.visits)
    touch(p,'.zones button:first-child')
    assert p.locator('#games a').count()==6
    assert p.evaluate('k=>localStorage.getItem(k)',key)=='{bad'
    p.context.close()
    print('Data saver, damaged notebook PASS')

def trip(t):
    p=visit(t,390,844)
    stops=[]
    for n in range(4):
        p.wait_for_selector('#side .route button')
        number=int(p.locator('#side .route button').get_attribute('data-go'))
        touch(p,'#side .route button')
        assert notes(p)['trip']['count']==n+1
        assert len(notes(p)['tickets'])==int(n==3)
        assert p.locator('#games a.recommend').count()==1
        stops.append(number)
        touch(p,'#side .zone-line button:first-child')
    assert len(set(stops))==4
    t.snap(p,'course-won')
    p.reload()
    p.wait_for_selector('#side .route')
    assert not p.locator('#side .route button').count()
    for i in range(8):
        p.keyboard.press(str(i+1))
        assert p.locator('#games a').count()==6
    p.keyboard.press('0')
    touch(p,'#openBook')
    t.snap(p,'course-saved')
    assert len(notes(p)['tickets'])==1
    assert len(notes(p)['visits'])==8
    assert p.evaluate('Object.keys(localStorage)')==[key]
    p.context.close()
    print('Today four stamps, one ticket and reload, shortcuts and XP isolation PASS')

def speed(t):
    state={'v':1,'visits':[],'trip':None,'tickets':[],'settings':{'time':2,'volume':15,'effects':True,'quality':'low'}}
    script="if(!localStorage.getItem('"+key+"'))localStorage.setItem('"+key+"',JSON.stringify("+json.dumps(state)+"))"
    p=visit(t,667,375,script=script,motion=True)
    assert not any(s.endswith('mp3') for s in t.visits)
    assert not boundaries(p),boundaries(p)
    touch(p,'#markers [data-go="4"]')
    p.wait_for_selector('#warp',timeout=6000)
    p.wait_for_selector('#warp',state='hidden',timeout=20000)
    assert notes(p)['visits']==[4]
    t.snap(p,'motion-party')
    p.keyboard.press('3')
    if p.locator('#warp').is_visible():
        touch(p,'#warp')
    p.wait_for_function("k=>JSON.parse(localStorage.getItem(k)).visits.includes(2)",arg=key)
    touch(p,'#openSettings')
    p.locator('#time').select_option('4')
    p.locator('#volume').fill('23')
    p.locator('#music').check()
    p.wait_for_function("document.querySelector('#musicInfo').textContent.includes('再生')")
    assert any(s.endswith('mp3') for s in t.visits)
    p.locator('#music').uncheck()
    assert notes(p)['settings']['volume']==23
    p.locator('#quality').select_option('normal')
    p.locator('#fx').uncheck()
    touch(p,'#options [data-close]')
    t.snap(p,'motion-night')
    p.keyboard.down('ArrowRight')
    p.wait_for_timeout(320)
    p.keyboard.up('ArrowRight')
    area=p.locator('#park').bounding_box()
    x,y=area['x']+area['width']*.5,area['y']+area['height']*.6
    p.mouse.move(x,y)
    p.mouse.down()
    p.mouse.move(x-60,y+23,steps=4)
    assert p.locator('#stick').is_visible()
    p.mouse.up()
    assert not p.locator('#stick').is_visible()
    print('Auto walk, skip, music, preferences, keyboard and analog control PASS')
    p.evaluate("""()=>{
      const ext=document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context');
      if(!ext)throw Error('No device loss test');
      ext.loseContext();
    }""")
    p.wait_for_selector('#take',state='hidden')
    touch(p,'#markers [data-go="5"]')
    assert p.locator('#games a').count()==6
    p.reload()
    p.wait_for_selector('#take',timeout=36000)
    assert notes(p)['settings']['quality']=='normal'
    assert notes(p)['settings']['time']==4
    assert '5' in [str(x) for x in notes(p)['visits']]
    p.context.close()
    print('GPU loss, chart navigation, saved settings and reload PASS')

with run(webgl=task!='flat') as t:
    init_trial(t)
    {'smoke':smoke,'flat':flat,'damage':damage,'trip':trip,'speed':speed}[task](t)
