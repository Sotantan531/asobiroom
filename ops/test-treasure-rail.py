"""Local Chromium regression, with deterministic game time and actual player inputs.
Start a static server at the repo root. Only use the loopback address.
  python ops/test-treasure-rail.py http://127.0.0.1:3022/treasure-rail/ /tmp/rail
Add --dom for the same tests with only the WebGL renderer stubbed out.
The extracted DEV module can also be served locally under /dev/treasure-rail/.
"""
import argparse
import math
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('url')
parser.add_argument('folder',type=Path)
parser.add_argument('--dom',action='store_true')
parser.add_argument('--area',choices=['ice','jungle'])
args = parser.parse_args()
url = args.url.rstrip('/')+'/'
origin = urlsplit(url)
assert origin.hostname in ('localhost','127.0.0.1')
dest = args.folder
dest.mkdir(parents=True,exist_ok=True)
errors = []
PACE = 22.5
print('DOM-only' if args.dom else 'WebGL 2',url,flush=True)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport=dict(width=667,height=375),has_touch=True,locale='ja-JP')
    pg.set_default_timeout(65000)
    cdp = pg.context.new_cdp_session(pg)

    def guard(route):
        target = urlsplit(route.request.url)
        if target.netloc != origin.netloc or route.request.method!='GET':
            errors.append('non-local request: ' + route.request.url)
            return route.abort()
        if args.dom and route.request.url == url+'view.js':
            return route.fulfill(content_type='text/javascript',body="""
              export async function createView() {
                return { draw(){}, quality(){}, stats(){return {}}, still(){}, dispose(){} }
              }
            """)
        route.continue_()

    pg.route('**/*',guard)
    pg.on('pageerror',lambda e: errors.append(str(e)))
    pg.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    pg.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
    pg.add_init_script("""
      localStorage.setItem('asobiroom.dev.treasure-rail.v1',JSON.stringify({quality:1}))
      window.audioContexts=[]
      window.AudioContext=class extends AudioContext {
        constructor(...params){ super(...params); audioContexts.push(this) }
      }
    """)
    pg.goto(url+'?test=1')
    # This wait includes headless GL shader compilation. All gameplay
    # assertions below use the game's independent millisecond clock.
    pg.wait_for_function('!!window.rail',timeout=180000)

    if not args.dom:
        # Observe the live scene and camera without substituting a renderer or track.
        # Only the switch/exit rail sections have a near/far geometry flag.
        pg.evaluate("""async () => {
          const vendor = location.pathname.startsWith('/dev/') ? './vendor' : '../billiards/vendor'
          const {Scene, Vector3} = await import(vendor+'/three.module.min.js')
          const {station,riverStation} = await import('./course.js')
          const {legs} = await import('./ride.mjs')
          const original = Scene.prototype.onBeforeRender
          Scene.prototype.onBeforeRender = function(renderer,scene,camera,...rest) {
            if (camera.isPerspectiveCamera && scene.children.some(o=>o.name==='太陽の扉')) {
              const state = rail.state()
              const leg = legs[state.stage]
              const fork = station(leg.fork)
              const beyond = riverStation(legs[3].takeoff+8)
              const direction = camera.getWorldDirection(new Vector3())
              const view = {segments:0, left:false, right:false, waterRail:false,
                            temple:false, rockAge:null, submerged:false,
                            lava:false, river:false, ice:false, broken:false, cut:false,
                            forwardY:direction.y,
                            yaw:Math.atan2(direction.dot(fork.r),direction.dot(fork.f)),
                            bank:new Vector3(1,0,0).applyQuaternion(camera.quaternion).y}
              if (state.phase === 'RESCUE') {
                const track = riverStation(state.d)
                const offset = camera.position.clone().sub(track.origin)
                view.lateral = offset.dot(track.r)
                view.offAxis = direction.dot(track.r)
                view.tangent = direction.dot(track.f)
                view.eye = offset.dot(track.u)
              }
              const point=new Vector3()
              scene.traverseVisible(obj => {
                view.lava ||= obj.name==='lava-chasm'
                view.ice ||= obj.name==='ice-bank'
                view.crevasse ||= obj.name==='ice-crevasse'
                view.sheet ||= obj.name==='湖面の薄氷'
                view.palace ||= obj.name==='氷の城の縦回廊'
                view.jail ||= obj.name==='地下牢の鉄格子'
                view.river ||= obj.name==='river-bank'||obj.name==='ice-bank'
                view.broken ||= obj.name==='snapped-rails'
                view.temple ||= obj.name==='太陽の扉'
                view.submerged ||= obj.name==='水中の四分円'
                if(obj.name==='衝突で砕ける岩')view.rockAge=obj.material.uniforms.t.value
                view.cut ||= obj.userData.falling===true
                if (!obj.isMesh || !Object.hasOwn(obj.userData,'high')) return
                view.segments++
                const {position,finish} = obj.geometry.attributes
                for(let i=0;i<position.count;i++){
                  if (finish.getX(i)!==18)continue
                  point.fromBufferAttribute(position,i).applyMatrix4(obj.matrixWorld)
                  const x=point.clone().sub(fork.origin).dot(fork.r)
                  // Straight rail heads stay within 0.81 m. At the start of the
                  // 78.75 m bend both outer edges clear 1.1 m at the 19 m limit.
                  view.left ||= x < -1.1
                  view.right ||= x > 1.1
                  view.waterRail ||= point.distanceToSquared(beyond.origin)<1.05
                }
              })
              window.railView = view
            }
            return original.call(this,renderer,scene,camera,...rest)
          }
        }""")

    def state():
        return pg.evaluate('rail.state()')

    def step(ms=0,phase=None):
        assert ms >= 0, (ms,state())
        s = pg.evaluate('ms=>rail.step(ms)',ms)
        if phase:
            assert phase==s['phase'],(phase,s,errors)
        if s['phase'] in ('RUNNING','QUESTION_INTRO','ANSWERING','ANSWER_LOCKED','SUSPENSE','PLUNGE','RESCUE') or (
                s['stage']<4 and s['phase'] in ('CORRECT','TRANSITION')):
            assert abs(s['speed']-PACE)<1e-6,s
        return s

    def finish_phase(duration,next_phase):
        return step(duration-round(state()['age']*1000),next_phase)

    def snap(key):
        if not args.dom:
            pg.evaluate('Promise.all([...document.images].filter(i=>i.src&&!i.hidden).map(i=>i.decode()))')
            pg.screenshot(path=dest/(key+'.png'))

    def tap(sel):
        pg.locator(sel).tap()

    def press(side):
        pg.keyboard.press('ArrowRight' if side==1 else 'ArrowLeft')

    def swipe(side):
        for event,x in [('touchStart',134),('touchMove',350),('touchMove',403),('touchEnd',None)]:
            cdp.send('Input.dispatchTouchEvent',{
                'type':event,'touchPoints':[] if x is None else [
                    dict(x=x if side==1 else 667-x,y=310,id=21)]
            })

    def check_straight(s):
        assert len(s['routes']) <= s['stage'],s
        if not args.dom:
            view = pg.evaluate('railView')
            assert view['segments']==0 and abs(view['yaw'])<.01 and abs(view['bank'])<.001,view

    def ask(stage,practice=False):
        if state()['phase']=='INTRO':
            finish_phase(9250,'RUNNING')
        finish_phase(800,'QUESTION_INTRO')
        if stage==0 and not practice:
            step(210,'QUESTION_INTRO')
            assert pg.locator('#chains').is_visible() and pg.locator('#card').is_hidden()
            finish_phase(640,'QUESTION_INTRO')
            assert pg.locator('#card').is_visible() and pg.locator('#question').is_hidden()
            finish_phase(820,'QUESTION_INTRO')
            assert pg.locator('#question').is_visible()
            finish_phase(2319,'QUESTION_INTRO')
            assert pg.locator('#controls').is_hidden() and pg.locator('#timer').is_hidden()
        if stage==4:
            for ms in [2650,4200,4600]:
                finish_phase(ms,'QUESTION_INTRO')
                assert pg.locator('#controls').is_hidden() and pg.locator('#timer').is_hidden()
                assert pg.evaluate('!document.querySelector("#parcels").hidden')
                press(-1)
                assert state()['side']==0
                snap(('ice' if state()['ice'] else 'chest')+'-parcel-'+str(ms))
        finish_phase(5599 if stage==4 else 3179,'QUESTION_INTRO')
        assert pg.locator('#left').is_visible() and pg.locator('#timer').is_hidden()
        press(1)
        assert state()['phase']=='QUESTION_INTRO' and state()['side']==0
        s = step(1,'ANSWERING')
        assert s['stage']==stage and s['practice']==practice, s
        assert s['until']==10000 and s['skippedDistance']==0,s
        assert pg.locator('#timer').is_visible() and pg.locator('#timer').inner_text()=='5'
        check_straight(s)
        return s

    def choose(side,method='arrow'):
        before = state()
        assert before['phase']=='ANSWERING' and before['side']==0 and before['until']>0,before
        panel = pg.locator('#right' if side==1 else '#left')
        if method=='rim':
            assert pg.locator('#timer').is_visible() and pg.locator('#timer').inner_text()=='5'
            # Hit the silver rim through the enlarged numeral.
            box = panel.bounding_box()
            x = box['x'] + (2 if side==1 else box['width']-2)
            pg.touchscreen.tap(x,box['y']+box['height']*.5)
        elif method=='tap':
            panel.tap()
        elif method=='swipe':
            swipe(side)
        elif method=='screen':
            pg.touchscreen.tap(587 if side==1 else 80,276)
        elif method=='click':
            panel.click()
        elif method=='key':
            pg.keyboard.press('d' if side==1 else 'a')
        else:
            assert method=='arrow'
            press(side)
        # Do not advance the game clock. A subsequent frame or the deadline
        # must not be needed to acknowledge or finalize the first action.
        locked = state()
        assert locked['phase']=='ANSWER_LOCKED' and locked['age']==0,locked
        assert locked['side']==side and locked['routes'][before['stage']]==side,locked
        assert locked['score']==before['score'] and locked['until']==0,locked
        assert abs(locked['skippedDistance']-before['until']*.001*PACE)<1e-6,locked
        assert panel.get_attribute('aria-pressed')=='true' and pg.locator('#timer').is_hidden()
        assert pg.locator('#countExit').get_attribute('aria-hidden')=='true'
        assert pg.locator('#left').is_disabled() and pg.locator('#right').is_disabled()
        assert pg.locator('#reveal').is_hidden() and pg.locator('#stamp').is_hidden()
        press(-side)
        pg.keyboard.press('a' if side==1 else 'd')
        pg.touchscreen.tap(80 if side==1 else 587,276)
        assert state()['side']==side and state()['age']==0
        print(method,'first choice',side,'locked with',before['until'],'ms left',flush=True)

    def reveal(stage,success):
        s = state()
        selected = s['side']
        direction = {-1:'left',0:'idle',1:'right'}[selected]
        area = ('ice-' if s['ice'] else 'jungle-') if stage>=2 else ''
        key = area+'q'+str(stage+1)+'-'+direction+('-win' if success else '-loss')
        if selected:
            locked = s
        else:
            assert s['phase']=='ANSWERING' and s['until']==10000,s
            check_straight(step(7499,'ANSWERING'))
            assert pg.locator('#timer').inner_text()=='1'
            for delta in (1,500,499,1,500,499,1,499):
                current=step(delta,'ANSWERING')
                check_straight(current)
                assert current['remaining']==0 and current['side']==0
                assert pg.locator('#timer').is_hidden() and pg.locator('#reveal').is_hidden()
                assert pg.locator('#countExit').is_hidden()
                assert abs(current['buzzerAge']-(2500-current['until'])/1000)<1e-6
                assert pg.locator('#left').is_enabled() and pg.locator('#right').is_enabled()
            assert current['until']==1
            locked = step(1,'ANSWER_LOCKED')
            assert locked['side']==0 and locked['age']==0 and pg.locator('#timer').is_hidden()
            # No input keeps the short timeout animation. Skip the remaining
            # 2.95 seconds of straight track to meet the same junction.
            assert abs(locked['skippedDistance']-2.95*PACE)<1e-6,locked
            assert abs(locked['d']-s['d']-(10+2.95)*PACE)<1e-6,locked
            print('No choice at 9999 ms, timeout after three buzzes at 10000 ms',flush=True)
        assert locked['phase']=='ANSWER_LOCKED' and locked['age']==0,locked
        assert locked['routes'][stage]==selected and locked['score']==s['score'],locked
        # Attempts to switch during the lock cannot affect score or UI.
        press(-selected if selected else 1)
        assert step(570,'ANSWER_LOCKED')['side']==selected
        if selected:
            panel = pg.locator('#left' if selected==-1 else '#right').bounding_box()
            board = pg.locator('#prompt').bounding_box()
            assert board and board['y']+board['height'] < panel['y']
            assert abs(panel['x']+panel['width']/2-pg.viewport_size['width']/2)<1
            swipe(-selected)
            assert state()['side']==selected and round(state()['age']*1000)==570
            held = finish_phase(3800,'ANSWER_LOCKED')
            assert held['side']==selected and held['score']==s['score'],held
            assert abs(held['d']-locked['d']-3.8*PACE)<1e-6,held
            chosen = pg.locator('#left' if selected==-1 else '#right')
            assert chosen.is_visible() and chosen.evaluate('el=>getComputedStyle(el).opacity')=='1'
            assert pg.locator('#prompt').is_visible() and pg.locator('#timer').is_hidden()
            assert pg.locator('#reveal').is_hidden()
            assert abs(chosen.evaluate('el=>el.getBoundingClientRect().x+el.getBoundingClientRect().width/2-innerWidth/2'))<1
            finish_phase(3999,'ANSWER_LOCKED')
            assert pg.locator('#controls').is_visible()
        else:
            assert '時間切れ' in pg.locator('#reveal').inner_text()
            finish_phase(1049,'ANSWER_LOCKED')
            assert pg.locator('#reveal').is_visible()
        approach = step(1,'SUSPENSE')
        assert approach['age']==0 and abs(approach['d']-locked['d']-(4 if selected else 1.05)*PACE)<1e-6,approach
        press(-selected if selected else -1)
        assert state()['side']==selected
        assert pg.locator('#reveal').is_hidden() and pg.locator('#controls').is_hidden()
        assert pg.locator('#prompt').is_hidden()
        if not args.dom:
            view = pg.evaluate('railView')
            assert not view['left'] and not view['right'] and abs(view['yaw'])<.01 and abs(view['bank'])<.001,view
        step(1000,'SUSPENSE')
        if not args.dom and selected:
            view = pg.evaluate('railView')
            assert view['left'] and view['right'] and abs(view['yaw'])<.01 and abs(view['bank'])<.001,view
        if stage==3:
            snap(key+'-fork')
        turn = step(1750,'SUSPENSE')
        assert turn['routes'][stage]==selected and not turn['cliff']
        if not args.dom:
            view = pg.evaluate('railView')
            assert selected*view['bank']<-.10 if selected else abs(view['bank'])<.001,view
            assert .5<selected*view['yaw']<.85 if selected else abs(view['yaw'])<.01,view
        if stage==3:
            snap(key+'-turn')
        straight = step(1750,'SUSPENSE')
        assert straight['score']==s['score'] and not straight['cliff']
        assert pg.locator('#reveal').is_hidden()
        if not args.dom:
            assert abs(pg.evaluate('railView.yaw') - selected*1.186824)<.001
            assert abs(pg.evaluate('railView.bank'))<.001
        before = finish_phase(5999,'SUSPENSE')
        assert not before['cliff'] and before['score']==s['score']
        assert pg.locator('#stamp').is_hidden()
        if not args.dom:
            view=pg.evaluate('railView')
            assert abs(view['yaw'] - selected*1.186824)<.001 and abs(view['bank'])<.001,view
            assert not any(view[k] for k in ['lava','river','broken','cut']), view
        if stage==3:
            # Every answer, including a timeout, must leave the track and
            # hit the water before the state or camera can reveal the result.
            lip = step(1,'PLUNGE')
            assert lip['age']==0 and lip['cliff'] and 'rescue' not in lip,lip
            snap(key+'-cliff')
            for ms in [720,800,870,1150,1690,1780,2040,2680,2859,2860,3119]:
                falling = finish_phase(ms,'PLUNGE')
                assert falling['cliff'] and not falling['win'] and falling['score']==s['score'],falling
                assert abs(falling['d']-lip['d']-ms*.001*PACE)<1e-6,falling
                assert pg.locator('#reveal').is_hidden() and pg.locator('#stamp').is_hidden()
                if not args.dom:
                    view = pg.evaluate('railView')
                    opening = falling['ice'] and success and ms>3036
                    assert view['sheet']==(falling['ice'] and success and ms>=2860),view
                    assert view['waterRail']==view['submerged']==view['temple']==view['palace']==opening,view
                    assert abs(view['bank'])<.001 and not view['lava'],view
                    assert view['river']==view['cut']==(not opening),view
                    assert view['ice']==(falling['ice'] and not opening),view
                    if ms<=870: assert abs(view['forwardY'])<.065,view
                    if ms>=2680: assert view['forwardY']<-.998,view
                if ms in (720,2860):
                    snap(key+('-plunge' if ms==720 else '-splash'))
            if success:
                caught=step(1,'RESCUE')
                assert abs(caught['d']-lip['d']-3.12*PACE)<1e-6,caught
                for ms in (0,240,480,655,768,910,1056,1170,1459,1460,1520,1950,2359):
                    arriving = finish_phase(ms,'RESCUE')
                    assert not arriving['win'] and arriving['score']==s['score'] and not arriving['cliff']
                    assert abs(arriving['d']-caught['d']-ms*.001*PACE)<1e-6
                    assert pg.locator('#stamp').is_hidden() and pg.locator('#reveal').is_hidden()
                    if not args.dom:
                        view = pg.evaluate('railView')
                        assert not view['river'] and not view['lava'] and not view['cut'],view
                        assert view['temple']==(ms>=(0 if s['ice'] else 1460)),view
                        assert view['sheet']==(s['ice'] and ms<440),view
                        if ms<=1520: assert view['palace']==s['ice'],view
                        assert abs(view['lateral'])<.00001 and abs(view['offAxis'])<.00001,view
                        if ms<=1460:
                            assert abs(view['bank'])<(.071*math.exp(-7.2*ms/1000)+.00001 if s['ice'] else .00001) and view['tangent']>.998,view
                            assert abs(view['eye']-1.43)<.055,view
                        if ms==1520 and not s['ice']:
                            assert .03 < view['bank'] < .06,view
                        if ms>=1950: assert abs(view['bank'])<.001,view
                        if ms<=240: assert view['submerged'] and view['waterRail'],view
                        if ms<=480: assert view['forwardY']<-.99999,view
                        if ms==655: assert -.91 < view['forwardY'] < -.85,view
                        if ms==768: assert -.73 < view['forwardY'] < -.66,view
                        if ms==910: assert -.4 < view['forwardY'] < -.32,view
                        if ms==1056: assert abs(view['forwardY'])<.06,view
                        if ms>=1170: assert abs(view['forwardY'])<.16,view
                        if s['ice']:
                            assert view['rockAge'] is None,view
                            if ms>=910: assert abs(view['bank'])<.001,view
                        elif 1170<=ms<=1520:
                            assert abs(view['rockAge']-(ms-1460)/1000)<.00001,view
                        if ms==2359: assert not view['submerged'] and view['rockAge'] is None,view
                    if ms in (240,480,655,910,1170,1520,1950): snap(key+'-rescue-'+str(ms))
        if stage==4:
            # All choices, including a timeout, follow the same braking profile.
            # Reveal neither the score nor the verdict while over the gap.
            def unrevealed(frame):
                assert not frame['cliff'] and not frame['win'] and frame['score']==s['score'],frame
                assert pg.locator('#stamp').is_hidden() and pg.locator('#reveal').is_hidden()
                assert pg.locator('#log').is_hidden()
            crossing = step(1,'CROSSING')
            assert crossing['age']==0 and abs(crossing['d']-approach['d']-6*PACE)<1e-6,crossing
            unrevealed(crossing)
            for ms,pace in [(0,PACE),(400,13.5),(800,4.5),(2800,4.5),(4599,4.5)]:
                span = finish_phase(ms,'CROSSING')
                unrevealed(span)
                assert abs(span['speed']-pace)<1e-6,span
                if ms>=800:
                    assert abs(span['d']-crossing['d']-10.8-(ms-800)*.0045)<1e-6,span
                if ms==2800:
                    snap(key+'-bridge')
            if success:
                arrival = step(1,'ARRIVAL')
                assert abs(arrival['d']-crossing['d']-27.9)<1e-6,arrival
                for ms in (0,1500,2999):
                    arriving = finish_phase(ms,'ARRIVAL')
                    unrevealed(arriving)
                    assert abs(arriving['speed']-4.5)<1e-6,arriving
                    assert abs(arriving['d']-arrival['d']-ms*.0045)<1e-6,arriving
                    if ms==1500:
                        snap(key+'-arrival')
        assert pg.locator('#explanation').is_hidden()
        result = step(1,('VAULT' if stage==4 else 'CORRECT') if success else 'WRONG')
        assert result['win']==success and result['cliff']==(not success),result
        assert (result['score']>s['score'] if success else result['score']==s['score']),result
        if not args.dom:
            view = pg.evaluate('railView')
            assert view['lava']==(stage<2 and not success), view
            assert view['broken']==(stage==1 and not success), view
            assert view['river']==(stage in [2,3] and not success), view
            assert view['ice']==(view['river'] and result['ice']),view
            assert view['cut']==(stage<4 and not success), view
        if stage==4:
            assert abs(result['speed']-4.5)<1e-6,result
            assert abs(result['d']-crossing['d']-(41.4 if success else 27.9))<1e-6,result
            print(key,'bridge crossed after 4600 ms, arrival:',success,flush=True)
        if stage==3:
            assert abs(result['d']-lip['d']-(5.48 if success else 3.12)*PACE)<1e-6,result
            if not args.dom:
                assert not view['waterRail'] and not view['submerged'] and view['temple']==success
            if s['ice']:
                print(key,'ice impact at 2860 ms,','ice palace 3120 ms, correct 5480 ms' if success else 'ice landing at 3120 ms',flush=True)
            else:
                print(key,'splash at 2860 ms,','catch 3120 ms, rock hit 4580 ms, correct 5480 ms' if success else 'river loss at 3120 ms',flush=True)
        if success and stage==4:
            for ms in (0,140,460,1659,1660,2020,2960,4249):
                vault = finish_phase(ms,'VAULT')
                assert pg.locator('#stamp').is_hidden() and pg.locator('#reveal').is_hidden()
                assert pg.locator('#goal').is_hidden() and pg.locator('#explanation').is_hidden()
                assert vault['score']==result['score'] and vault['win']
                if ms==460:
                    snap(key+'-gate')
                    tap('#pause')
                    assert step(2400,'VAULT')['age']==vault['age'] and state()['paused']
                    tap('#break [data-close]')
                if ms==2960: snap(key+'-treasure')
            step(1,'FINISH')
            step(900,'FINISH')
            assert pg.locator('#reveal strong').text_content()=='CLEARED'
            assert pg.locator('#stamp').is_hidden() and pg.locator('#explanation').is_hidden()
            assert pg.locator('#progress .done').count()==(1 if s['practice'] else 5)
            snap(key+'-clear' if s['practice'] else 'finish')
            if s['practice']:
                tap('#skip')
                assert pg.locator('#result h2').inner_text()=='練習結果'
            else:
                finish_phase(2500,'RESULT')
            assert state()['phase']=='RESULT' and state()['score']==result['score']
            assert pg.locator('#log small').last.text_content()==s['q']['note']
        elif success:
            step(460,'CORRECT')
            assert pg.locator('#stamp').is_visible()
            if not args.dom:
                view = pg.evaluate('railView')
                assert not any(view[k] for k in ['lava','river','broken','cut']), view
                if stage < 3:
                    assert view['segments'] and abs(view['forwardY'])<.06, view
                    snap(key+'-straight')
            if stage==3:
                snap(key+'-exit')
            finish_phase(1660,'TRANSITION')
            assert pg.locator('#stamp').is_hidden() and pg.locator('#explanation').is_visible()
            caption = pg.locator('#explanation b').all_text_contents()
            assert pg.locator('#left' if s['right']==-1 else '#right').get_attribute('aria-label') in caption
            step(360,'TRANSITION')
            snap(key+'-explanation')
            if stage==3:
                finish_phase(1200,'TRANSITION')
                snap(key+'-temple-approach')
            finish_phase(3540,'RESULT' if s['practice'] else 'RUNNING')
            assert pg.locator('#explanation').is_hidden()
        else:
            delay = [1570,1850,1520,0,0][stage]
            if stage < 2:
                assert pg.locator('#hud').is_hidden()
                finish_phase(805,'WRONG')
                snap(key+'-rim')
            if stage == 2:
                step(840,'WRONG')
                snap('gorge')
            finish_phase(1550 if stage < 3 else 1110,'WRONG')
            if not args.dom:
                assert abs(pg.evaluate('railView.bank'))<.001
            assert pg.locator('#reveal').is_hidden()
            snap('fall-'+str(stage+1))
            if stage == 2:
                finish_phase(2450,'WRONG')
                snap('gorge-descent')
                finish_phase(2860,'WRONG')
                assert pg.locator('#reveal').is_hidden()
                snap('splash')
            if stage < 2:
                hit = [2840,3120][stage]
                finish_phase(hit-480,'WRONG')
                snap(key+'-descent')
                finish_phase(hit,'WRONG')
                assert pg.locator('#reveal').is_hidden()
                finish_phase(hit+340,'WRONG')
                snap(key+'-magma')
            finish_phase(1910+delay,'WRONG')
            assert pg.locator('#reveal').is_hidden()
            if not args.dom and stage==4:
                landed = pg.evaluate('railView')
                assert landed['crevasse']==s['ice'] and landed['jail']!=s['ice'],landed
                if s['ice']: assert abs(landed['forwardY'])<.02,landed
            snap(key+'-landed')
            finish_phase(1949+delay,'WRONG')
            assert pg.locator('#reveal').is_hidden()
            finish_phase(2210+delay,'WRONG')
            assert pg.locator('#reveal strong').text_content()=='GAME OVER'
            assert pg.locator('#reveal strong i').count()==8
            finish_phase(2930+delay,'WRONG')
            assert pg.locator('#hud').is_hidden() and pg.locator('#pause').is_visible()
            snap(key+'-over')
            if stage == 4:
                tap('#pause')
                freeze = state()
                assert freeze['paused'] and step(1020,'WRONG')['age']==freeze['age']
                tap('#break [data-close]')
            finish_phase(4549+delay,'WRONG')
            assert pg.locator('#reveal').is_visible()
            step(1,'RESULT')
            assert pg.locator('#log .miss').count()==1

    if args.area:
        pg.evaluate("""async ice=>{
          const {Journey} = await import('./ride.mjs')
          const start = Journey.prototype.start
          Journey.prototype.start = function(t,stage,practice,chosen,triple){
            return start.call(this,t,stage,practice,practice?chosen:ice,triple)
          }
        }""",args.area=='ice')
    if pg.locator('#wake').is_visible(): tap('#wake')
    step(510,'HOME')
    snap('title-far')
    step(390,'HOME')
    snap('title-hit')
    home = step(860,'HOME')
    snap('title')
    tap('#mute')
    assert pg.evaluate('AsobiRoom.levels.muted')
    tap('#mute')
    tap('#help')
    tap('#guide button')
    tap('#settingsBtn')
    for option in ['#motion','#comfort','#blur']:
        tap(option)
        tap(option)
    pg.locator('#quality').select_option('1')
    tap('#break [data-close]')
    tap('#start')
    pg.wait_for_function('audioContexts.some(c => c.state==="running")')
    initial = state()
    assert initial['phase']=='INTRO' and initial['d']==home['d'] and initial['speed']==0,initial
    assert pg.locator('#skip').is_visible() and pg.locator('#prompt').is_hidden()
    assert pg.locator('#startSign').is_visible()
    snap('intro-start')
    step(913,'INTRO')
    snap('intro-lift')
    stopped = finish_phase(1199,'INTRO')
    assert stopped['speed']==0 and pg.locator('#startSign').is_hidden()
    snap('intro-chain')
    assert finish_phase(1350,'INTRO')['d']==home['d']
    snap('intro-snap')
    portal = finish_phase(2380,'INTRO')
    assert abs(portal['d']-home['d']-3.4)<.2 and 0<portal['speed']<7,portal
    snap('intro-portal')
    crest = finish_phase(3600,'INTRO')
    assert abs(crest['d']-home['d']-11.78)<.01,crest
    if not args.dom:
        assert abs(pg.evaluate('railView.forwardY'))<.06
    press(-1)
    assert state()['side']==0 and pg.locator('#timer').is_hidden()
    plunge = finish_phase(4400,'INTRO')
    assert abs(plunge['speed']-15.046)<.01,plunge
    if not args.dom:
        assert pg.evaluate('railView.forwardY')<-.7
    snap('intro-plunge')
    shaft = finish_phase(5750,'INTRO')
    assert 27 < shaft['speed'] < 29
    if not args.dom:
        assert pg.evaluate('railView.forwardY')<-.994
    snap('intro-shaft')
    finish_phase(6650,'INTRO')
    if not args.dom:
        assert pg.evaluate('railView.forwardY')<-.90
    snap('intro-river')
    rush = finish_phase(7200,'INTRO')
    assert rush['speed']>39 and rush['speed']>6*portal['speed']
    snap('intro-rush')
    bottom = finish_phase(7320,'INTRO')
    assert 93.3 < bottom['d']-crest['d'] < 93.5,bottom
    assert bottom['speed']==rush['speed']==finish_phase(7540,'INTRO')['speed']
    if not args.dom:
        assert abs(pg.evaluate('railView.forwardY'))<.1
    tunnel = finish_phase(9100,'INTRO')
    assert tunnel['d']-crest['d']>124
    assert abs(tunnel['speed']-PACE)<.5,tunnel
    if not args.dom:
        assert abs(pg.evaluate('railView.forwardY'))<.1
    snap('intro-tunnel')
    finish_phase(9249,'INTRO')
    first_run = step(1,'RUNNING')
    assert abs(first_run['d']-5.4)<1e-6 and abs(first_run['speed']-PACE)<1e-6,first_run
    assert pg.locator('#skip').is_hidden() and pg.locator('#prompt').is_hidden()
    if not args.dom:
        assert abs(pg.evaluate('railView.forwardY'))<.1
    for i in range(5):
        start = ask(i)
        assert start['ice']==initial['ice']
        if args.area: assert start['ice']==(args.area=='ice')
        step(440,'ANSWERING')
        assert pg.locator('#timer').inner_text()=='5'
        snap('area'+str(i+1))
        if i==0:
            before = state()
            pg.keyboard.press('Escape')
            assert pg.locator('#break').is_visible() and state()['paused']
            pg.wait_for_function('audioContexts.every(c=>c.state==="suspended")')
            press(1)
            assert state()['side']==0
            assert step(60000)['until']==before['until']
            pg.keyboard.press('Escape')
            assert not state()['paused']
            pg.wait_for_function('audioContexts.some(c=>c.state==="running")')
            # Simulate a visibility transition without relying on the OS scheduler.
            pg.evaluate("""() => {
              Object.defineProperty(document,'hidden',{value:true,configurable:true})
              document.dispatchEvent(new Event('visibilitychange'))
              delete document.hidden
              document.dispatchEvent(new Event('visibilitychange'))
            }""")
            assert state()['paused']
            pg.set_viewport_size(dict(width=390,height=844))
            tap('#break [data-close]')
            assert step()['until']==before['until'] and state()['side']==0
            snap('rotation')
            pg.set_viewport_size(dict(width=667,height=375))
            if state()['paused']:
                tap('#break [data-close]')
            for digit in '4321':
                check_straight(step(1500,'ANSWERING'))
                assert pg.locator('#timer').inner_text()==digit
            check_straight(step(state()['until']-1,'ANSWERING'))
            assert pg.locator('#timer').is_hidden() and pg.locator('#reveal').is_hidden()
            assert state()['until']==1
            pg.keyboard.press('Enter')
            assert state()['phase']=='ANSWERING'
        choose(start['right'],['arrow','rim','swipe','screen','click'][i])
        reveal(i,True)
        print('Stage',i+1,state()['stats'],flush=True)

    finished = state()
    # First answer 1 ms before timeout. The next four have 7060 ms on the
    # countdown, plus 2500 ms of warnings that never earn a time bonus.
    # Attempts to switch answers and time spent paused must not affect it.
    assert finished['score']==1000+4*1941,finished
    assert pg.locator('#log article').count()==5
    assert '完全クリア' in pg.locator('#result h2').inner_text()
    snap('score')
    tap('#result [data-ranks]')
    assert pg.locator('#ranklist li').count()==1
    tap('#ranks [data-close]')
    tap('#retry')
    assert state()['score']==0 and state()['phase']=='RUNNING'
    ask(0)
    reveal(0,False)
    assert '未選択' in pg.locator('#log').inner_text()
    tap('#result [data-home]')
    step(1650,'HOME')
    assert state()['phase']=='HOME'
    best = pg.locator('#best').inner_text()
    assert int(best.replace(',','').split()[0])==finished['score']
    # Each location has its own wrong-answer transition, including the final door.
    for i,ice in [(0,False),(1,False),(2,False),(3,False),(4,False),(2,True),(3,True),(4,True)]:
        tap('#practice')
        tap(f'#stages [data-stage="{i}"]' + ('[data-ice]' if ice else ':not([data-ice])'))
        assert state()['phase']=='RUNNING' and state()['ice']==ice
        s = ask(i,True)
        choose(-s['right'],['tap','click','screen','swipe','arrow'][i])
        reveal(i,False)
        assert '未選択' not in pg.locator('#log').inner_text()
        tap('#result [data-home]')
        step(1650,'HOME')
        assert pg.locator('#best').inner_text()==best
    for ice in (False,True):
        tap('#practice')
        tap('#stages [data-stage="4"]'+('[data-ice]' if ice else ':not([data-ice])'))
        s = ask(4,True)
        choose(s['right'],'tap')
        reveal(4,True)
        tap('#result [data-home]')
        step(1650,'HOME')
        assert pg.locator('#best').inner_text()==best
    # Force both turns and a timeout, in addition to the win/loss paths above.
    for stage,side,ice in [(3,-1,False),(3,1,False),(3,0,False),(4,0,False),(3,0,True),(4,0,True)]:
        tap('#practice')
        tap(f'#stages [data-stage="{stage}"]'+('[data-ice]' if ice else ':not([data-ice])'))
        s = ask(stage,True)
        if side:
            choose(side,'key')
        reveal(stage,side==s['right'])
        if side==s['right']:
            assert pg.locator('#result h2').inner_text()=='正解！'
        if not side:
            assert '未選択' in pg.locator('#log').inner_text()
        tap('#result [data-home]')
        step(1650,'HOME')
    tap('#start')
    # A normal start from the title always replays the opening unless skipped.
    step(1100,'INTRO')
    tap('#skip')
    assert state()['phase']=='RUNNING' and state()['age']==0
    ask(0)
    tap('#pause')
    tap('#break [data-home]')
    step(1500,'HOME')
    assert not state()['paused'] and pg.locator('#best').inner_text()==best
    assert not errors,errors
    b.close()
    print('PASS')
