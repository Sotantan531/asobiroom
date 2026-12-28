"""Exercise race adapter in isolation. No external requests, cookies or API calls."""
from pathlib import Path
from urllib.parse import urlsplit, unquote
import argparse
import json
import time
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
BASE='http://localhost/dev/platform/'
SPORTS=['billiards','bowling','kyudo']
SIZES=[(1920,1080),(1440,900),(1366,768),(320,568),(375,667),(390,844),(393,852),
       (430,932),(568,320),(667,375),(844,390),(852,393),(932,430),(768,1024),(1024,768)]
HTML="""<!doctype html><html lang="ja"><head>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta charset="utf-8">
<style>body{margin:0;background:#023}iframe{border:0;display:block;width:100%;height:calc(100dvh - 52px)}</style></head>
<body><button style="height:52px" id="launch" disabled>出場</button>
<main></main><script type="module">
import {prepare} from './race.mjs';
const id=location.hash.slice(1);
const host=document.querySelector('main');
const start=document.getElementById('launch');
window.shots=[];
const finish=(score,proof,clips)=>{window.report={id,score,proof,clips};};
const failed=()=>{window.failed=true;};
window.race=prepare(host,id,582,finish,failed,false,null,{
  commit(index,move){window.shots.push({index,move});}
});
const go=await race.ready;
start.disabled=false;
start.onclick=()=>go();
</script></body></html>"""

def dimensions(mobile):
    return (390,844) if mobile else (1366,768)

def exercise(browser, args, game):
    size=dimensions(args.mobile)
    context=browser.new_context(viewport=dict(zip(('width','height'),size)),has_touch=args.mobile,
        is_mobile=args.mobile,service_workers='block',locale='ja-JP',reduced_motion='reduce' if args.calm else 'no-preference')
    issues=[]
    visits=[]
    miss=game=='bowling' and args.miss
    tag=f'{game}-{size[0]}-{"gl" if args.gl else "cpu"}'+('-miss' if miss else '')
    def serve(route):
        url=route.request.url
        key=unquote(urlsplit(url).path).removeprefix('/dev/platform/')
        path=(ROOT/key).resolve()
        if url.startswith(BASE) and route.request.method=='GET':
            if key=='grand-prix/stadium-test':
                return route.fulfill(content_type='text/html;charset=utf-8',body=HTML.replace('id,582','id,585') if miss else HTML)
            if path.is_relative_to(ROOT) and path.is_file():
                visits.append(key)
                return route.fulfill(path=path)
        issues.append(url)
        route.abort()
    context.route('**/*',serve)
    context.route_web_socket('**/*',lambda w:w.close())
    p=context.new_page()
    p.set_default_timeout(45000)
    p.on('pageerror',lambda err:issues.append(str(err)))
    p.on('console',lambda msg:issues.append(msg.text) if msg.type=='error' else print(msg.type,msg.text[:160]) if 'GP race failed' in msg.text else None)
    def snap(label):
        if args.images:p.screenshot(path=args.images/(tag+'-'+label+'.png'))
    def activate(frame,selector):
        item=frame.locator(selector)
        item.tap() if args.mobile else item.click()
    def trial():
        start=time.perf_counter()
        p.goto(BASE+'grand-prix/stadium-test#'+game)
        p.wait_for_function('window.failed||!document.querySelector("#launch").disabled')
        assert not p.evaluate('window.failed'),issues
        activate(p,'#launch')
        f=p.frames[-1]
        expect(f.locator('body')).to_have_attribute('data-phase','aim')
        print('READY',tag,round(time.perf_counter()-start,2),len(visits),f.locator('#engineNote').text_content(),flush=True)
        snap('ready')
        if args.recover:
            assert args.gl
            f.evaluate("""()=>{
              const canvas=document.querySelector('#gameCanvas');
              const gl=canvas.getContext('webgl2'),ext=gl?.getExtension('WEBGL_lose_context');
              if(!ext)throw Error('Context loss extension not available');
              window.gpRestore=()=>ext.restoreContext();
              canvas.addEventListener('webglcontextlost',()=>window.gpLost=true,{once:true});
              canvas.addEventListener('webglcontextrestored',()=>window.gpRestored=true,{once:true});
              ext.loseContext();
            }""")
            f.wait_for_function('window.gpLost')
            p.wait_for_timeout(550)
            assert '3D' in f.locator('#engineNote').text_content()
            snap('fallback')
            f.evaluate('window.gpRestore()')
            f.wait_for_function('window.gpRestored')
            p.wait_for_timeout(520)
            assert 'WebGL' in f.locator('#engineNote').text_content()
            expect(f.locator('body')).to_have_attribute('data-phase','aim')
            snap('restored')
            print('RECOVERED',game,flush=True)
        if args.matrix:
            for w,h in SIZES:
                p.set_viewport_size(dict(width=w,height=h))
                p.wait_for_timeout(170)
                error=f.evaluate("""()=>{
                  for (const selector of ['#eventPage','#sportBar','#controls','#pitch','button','output','small','label','#strength']){
                    for (const node of document.querySelectorAll(selector)){
                      const {x,y,width:w,height:h}=node.getBoundingClientRect();
                      if(!w||!h)continue;
                      if(x<-.5||x+w>innerWidth+.5||y<-.5||y+h>innerHeight+.5||
                         node.scrollWidth>node.clientWidth+2||node.scrollHeight>node.clientHeight+2)
                        return [selector,node.id||node.className,x,y,w,h,node.scrollWidth,node.scrollHeight];
                    }
                  }
                }""")
                if error or w in [320,568,768]:snap('matrix'+str(w))
                if error:issues.append([w,h,error])
            p.set_viewport_size(dict(zip(('width','height'),size)))
        activate(f,'#sportHelp')
        expect(f.locator('#how')).to_be_visible()
        activate(f,'#how .action')
        activate(f,'#sportSetup')
        expect(f.locator('#sportOptions')).to_be_visible()
        activate(f,'#sportOptions .action')
        n=4 if game=='kyudo' else 3
        for index in range(n):
            if index:snap('ready'+str(index))
            if game=='billiards':
                if index==0:
                    activate(f,'#cueCamera')
                    activate(f,'#cueCamera')
                    p.wait_for_timeout(350)
                    snap('overhead')
                    activate(f,'#cueCamera')
                    activate(f,'#aimRight')
                    activate(f,'#fine')
                    activate(f,'#aimLeft')
                    f.locator('#spinPad').focus()
                    p.keyboard.press('ArrowUp')
                    f.locator('#powerTrack').focus()
                    for _ in range(6):p.keyboard.press('ArrowDown')
                    p.keyboard.press('Space')
                else:activate(f,'#stroke')
            elif game=='bowling':
                pin=f.locator('#pinCall').text_content()
                positive='10' in pin
                if index==0 and miss:
                    assert positive
                    activate(f,'#rollButton')
                elif index==0:
                    activate(f,'#spotOil')
                    f.locator('#gameCanvas').focus()
                    for _ in range(7):p.keyboard.press('Shift+Arrow'+('Right' if positive else 'Left'))
                    snap('oil')
                    p.keyboard.press('Space')
                else:
                    f.locator('#gameCanvas').focus()
                    for _ in range(7-index*2):p.keyboard.press('Shift+Arrow'+('Right' if positive else 'Left'))
                    activate(f,'#rollButton')
            elif index==1:
                f.locator('#gameCanvas').focus()
                for key,ms in zip(['ArrowUp','ArrowLeft','ArrowDown'],[1500,1000,1960]):
                    p.keyboard.down(key)
                    p.wait_for_timeout(ms)
                    p.keyboard.up(key)
                expect(f.locator('#shoot')).to_be_enabled()
                p.keyboard.press('ArrowLeft')
                p.wait_for_timeout(3700)
                p.keyboard.press('Space')
            else:
                activate(f,'#drawGuide')
                if index==0:
                    p.wait_for_timeout(1350)
                    snap('draw')
                expect(f.locator('#shoot')).to_be_enabled()
                p.wait_for_timeout(3850)
                if index==0:snap('focus')
                activate(f,'#shoot')
            expect(f.locator('#award')).to_be_visible()
            if miss and not index:expect(f.locator('#sportReason')).to_contain_text('10番。今より右へ。1本')
            print('RESULT',tag,index,f.locator('#award div').inner_text(),flush=True)
            snap('done'+str(index))
            if index==0:
                activate(f,'#spotlight')
                expect(f.locator('body')).to_have_attribute('data-phase','review')
                p.wait_for_timeout(550)
                snap('recap')
                expect(f.locator('#award')).to_be_visible()
                if args.short:break
            activate(f,'#proceed')
        if not args.short:
            p.wait_for_function('!!window.report')
            result=p.evaluate('window.report')
            assert result['proof']==[row['move'] for row in p.evaluate('window.shots')]
            assert len(result['clips'])==n and sum(r['points'] for r in result['clips'])==result['score']
            print('FINISH',json.dumps(result),flush=True)
        p.evaluate('race.dispose()')
        p.wait_for_timeout(100)
        assert p.locator('iframe').count()==0
        assert not issues,issues
    try:
        trial()
        print('PASS',tag,flush=True)
    except:
        print('ERROR',tag,issues,flush=True)
        try:snap('error')
        except Exception:pass
        raise
    finally:context.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--browser',default='/usr/bin/chromium')
    parser.add_argument('--images',type=Path)
    parser.add_argument('--gl',action='store_true')
    parser.add_argument('--recover',action='store_true')
    parser.add_argument('--miss',action='store_true')
    parser.add_argument('--mobile',action='store_true')
    parser.add_argument('--calm',action='store_true')
    parser.add_argument('--matrix',action='store_true')
    parser.add_argument('--short',action='store_true')
    parser.add_argument('games',nargs='*')
    args=parser.parse_args()
    if args.images:args.images.mkdir(exist_ok=True,parents=True)
    failures=[]
    with sync_playwright() as play:
        expect.set_options(timeout=70000)
        browser=play.chromium.launch(executable_path=args.browser,
            args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader' if args.gl else '--disable-webgl'])
        for game in args.games or SPORTS:
            try:exercise(browser,args,game)
            except Exception as e:
                import traceback
                traceback.print_exc()
                failures.append(game)
        browser.close()
    assert not failures,failures
