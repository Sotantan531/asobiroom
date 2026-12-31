"""End-to-end local test, no outbound browser HTTP or real player records.
Run node build.mjs --release in yacht, then python test/public.py.
"""
from playwright.sync_api import sync_playwright
import subprocess, json, os
from urllib.parse import urlsplit
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

root=Path(os.environ.get('YACHT_PUBLIC_ROOT',Path(__file__).resolve().parents[2]))
out=Path(os.getenv('CAPTURES',root/'yacht/dist/screens'))
out.mkdir(exist_ok=True,parents=True)
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):
        super().__init__(*a,directory=root,**kw)
    def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
proc=subprocess.Popen(['node',str(Path(__file__).with_name('isolated-stats.mjs'))],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
posts=[]; errors=[]; broken=False
def handle(route):
    req=route.request
    if req.url.startswith(base):return route.continue_()
    if not req.url.startswith('https://asobiroom-stats.aza106302.workers.dev/api/'):
        errors.append(urlsplit(req.url).hostname)
        return route.abort()
    path=urlsplit(req.url).path
    headers={'Access-Control-Allow-Origin':base.rstrip('/'),'Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST,GET,OPTIONS'}
    if req.method=='OPTIONS':return route.fulfill(status=204,headers=headers)
    if broken and path=='/api/sports-ranks':
        return route.fulfill(status=503,headers=headers)
    if req.method=='POST':posts.append((path,req.post_data_json))
    print(json.dumps(dict(url=req.url,method=req.method,body=req.post_data)),file=proc.stdin,flush=True)
    result=json.loads(proc.stdout.readline())
    if result['status']!=200:errors.append((path,result['status']))
    return route.fulfill(status=result['status'],body=result['body'],headers=headers,content_type='application/json')
def page(width,height):
    p=b.new_page(viewport={'width':width,'height':height},device_scale_factor=float(os.getenv('TEST_DPR','1')),has_touch=True,service_workers='block')
    p.context.route('**/*',handle)
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('response',lambda r:errors.append((urlsplit(r.url).path,r.status)) if r.url.startswith(base) and r.status>=400 else None)
    p.set_default_timeout(60000)
    p.goto(base+'yacht/')
    p.wait_for_selector('#loading',state='hidden')
    p.evaluate('asobiPlayer.ready()')
    return p
def image(p,name):p.screenshot(path=out/(name+'.png'))
try:
 with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--enable-unsafe-swiftshader'],ignore_default_args=['--mute-audio'])
    p=page(390,844)
    assert p.evaluate('AsobiRoom.game==="yacht" && AsobiRoom.home==="/" && !AsobiRoom.experimental')
    image(p,'title')
    p.tap('#ranks')
    p.wait_for_selector('#rankRows:text-matches("まだ記録")')
    p.tap('#rankBack')
    p.tap('#solo')
    p.tap('#dismiss')
    for n in range(12):
        p.tap('#roll')
        p.wait_for_selector('#scores .values:enabled')
        if n==0:
            assert p.evaluate("JSON.parse(localStorage.getItem('asobiroom.yacht.v1.saved'))?.proof?.v===3"), 'first roll needs a v3 solo ticket'
            p.keyboard.press('2')
            p.wait_for_timeout(420)
            image(p,'play')
            p.tap('#roll')
            p.wait_for_selector('#scores .values:enabled')
        p.evaluate("()=>[...document.querySelectorAll('.values:enabled')].sort((a,b)=>+b.querySelector('.now').innerText- +a.querySelector('.now').innerText)[0].click()")
        p.tap('#confirm')
        print('completed turn',n+1,flush=True)
    p.wait_for_selector('#resultRanks')
    print('status',p.inner_text('#rankStatus'),'errors',errors,flush=True)
    p.wait_for_selector('#rankStatus:text-matches("登録完了")')
    p.wait_for_timeout(600)
    image(p,'result')
    score=int(p.inner_text('.win').split()[0])
    p.tap('#resultRanks')
    p.wait_for_selector('#rankRows .mine')
    mine=p.inner_text('#rankRows .mine')
    print('solo',score,'self listed',str(score)+'点' in mine,flush=True)
    assert str(score)+'点' in mine and '1位' in mine
    image(p,'ranking')
    p.tap('#rankBack')
    p.tap('#again')
    p.wait_for_selector('#roll:enabled')
    ranks=[x for path,x in posts if path=='/api/sports-ranks' and x.get('action')!='start']
    assert len(ranks)==1 and ranks[0]['score']==score and len(ranks[0]['hands'])==12
    starts=[x for path,x in posts if path=='/api/sports-ranks' and x.get('action')=='start' and x['id']==ranks[0]['id']]
    assert len(starts)==1 and starts[0]['physics']==ranks[0]['proof']['v']==3
    assert list(map(len,ranks[0]['proof']['turns']))==[2]+[1]*11
    print('single submission and retry PASS',flush=True)
    p.close()
    q=page(1366,768)
    broken=True
    q.click('#ranks')
    q.wait_for_selector('#rankRetry')
    broken=False
    q.click('#rankRetry')
    q.wait_for_selector('#rankRows li')
    assert q.inner_text('#rankRows li')==mine and not q.locator('.mine').count()
    image(q,'ranking-pc')
    q.click('#rankBack')
    q.click('#solo')
    q.click('#dismiss')
    q.click('#roll')
    q.wait_for_selector('#scores .values:enabled')
    image(q,'play-pc')
    q.close()
    b.close()
    assert not errors,errors
    print('second player, fetch failure, recovery, PC, mobile PASS')
finally:
    proc.terminate()
    server.shutdown()
    if errors:print('errors',errors)
