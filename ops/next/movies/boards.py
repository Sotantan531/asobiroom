"""Interactive tabletop takes. Every move uses the original raycast and HUD.

The camera is controlled only through the game's real drag and wheel controls.
When a board is set up for a capture the clips begin at the preceding moves.
No model transforms, game states, saves, turn counts or results are replaced.
"""
import json
import subprocess
from offline import NEXT
from reel import literal
from studio import step_ms

TACTICS={'checkers':12,'diamond-game':22}
DUELS={
    'kingdom-wars':(2,6),
    'marble-push':(36,40),
    'gravity-balance':(13,17),
}
OPENING={
    'chess':['e2e4','e7e5','f1c4','b8c6','d1h5','g8f6','h5f7'],
    'go':[(3,2),(3,3),(2,3),(6,6),(3,4),(6,5),(4,3),(5,5),(5,4)],
    'gomoku':[112,127,113,128,114,129,115,130,116],
    'connect-four':[3,2,3,2,3,2,3],
    'cube-four':[0,2,21,7,42,22,63],
}
# Horizontal and vertical mouse motion (pixels) before the shot, followed
# by wheel input for the board's own optical zoom.
VIEWS={
    'chess':(32,-44,-63),'go':(13,-42,-84),'gomoku':(21,-34,-169),
    # Finish perpendicular to the 3D winning diagonal, with all four
    # layers in view. The starting perspective stacks the winning balls.
    'connect-four':(23,18,-38),'cube-four':(220,-22,-28),
    'kingdom-wars':(22,-30,-56),'marble-push':(28,-28,-42),
    'labyrinth-duel':(-323,-20,-57),'gravity-balance':(32,-52,-36),
    'diamond-game':(26,-17,-48),'checkers':(33,-31,-27),
    'backgammon':(19,-30,-56),'balance-tower':(0,0,-28),
}


def instrument(source,slug):
    # Reuse the read-only QA projection computed with the current camera.
    probe=literal('table-labs/browser.py','PROBE')
    if slug=='balance-tower':
        token='const [x,y]=screen(o.getWorldPosition(v).toArray());'
        assert probe.count(token)==1
        probe=probe.replace(token,"""
        for(const point of [[1.337,0,0],[-1.337,0,0],[0,0,.428],[0,0,-.428],[0,0,0]]){
          const [x,y]=screen(o.localToWorld(v.set(...point)).toArray());
          const clientX=Math.round(x+r.x),clientY=Math.round(y+r.y);
          if(clientX<r.x||clientY<r.y||clientX>=r.right||clientY>=r.bottom)continue;
          const hit=cast({clientX,clientY});
          if(hit&&JSON.stringify(hit.key)===tag)return [clientX,clientY];
        }
        """+token)
    anchor='  return {\n    fit,'
    source.patch('labs/table/view.js',anchor,probe+anchor)
    # Let Chromium run the game's timers, but sample its original render()
    # at the recorded timestamps rather than at the host's noisy frame rate.
    key='labs/table/studio.js'
    source.patch(key,'raf = clock.requestAnimationFrame(frame);','raf = 1;')
    anchor='  const now = () => clock.performance.now();'
    source.patch(key,anchor,"""
    stage.captureStep=()=>{
      if(raf)frame(now());
      const position=state.started?journal?.current():null;
      return {busy:state.busy,turn:state.turn,over:state.over,move:state.moves,
        started:state.started,ready:canAct(),selection:state.selection,
        ply:position?.ply,last:position?.last,winner:position?.win};
    };
"""+anchor)


class Board:
    def __init__(self,s):
        self.s=s
        self.name=s.name
        instrument(s.src,s.name)
        self.preset=self.name in TACTICS or self.name=='backgammon'
        self.p=p=s.setup(1312 if self.preset else 1024,730,clock=True,seed=21955)
        s.goto()
        s.css("""#play:not([data-screen=menu]) #stage{
          width:704px!important;height:396px!important;
          align-self:center!important;justify-self:center!important;margin:0!important
        }""")
        self.run=p.clock.run_for
        self.exposed=False
        for n in range(300):
            if p.evaluate("""!!document.getElementById('scene')?.captureStep &&
                !document.getElementById('start')?.disabled"""):break
            self.run(35)
            p.wait_for_timeout(18)
        self.state=self.step()
        self.click=lambda sel:p.locator(sel).click(force=True)
        if self.preset:
            self.click('#clubDrill')
            for i in range(100):
                self.step(20)
                if p.locator('#desk').is_visible() and p.locator('#deskSource option').count()>1:break
                p.wait_for_timeout(25)
            index=TACTICS.get(self.name,0)
            p.select_option('#deskSource',str(index),force=True)
            s.note('研究室',lesson=index+1)
        else:
            self.click('button[data-mode=local]')
            if self.name=='balance-tower':
                p.select_option('#clubRule','1',force=True)
            self.click('#start')
        p.evaluate("dispatchEvent(new Event('resize'))")
        for n in range(100):
            state=self.step(40)
            if state['started'] and state['ready']:break
            p.wait_for_timeout(23)
        assert state['ready'],state
        self.step(360)
        self.area()
        s.note('操作可能',**self.state)

    def area(self):
        p=self.p
        bounds=p.locator('#scene').bounding_box()
        unit=int(min(bounds['width']/16,bounds['height']/9))
        assert unit>=30,bounds
        cx=round(bounds['x']+bounds['width']*.5)
        cy=round(bounds['y']+bounds['height']*.5)
        self.s.clip=(cx-unit*8,round(cy-unit*4.5),unit*16,unit*9)
        x,y,w,h=self.s.clip
        assert x>=0 and y>=0 and x+w<=p.viewport_size['width'] and y+h<=p.viewport_size['height'],bounds
        self.s.note('盤面範囲',bounds=bounds,crop=self.s.clip)
        self.center=(cx,cy)

    def step(self,dt=0):
        if dt:self.run(dt)
        self.state=self.p.evaluate("document.getElementById('scene').captureStep()")
        if self.exposed:self.s.frame()
        return self.state

    def begin(self):
        self.area()
        dx,dy,wheel=VIEWS[self.name]
        x,y=self.center
        mouse=self.p.mouse
        mouse.move(x,y)
        if dx or dy:
            mouse.down()
            mouse.move(x+dx,y+dy)
            mouse.up()
        if wheel:
            # Synchronous delivery, same wheel event as the player's trackpad.
            ticks=3 if self.name=='gomoku' else 1
            self.p.locator('#scene canvas[role=application]').evaluate("""(c,[deltaY,n])=>{
                for(let i=0;i<n;i++)
                  c.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY}));
            }""",[wheel,ticks])
        self.step(480)
        if self.name=='gomoku':
            # The 15x15 grid benefits from a close-up of the two lines,
            # using the same Shift-drag pan available during a match.
            focus=lambda:self.p.evaluate("document.getElementById('scene').qaPoint([7,9])")
            for _ in range(2):
                px,py=focus() or (x+82,y-128)
                dx,dy=x-16-px,y-32-py
                if abs(dx)+abs(dy)<8:break
                mouse.move(x,y-80)
                self.p.keyboard.down('Shift')
                mouse.down()
                mouse.move(x+dx,y-80+dy)
                mouse.up()
                self.p.keyboard.up('Shift')
                self.step(80)
            self.s.note('五連の中心',center=self.center,focus=focus())
        self.exposed=True

    def hold(self,n):
        for _ in range(n):
            self.step(step_ms(len(self.s.frames)))

    def orbit(self,n,dx,dy=0):
        """Rotate round the actual board during a jump, drop or dice roll."""
        x,y=self.center
        m=self.p.mouse
        m.move(x,y)
        m.down()
        for i in range(n):
            t=(i+1)/n
            m.move(x+dx*t,y+dy*t)
            self.hold(1)
        m.up()

    def at(self,point):
        pos=self.p.evaluate("key=>document.getElementById('scene').qaPoint(key)",point)
        assert pos,(point,self.state)
        self.p.mouse.click(*pos)

    def act(self,aim,select=0):
        p=self.p
        self.s.note('入力',keys=aim)
        assert self.state['ready'],self.state
        if aim[0]=='pass':
            self.click('#pass')
        elif self.name=='gravity-balance':
            p.select_option('#action',str(aim[0]),force=True)
            self.at(aim[1])
        elif self.name=='labyrinth-duel':
            p.select_option('#action',aim[0],force=True)
            self.at(aim[1])
            if aim[0]!='move':
                if select:self.hold(select)
                self.click('#pass')
        elif self.name=='cube-four':
            if p.locator('#layer').input_value()!=str(aim[0]):
                self.click('#floors button:nth-child('+str(aim[0]+1)+')')
                if select:self.hold(select)
            self.at(aim[1])
        else:
            for i,v in enumerate(aim):
                if i and select:self.hold(select)
                self.at(v)


def coordinates(name,move):
    if name=='chess':
        return [[8-int(move[i+1]),ord(move[i])-97] for i in (0,2)]
    if name=='go':return [move]
    if name=='gomoku':return [[move//15,move%15]]
    if name=='cube-four':return [move//16,[move//4%4,move%4]]
    if name=='connect-four':return [[1,move%7]]
    raise ValueError(name)


def finish(b,expected=True):
    assert b.state['over']==expected,b.state
    assert not b.p.locator('#result').is_visible()
    b.s.note('到達局面',**b.state)


def line(b):
    opening=OPENING[b.name]
    first=len(opening)-5
    for i,move in enumerate(opening):
        if i==first:
            b.begin()
            b.orbit(9,-13)
        b.act(coordinates(b.name,move),4 if i>=first else 0)
        if i<first:b.step(820)
        else:b.orbit(18,-14,1)
        assert b.state['ply']==i+1,b.state
    finish(b,b.name!='go')


def maze(b):
    # A genuine game of 21 moves. First detour around the central barrier.
    # Record the leap over the rival, their last horizontal fence and a
    # sidestep to the open goal. Film from the destination side.
    path=(
        (7,4),(1,4),(2,1,'h'),(5,4,'h'),(7,3),(6,2,'v'),(6,3),(4,5,'v'),
        (5,3),(2,4),(4,3),(6,6,'h'),(4,4),(3,2,'v'),(3,4),(1,6,'h'),
        (1,4),(0,4,'h'),(1,3),(3,4),(0,3),
    )
    first=len(path)-5
    for i,row in enumerate(path):
        if i==first:
            b.begin()
            b.orbit(11,-14)
        r,c=row[:2]
        kind=row[2] if len(row)>2 else 'move'
        b.act([kind,[r,c]],6 if i>=first else 0)
        if i<first:b.step(940)
        else:b.orbit(19,-15,1)
        expected=r*9+c if kind=='move' else 81+r*8+c+(64 if kind=='v' else 0)
        assert b.state['last']==expected,(b.state,row)
    finish(b)
    assert b.state['winner']==1


def duel(b):
    # Use the same legal proofs as the title's browser regression.
    fixture=NEXT/'table-labs/test-duels.mjs'
    ref=json.loads(subprocess.check_output(['node',str(fixture),'--browser-lines']))[b.name]
    drill=b.name in TACTICS
    if drill:
        seq=ref['proof'][TACTICS[b.name]]
        first=0
    else:
        first,end=DUELS[b.name]
        seq=ref['finish'][:end]
    for i,row in enumerate(seq):
        if i==first:
            b.begin()
            b.orbit(13,-17)
        b.act(row['aim'],5 if i>=first else 0)
        if i<first:b.step(940)
        else:b.orbit(26 if drill else 19,-20 if drill else -14,2)
        assert b.state['last']==row['q'],(b.state,row)
    if drill:
        assert '正解' in b.p.inner_text('#deskCaption')
        b.s.note('自力解決',**b.state)
    else:
        finish(b)


def roll(b):
    b.click('#deskHome')
    b.click('#chances')
    # The 36-case worker inserts two rows above the controls. Wait until
    # they have arrived before confirming the two dice with Enter.
    for _ in range(180):
        if 'ヒットできる' in b.p.inner_text('#oddsPairs'):break
        b.p.clock.fast_forward(18)
        b.p.wait_for_timeout(25)
    assert 'ヒットできる' in b.p.inner_text('#oddsPairs')
    b.p.select_option('#die1','3',force=True)
    b.p.select_option('#die2','1',force=True)
    b.p.locator('#useDice').focus()
    b.p.keyboard.press('Enter')
    assert b.p.inner_text('#deskTitle')=='分岐研究'
    b.exposed=True
    b.orbit(37,25,-17)
    assert '3・1' in b.p.inner_text('#detail')
    b.act([[7],[4]],6)
    b.orbit(23,-24)
    b.act([[5],[4]],6)
    b.orbit(23,-24)
    assert '6 → 5' in b.p.inner_text('#deskMove')
    b.s.note('３・１ のビルダー',**b.state)


def tower(b):
    # Pull the middle of the stack after five legal moves. Removing a
    # lower side alone usually just slips one piece across the tabletop.
    moves=[26,25,17,16,19,20]
    for turn,i in enumerate(moves):
        last=turn==len(moves)-1
        if last:b.begin()
        b.act([i])
        if last:b.orbit(19,-23,-1)
        b.click('#pass')
        row=None
        for step in range(230):
            if last:b.hold(1)
            else:b.step(43)
            row=b.state
            if row['ready'] or row['over']:break
        assert row['last'][0]==i,row
        b.s.note('取り出し',**row)
    assert b.state['winner']==1,b.state
    b.orbit(13,-16,1)
    finish(b)


def clip(s):
    b=Board(s)
    if s.name in OPENING:line(b)
    elif s.name=='labyrinth-duel':maze(b)
    elif s.name=='backgammon':roll(b)
    elif s.name=='balance-tower':tower(b)
    else:duel(b)
