"""Play a real two-browser round through the local, origin-checked portal fixture."""
from pathlib import Path
import os,time,json
game=int(os.getenv("GAME","6"))
private=game==15
# Only assess the corresponding public frame transcript. Never persist cookies or tickets.
masked=[0,0]
revealed=[False,False]
def sample(seat,data):
    if not private:return
    message=json.loads(data)
    tape=message.get('tape')
    if not tape:return
    n=tape['frames']
    # Four-seat chest choices are hidden for the first 240 frames of each 351-frame round.
    start=n-n%351
    if 6<=n%351<240:
        masked[seat]+=1
        for frame,who,value in tape['changes']:
            if frame>=start and who!=seat:errors.append("Choice sent before reveal")
    if n>=240 and message.get('from')==0 and any(who==1-seat for _,who,_ in tape['changes']):
        revealed[seat]=True
def subscribe(p,seat):
    p.on('websocket',lambda w:w.on('framereceived',lambda data:sample(seat,data)))
from playwright.sync_api import sync_playwright
host='http://127.0.0.1:'+str(int(os.getenv('PORT','5141')))
url=host+'/dev/asobi-island/'
out=Path(os.getenv('SHOTS','test-results/online'))
out.mkdir(exist_ok=True,parents=True)
errors=[]
def check(p,predicate,timeout=85000):
 end=time.monotonic()+timeout/1000
 while time.monotonic()<end:
    if errors:raise AssertionError(errors)
    if p.evaluate(predicate):return
    p.wait_for_timeout(80)
 raise AssertionError([predicate,p.evaluate('document.querySelector("#game").innerText.slice(-320)')])
def cmd(p,name):
 p.locator('[data-cmd="'+name+'"]').first.evaluate("(b)=>{if(b.disabled) throw Error(b.innerText);b.click()}")
def view(p,name):
 p.screenshot(path=out/(name+'.jpg'),quality=93,animations='disabled')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),
    args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 pages=[]
 for width,height in [(960,588),(844,390)]:
    t=b.new_context(viewport={'width':width,'height':height},device_scale_factor=1)
    assert t.request.post(host+'/fixture-login').status==204
    p=t.new_page()
    subscribe(p,len(pages))
    p.add_init_script("""localStorage.setItem("asobiroom.island.dev.v1.settings", JSON.stringify({quality:1, motion:false}))""")
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
    p.set_default_timeout(340000)
    p.goto(url+'?lab&still')
    check(p,'window.island?.ready',260000)
    cmd(p,'menu');cmd(p,'online')
    pages.append(p)
    print('loaded',len(pages),flush=True)
 a,bp=pages
 view(bp,'join')
 cmd(a,'createRoom')
 check(a,'!!island.link.lobby',25000)
 code=a.evaluate('island.link.lobby.code')
 bp.locator('#join-key').fill(code)
 cmd(bp,'joinRoom')
 for p in pages:check(p,'island.link.lobby?.members.length===2')
 a.select_option('#room-mode','free')
 check(bp,"island.link.lobby.config.mode==='free'")
 a.select_option('#room-game',str(game))
 check(bp,"island.link.lobby.config.game==="+str(game))
 print('Selected',game,flush=True)
 cmd(bp,'roomHero:3')
 for p in pages:check(p,"island.link.lobby.config.heroes[1]===3")
 # Force the remote lobby broadcast to arrive mid-gesture, before releasing
 # the second player's button. Discarding the DOM node loses the click.
 bp.evaluate("""()=>{
    window.pressedReady=document.querySelector('[data-cmd="readyRoom"]');
    pressedReady.focus();
 }""")
 cmd(a,'readyRoom')
 check(bp,'island.link.lobby.members[0].ready')
 assert bp.evaluate('pressedReady.isConnected && document.activeElement===pressedReady'), 'lost ready button'
 bp.evaluate('pressedReady.click();delete window.pressedReady')
 print('Remote update preserved the focused button',flush=True)
 check(a,'island.link.lobby.members.every(m=>m.ready)')
 view(a,'room');view(bp,'member')
 print('ready',flush=True)
 cmd(a,'beginRoom')
 for p in pages:
    check(p,'island.session?.s.stage.type==="brief"&&!island.loading')
    cmd(p,'next')
 for p in pages:check(p,'island.session.s.stage.type==="play"&&!island.loading')
 print('playing',flush=True)
 check(a,'island.session.recorder.data.frames>6')
 a.keyboard.down('ArrowRight');bp.keyboard.down('ArrowLeft')
 for p in pages:p.evaluate('island.advance(.05)')
 if private:
    check(a,'island.session.recorder.prev[0]>=0')
    check(bp,'island.session.recorder.prev[1]>=0')
 else:
    check(a,'island.session.recorder.prev.slice(0,2).every(x=>x>=0)')
 a.keyboard.up('ArrowRight');bp.keyboard.up('ArrowLeft')
 for p in pages:p.evaluate('island.advance(.05)')
 a.keyboard.press('p')
 check(a,'island.shared&&!AsobiRoom.clock.paused')
 a.keyboard.press('Escape')
 assert a.evaluate('island.session.s.challenge.id')==game
 a.evaluate('island.render(.04)');view(a,'netplay')
 print('inputs and shared menu',flush=True)
 for p in pages:check(p,'island.session.s.stage.type==="podium"||island.session.s.stage.type==="finish"',54000)
 for p in pages:
    if p.evaluate('island.session.s.stage.type==="podium"'):cmd(p,'next')
 for p in pages:check(p,'island.session.s.stage.type==="finish"',10000)
 assert a.evaluate('island.session.s.players')==bp.evaluate('island.session.s.players')
 assert a.evaluate('island.session.s.winner')==bp.evaluate('island.session.s.winner')
 if private:
    assert all(masked) and all(revealed),(masked,revealed)
    print('No sealed choices sent before reveal on either socket',masked,flush=True)
 print('matched results',flush=True)
 cmd(a,'retry')
 for p in pages:check(p,'!island.session && island.page==="room"')
 cmd(bp,'back')
 check(a,'island.link.lobby.members.length===1')
 cmd(a,'back')
 print('rematch and leave passed',errors,flush=True)
 assert not errors
 b.close()
