"""Local regression for delayed loading, connection loss before room entry,
inactive GP saves, failed game loads, aborted competitions and stale tabs.
"""
import argparse,json,runpy
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect

bundle=runpy.run_path(str(Path(__file__).with_name('test-bundle.py')))
base='http://localhost'+bundle['MOUNT']+'/grand-prix/'
key='asobiroom.grand-prix.v1'
parser=argparse.ArgumentParser()
parser.add_argument('preview')
parser.add_argument('--browser',default='/usr/bin/chromium')
parser.add_argument('--images',type=Path)
args=parser.parse_args()
files=bundle['assets'](args.preview)[1]
held=[]
bad=[]
requests=[]
def send(route):
    path=urlsplit(route.request.url).path
    if path.endswith('/'):path+='index.html'
    raw,mime=files[path]
    route.fulfill(body=raw,content_type=mime)
def serve(route):
    url=route.request.url
    path=urlsplit(url).path
    if path.endswith('/'):path+='index.html'
    requests.append(path)
    if not url.startswith('http://localhost/') or path not in files or route.request.method!='GET':
        bad.append(path)
        route.abort()
        return
    if path.endswith(delay) or path.endswith(broken):
        if path.endswith(delay):
            held.append(route)
            return
        route.fulfill(status=503,body='deliberately disconnected')
        return
    send(route)

def create(p):
    p.select_option('#length','2')
    p.select_option('#selection','manual')
    assert p.locator('#picks select').first.input_value()=='gunman'
    p.click('#create')
def home(ctx):
    p=ctx.new_page()
    p.on('pageerror',lambda e:bad.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.on('websocket',lambda ws:bad.append('unexpected socket'))
    p.add_init_script("""if(window===top){
      window.finals=[];
      document.addEventListener('asobi-grand-prix',e=>window.finals.push(e.detail));
    }""")
    p.goto(base)
    expect(p.locator('#room-entry')).to_be_visible()
    return p
def read(p):
    return p.evaluate('key=>localStorage.getItem(key)',key)
def put(p,value):
    p.evaluate('([key,v])=>localStorage.setItem(key,v)',[key,value])
def resign(p):
    p.get_by_text('大会を棄権',exact=True).click()
    p.get_by_text('パス',exact=True).click()
    expect(p.locator('.podium')).to_be_visible()
    finals=p.evaluate('window.finals')
    assert len(finals)==1 and not finals[0]['completed'] and finals[0]['retired']==1
    assert finals[0]['recorded']==0 and len(finals[0]['id'])==36

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=args.browser,args=['--disable-webgl'])
    ctx=b.new_context(viewport={'width':375,'height':667},has_touch=True,is_mobile=True,
                      locale='ja-JP',service_workers='block')
    ctx.route('**/*',serve)
    ctx.route_web_socket('**/*',lambda ws:ws.close())
    delay='/room.mjs'
    broken='::none'
    p=home(ctx)
    assert not any(Path(x).name in {'room.mjs','telecast.css','qr.mjs','cast-sport.mjs','room-menu.mjs'} for x in requests)
    p.tap('#room-entry')
    expect(p.locator('#room-entry')).to_have_attribute('aria-busy','true')
    create(p)
    expect(p.locator('#start')).to_be_enabled()
    assert len(held)==1
    delay='::none'
    send(held.pop())
    expect(p.locator('#room-entry')).to_be_enabled()
    assert not p.locator('#pin').count()
    p.tap('#start')
    p.tap('#interrupt')
    expect(p.locator('#start')).to_be_enabled()
    p.tap('#back')
    p.tap('#room-entry')
    expect(p.locator('#pin')).to_be_visible()
    p.close()
    print('PASS deferred room bundle, local handoff wins, second entry available')
    broken='/room.mjs'
    p=home(ctx)
    p.tap('#room-entry')
    expect(p.locator('#warning')).to_contain_text('オンライン機能')
    broken='/gunman.js'
    create(p)
    expect(p.locator('#start')).to_have_text('読み込みを再試行')
    previous=read(p)
    broken='::none'
    p.tap('#start')
    expect(p.locator('#start')).to_have_text('スタート')
    assert previous==read(p)
    print('PASS failed room load, failed race reload and retry')
    other=home(ctx)
    create(other)
    expect(other.locator('#start')).to_have_text('スタート')
    replacement=read(other)
    assert previous!=replacement
    resign(p)
    expect(p.locator('#warning')).to_contain_text('別のタブ')
    assert read(p)==replacement
    p.close()
    resign(other)
    assert read(other)!=replacement
    print('PASS stale tab preserved, incomplete events remain distinguishable')
    for value in ['{"version":9,"future":true}','{"version":1,"truncated":']:
        put(other,value)
        other.reload()
        expect(other.locator('#warning')).to_contain_text('復元できません')
        create(other)
        expect(other.locator('#start')).to_be_enabled()
        resign(other)
        assert read(other)==value
    print('PASS corrupt or unknown tournament untouched')
    # Completed old-format competition. Never upload a fixture to a room.
    saved=dict(version=1,names=['非公開一','非公開二'],team=False,course=['gunman','new-year-jump'],
      seed=1168,round=2,turns=[dict(i=i,score=n,retired=False) for i,n in
      [(0,1230),(1,2340),(1,206),(0,240),(0,1800),(1,2160)]])
    put(other,json.dumps(saved))
    other.reload()
    other.click('#restore')
    expect(other.locator('.podium')).to_be_visible()
    text=other.locator('#shareText').text_content()
    assert '非公開' not in text and '決着戦 100pt' in text and '決着戦 75pt' in text
    other.click('.gp-picture summary')
    for size in ['square','portrait','landscape']:
        other.select_option('.gp-picture select',size)
        expect(other.locator('.gp-picture .save')).to_have_attribute('download','asobiroom-grand-prix-'+size+'.png')
        if args.images:
            args.images.mkdir(exist_ok=True,parents=True)
            with other.expect_download() as dl:other.tap('.gp-picture .save')
            dl.value.save_as(args.images/('tie-'+size+'.png'))
    assert not bad,bad
    ctx.close()
    b.close()
    print('PASS tie-break details, anonymised sharing and no external activity')
