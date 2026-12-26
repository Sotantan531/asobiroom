"""Use actual browser pointer capture and multi-touch with the renderer clock stopped.
Run with PORT=5130 python tools/check_touch.py against a local Vite instance.
"""
from playwright.sync_api import sync_playwright
import os

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROME","/usr/bin/chromium"))
    p=browser.new_page(viewport={"width":390,"height":844},has_touch=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto("http://127.0.0.1:"+os.getenv("PORT","5129")+"/tools/hud.html?fast=1")
    p.evaluate("""async()=>{
       const {controls,InputHub}=await import('/src/input.ts');
       const {gameInfo}=await import('/src/mini/catalog.ts');
       await import('/src/ui/mini.css');
       const {miniLive}=await import('/src/ui/mini.ts');
       const {createMatch}=await import('/src/game/engine.ts');
       const {loadSim}=await import('/src/mini/registry.ts');
       const factory=await loadSim(61);
       const session=createMatch({mode:"free",humans:4,heroes:[0,1,2,3],game:61,level:1},1);
       const game=factory(61,1,[0,1,2,3]);
       const pad=document.createElement('div');
       pad.id="controls";document.querySelector("#game").append(pad);
       document.documentElement.dataset.asobiRoom='dev';
       document.documentElement.style.setProperty('--asobi-bar','50px');
       const hub=window.hub=new InputHub(pad);
       window.select=(id,seats)=>hub.configure(seats,controls(gameInfo(id),seats));
       window.read=()=>hub.poll();
       window.changeOwner=seat=>{
         game.owner=seat;
         miniLive(document.getElementById('ui'),pad,game,session,2);
         return Array.from(pad.querySelectorAll('[data-action-seat]'),el=>el.textContent);
       };
       await document.fonts.ready;
    }""")
    cdp=p.context.new_cdp_session(p)
    def points(seq):return [dict(x=x,y=y,id=i+1) for i,(x,y) in enumerate(seq)]
    def touch(kind,*seq):
        cdp.send("Input.dispatchTouchEvent",{"type":"touch"+kind,"touchPoints":points(seq)})
    def center(seat,key,dx=0,dy=0):
        btn=p.locator(f'#controls [data-row="{seat}"][data-hit="{key}"]')
        bounds=btn.bounding_box()
        return (bounds["x"]+bounds["width"]*(.5+dx),bounds["y"]+bounds["height"]*(.5+dy))
    def neutral():
        assert all(not any(v.values()) for v in p.evaluate('read()') if v)
    for w,h in [(390,844),(844,390),(1024,768)]:
        p.set_viewport_size(dict(width=w,height=h))
        for id in [22,32,58]:
            p.evaluate('id=>select(id,[2])',id)
            for dx,dy in [(0,-.36),(.36,0),(0,.36),(-.36,0)]:
                touch("Start",center(0,"stick",dx,dy))
                touch("End")
                v=p.evaluate('read()')
                assert v[0] is None and v[2]["x"]*dx+v[2]["y"]*dy>.25,(id,dx,dy,v)
                neutral()
            touch("Start",center(0,"stick",.36))
            touch("Cancel")
            neutral()
            touch("Start",center(0,"stick"))
            touch("Move",center(0,"stick",0,-.36))
            assert p.evaluate('read()[2].y')<-.65
            touch("End")
            neutral()
        p.evaluate('select(61,[2,0])')
        assert p.evaluate('changeOwner(0)')==['奪う','投げる']
        before=center(0,"a")
        assert p.evaluate('changeOwner(2)')==['投げる','奪う']
        assert center(0,"a")==before
        p.evaluate('select(61,[0,1,2,3])')
        assert p.evaluate('changeOwner(3)')==['奪う','奪う','奪う','投げる']
        touch("Start",center(0,"a"),center(1,"b"),center(2,"stick",-.35),center(3,"stick",0,.35))
        for _ in range(3):
            one,two,three,four=p.evaluate('read()')
            assert one["a"] and not one["b"] and two["b"] and not two["a"]
            assert three["x"]<-.8 and four["y"]>.8
        touch("End")
        neutral()
        touch("Start",center(0,"a"),center(1,"b"))
        p.evaluate("hub.blocked=true")
        touch("End")
        p.evaluate("hub.blocked=false")
        neutral()
        p.evaluate('select(6,[0,1])')
        touch("Start",center(1,"a"))
        touch("End")
        assert p.evaluate('read()[1].a')
        neutral()
        print(w,h,"Four simultaneous inputs, short taps, swipes, pause and cancel passed",flush=True)
    assert not errors,errors
    browser.close()
