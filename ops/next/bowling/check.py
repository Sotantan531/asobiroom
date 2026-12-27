"""Offline browser checks. No injected score, physics or save overrides during play."""
from offline import client, engine, package, capture, sys, os
from playwright.sync_api import expect

GAME = 'bowling'
KEY = 'asobiroom.dev.bowling.club.v1'
SIZES = [(1440,900),(1920,1080),(1366,768),(320,568),(375,667),(390,844),(393,852),(430,932),
         (568,320),(667,375),(844,390),(852,393),(932,430),(768,1024),(1024,768)]


def launch(p, mode):
    expect(p.locator('#newGame')).to_be_enabled()
    p.select_option('#modeSetting',mode)
    p.wait_for_function("!document.documentElement.hasAttribute('data-asobi-boot')")


def roll(p,position=0,angle=0,speed=7.4,spin=0):
    expect(p.locator('main')).to_have_attribute('data-screen','ready',timeout=50000)
    p.evaluate("""([x,a,v,s])=>{
      for(const [id,value] of Object.entries({position:x,manualAim:a,manualSpeed:v,manualSpin:s})) {
         const input=document.getElementById(id);input.value=value;input.dispatchEvent(new Event('input'));
      }
    }""",[position,angle,speed,spin])
    if p.evaluate("navigator.maxTouchPoints>0"): p.tap('#rollButton')
    else: p.click('#rollButton')
    p.wait_for_function("document.querySelector('main').dataset.screen==='rolling'")


def advance(p):
    p.wait_for_function("document.querySelector('main').dataset.screen!=='rolling'", timeout=150000)
    if p.locator('#skipWait').is_visible():
        p.locator('#skipWait').evaluate('b=>b.click()')


def race(p,width):
    launch(p,'hundred')
    capture(p,'bowling-hundred-'+str(width))
    p.click('#newGame')
    expect(p.locator('#pinsCount')).to_have_text('100')
    capture(p,'bowling-100ready-'+str(width))
    roll(p,-4,0,9.6)
    advance(p)
    expect(p.locator('#heading')).to_have_text('100ピン・ラッシュ', timeout=12000)
    pins=int(p.inner_text('.result-number').split()[0])
    assert 0<pins<=100
    capture(p,'bowling-result-'+str(width))
    p.click('#resultReplay')
    p.click('#clubPause')
    p.click('#clubCamera')
    p.locator('#clubScrub').evaluate("e=>{e.value=8;e.dispatchEvent(new Event('input'))}")
    p.wait_for_timeout(200)
    capture(p,'bowling-replay-'+str(width))
    p.select_option('#clubRate','1')
    p.click('#clubPause')
    p.click('#stopReplay')
    expect(p.locator('#heading')).to_have_text('100ピン・ラッシュ')
    p.click('#challengeSettings')
    expect(p.locator('main')).to_have_attribute('data-screen','menu')
    p.click('#clubLocker')
    capture(p,'bowling-locker-'+str(width))
    p.click('#clubBack')
    launch(p,'solo')
    p.click('#newGame')
    expect(p.locator('#pinsCount')).to_have_text('10')
    print('PASS',width,'hundred',pins,'replay / restore / locker / regulation rack',flush=True)


def challenges(p,mode,width):
    launch(p,mode)
    poses=[(5,0),(32,-.75),(-34,1),(19,-.75),(2,-.25)]
    if mode=='split':
        p.select_option('#splitChoice','9')
        poses=[(13,1,9.6)]*5
    capture(p,'bowling-'+mode+'-setup-'+str(width))
    p.click('#newGame')
    for i,pose in enumerate(poses):
        expect(p.locator('main')).to_have_attribute('data-screen','ready',timeout=15000)
        if not i: capture(p,'bowling-'+mode+'-shot-'+str(width))
        roll(p,*pose)
        advance(p)
        if i==0:
            p.click('#scoreDetails')
            capture(p,'bowling-'+mode+'-data-'+str(width))
            p.click('#closeScore')
        print('round',mode,i+1,flush=True)
    expect(p.locator('#challengeSettings')).to_be_visible(timeout=15000)
    count=int(p.inner_text('.result-number').split()[0])
    capture(p,'bowling-'+mode+'-result-'+str(width))
    assert count==5,count
    p.click('#challengeSettings')
    p.click('#clubLocker')
    color=2 if mode=='trick' else 1
    p.click('[data-ball="'+str(color)+'"]')
    p.reload()
    launch(p,mode)
    p.click('#clubLocker')
    expect(p.locator('[data-ball="'+str(color)+'"]')).to_have_attribute('aria-pressed','true')
    p.click('#clubBack')
    capture(p,'bowling-'+mode+'-skin-'+str(width))
    print('PASS',width,mode,count,'skin / reload',flush=True)


def layouts(p,size):
    for mode in ['solo','hundred','trick','split','tour','ranked','challenge']:
        launch(p,mode)
        info=p.evaluate("""() => {
          const box = id => document.getElementById(id).getBoundingClientRect();
          const buttons = [...document.querySelectorAll('#setup button')].filter(b=>b.offsetHeight);
          const outside = buttons.filter(b=>b.getBoundingClientRect().bottom>innerHeight+1||b.scrollWidth>b.clientWidth+1);
          return [box('viewport').height,box('modeSetting').top,document.documentElement.scrollWidth-innerWidth,outside.map(el=>el.id)];
        }""")
        if mode=='split': capture(p,'bowling-layout-'+str(size[0]))
        assert info[2]<=1 and info[0]>70 and info[1]>0 and not info[3],(size,mode,info)
    print('PASS layouts',size,flush=True)


if __name__=='__main__':
    assets=package(GAME,False)
    cases=sys.argv[4:] or ['hundred','split','trick','layouts']
    with engine() as browser:
        for mode in cases:
            sizes=SIZES if mode=='layouts' else [(1440,900),(390,844)]
            for size in sizes:
                if os.getenv('WIDTH') and str(size[0])!=os.getenv('WIDTH'): continue
                with client(browser,GAME,assets,size,flat=bool(os.getenv('FLAT'))) as p:
                    if mode=='layouts': layouts(p,size)
                    elif mode=='hundred': race(p,size[0])
                    else: challenges(p,mode,size[0])
