"""3D将棋の7手詰み、リバーシの実戦譜再生、星図第13面の8連鎖。"""
import json
from pathlib import Path
from nights import area


def press(p,selector):
    p.locator(selector).click(force=True)


def mat(s):
    # Ask the native board to fit the full film rectangle. A centre crop of
    # the narrower desktop panel hides the top rank and corner moves.
    if s.name=='shogi':
        # Keep the board in flow so the two hand racks remain accessible
        # next to it, including the final click on the captured gold.
        s.css('#scene{align-self:center!important;justify-self:center!important;'+
              'width:864px!important;height:486px!important}')
    else:
        s.css('#scene{position:fixed!important;inset:78px auto auto 12px!important;'+
              'width:736px!important;height:414px!important;z-index:2!important}')
    s.p.evaluate("dispatchEvent(new Event('resize'))")
    s.p.clock.fast_forward(90)
    if s.name=='shogi':
        s.p.wait_for_timeout(100)
        s.p.clock.run_for(110)
    area(s,'#scene')


def shogi(s):
    # Read the keyboard cursor for each side. Coordinates, legal moves,
    # promotions and checkmate are decided exclusively by the game.
    at="function down(e) {"
    s.src.patch('shogi/game.js',at,"""
    window.__arrowFocus=()=>({playing,mode,ready:canAct(),turn:st.turn,
        near,selected,target,busy,paused,drop,ply:ply(),pointer:!!pointer,
        hidden:document.hidden,dialog:document.querySelector('dialog[open]')?.id});
    """+at)
    p=s.setup(1440,810,clock=True,seed=322)
    s.goto()
    p.clock.run_for(80)
    press(p,'label:has([value=local])')
    press(p,'#start')
    p.clock.run_for(360)
    assert p.locator('#resign').is_enabled()
    mat(s)
    line=[(56,47),(4,13),(64,24),(5,4),(24,4),(6,15),('G',14)]
    cursor=lambda:p.evaluate('__arrowFocus()')
    def point(index):
        row=cursor()
        assert row['ready'] and not row['pointer'],row
        if index=='G':
            p.locator('#bottomHand [data-drop=G]').focus()
            p.keyboard.press('Enter')
            assert cursor()['drop']=='G',cursor()
            return
        p.locator('#scene').focus()
        row=cursor()
        start=row['target']
        if start==-1:
            start=row['selected'] if row['selected']!=-1 else (58 if row['turn']==1 else 22)
        dx=(index%9-start%9)*row['near']
        dy=(index//9-start//9)*row['near']
        for _ in range(abs(dx)):p.keyboard.press('ArrowLeft' if dx<0 else 'ArrowRight')
        for _ in range(abs(dy)):p.keyboard.press('ArrowUp' if dy<0 else 'ArrowDown')
        assert cursor()['target']==index or not(dx or dy),(index,cursor())
        p.keyboard.press('Enter')
        s.note('盤上の入力',cell=index,state=cursor())
    def move(n,phase):
        if phase==0:
            assert p.inner_text('#moves')==str(n-1)+'手',(n,p.inner_text('#moves'))
            assert p.locator('#resign').is_enabled()
        point(line[n-1][phase])
        if phase==0:return
        if n in (3,5):press(p,'#promoteNo')
        s.note('７手詰みの実戦手順',ply=n,move=line[n-1])
    for n in (1,2):
        move(n,0)
        move(n,1)
        for _ in range(11):p.clock.fast_forward(50)
    def inputs(i):
        n=i//23+3
        if i%23 in (0,5):
            move(n,int(i%23==5))
    s.collect(114,p.clock.fast_forward,inputs)
    p.clock.fast_forward(150)
    assert '詰み' in p.inner_text('#resultReason')
    s.note('持ち駒の金を打って詰み')


def reversi(s):
    p=s.setup(1160,620,clock=True,seed=830)
    s.goto()
    p.clock.run_for(132)
    assert p.locator('#start').is_enabled()
    press(p,'#dailyOpen')
    press(p,'#dailyReplay')
    assert p.inner_text('#studyAuto')=='停止'
    mat(s)
    history=[]
    def inputs(i):
        label=p.inner_text('#studyPly')
        if not history or label!=history[-1]:
            history.append(label)
            s.note('双方最善の終盤',ply=label)
    s.collect(124,p.clock.fast_forward,inputs)
    assert len(history)>=4,history


def crystal(s):
    p=s.setup(1024,576,clock=True,seed=933)
    s.goto()
    p.clock.run_for(144)
    press(p,'#orbitOpen')
    stage=13
    press(p,f'[data-stage="{stage}"]')
    press(p,'#orbitGo')
    p.clock.run_for(484)
    assert p.evaluate('playing && !game.busy && game.config.id===13')
    rows=json.loads((Path(__file__).parents[1]/'crystal-pop'/'atlas.json').read_text())
    seed,pair,score,chain=rows[stage-1]
    assert len(pair)==2
    size=p.evaluate('game.n')
    def inputs(i):
        if i in (4,14):
            box=p.locator('#board').bounding_box()
            index=pair[int(i==14)]
            x=box['x']+(index%size+.5)*box['width']/size
            y=box['y']+(index//size+.5)*box['height']/size
            p.mouse.click(x,y)
            s.note('宝石を選択',stage=stage,cell=index)
    # Hold on the real final burst for a short beat before the loop join.
    s.collect(136,inputs=inputs)
    p.clock.run_for(2400)
    actual=p.evaluate('({score:game.score,won:game.won})')
    assert actual['score']==score and actual['won'],actual
    s.note('星図をクリア',seed=seed,points=score,chain=chain)


def clip(s):
    return {'shogi':shogi,'reversi':reversi,'crystal-pop':crystal}[s.name](s)
