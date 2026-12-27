"""Physical turn-taking via the in-memory DEV Worker and four real clients."""
import os
from browser import *
sys.path.insert(0,str(ROOT/'ops/next/billiards'))
from local_room import local_room,action

def capture(p,name):
    preview(p,'room-'+name.split('/')[-1])

def ready(p):
    stage(p);traces(p);click(p,'tsDoor');stage(p,'tsDesk')
    assert p.locator('[data-next-modal]').count()==0 and p.locator('#tsBeacon button').count()==0

def connect(hub,count):
    a=hub.page((844,390));ready(a);click(a,'tsOnline')
    a.get_by_text('新しい部屋を作る',exact=False).click()
    a.get_by_text('招待リンクとQRコード',exact=True).click()
    url=a.locator('[data-next-modal] input[readonly]').input_value()
    assert url.startswith(hub.home+'#nr=') and url.endswith('.studio-crew')
    for size in [(390,844),(320,568),(768,1024)][:count-1]:
        p=hub.page(size,url);ready(p);click(p,'tsInvite')
        action(p,'番号で参加').click()
        action(p,'準備完了').click()
        action(p,'準備を取り消す').wait_for()
    capture(hub.pages[1],'joining')
    action(a,'準備完了').click()
    expect(action(a,'対戦開始')).to_be_enabled();action(a,'対戦開始').click()
    for p in hub.pages:
        p.wait_for_function('AsobiNext.roomActive() && document.querySelector("#tsTotal")!==null')
        expect(p.locator('#tsTotal')).to_have_text('0')
        fit(p)
    capture(hub.pages[1],'start')
    print('PASS',count,'isolated seats joined via explicit invite/ready/start',flush=True)

def turn(p):
    expect(p.locator('#tsNext')).to_be_visible(timeout=23000)
    n=p.evaluate("""async()=>{
      const {gateName}=await import('/dev/refresh/next/trick-shot/gates.js');
      const s=document.querySelector('.tsCardHead h2').textContent;
      return Array.from({length:30},(_,id)=>gateName(id)).findIndex(k=>s.endsWith(k));
    }""")
    assert 0<=n<=29
    return n
def reconnect(p,total):
    p.reload();ready(p);click(p,'tsOnline')
    action(p,'この部屋に復帰').click()
    expect(p.locator('#tsTotal')).to_have_text(str(total))
    capture(p,'resumed')
    print('PASS room reload and catch-up',total,flush=True)

def run(hub,count):
    # Reuse the same physical calibrations that the 30-goal unit test uses.
    test=(folder/'test-gates.mjs').read_text()
    samples=json.loads(test.split('const solutions=')[1].split(';')[0])
    total=0
    levels=[]
    for i in range(count*3):
        index=(i+i//count)%count
        p=hub.pages[index]
        if i==1:reconnect(p,total)
        ident=turn(p)
        if i%count==0:levels.append(ident)
        else:assert ident==levels[-1]
        for q in hub.pages:
            if p!=q:expect(q.locator('#tsNext')).to_have_count(0)
        launch(p)
        if i in [0,1]:capture(p,'active-'+str(i))
        if i%count==0:
            degree,power=samples[ident]
            tune(p,degree,power/10);total+=1000
        else:tune(p,125,21)
        click(p,'cast');stage(p,'tsDesk')
        for q in hub.pages:
            expect(q.locator('#tsTotal')).to_have_text(str(total),timeout=18000)
        print('PASS',i+1,'shot by',index+1,'P',ident,total,flush=True)
    assert total==3000
    for p in hub.pages:
        dlg=p.locator('[data-next-modal] dialog')
        expect(dlg).to_contain_text('協力結果')
        body=dlg.inner_text()
        assert body.count('3,000pt')==count,body
        p.wait_for_function('AsobiNext.book().n===1')
        assert not get(p,course) and not get(p,old)
    capture(hub.pages[1],'results')
    a=hub.pages[0]
    action(a,'同じメンバーで再挑戦').click()
    for p in hub.pages:
        action(p,'準備完了').click()
    expect(action(a,'対戦開始')).to_be_enabled();action(a,'対戦開始').click()
    turn(a)
    a.locator('#tsBeacon button').click()
    action(a,'退出・終了').click();action(a,'退出する').click()
    expect(a.locator('#tsPick')).to_be_visible()
    b=hub.pages[1]
    turn(b);capture(b,'new-host')
    launch(b);tune(b,160,19);click(b,'cast');stage(b,'tsDesk')
    turn(hub.pages[2 if count>2 else 1])
    b.locator('#tsBeacon button').click()
    action(b,'退出・終了').click();action(b,'部屋を解散').click()
    for p in hub.pages:p.wait_for_function('!AsobiNext.roomActive()')
    print('PASS 3000 team, rematch, explicit host exit, next turn, host migration, dissolve',flush=True)

if __name__=='__main__':
    count=int(sys.argv[4]) if len(sys.argv)>4 else 4
    assert 2<=count<=4
    with suite.browser(gl=False) as b:
        with local_room(b,path,(suite.files,suite.features),capture) as hub:
            connect(hub,count);run(hub,count)
