"""Offline launch + interaction checks using lab_browser.py from ops/next.
Run in a prepared dev/asobi-island checkout with PYTHONPATH=/…/ops/next.
"""
import json,sys
from portal_fixture import portal,out,mount
from lab_browser import check

def run(t,root):
    t.size(1024,768)
    t.visit(root+mount)
    t.wait("document.body.innerText.includes('開発者専用ログイン')")
    assert not t.js("!!document.querySelector('canvas')")
    t.js("""(()=>{
      fetch('/fixture-login',{method:'POST'}).then(r=>{document.title='local-'+r.status});
      return true;
    })()""")
    t.wait("document.title==='local-204'")
    t.js("""(localStorage.setItem('asobiroom.island.dev.v1.settings',JSON.stringify({quality:1,environment:0})),true)""")
    t.visit(root+mount+'?lab&still')
    t.wait("!!(window.island?.ready&&island.boot.hidden)||document.getElementById('boot')?.classList.contains('fatal')",100)
    if t.js("!!document.getElementById('boot')?.classList.contains('fatal')"):
        t.snap('no-webgl')
        assert 'WebGL 2' in t.js("document.body.innerText")
        assert t.js("!!document.querySelector('[data-cmd=reload]')")
        print('UNSUPPORTED WebGL 2 on this driver, original fallback visible')
        return
    def press(cmd):
        key=json.dumps('[data-cmd="'+cmd+'"]')
        selector='document.querySelector('+key+')'
        t.wait(selector+'?.disabled===false',30)
        t.js('('+selector+'.click(),true)')
    def mail(cmd):press('delivery:'+cmd)
    def frame(n):
        # In ?still mode WebKit can return the previous compositor surface
        # even though the new HUD has already been painted. Flush one pixel
        # and let the browser present the WebGL canvas before photographing.
        t.js("""(()=>{
          document.documentElement.dataset.islandShot='pending';
          const gl=island.host.renderer.getContext();
          let left=3;
          const repaint=()=>{
            island.render(0);
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
            if(--left>0)return requestAnimationFrame(repaint);
            document.documentElement.dataset.islandShot='ready';
          };
          requestAnimationFrame(repaint);
          return true;
        })()""")
        t.wait("document.documentElement.dataset.islandShot==='ready'",50)
        t.snap(n)
    press('menu');press('postal')
    t.wait("island.postal?.page==='desk'",40)
    frame('desk')
    mail('walk')
    mail('place.7');mail('give')
    assert t.js('island.postal.received')
    frame('walk')
    press('back')
    mail('route')
    mail('mode.pair')
    mail('start')
    t.js("""(()=>{
      for(const code of ['ArrowLeft','KeyW'])window.dispatchEvent(new KeyboardEvent('keydown',{code}));
      for(let i=0;i<16;i++)island.advance(1/60);
      for(const code of ['ArrowLeft','KeyW'])window.dispatchEvent(new KeyboardEvent('keyup',{code}));
      return true;
    })()""")
    assert t.js('island.postal.run.x<0&&island.postal.run.y>0')
    frame('flight')
    mail('hold')
    assert t.js("island.postal.page==='pause'")
    mail('route')
    press('back')
    t.size(390,844)
    mail('album')
    t.wait('document.querySelector(".post-page")?.clientWidth>150')
    frame('album')
    assert t.js("document.documentElement.scrollWidth<=innerWidth+1")
    press('back')
    mail('photo')
    frame('photo')
    t.wait('!!island.postal.file',40)
    assert t.js("island.postal.file.type==='image/png'&&island.postal.file.size>25000")
    assert t.js('island.postal.completed===1')
    press('back');press('back')
    assert t.js("island.page==='menu'&&!island.postal")
    print('PASS authenticated local island, 3D, actual walk and flight, image and exit')
with portal() as local, check(sys.argv[2],str(out)) as browser:
    run(browser,local)
