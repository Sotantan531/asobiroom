"""Run against a local Vite instance. Produces real WebGL frames, including those used for portraits."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import base64, json, argparse
args=argparse.ArgumentParser()
args.add_argument('--work',type=Path,required=True)
args.add_argument('--port',type=int,default=5131)
args.add_argument('--low',action='store_true')
args.add_argument('--portraits',action='store_true',help='Render 4 transparent HUD pictures into --work')
args.add_argument('cases',type=str,nargs='*')
options=args.parse_args()
options.work.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
    page=b.new_page(viewport={'width':1600,'height':780})
    failures=[]
    pending={}
    page.on('pageerror',lambda e:failures.append(str(e)))
    page.on('console',lambda e:print(e.type,e.text[:480]) if e.type in ('warning','error','log') else None)
    page.goto(f'http://127.0.0.1:{options.port}/tools/characters/gallery.html'+('?low' if options.low else ''))
    page.wait_for_function("window.ready===true", timeout=90000)
    def render(name,kind='png',**kw):
        stats=page.evaluate('o=>window.shot(o)',kw)
        data=page.evaluate("type=>document.querySelector('canvas').toDataURL('image/'+type,.97)",kind)
        assert data.startswith('data:image/'+kind+';base64,')
        buffer=data.split(',',1)[1]
        out=options.work/(name+'.'+kind)
        pending[out]=base64.b64decode(buffer)
        print(name,stats,flush=True)
    if options.portraits:
        for i,(turn,tilt,time,span,center) in enumerate([
            (19,.3,.132,1.024,1.317),
            (14,.5,.092,1.035,1.303),
            (17,.2,.096,1.049,1.305),
            (-21,.3,.138,1.059,1.328),
        ]):
            render(str(i),kind='webp',width=448,height=448,span=span,y=center,ids=[i],angle=turn,
                   tilt=tilt,time=time,transparent=True)
    if not options.cases and not options.portraits:
        render('lineup')
        render('heads',span=1.065,y=1.365,width=1920,height=474)
        render('back',angle=166)
        render('move',angle=25,action=['punch','ride','run','jump'])
    for case in options.cases:
        name,params=case.split(':',1)
        render(name,**json.loads(params))
    assert not failures,failures
    b.close()
    for path,data in pending.items():
        path.write_bytes(data)
