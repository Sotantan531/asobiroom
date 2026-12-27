"""Run in the disposable candidate directory, with the built, local portal.
Use actual original controls, the game engine and isolated Miniflare rooms.
No state, records, session cookies or room codes are written to the reports.
"""
from portal_fixture import (run_cases,out,begin,enter,press,delivery,draw,observe,
                            advance,wait,check,storage,shot,mount)
import json,time

def command(p,key):
    p.locator('[data-cmd="'+key+'"]').first.evaluate("""node=>{
        if(node.disabled)throw Error('Disabled '+node.innerText);
        node.click();
    }""")
def team(p,n):
    press(p,'count:'+str(n))
    for i in range(n):press(p,'select:'+str(i))
    press(p,'team')
    if n<4:press(p,'level:1')
    press(p,'begin')
def stage(p,t):
    wait(p,"island.session?.s.stage.type==='"+t+"'&&!island.loading")
def stamp(p,n):
    data=storage(p,'airmail.v1.game.'+str(n))
    return json.loads(data)['data'] if data else None

def local(browser,root):
    p,err,_=begin(browser,root,844,390,True)
    try:
        enter(p);delivery(p,'album')
        delivery(p,'show.1');delivery(p,'game.1')
        team(p,2)
        stage(p,'brief')
        assert p.evaluate("island.session.s.challenge.id===1&&island.session.s.config.humans===2")
        advance(p,122)
        press(p,'practice')
        wait(p,'island.session.practice')
        p.keyboard.down('Space');p.keyboard.down('f');advance(p,331)
        p.keyboard.up('Space');p.keyboard.up('f')
        advance(p,4900)
        wait(p,'!island.session.practice')
        assert not stamp(p,1)
        print('Practice returned to brief without stamp',flush=True)
        press(p,'next');stage(p,'play')
        advance(p,254)
        p.keyboard.down('Space');p.keyboard.down('f');advance(p,71)
        p.keyboard.up('Space');p.keyboard.up('f')
        p.keyboard.down('x');p.keyboard.down('g');advance(p,11)
        p.keyboard.up('x');p.keyboard.up('g')
        observe(p,'two-local')
        advance(p,6100)
        stage(p,'podium')
        cover=stamp(p,1)
        assert cover and cover['played'] and cover['joint'] and not cover['remote'],cover
        assert storage(p,'game1') or p.evaluate("Object.keys(localStorage).some(k=>k.includes('.game1.r'))")
        observe(p,'podium')
        print('Local finish and joint stamp',cover,flush=True)
        press(p,'next')
        stage(p,'finish')
        assert not storage(p,'resume')
        press(p,'retry');stage(p,'brief')
        assert stamp(p,1)==cover
        p.evaluate("island.command('suspend')")
        assert storage(p,'resume')
        p.set_viewport_size(dict(width=390,height=844))
        press(p,'menu');observe(p,'resume-menu')
        press(p,'postal');wait(p,"island.postal?.page==='desk'")
        assert p.evaluate("island.postal.p.stamps===1&&island.postal.p.joint===1")
        delivery(p,'album');delivery(p,'filter.2')
        assert p.locator('.post-tiles .post-game').count()==1
        observe(p,'joint-album')
        check(p,err)
    except Exception:
        print('errors',err,flush=True)
        shot(p,'local-failed');raise
    finally:p.context.close()

def compatible(browser,root):
    p,err,_=begin(browser,root,1024,768)
    try:
        press(p,'menu');press(p,'adventure');team(p,4)
        wait(p,'island.session&&!island.loading')
        assert p.evaluate('island.session.s.players.filter(q=>q.human).length===4')
        advance(p,86)
        observe(p,'four-player')
        p.evaluate("island.command('suspend')")
        original=storage(p,'resume')
        assert original
        prior={'score':43,'level':1,'date':1000,'hero':2,'wins':1,'plays':9}
        p.evaluate("data=>localStorage.setItem('asobiroom.island.dev.v1.game1',JSON.stringify(data))",prior)
        stale='{"v":99,"data":"future"}'
        p.evaluate("data=>localStorage.setItem('asobiroom.island.dev.v1.airmail.v1.game.1',data)",stale)
        enter(p)
        assert p.evaluate("island.postal.p.marks.find(m=>m.id===1).won")
        assert p.locator('.post-caution').count()==1
        delivery(p,'walk');delivery(p,'place.7');delivery(p,'give')
        assert p.evaluate('island.postal.received')
        press(p,'back');delivery(p,'album')
        delivery(p,'show.1');delivery(p,'game.1');team(p,1)
        wait(p,"island.panel==='replace'")
        assert storage(p,'resume')==original
        assert json.loads(storage(p,'game1'))==prior
        assert storage(p,'airmail.v1.game.1')==stale
        shot(p,'confirm-save')
        press(p,'close')
        p.reload();wait(p,"window.island?.ready&&island.boot.hidden")
        press(p,'restore')
        wait(p,'island.session&&!island.loading')
        assert p.evaluate("island.session.s.players.every(q=>q.human)&&island.session.s.config.mode==='adventure'")
        observe(p,'four-restored')
        check(p,err)
        print('Four players, suspend, record migration, malformed journal, overwrite guard, reload and restore',flush=True)
    except Exception:
        print('errors',err,flush=True)
        shot(p,'save-failed');raise
    finally:p.context.close()

def room(browser,root):
    # Two contexts, separate storage and two WS connections to the existing DO.
    cases=[]
    try:
        for w,h in [(872,530),(710,375)]:
            p,err,_=begin(browser,root,w,h,h<400)
            cases.append((p,err))
            enter(p)
            if len(cases)==1:
                delivery(p,'album');delivery(p,'show.6')
            else:
                delivery(p,'friends');delivery(p,'online')
                wait(p,"island.page==='room'")
        first,second=[p for p,_ in cases]
        delivery(first,'host.6')
        wait(first,"island.link.lobby?.config.mode==='free'&&island.link.lobby.config.game===6")
        second.locator('#join-key').fill(first.evaluate('island.link.lobby.code'))
        press(second,'joinRoom')
        for p,_ in cases:wait(p,"island.link.lobby?.members.length===2")
        # Keep the ticket internal. The client reconnects over its normal path.
        second.evaluate('island.link.ws.close()')
        wait(second,'island.link.connecting||island.link.retries>0')
        for p,_ in cases:
            wait(p,"!island.link.connecting&&island.link.lobby?.members.length===2&&island.link.lobby.members.every(m=>m.live)")
        assert second.evaluate('island.link.seat===1')
        print('Rejoined from the second context',flush=True)
        wait(second,"island.link.lobby.config.mode==='free'")
        wait(second,"island.link.lobby.config.game===6")
        command(second,'roomHero:3')
        wait(first,"island.link.lobby.config.heroes[1]===3")
        command(first,'readyRoom')
        wait(second,'island.link.lobby.members[0].ready')
        command(second,'readyRoom')
        wait(first,'island.link.lobby.members.every(m=>m.ready)')
        command(first,'beginRoom')
        for p,_ in cases:
            stage(p,'brief')
            command(p,'next')
        for p,_ in cases:stage(p,'play')
        wait(first,'island.session.recorder.data.frames>6')
        first.keyboard.down('ArrowRight');second.keyboard.down('ArrowLeft')
        for p,_ in cases:p.evaluate('island.advance(.05)')
        wait(first,'island.session.recorder.prev.slice(0,2).every(x=>x>=0)')
        first.keyboard.up('ArrowRight');second.keyboard.up('ArrowLeft')
        for p,_ in cases:p.evaluate('island.advance(.05)')
        first.keyboard.press('p')
        wait(first,'island.shared&&!AsobiRoom.clock.paused')
        first.keyboard.press('Escape')
        draw(first);shot(first,'netplay')
        for p,_ in cases:wait(p,"['podium','finish'].includes(island.session.s.stage.type)")
        for p,_ in cases:
            flags=stamp(p,6)
            assert flags and flags['played'] and flags['joint'] and flags['remote'],flags
            if p.evaluate("island.session.s.stage.type==='podium'"):command(p,'next')
        for p,_ in cases:stage(p,'finish')
        assert first.evaluate('island.session.s.players')==second.evaluate('island.session.s.players')
        assert first.evaluate('island.session.s.winner')==second.evaluate('island.session.s.winner')
        print('The room agreed on results and both players received a joint stamp',flush=True)
        command(first,'retry')
        for p,_ in cases:wait(p,"!island.session&&island.page==='room'")
        command(second,'back')
        wait(first,'island.link.lobby.members.length===1')
        command(first,'back')
        for p,err in cases:check(p,err)
    except Exception:
        for i,(p,err) in enumerate(cases):
            print('errors',i,err,flush=True)
            # Never save a screenshot of a lobby or invitation.
            if p.evaluate("island.page==='match'"):shot(p,'room-failed-'+str(i))
        raise
    finally:
        for p,_ in cases:p.context.close()

def choose_room(p,game):
    enter(p)
    delivery(p,'album')
    delivery(p,'show.'+str(game))
    delivery(p,'host.'+str(game))
def guarded(p):
    # No room cookies, room codes, secret tickets or names in test output.
    assert p.evaluate("island.page==='room'&&!island.link.lobby&&!island.link.connecting")
    assert p.locator('[data-cmd="resumeRoom"]').is_visible()
    assert p.evaluate("island.postalEvent===2&&island.postalRequest===0")
    assert '有効なら' in p.locator('.postal-room p').inner_text()
    for w,h in [(320,568),(568,320),(375,667),(844,390),(1366,768),(600,420)]:
        p.set_viewport_size(dict(width=w,height=h))
        assert p.evaluate("""()=>{
          const card=document.querySelector('.postal-room');
          const r=card.getBoundingClientRect();
          const header=document.querySelector('.roomView .pageBar').getBoundingClientRect();
          return r.top>0&&r.bottom<=innerHeight+1&&r.left>0&&r.right<=innerWidth+1
           &&(!header||r.top>=header.bottom-2)&&Array.from(card.querySelectorAll('button')).every(b=>{
             const p=b.getBoundingClientRect(), hit=document.elementFromPoint(p.x+p.width/2,p.y+p.height/2);
             return b.contains(hit)||b===hit
           });
        }"""),(w,h)
def saved_room(browser,root):
    # Keep a second participant in this ephemeral DO. The returning host
    # reclaims the previous seat without changing the new host's settings.
    q,qe,_=begin(browser,root,568,320,True)
    p,pe,_=begin(browser,root,600,420,True)
    try:
        choose_room(p,6)
        wait(p,"island.link.lobby?.config.mode==='free'&&island.link.lobby.config.game===6")
        press(q,'menu');press(q,'online')
        q.locator('#join-key').fill(p.evaluate('island.link.lobby.code'))
        press(q,'joinRoom')
        wait(q,'island.link.lobby?.members.length===2')
        assert q.evaluate('!island.link.host&&island.link.lobby.config.game===6')
        start=time.monotonic()
        p.reload()
        wait(q,'island.link.host')
        wait(p,'window.island?.ready&&island.boot.hidden')
        # Leave enough time for the normal 30-second disconnected-seat limit
        # when the software renderer starts slowly.
        p.evaluate("island.command('menu');island.command('postal')")
        wait(p,"island.postal?.page==='desk'")
        p.evaluate("""['album','show.2','host.2'].forEach(k=>island.command('delivery:'+k))""")
        assert p.evaluate("island.page==='room'&&!island.link.lobby&&!island.link.connecting")
        assert p.locator('[data-cmd="resumeRoom"]').is_visible()
        print('Stored seat offered in',round(time.monotonic()-start,2),'s',flush=True)
        command(p,'resumeRoom')
        wait(p,'island.link.lobby?.config.game===6&&!island.link.host&&island.link.seat===0',13)
        wait(q,"island.link.lobby?.members.length===2&&island.link.lobby.members.every(m=>m.live)")
        assert q.evaluate("island.link.host&&island.link.lobby.config.game===6")
        command(q,'back')
        wait(p,'island.link.host&&island.link.lobby.members.length===1')
        command(p,'back')
        check(p,pe);check(q,qe)
    finally:p.context.close();q.context.close()

def expired_room(browser,root):
    # Simulate an unavailable old room on loopback only. The original client's
    # reconnect sequence must not silently create a room. Creating one after
    # failure must use the requested new game rather than the board default.
    p,err,_=begin(browser,root,600,420,True)
    try:
        choose_room(p,6)
        wait(p,"island.link.lobby?.config.game===6")
        p.reload();wait(p,'window.island?.ready&&island.boot.hidden')
        choose_room(p,2)
        guarded(p)
        print('Stored room warning and buttons fit all six viewports',flush=True)
        assert not err
        ws='ws'+root[4:]+mount+'online/'
        p.context.set_offline(True)
        try:
            press(p,'resumeRoom')
            wait(p,'island.link.connecting',6)
            wait(p,'island.link.retries>1',8)
            wait(p,'!island.link.connecting&&!!document.querySelector(".postal-room")',40)
            assert all(isinstance(e,str) and ws in e and 'WebSocket' in e for e in err)
            print('Expected offline socket errors',len(err),flush=True)
            err.clear()
        finally:p.context.set_offline(False)
        assert p.evaluate('!island.link.lobby&&island.postalEvent===2')
        press(p,'createRoom')
        wait(p,"island.link.lobby?.config.mode==='free'&&island.link.lobby.config.game===2",10)
        assert p.evaluate('island.link.host&&island.postalEvent===0&&island.postalRequest===0')
        command(p,'back')
        check(p,err)
    finally:p.context.close()

def stages(browser,root):
    # The companion debug UI exposes each of the 70 lazy minigame stages.
    p,err,_=begin(browser,root,844,460,True,query='?debug&lab&still')
    channel=p.context.new_cdp_session(p)
    try:
        wait(p,"!!document.querySelector('#lab-gameplay')")
        p.evaluate('document.getElementById("lab").hidden=true')
        report=[]
        for i in range(1,71):
            p.evaluate("""i=>{
              const field=document.getElementById('lab-game');
              field.value=String(i-1);
              field.dispatchEvent(new Event('change',{bubbles:true}));
              document.getElementById('lab-gameplay').click();
            }""",i)
            wait(p,"!island.loading")
            val=p.evaluate("""()=>{
              const s=island.session;
              if(!island.stage||!s.sim)throw Error('Stage could not be created');
              island.advance(4.32);
              island.render(0);
              return {id:s.s.challenge.id,playing:s.playing,t:s.sim.time,
                name:document.querySelector('.miniHud .bandeau .ink')?.textContent};
            }""")
            assert val['id']==i and val['playing'] and val['t']>0 and val['name'],val
            if i in (1,9,18,36,45,51,66,70):shot(p,'original-'+str(i))
            if i==1:
                advance(p,5150)
                assert not stamp(p,i)
            check(p,err)
            report.append(val)
            if i%10==0:
                channel.send('HeapProfiler.collectGarbage')
                val['heap']=channel.send('Runtime.getHeapUsage')['usedSize']
                val['gpu']=p.evaluate("island.host.stats().memory")
                print('Existing competitions checked',i,val['heap'],val['gpu'],flush=True)
            (out/'stages.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
        assert len({v['name'] for v in report})==70
        p.evaluate('document.getElementById("lab-end").click()')
        assert p.evaluate('!island.devMode&&!island.session&&!Object.keys(localStorage).some(k=>k.includes(".airmail."))')
        assert not storage(p,'resume')
        check(p,err)
    except Exception:
        print('errors',err,flush=True)
        shot(p,'original-fail');raise
    finally:channel.detach();p.context.close()

if __name__=='__main__':
    run_cases(dict(local=local,compatible=compatible,room=room,saved_room=saved_room,expired_room=expired_room,stages=stages))
