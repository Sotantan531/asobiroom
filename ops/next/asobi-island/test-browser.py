"""Offline QA of the actual built ASOBI ISLAND portal.
Run from a disposable dev/asobi-island checkout after npm run build:dev.
python3 -B /…/ops/next/asobi-island/test-browser.py SHOTS baseline
The built-in fixture serves a temporary auth token only on localhost.
"""
import json
from portal_fixture import (out,begin,press,delivery,enter,observe,shot,draw,storage,
                            advance,jump,wait,check,initial,measure,run_cases)

def baseline(browser,root):
    report={}
    for w,h,phone in [(1366,768,False),(390,844,True)]:
        p,errors,elapsed=begin(browser,root,w,h,phone,gate=True)
        try:
            p.evaluate('island.time=1.21;island.render(0)')
            report[w]={'load':round(elapsed,3),'initial':initial(p),'title':measure(p)}
            assert not report[w]['initial']['post']
            shot(p,'title-'+str(w))
            press(p,'menu');draw(p)
            shot(p,'menu-'+str(w))
            press(p,'free')
            assert p.locator('.gameTile').count()>0
            press(p,'game:1')
            for cmd in ['count:1','select:1','team','level:1','begin']:press(p,cmd)
            wait(p,"island.session?.s.stage.type==='brief'&&!island.loading")
            draw(p,1.73)
            assert storage(p,'resume')
            press(p,'next')
            wait(p,"island.session?.s.stage.type==='play'&&!island.loading")
            draw(p,5.31)
            shot(p,'race-'+str(w))
            report[w]['ski']=measure(p)
            p.evaluate("island.menu('title',false)")
            press(p,'menu');draw(p)
            assert storage(p,'resume')
            shot(p,'menu-resume-'+str(w))
            if phone:
                p.set_viewport_size(dict(width=h,height=w));draw(p)
                shot(p,'menu-resume-wide')
            press(p,'restore')
            wait(p,"island.session?.s.challenge.id===1&&!island.loading")
            check(p,errors)
            print('baseline',w,report[w],flush=True)
        except Exception:
            shot(p,'failed')
            print('errors',errors,flush=True)
            raise
        finally:p.context.close()
    (out/'performance.json').write_text(json.dumps(report,indent=2))

def quality(browser,root):
    # High-preset screenshot and a live switch to the lowest preset. Local
    # audio settings are kept separate from the common music/effects volume.
    p,err,_=begin(browser,root,1440,900,quality=4)
    try:
        enter(p);delivery(p,'district.1')
        assert p.evaluate('island.host.quality===3&&island.host.renderer.shadowMap.enabled')
        observe(p,'high-desk')
        delivery(p,'route');delivery(p,'mode.gust');delivery(p,'start')
        advance(p,90)
        observe(p,'high-flight')
        delivery(p,'hold');delivery(p,'route')
        press(p,'settings')
        p.locator('select[name=quality]').select_option('1')
        slider=p.locator('[data-volume=environment]')
        slider.focus();p.keyboard.press('Home');p.keyboard.press('ArrowRight')
        assert int(slider.input_value())>0
        environment=int(slider.input_value())
        press(p,'mute');press(p,'mute')
        press(p,'close')
        assert p.evaluate('island.host.quality===0&&!island.host.renderer.shadowMap.enabled')
        assert json.loads(storage(p,'settings'))['environment']==environment
        delivery(p,'start')
        advance(p,90)
        observe(p,'low-flight')
        delivery(p,'hold');delivery(p,'route')
        p.reload();wait(p,"window.island?.ready&&island.boot.hidden")
        assert p.evaluate('island.host.quality===0&&island.prefs.environment')==environment
        check(p,err)
    except Exception:
        print('errors',err,flush=True)
        shot(p,'quality-failed')
        raise
    finally:p.context.close()

def timing(browser,root):
    # Keep the animation clock running. Read host frames, do not alter the
    # simulation, scheduling, graphics settings, inputs or frame timing. The
    # local software renderer is useful for comparison only.
    bench={}
    def sample(p,name):
        stats=p.evaluate("""()=>new Promise((resolve,reject)=>{
          const host=island.host;
          let frames=host.stats().frames;
          const times=[];
          let missed=0;
          function measure(now){
            const stats=host.stats();
            if(document.hidden||!island.ready||island.stopped)
              return reject(new Error('Renderer not active'));
            if(stats.frames!==frames){times.push(now);frames=stats.frames}
            else if(++missed>90)return reject(new Error('Renderer stopped advancing'));
            if(times.length<16)return requestAnimationFrame(measure);
            const intervals=times.slice(2).map((time,n)=>time-times[n+1]).sort((a,b)=>a-b);
            const avg=1000*intervals.length/intervals.reduce((v,n)=>v+n,0);
            const rounded=v=>Number(v.toFixed(2));
            resolve({avg:rounded(avg),min:rounded(1000/intervals.at(-1)),medianMs:rounded(intervals[7]),
              intervalsMs:intervals.map(rounded),renderSize:stats.size,calls:stats.calls,
              tris:stats.triangles,quality:stats.quality,geometries:stats.memory.geometries,
              textures:stats.memory.textures,heap:performance.memory?.usedJSHeapSize||null});
          }
          requestAnimationFrame(measure);
        })""")
        assert stats['avg']>0 and stats['min']>0 and stats['calls']>0,stats
        bench[name]=stats
        print('rAF',name,stats,flush=True)
        (out/'raf.json').write_text(json.dumps(bench,indent=2))
    for w,h,phone in [(1366,768,False),(390,844,True)]:
        p,err,_=begin(browser,root,w,h,phone,query='?lab')
        try:
            sample(p,'menu-'+str(w))
            if phone:
                press(p,'menu')
                if p.locator('.postal-door').count():
                    press(p,'postal');wait(p,"island.postal?.page==='desk'")
                    sample(p,'desk-'+str(w))
                    delivery(p,'route');delivery(p,'start')
                    wait(p,"island.postal?.page==='flight'")
                    sample(p,'flight-'+str(w))
            check(p,err)
        finally:p.context.close()

def live(browser,root):
    # Default user-facing route, ordinary animation clock. No lab object,
    # debug controls, simulation stepping or save edits. Drive the real UI.
    p,err,_=begin(browser,root,390,844,True,query='',gate=True)
    try:
        assert p.evaluate('!window.island&&!document.querySelector("#lab-gameplay")')
        press(p,'menu')
        press(p,'postal')
        delivery(p,'route')
        delivery(p,'start')
        wait(p,"!!document.querySelector('[data-dial=eta]')")
        remain=p.locator('[data-dial=eta]').inner_text()
        p.keyboard.down('ArrowRight')
        wait(p,"document.querySelector('[data-dial=eta]').textContent!=="+json.dumps(remain))
        wait(p,"parseFloat(document.querySelector('[data-dial=p]').getAttribute('transform').split('(')[1])>1")
        p.keyboard.up('ArrowRight')
        assert not p.locator('[data-dial=p]').get_attribute('transform').startswith('translate(0.00 ')
        delivery(p,'hold')
        assert p.locator('.post-hold').is_visible()
        shot(p,'live-pause')
        delivery(p,'resume')
        assert p.locator('[data-dial=eta]').is_visible()
        p.keyboard.press('Escape')
        delivery(p,'route')
        press(p,'back')
        delivery(p,'walk')
        delivery(p,'give')
        wait(p,"!!document.querySelector('[data-cmd=\"delivery:more\"]')")
        assert storage(p,'airmail.v1.stroll.0.7')
        shot(p,'live-walk')
        press(p,'back')
        press(p,'back')
        assert p.locator('.postal-door').is_visible()
        check(p,err)
    except Exception:
        print('errors',err,flush=True)
        shot(p,'failed-live')
        raise
    finally:p.context.close()

def desk(browser,root):
    p,err,_=begin(browser,root)
    try:
        press(p,'menu')
        observe(p,'menu')
        press(p,'postal')
        wait(p,"island.postal?.page==='desk'")
        for place in [0,1,2]:
            if place:delivery(p,'district.'+str(place))
            observe(p,'desk-'+str(place))
            delivery(p,'route')
            if place:delivery(p,'mode.'+('gust' if place==1 else 'today'))
            observe(p,'route-'+str(place))
            delivery(p,'start')
            observe(p,'flight-'+str(place))
            p.keyboard.press('Escape')
            assert p.evaluate("island.postal.page==='pause'")
            delivery(p,'route')
            press(p,'back')
        delivery(p,'walk')
        observe(p,'walk')
        press(p,'back')
        delivery(p,'album')
        observe(p,'album')
        press(p,'back')
        delivery(p,'photo')
        draw(p)
        wait(p,'!!island.postal.file')
        shot(p,'photo')
        check(p,err)
    except Exception:
        print(err,flush=True)
        shot(p,'fail')
        raise
    finally:p.context.close()
sizes=[(1920,1080),(1440,900),(1366,768),(768,1024),(1024,768)]
for _w,_h in [(320,568),(375,667),(390,844),(393,852),(430,932)]:
    sizes.extend([(_w,_h),(_h,_w)])

def metrics(p):
    return p.evaluate("""()=>{
      const game=island.game.getBoundingClientRect(),bad=[];
      const border=n=>n.getBoundingClientRect();
      const q=document.querySelector('.post-page'),s=document.querySelector('.post-stage');
      if(q&&q.clientWidth+1<q.scrollWidth)bad.push(['overflow',q.scrollWidth-q.clientWidth]);
      if(s&&s.clientHeight<75)bad.push(['height',s.clientHeight]);
      const buttons=[...document.querySelectorAll('#app button,#controls [data-hit]')].filter(n=>n.getClientRects().length&&!n.disabled);
      for(const [i,b] of buttons.entries()){
        const bounds=border(b),id=b.dataset.cmd||b.dataset.hit;
        const inside=!!b.closest('.post-page');
        if(!inside&&(bounds.x<game.x-1||bounds.y<game.y-1||bounds.right>game.right+1||bounds.bottom>game.bottom+1))
          bad.push(['outside',id,[bounds.x,bounds.y,bounds.width,bounds.height].map(Math.round)]);
        if(b.scrollWidth>b.clientWidth+2)bad.push(['cut',id,b.scrollWidth-b.clientWidth]);
        for(const other of buttons.slice(i+1)){
          if(!!other.closest('.post-page')!==inside)continue;
          const bounds2=border(other);
          if(Math.min(bounds2.right,bounds.right)-Math.max(bounds.x,bounds2.x)>2&&
             Math.min(bounds2.bottom,bounds.bottom)-Math.max(bounds.y,bounds2.y)>2)
            bad.push(['overlap',id,other.dataset.cmd||other.dataset.hit]);
        }
      }
      return {bad,panel:s?[s.clientWidth,s.clientHeight]:null,scroll:q?q.scrollHeight-q.clientHeight:0};
    }""")

def matrix(browser,root):
    p,err,_=begin(browser,root,390,844,True)
    report={}
    sets={'menu':'!menu','desk':'!postal','letter':'letter','album':'!back album','detail':'show.1',
       'friends':'friends','walk':'desk walk','route':'!back route','pair':'mode.pair start',
       'hold':'hold','solo':'route mode.gust start','shore':'hold route mode.shore start'}
    try:
        for name,action in sets.items():
            for cmd in action.split():jump(p,cmd)
            if name=='desk':wait(p,"island.postal?.page==='desk'")
            report[name]={}
            for w,h in sizes:
                p.set_viewport_size(dict(width=w,height=h))
                wait(p,f'innerWidth==={w}&&innerHeight==={h}')
                row=metrics(p)
                report[name][str(w)+'x'+str(h)]=row
                if row['bad']:print('geometry',name,w,h,row['bad'],flush=True)
            print('matrix',name,'checked',len(sizes),flush=True)
        check(p,err)
        (out/'layout.json').write_text(json.dumps(report,indent=2))
        assert not any(row['bad'] for rows in report.values() for row in rows.values())
    except Exception:
        print('errors',err,flush=True)
        shot(p,'fail')
        raise
    finally:p.context.close()
def mobile(browser,root):
    p,err,_=begin(browser,root,390,844,True)
    try:
        press(p,'menu')
        observe(p,'menu-390')
        press(p,'postal')
        wait(p,"island.postal?.page==='desk'")
        observe(p,'desk-390')
        delivery(p,'walk')
        observe(p,'walk-390')
        delivery(p,'place.7');delivery(p,'give')
        assert p.evaluate('island.postal.received')
        observe(p,'delivered-390')
        press(p,'back')
        delivery(p,'district.1');delivery(p,'route')
        observe(p,'route-390')
        delivery(p,'mode.pair');delivery(p,'start')
        observe(p,'flight-390')
        delivery(p,'hold')
        observe(p,'pause-390')
        delivery(p,'resume')
        for w,h in [(320,568),(568,320),(844,390)]:
            p.set_viewport_size(dict(width=w,height=h))
            observe(p,'flight-'+str(w))
        delivery(p,'hold');delivery(p,'route')
        press(p,'back')
        p.set_viewport_size(dict(width=320,height=568))
        observe(p,'desk-320')
        delivery(p,'album')
        observe(p,'album-320')
        check(p,err)
    except Exception:
        print(err,flush=True)
        shot(p,'fail')
        raise
    finally:p.context.close()

def controls(p):
    # Read the same next-ring centre and relative movement shown by the HUD.
    # All steering uses browser keyboard events (or actual multi-touch via CDP).
    return p.evaluate("""()=>{
      const s=island.postal.run,g=s.route.gates[s.gate];
      if(!g)return [0,0,s.done,s.hits,s.tick];
      const phase=g.phase+1.67*(s.tick/60+Math.min(4,(g.at-s.at)/s.speed));
      const x=g.x+g.sway*Math.sin(phase),y=g.y+g.sway*.76*Math.cos(phase);
      const drive=v=>Math.abs(v)<.23?0:Math.sign(v);
      return [drive((x-s.x)*1.15-s.vx*.17),drive((y-s.y)*1.31-s.vy*.17),s.done,s.hits,s.tick];
    }""")
def pilot(p,mode,touch=False,capture=False):
    held=set()
    channel=p.context.new_cdp_session(p) if touch else None
    def touches(keys):
        if held:channel.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        points=[]
        for i,k in enumerate(sorted(keys)):
            box=p.locator('.post-pad [data-hit="'+k+'"]').bounding_box()
            points.append({'id':i+1,'x':box['x']+box['width']/2,'y':box['y']+box['height']/2})
        if points:channel.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':points})
    seen=False
    for _ in range(342):
        x,y,done,hits,tick=controls(p)
        if done:break
        keys=set()
        if x:keys.add(('left' if x<0 else 'right') if touch else ('ArrowLeft' if x<0 else 'ArrowRight'))
        if y and mode!='shore':
            if touch:keys.add('up' if y>0 else 'down')
            elif mode=='pair':keys.add('w' if y>0 else 's')
            else:keys.add('ArrowUp' if y>0 else 'ArrowDown')
        if keys!=held:
            if touch:touches(keys)
            else:
                for k in held-keys:p.keyboard.up(k)
                for k in keys-held:p.keyboard.down(k)
            held=keys
        if capture and hits>=4 and not seen:
            observe(p,'in-flight-'+mode)
            seen=True
        advance(p)
    if touch:touches(set());channel.detach()
    else:
        for k in held:p.keyboard.up(k)
    data=p.evaluate("""()=>{
      const s=island.postal.run,post=island.postal;
      return {page:post.page,hits:s.hits,need:s.route.needed,points:s.points,chain:s.bestChain,
        pilot:s.pilot,navigator:s.navigator,stars:post.p.stars,fresh:post.fresh,level:post.p.level};
    }""")
    print('flight',mode,'touch' if touch else 'keyboard',data,flush=True)
    assert data['page']=='result' and data['hits']>=data['need']
    assert data['pilot'] and (mode!='pair' or data['navigator'])
    return data
def flight(browser,root):
    p,err,_=begin(browser,root,1024,768,True)
    try:
        enter(p)
        delivery(p,'route')
        delivery(p,'start')
        p.keyboard.down('ArrowLeft');advance(p,12);p.keyboard.up('ArrowLeft')
        assert p.evaluate('island.postal.run.x<-.25')
        p.keyboard.down('Space');advance(p,20);p.keyboard.up('Space')
        assert p.evaluate('island.postal.run.boost')
        p.keyboard.down('x');advance(p,12);p.keyboard.up('x')
        assert p.evaluate('island.postal.run.brake')
        p.keyboard.press('Escape')
        advance(p,60)
        assert p.evaluate("island.postal.page==='pause'&&island.postal.run.tick===44")
        p.keyboard.press('Escape');advance(p,6)
        assert p.evaluate("island.postal.run.tick===50")
        p.keyboard.press('p')
        wait(p,"island.shared&&AsobiRoom.clock.paused")
        advance(p,15)
        assert p.evaluate("island.postal.run.tick===50")
        p.keyboard.press('Escape')
        wait(p,"!island.shared&&!AsobiRoom.clock.paused")
        delivery(p,'hold')
        delivery(p,'retry')
        assert p.evaluate("island.postal.run.tick===0")
        pilot(p,'shore',capture=True)
        best=storage(p,'airmail.v1.route.0.shore')
        assert best and json.loads(best)['data']['stars']>=1
        observe(p,'delivered')
        delivery(p,'retry')
        assert p.evaluate("island.postal.sky.trace?.length>300")
        advance(p,300)
        observe(p,'ghost')
        advance(p,3000)
        assert p.evaluate("island.postal.page==='result'&&!island.postal.run.pilot")
        assert storage(p,'airmail.v1.route.0.shore')==best
        delivery(p,'route')
        delivery(p,'ghost')
        delivery(p,'start')
        assert p.evaluate("island.postal.sky.trace===null")
        delivery(p,'hold')
        delivery(p,'route')
        for mode in ['gust','today','pair']:
            delivery(p,'mode.'+mode)
            delivery(p,'start')
            if mode=='pair':p.set_viewport_size(dict(width=390,height=844))
            result=pilot(p,mode,touch=mode=='pair',capture=mode=='pair')
            assert result['fresh']
            delivery(p,'route')
        assert p.evaluate('island.postal.p.trips===4')
        for district in [1,2]:
            jump(p,'district.'+str(district))
            for mode in ['shore','gust','today','pair']:
                jump(p,'mode.'+mode);jump(p,'start')
                result=pilot(p,mode)
                assert result['fresh']
                jump(p,'route')
        observe(p,'completed')
        p.reload()
        wait(p,"window.island?.ready&&island.boot.hidden")
        enter(p)
        assert p.evaluate('island.postal.books.every(b=>b.trips===4)')
        assert storage(p,'airmail.v1.route.0.shore')==best
        check(p,err)
    except Exception:
        print('errors',err,flush=True)
        shot(p,'failed')
        raise
    finally:p.context.close()

def accessible(browser,root):
    p,err,_=begin(browser,root,375,667,True)
    touch=p.context.new_cdp_session(p)
    try:
        enter(p)
        delivery(p,'route')
        p.locator('[data-cmd="delivery:mode.shore"]').focus()
        p.keyboard.press('ArrowRight');p.keyboard.press('Enter')
        assert p.evaluate("island.postal.service==='gust'&&document.activeElement.dataset.cmd==='delivery:mode.gust'")
        press(p,'settings')
        press(p,'motion')
        assert p.evaluate("!island.prefs.motion&&document.documentElement.hasAttribute('data-calm')")
        press(p,'close')
        delivery(p,'start')
        rect=p.locator('.post-stick').bounding_box()
        def drag(x,y,kind='touchMove'):
            finger=dict(x=rect['x']+rect['width']*(.5+.42*x),y=rect['y']+rect['height']*(.5+.42*y),id=1)
            touch.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[finger]))
        drag(0,0,'touchStart');drag(.8,-.8)
        advance(p,30)
        assert p.evaluate("island.postal.run.x>.3&&island.postal.run.y>.3")
        touch.send('Input.dispatchTouchEvent',dict(type='touchCancel',touchPoints=[]))
        advance(p,2)
        assert p.evaluate("!island.hub.touches.size&&!island.hub.sticks[0].x&&!island.hub.sticks[0].y")
        p.set_viewport_size(dict(width=667,height=375))
        draw(p,.03)
        shot(p,'calm')
        p.keyboard.press('Escape')
        delivery(p,'route')
        press(p,'back')
        press(p,'back')
        p.reload();wait(p,"window.island?.ready&&island.boot.hidden")
        assert p.evaluate("!island.prefs.motion&&document.documentElement.hasAttribute('data-calm')")
        check(p,err)
    except Exception:
        print('errors',err,flush=True)
        shot(p,'failure-input')
        raise
    finally:touch.detach();p.context.close()

def scroll_test(browser,root):
    # A locator.tap() may scroll an inaccessible target into view. Gesture on
    # the actual phone surface instead, including the nested strip of letters.
    p,err,_=begin(browser,root,320,568,True)
    channel=p.context.new_cdp_session(p)
    def swipe(selector,dx,dy):
        rect=p.locator(selector).first.bounding_box()
        x,y=rect['x']+rect['width']/2-dx*.48,rect['y']+rect['height']/2-dy*.48
        for i in range(11):
            channel.send('Input.dispatchTouchEvent',dict(type='touchStart' if not i else 'touchMove',
                         touchPoints=[dict(x=x+dx*i/10,y=y+dy*i/10,id=4)]))
        channel.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        p.wait_for_timeout(240)
    try:
        enter(p)
        delivery(p,'album')
        swipe('.post-page',0,-165)
        assert p.locator('.post-page').evaluate('n=>n.scrollTop')>60
        observe(p,'swipe-album')
        press(p,'back')
        delivery(p,'walk')
        swipe('.post-scroll',-108,0)
        assert p.locator('.post-scroll').evaluate('n=>n.scrollLeft')>12
        observe(p,'swipe-strip')
        p.set_viewport_size(dict(width=568,height=320))
        swipe('.post-page',0,-95)
        assert p.locator('.post-page').evaluate('n=>n.scrollTop')>24
        assert p.locator('.post-paper footer').evaluate("""n=>{
            const b=n.getBoundingClientRect();
            return n.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
        }""")
        observe(p,'swipe-landscape')
        check(p,err)
    except Exception:
        print('errors',err,flush=True)
        shot(p,'failed-scroll')
        raise
    finally:channel.detach();p.context.close()

def stress(browser,root):
    p,err,_=begin(browser,root,390,844,True)
    channel=p.context.new_cdp_session(p)
    def sample(i):
        channel.send('HeapProfiler.collectGarbage')
        row=p.evaluate("""()=>{
            const s=island.host.stats();
            return {children:island.board.scene.children.length,programs:s.programs,
                    geometry:s.memory.geometries,textures:s.memory.textures};
        }""")
        row.update(channel.send('Memory.getDOMCounters'))
        row['heap']=channel.send('Runtime.getHeapUsage')['usedSize']
        print('Post office closed',i,row,flush=True)
        return row
    try:
        jump(p,'!menu')
        draws={0,1,7}
        report=[]
        for i in range(8):
            jump(p,'!postal')
            wait(p,"island.postal?.page==='desk'")
            for area in [1,2,0]:jump(p,'district.'+str(area))
            if i in draws:draw(p,.05)
            jump(p,'walk')
            if i in draws:draw(p,.05)
            jump(p,'!back')
            jump(p,'route');jump(p,'mode.pair');jump(p,'start')
            advance(p,70)
            if i in draws:draw(p,.05)
            if i==0:
                p.evaluate("""()=>{
                    Object.defineProperty(document,'hidden',{value:true,configurable:true});
                    document.dispatchEvent(new Event('visibilitychange'));
                    delete document.hidden;
                    document.dispatchEvent(new Event('visibilitychange'));
                }""")
                assert p.evaluate("island.postal.page==='pause'")
                frozen=p.evaluate('island.postal.run.tick')
                advance(p)
                assert p.evaluate('island.postal.run.tick')==frozen
                if p.evaluate('island.shared'):p.keyboard.press('Escape')
                assert p.evaluate("island.postal.page==='pause'")
                jump(p,'resume')
            jump(p,'hold');jump(p,'route');jump(p,'!back');jump(p,'!back')
            assert p.evaluate("!island.postal&&island.page==='menu'&&island.stack.length===1")
            if i in draws:draw(p,.05)
            report.append(sample(i))
        (out/'stability.json').write_text(json.dumps(report,indent=2))
        first,last=report[1],report[-1]
        for k in ['children','geometry','textures','programs']:
            assert first[k]==last[k],(k,first,last)
        assert last['jsEventListeners']<=first['jsEventListeners']+5
        assert last['heap']<first['heap']*1.12
        check(p,err)
    except Exception:
        print('errors',err,flush=True)
        shot(p,'failed-stress')
        raise
    finally:channel.detach();p.context.close()

def day_shift(browser,root):
    # Only override the wall clock in these fresh offline browser contexts.
    # The original physics clock and challenge data are untouched.
    p,err,_=begin(browser,root,390,844,True)
    try:
        p.evaluate("Date.now=()=>Date.parse('2026-10-13T14:59:59.120Z')")
        enter(p)
        jump(p,'route');jump(p,'mode.today')
        assert '2026.10.13' in p.locator('.post-page').inner_text()
        before=p.evaluate('island.postal.p.task.id')
        p.evaluate("Date.now=()=>Date.parse('2026-10-13T15:00:01.120Z')")
        wait(p,"island.postal.p.task.id!=="+str(before),8)
        assert '2026.10.14' in p.locator('.post-page').inner_text()
        jump(p,'start')
        day=p.evaluate('island.postal.run.route.day')
        p.evaluate("""()=>{
          Date.now=()=>Date.parse('2026-10-14T15:00:00.000Z');
          document.dispatchEvent(new Event('visibilitychange'));
        }""")
        assert p.evaluate('island.postal.run.route.day')==day
        pilot(p,'today')
        assert '2026.10.14' in p.locator('.post-page').inner_text()
        jump(p,'route')
        assert '2026.10.15' in p.locator('.post-page').inner_text()
        jump(p,'start')
        assert p.evaluate('island.postal.run.route.day')==day+1
        assert p.evaluate('!island.postal.best&&island.postal.sky.trace===null')
        check(p,err)
    finally:p.context.close()

def interrupted(browser,root):
    import re
    js=re.compile('^'+re.escape(root)+r'/dev/asobi-island/assets/office-[^/]+\.js$')
    p,err,_=begin(browser,root,390,844,True)
    try:
        pending=[]
        p.route(js,lambda route:pending.append(route))
        jump(p,'!menu');jump(p,'!postal')
        wait(p,'island.posting')
        for _ in range(120):
            if pending:break
            p.wait_for_timeout(50)
        assert pending and p.locator('.postal-door').is_disabled()
        jump(p,'!back')
        pending.pop().continue_()
        wait(p,'!island.posting')
        assert p.evaluate("island.page==='title'&&!island.postal")
        check(p,err)
        p.unroute(js)
        p.reload()
        wait(p,'window.island?.ready&&island.boot.hidden')
        p.route(js,lambda route:route.abort('failed'))
        jump(p,'!menu');jump(p,'!postal')
        wait(p,'!island.posting')
        assert p.evaluate("island.page==='menu'&&!island.postal")
        assert '郵便局を開けません' in p.locator('#alerts').inner_text()
        assert not p.locator('.postal-door').is_disabled()
        print('Deliberate abort',err,flush=True)
        assert all(isinstance(msg,str) and 'Failed to load resource' in msg for msg in err)
        err.clear()
        jump(p,'!free')
        assert p.locator('.gameTile').count()>1
        p.unroute(js);p.reload()
        wait(p,'window.island?.ready&&island.boot.hidden')
        enter(p)
        check(p,err)
    except Exception:
        print('errors',err,flush=True)
        shot(p,'failed-interrupt')
        raise
    finally:p.context.close()

def life(browser,root):
    # Earn all five letters per resident and the festival from real starts and
    # finishes. Only the local clock is stepped, never score, rank or storage.
    p,err,_=begin(browser,root,1024,768,phone=True)
    try:
        addresses=[[7,10,16,8,18,12,21,25,0],[28,32,43,37,45,48,50,53,55],[57,61,62,64,68,72,74,78,80]]
        enter(p)
        for area,tiles in enumerate(addresses):
            jump(p,'district.'+str(area))
            jump(p,'walk')
            for n,tile in enumerate(tiles):
                if n:jump(p,'more')
                choices=p.evaluate("""()=>[...document.querySelectorAll('[data-cmd^="delivery:place."]')]
                    .map(node=>Number(node.dataset.cmd.split('.')[1]))""")
                assert len(choices)==3 and tile in choices
                if n==1:
                    jump(p,'place.'+str(next(k for k in choices if k!=tile)))
                    jump(p,'give')
                    assert p.evaluate("island.postal.misses===1&&!island.postal.received")
                jump(p,'place.'+str(tile));jump(p,'give')
                assert p.evaluate('island.postal.received')
            observe(p,'expedition-'+str(area))
            jump(p,'more')
            assert p.evaluate("island.postal.page==='desk'&&island.postal.completed===9")
            jump(p,'route')
            for mode in ['shore','gust','today']:
                jump(p,'mode.'+mode);jump(p,'start')
                assert pilot(p,mode)['fresh']
                jump(p,'route')
            jump(p,'desk')
            # The existing game engine decides the result, even with players
            # deliberately leaving the controls idle during these rounds.
            competitions=p.evaluate("""()=>{
              const {task,marks}=island.postal.p;
              return [task.id,...marks.map(m=>m.id).filter(i=>i!==task.id).slice(0,6)];
            }""")
            for game in competitions:
                actions=['delivery:district.'+str(area),'delivery:album','delivery:show.'+str(game),
                         'delivery:game.'+str(game),'count:1','select:0','team','level:1','begin']
                p.evaluate("steps=>steps.forEach(k=>island.command(k))",actions)
                wait(p,"!island.loading&&island.session?.s.stage.type==='brief'")
                p.evaluate("island.command('next')")
                wait(p,"!island.loading&&island.session?.s.stage.type==='play'")
                assert p.evaluate("island.session.s.challenge.id") == game
                p.evaluate("island.advance(145)")
                assert p.evaluate("island.session.s.stage.type==='podium'")
                assert storage(p,'airmail.v1.game.'+str(game))
                p.evaluate("island.advance(1);island.command('next')")
                assert p.evaluate("island.session.s.stage.type==='finish'")
                p.evaluate("island.command('exit');island.command('menu');island.command('postal')")
                wait(p,"island.postal?.page==='desk'")
            jump(p,'district.'+str(area))
            book=p.evaluate("island.postal.p")
            assert book['posted'] and book['level']==4 and book['stamps']==7
            print('Full friendship district',area,competitions,flush=True)
            jump(p,'letter')
            for n in range(5):
                jump(p,'read.'+str(n))
                assert p.locator('.post-note p').inner_text()
            observe(p,'letter-'+str(area))
            jump(p,'desk')
        assert p.evaluate("island.postal.books.every(b=>b.level===4)")
        for area in [0,1,2]:
            jump(p,'district.'+str(area))
            observe(p,'festival-'+str(area))
            jump(p,'vista')
            assert '翼つきの手紙' in p.locator('.post-page').inner_text()
            assert '飛行旗' in p.locator('.post-page').inner_text()
            assert p.evaluate('island.postal.vista.hour===2')
            observe(p,'restored-'+str(area))
            jump(p,'!back')
        press(p,'back')
        observe(p,'lights')
        assert p.evaluate("island.camps.stations.every(s=>s.root.visible)&&island.camps.lanterns.every(s=>s.visible)")
        p.reload();wait(p,"window.island?.ready&&island.boot.hidden")
        enter(p)
        assert p.evaluate("island.postal.books.every(b=>b.level===4)")
        assert p.evaluate("island.postal.completed===9")
        check(p,err)
    except Exception:
        print('errors',err,flush=True)
        print(p.locator('#app').inner_text()[:200],flush=True)
        shot(p,'failed')
        raise
    finally:p.context.close()

def panorama(browser,root):
    p,err,_=begin(browser,root,844,460,True)
    try:
        enter(p)
        assert not p.locator('[data-cmd="delivery:vista"]').count()
        frames=[]
        for area,tiles in enumerate([[7,10,16],[28,32,43],[57,61,62]]):
            jump(p,'district.'+str(area))
            jump(p,'walk')
            for n,tile in enumerate(tiles):
                if n:jump(p,'more')
                jump(p,'place.'+str(tile));jump(p,'give')
                assert p.evaluate('island.postal.received')
            jump(p,'!back')
            assert p.locator('[data-cmd="delivery:vista"]').count()==1
            jump(p,'vista')
            for i in [0,1,2]:
                jump(p,'angle.'+str(i));jump(p,'hour.'+str(i))
                # Let the physical camera blend to the selected bearing.
                draw(p,1.378)
                label='vista-'+str(area)+'-'+str(i)
                shot(p,label)
                print(label,p.evaluate('island.postal.vista.bearing'),flush=True)
                assert p.evaluate('island.postal.vista.hour')==i
                assert p.evaluate('island.camps.stations[island.postal.area].root.visible')
            size=p.evaluate('island.host.stats().size')
            jump(p,'photo')
            draw(p)
            wait(p,'!!island.postal.file')
            assert p.evaluate('island.host.stats().size')==size
            with p.expect_download() as triggered:delivery(p,'print')
            triggered.value.save_as(out/('scenic-'+str(area)+'.png'))
            press(p,'back')
            assert p.evaluate("island.postal.page==='vista'&&island.postal.vista.hour===2")
            for w,h in sizes:
                p.set_viewport_size(dict(width=w,height=h))
                row=metrics(p)
                assert not row['bad'],(w,h,row['bad'])
            press(p,'back')
            assert p.evaluate("island.postal.page==='desk'&&!island.postal.vista")
            for w,h in sizes:
                p.set_viewport_size(dict(width=w,height=h))
                row=metrics(p)
                assert not row['bad'],(w,h,row['bad'])
            p.set_viewport_size(dict(width=844,height=460))
            frames.append(p.evaluate("island.board.scene.children.length"))
        assert len(set(frames))==1
        check(p,err)
    except Exception:
        print('errors',err,flush=True)
        shot(p,'failed-vista')
        raise
    finally:p.context.close()

def print_card(browser,root):
    import struct
    p,err,_=begin(browser,root,390,844,phone=True)
    try:
        enter(p)
        delivery(p,'photo')
        for i,size in enumerate([(1080,1080),(1080,1920),(1200,630)]):
            if i:delivery(p,'format.'+str(i))
            draw(p)
            wait(p,"!!island.postal.file")
            with p.expect_download() as triggered:delivery(p,'print')
            f=triggered.value
            path=out/('postcard-'+str(i)+'.png')
            f.save_as(path)
            data=path.read_bytes()
            assert data[:8]==bytes.fromhex('89504e470d0a1a0a')
            assert struct.unpack('>II',data[16:24])==size
            assert b'127.0.0.1' not in data
            print('Saved PNG',size,len(data),flush=True)
        assert p.evaluate("!!navigator.canShare===!!navigator.share||document.querySelector('[data-cmd=\"delivery:share\"]').hidden")
        check(p,err)
    except Exception:
        print('errors',err,flush=True)
        shot(p,'photo-failed')
        raise
    finally:p.context.close()
if __name__=='__main__':
    run_cases(dict(baseline=baseline,desk=desk,mobile=mobile,matrix=matrix,
                   flight=flight,life=life,print_card=print_card,scroll=scroll_test,
                   stress=stress,interrupted=interrupted,panorama=panorama,day_shift=day_shift,
                   accessible=accessible,live=live,timing=timing,quality=quality))
