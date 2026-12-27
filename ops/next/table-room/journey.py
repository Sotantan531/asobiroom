"""Cross-game rotation through actual links; run as browser.py with the same four paths."""
import importlib.util
import json
import sys
from contextlib import ExitStack
from pathlib import Path

spec=importlib.util.spec_from_file_location('table_net',Path(__file__).with_name('browser.py'))
test=importlib.util.module_from_spec(spec)
spec.loader.exec_module(test)
room,wait,shot,tap,enter,expect=test.room,test.wait,test.shot,test.tap,test.enter,test.expect

def click(p,label):
    tap(p,p.get_by_role('button',name=label,exact=True))

def journey(suite,browser,host,out):
    with ExitStack() as stack:
        pages=[stack.enter_context(test.tab(suite,browser,host,size,n,out))
            for size,n in zip([(1366,768),(390,844),(320,568)],['owner','challenger','bench'])]
        a,b,c=pages
        code=enter(a,host,'reversi',capacity=3)
        enter(b,host,'reversi',code)
        enter(c,host,'reversi',code)
        test.start(a,b,c,'reversi')
        for n,p in enumerate((a,b)):
            test.enact(p,'reversi',n)
            for page in pages:wait(page,'m.shown===a&&!m.loading',n+1)
        for p in pages:
            assert test.mirror(a,'reversi')==test.mirror(p,'reversi')
            expect(p.locator('#undo')).to_have_text('対局室')
        tap(a,'#undo');click(a,'引き分けを提案')
        wait(b,'m.match?.offer===1')
        tap(b,'#undo')
        shot(b,'reversi','draw')
        click(b,'同意する')
        for p in pages:
            wait(p,'m.done&&m.match?.win===0')
            assert room(p)['points']==[1,1,0]
            assert room(p)['plan']==[2,1]
        click(a,'主催交代');click(a,'P2に交代')
        for p in pages:wait(p,'m.host===1')
        tap(b,'#tableSetup')
        b.select_option('#tableGame','shogi')
        tap(b,b.get_by_text('持ち時間3分と秒読み30秒',exact=True))
        shot(b,'reversi','configure')
        click(b,'全員に知らせる')
        for p in pages:
            wait(p,"m.game==='shogi'")
            shot(p,'reversi','move')
        for p in (b,c,a):
            tap(p,p.get_by_role('link',name='将棋へ移動'))
            p.wait_for_url(host+test.route('shogi')+'#table='+code)
            expect(p.locator('#tableConnect')).to_have_text('席に戻る')
            if p!=a:tap(p,'#tableRank')
            tap(p,'#tableConnect')
            expect(p.locator('#tableNumber')).to_have_text(code,timeout=32000)
            assert room(p)['points']==[1,1,0]
            assert room(p)['host']==1
        for p in pages:assert room(p)['plan']==[2,1]
        tap(c,'#tableReady');tap(b,'#tableReady')
        expect(b.locator('#tableBegin')).to_be_enabled()
        shot(b,'shogi','rotation')
        tap(b,'#tableBegin')
        for p in pages:wait(p,'m.active&&!m.loading&&m.online')
        assert [room(p)['seat'] for p in pages]==[0,2,1]
        for p in pages:
            expect(p.locator('#undo')).to_have_text('対局室')
            expect(p.locator('#near time')).to_be_visible()
        for n in range(7):
            actor=[c,b][n%2]
            test.enact(actor,'shogi',n)
            for p in pages:wait(p,'m.shown===a&&!m.loading',n+1)
            if n==1:
                tap(a,'#undo')
                shot(a,'shogi','spectate')
                click(a,'観戦に戻る')
            if n==2:shot(c,'shogi','pressure')
        for p in pages:
            wait(p,"m.done&&m.match?.rating?.status==='ok'")
            assert room(p)['points']==[1,1,3]
            assert test.mirror(p,'shogi')==test.mirror(b,'shogi')
            expect(p.locator('#result')).to_be_visible()
            rec=p.evaluate("()=>localStorage.getItem('asobiroom:next:v1:shogi')")
            if p==a:assert rec is None
            else:assert json.loads(rec)['n']==1
            assert p.evaluate("()=>localStorage.getItem('asobiroom:next:v1:reversi')") is None
        tap(b,'#retry')
        shot(b,'shogi','totals')
        tap(c,'#retry')
        # The previous bench participant is up first in the new round.
        assert room(b)['plan']==[0,1]
        tap(a,'#retry')
        tap(a,'#tableReady')
        tap(b,'#tableReady')
        tap(b,'#tableBegin')
        for p in pages:wait(p,'m.active&&m.shown===0&&!m.loading')
        assert [room(p)['seat'] for p in pages]==[1,2,0]
        assert not room(a)['match']['rated']
        tap(b,'#resign')
        click(b,'投了する')
        for p in pages:wait(p,"m.done&&m.match?.reason==='resign'")
        assert room(b)['points']==[4,1,3]
        for p in pages:
            if p!=b:tap(p,'#retry')
            if p==b:
                click(p,'解散する')
                click(p,'解散する')
                break
        for p in pages:expect(p.locator('#start')).to_be_visible()
        print('PASS 3 guests / disc moves / draw / host / game switch / 3+30 clock / checkmate / rotation / points / no unearned records / rematch / resign / close',flush=True)

if __name__=='__main__':
    fixture,features,source,destination=sys.argv[1:]
    suite=test.Suite(fixture,features,['reversi','shogi','table-labs','table-room'],source)
    test.probe(suite)
    out=Path(destination)
    out.mkdir(exist_ok=True,parents=True)
    with test.localhost(fixture,suite) as base,suite.browser() as browser:journey(suite,browser,base,out)
