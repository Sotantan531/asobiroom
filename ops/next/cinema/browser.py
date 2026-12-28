"""Use only the temporary Static Assets worker and the authenticated page fixture.
Real codecs and actual videos. Block one codec in selected cases to test fallback.
"""
import contextlib,json,os,re,subprocess,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect,sync_playwright
from qa import Trial,matrix

HOME='/dev/home-library/'
MEDIA='/dev/refresh/next/reels/'
HERE=Path(__file__).resolve().parent
class Screen(Trial):
    def setup(self,pack,lib):
        self.pack=pack
        self.media=[]
        self.fail=set()
        self.files.update(json.loads((lib/'images.json').read_text()))
        self.custom[HOME]=((pack/'after.html').read_text(),'text/html; charset=utf-8')
        self.custom[HOME+'popularity']=('{}','application/json')
        self.custom['/dev/platform/icon-192.png']=(Path('icon-192.png').read_bytes(),'image/png')
        key='thumbs/asobi-island-tile.webp'
        self.custom['/dev/asobi-island/'+key]=((Path(os.environ['NEXT_ISLAND_CANDIDATE'])/key).read_bytes(),'image/webp')
    def route(self,r):
        if not r.request.url.startswith(self.origin+MEDIA):return super().route(r)
        u=urlsplit(r.request.url)
        assert not u.query and r.request.method=='GET' and u.path.endswith(('.webm','.mp4'))
        self.media.append(u.path)
        if u.path.split('.')[-1] in self.fail:return r.abort('failed')
        return r.continue_()
    def visit(self,w,h,init=None,quiet=False):
        self.media.clear()
        self.fail.clear()
        p=self.launch(HOME,w=w,h=h,init=init,reduce=quiet)
        assets=json.loads((self.pack/'data.json').read_text())
        n=len(set(assets)-{'grand-prix'})
        assert n==47 and 'grand-prix' in assets
        expect(p.locator('#apGames .ap-card')).to_have_count(n)
        expect(p.locator('#apGames .ap-preview')).to_have_count(n)
        p.wait_for_function("!!document.querySelector('#apGames img')?.naturalWidth")
        assert not self.media
        return p

def card(p,key):
    node=p.locator('#apGames [data-game-id="'+key+'"] .ap-image').first
    node.evaluate('e=>e.scrollIntoView({block:"center",behavior:"instant"})')
    expect(node.locator('.ap-preview')).to_be_visible()
    return node
def playing(p,node,typ=None):
    expect(node.locator('video')).to_have_count(1)
    node.evaluate("""e=>new Promise((resolve,reject)=>{
      const start=performance.now();
      const done=()=>{
        const v=e.querySelector('video');
        if(v&&v.readyState>=2&&v.currentTime>0&&e.classList.contains('ap-previewing'))return resolve();
        if(performance.now()-start>10000)return reject(Error('no decoded frame'));
        requestAnimationFrame(done);
      };
      done();
    })""")
    info=node.locator('video').evaluate('v=>[v.src,v.muted,v.videoWidth,v.videoHeight,v.duration,v.loop,v.playsInline,v.currentTime]')
    assert info[1] and info[2]>=480 and info[3]>=270 and 3<=info[4]<=6 and info[6],info
    if typ:assert info[0].endswith('.'+typ),info
    expect(p.locator('.ap-clip')).to_have_count(1)
    return info

def stopped(p,v=None):
    expect(p.locator('video.ap-clip')).to_have_count(0)
    expect(p.locator('.ap-previewing')).to_have_count(0)
    expect(p.locator('button.ap-preview[aria-pressed=true]')).to_have_count(0)
    if v:v.wait_for_element_state('hidden')
    if v:p.wait_for_function('v=>!v.isConnected && !v.hasAttribute("src") && v.readyState===0 && v.paused',arg=v)

def desktop(t):
    p=t.visit(1366,768)
    a=card(p,'bowling')
    assert p.evaluate("matchMedia('(any-hover: hover) and (any-pointer: fine)').matches")
    p.evaluate("""()=>{
      window.enterStamp=0;
      const c=document.querySelector('#apGames [data-game-id=bowling] .ap-image');
      c.addEventListener('pointerenter',()=>window.enterStamp=performance.now());
      new MutationObserver(()=>{if(!window.startStamp&&c.querySelector('video'))window.startStamp=performance.now();})
        .observe(c,{childList:true});
    }""")
    a.hover()
    p.wait_for_timeout(245)
    assert not t.media
    sample=playing(p,a,'webm')
    assert sample[5]
    delay=p.evaluate('startStamp-enterStamp')
    assert delay>=585,delay
    v=a.locator('video').element_handle()
    t.snap(p,'movie-1366')
    p.mouse.move(1,1)
    stopped(p,v)
    print('PASS hover delay',round(delay),'ms, true frames and mouse leave')
    a.locator('button.ap-preview').focus()
    p.keyboard.press('Enter')
    playing(p,a)
    p.keyboard.press('Escape')
    stopped(p)
    a.hover()
    playing(p,a)
    p.evaluate('scrollTo(0, document.body.scrollHeight)')
    stopped(p)
    print('PASS keyboard, Escape and off-screen release')
    p.context.close()
def touch(t):
    p=t.visit(390,844)
    first=card(p,'reversi')
    first.locator('button.ap-preview').tap()
    info=playing(p,first)
    assert info[5]
    v=first.locator('video').element_handle()
    p.wait_for_function('v=>v.currentTime>0.65',arg=v)
    t.snap(p,'movie-390')
    second=card(p,'shogi')
    second.locator('button.ap-preview').tap()
    playing(p,second)
    assert v.evaluate('v=>!v.isConnected&&!v.hasAttribute("src")')
    assert p.url==t.origin+HOME
    p.set_viewport_size({'width':844,'height':390})
    p.evaluate('scrollTo(0,0)')
    stopped(p)
    p.set_viewport_size({'width':320,'height':568})
    btn=card(p,'sector-11').locator('button.ap-preview')
    btn.tap()
    playing(p,card(p,'sector-11'))
    t.snap(p,'movie-320')
    btn.tap()
    stopped(p)
    assert not p.locator('#libGameDialog[open]').count()
    p.context.close()
    print('PASS touch, rotation, one decoder and stopping without opening game')

def detail(t):
    p=t.visit(390,844)
    for w,h in [(390,844),(320,568),(568,320),(1366,768)]:
        p.set_viewport_size({'width':w,'height':h})
        key='reversi'
        tile=p.locator('#apGames [data-lib-open="'+key+'"]')
        tile.tap()
        expect(p.locator('#libGameDialog')).to_be_visible()
        area=p.locator('#libGameDialog .ap-detail-art')
        button=area.locator('button.ap-preview')
        button.tap()
        playing(p,area)
        assert area.locator('video').evaluate('e=>getComputedStyle(e).objectFit==="contain"')
        t.snap(p,'detail-'+str(w))
        v=area.locator('video').element_handle()
        closer=p.locator('#libGameDialog [data-lib-close]')
        assert closer.evaluate("""e=>{
          const q=e.getBoundingClientRect(),top=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);
          return e.contains(top);
        }""")
        closer.tap()
        stopped(p,v)
        assert p.url==t.origin+HOME
    p.context.close()
    print('PASS game details portrait, landscape, desktop, close and release')

def policies(t):
    for flag in ['reduce','save','slow']:
        net=None if flag=='reduce' else """Object.defineProperty(navigator,'connection',{value:{saveData:%s,effectiveType:'%s'}})"""%(
          'true' if flag=='save' else 'false','3g' if flag=='slow' else '4g')
        p=t.visit(1366,768,init=net,quiet=flag=='reduce')
        a=card(p,'crystal-pop')
        a.hover()
        p.wait_for_timeout(840)
        assert not t.media
        a.locator('.ap-preview').click()
        info=playing(p,a)
        if flag=='reduce':
            assert not info[5]
            stopped(p)
        p.context.close()
    print('PASS reduced motion, data saver, slow connection and explicit start')

def failures(t):
    p=t.visit(390,844)
    t.fail.add('webm')
    a=card(p,'reversi')
    a.locator('.ap-preview').tap()
    playing(p,a,'mp4')
    assert t.media[0].endswith('.webm') and t.media[-1].endswith('.mp4')
    t.snap(p,'movie-mp4')
    a.locator('.ap-preview').tap()
    stopped(p)
    t.fail.add('mp4')
    a.locator('.ap-preview').tap()
    expect(a.locator('.ap-preview-error')).to_be_visible()
    stopped(p)
    assert a.locator('img').first.evaluate('e=>e.naturalWidth>0')
    t.snap(p,'movie-failure')
    p.context.close()
    print('PASS failed WebM fallback to actual AVC, both failed keep original cover')
    init="""const original=HTMLMediaElement.prototype.canPlayType;
      HTMLMediaElement.prototype.canPlayType=function(type){return type.includes('vp9')?'':original.call(this,type);};"""
    p=t.visit(390,844,init=init)
    a=card(p,'shogi')
    a.locator('.ap-preview').tap()
    playing(p,a,'mp4')
    assert not any(url.endswith('.webm') for url in t.media)
    p.context.close()
    print('PASS direct MP4 when VP9 unsupported')

if __name__=='__main__':
    pack,lib=map(Path,sys.argv[4:6])
    process=subprocess.Popen(['node',str(HERE/'local.mjs'),str(pack),str(pack/'data.json'),
        'selection' if 'selection' in sys.argv[6:] else 'full'],stdout=subprocess.PIPE,text=True)
    try:
        server=process.stdout.readline().strip()
        assert re.fullmatch('http://127[.]0[.]0[.]1:[0-9]+',server),server[:150]
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--disable-dev-shm-usage','--disable-background-networking','--disable-webgl'])
            t=Screen(b,server,sys.argv[1:4])
            t.setup(pack,lib)
            expect.set_options(timeout=14000)
            try:
                if 'sweep' in sys.argv[6:]:
                    import sweep
                    sweep.collection(t)
                    sweep.visible(t)
                    sweep.play_all(t,card,playing,stopped)
                elif 'covers' in sys.argv[6:]:
                    import sweep
                    sweep.collection(t)
                    sweep.visible(t)
                else:
                    for fn in [desktop,touch,detail,policies,failures]:fn(t)
                assert not t.errors,t.errors[:5]
                assert not any('/api/' in path for path in t.visits)
            except Exception:
                print('last',t.media[-4:])
                t.shutdown()
                raise
            finally:b.close()
    finally:
        process.terminate()
        with contextlib.suppress(subprocess.TimeoutExpired):process.wait(timeout=8)
        if process.poll() is None:process.kill();process.wait()
