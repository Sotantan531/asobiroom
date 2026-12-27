"""Guards for browser storage, interrupted imports, exact-once results and rendering loss."""
from flow import *


def corrupt(p,bad_old,bad_new):
    put(p,old,bad_old);put(p,key,bad_new)
    p.reload();scene(p,'home')
    expect(p.locator('#skyAlert')).to_be_visible()
    click(p,'#start');step(p,1850,'ask')
    step(p,10000,'fork');arrive(p,False,timeout=True)
    scene(p,'result');click(p,'#result [data-home]');desk(p)
    assert '保護' in p.inner_text('.stWarning')
    click(p,'#skyTrip');page(p,'branch')
    assert get(p,old)==bad_old and get(p,key)==bad_new
    print('PASS protected malformed / future saves',len(bad_old),len(bad_new))

def stale(p):
    desk(p);click(p,'#skyDaily');page(p,'branch')
    other=p.context.new_page()
    other.on('pageerror',lambda err:p.rail_errors.append(str(err)))
    visit(other);desk(other);click(other,'#skyResume')
    depart(other,0)
    prior=get(p,key)
    depart(p,1)
    answer(p,True);arrive(p)
    page(p,'branch')
    assert '別のタブ' in p.inner_text('.stWarning') and get(p,key)==prior
    answer(other,True);arrive(other)
    page(other,'branch')
    assert seq(p)['active']['legs'][0]['track']==0
    assert len(seq(p)['study'])==1
    other.close()
    p.reload();scene(p,'home');desk(p)
    click(p,'#skyTrip');page(p,'warn')
    click(p,'#skyKeep');page(p,'home')
    click(p,'#skyResume');page(p,'branch')
    assert '第2駅' in p.inner_text('.stHead')
    print('PASS stale writer cannot replace newer record, cancel overwrite and resume')

def quota(p):
    p.add_init_script("""(()=>{
      const save=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){
        if(key===%s)throw new DOMException('quota','QuotaExceededError');
        return save.call(this,key,value)
      }
    })()"""%json.dumps(key))
    visit(p);desk(p);click(p,'#skyTrip')
    assert '保存設定' in p.inner_text('.stWarning')
    depart(p,0)
    answer(p,False);arrive(p,False)
    page(p,'yard');solve(p)
    page(p,'branch')
    assert get(p,key) is None and '第2駅' in p.inner_text('.stHead')
    print('PASS quota fallback still playable, no replacement write')

def interrupted(p):
    url='**/express.js'
    p.route(url,lambda req:req.abort('connectionclosed'))
    click(p,'#skyDoor')
    expect(p.locator('#skyAlert')).to_contain_text('通信')
    assert p.rail_errors==['Failed to load resource: net::ERR_CONNECTION_CLOSED'],p.rail_errors
    p.rail_errors.clear()
    assert get(p,key) is None
    click(p,'#start');step(p,1690,'ask')
    answer(p,False);arrive(p,False);scene(p,'result')
    p.unroute(url)
    held=[]
    p.route(url,lambda req:held.append(req))
    p.reload();scene(p,'home')
    click(p,'#skyDoor')
    p.wait_for_timeout(200)
    assert len(held)==1
    click(p,'#start');step(p,1680,'ask')
    body,mime=files[path+'express.js']
    held[0].fulfill(body=body,content_type=mime)
    expect(p.locator('#skyDoor')).not_to_have_attribute('aria-busy','true')
    scene(p,'ask');expect(p.locator('#skyStation')).to_be_hidden()
    answer(p,False);arrive(p,False);scene(p,'result')
    click(p,'#skyAgain');page(p,'result')
    print('PASS failed option module preserves classic, late response cannot mask another game')

def committed(p):
    desk(p);click(p,'#skyDaily');page(p,'branch')
    for i in range(5):
        depart(p,i%2)
        answer(p,True,elapsed=1700,keyboard=True)
        if i in (0,4):
            snapshot=get(p,key)
            p.reload();scene(p,'home');desk(p)
            assert get(p,key)==snapshot
            if i==0:
                click(p,'#skyResume');page(p,'branch')
                assert '第2駅' in p.inner_text('.stHead')
        else:arrive(p,True)
    earned(p,1)
    assert not seq(p)['active'] and len(seq(p)['runs'])==1
    assert all(r['asked']==1 for r in seq(p)['study'].values())
    click(p,'#skyJourneys');page(p,'records')
    click(p,'#skyRecord0');page(p,'result')
    click(p,'#skyBack');page(p,'records')
    assert json.loads(get(p,diary))['n']==1 and get(p,key)==snapshot
    print('PASS reload between lock and animation cannot duplicate a committed trip')

def lost(p):
    click(p,'#start')
    initial=step(p,1750,'ask')
    assert not initial['stats']['book']
    p.evaluate("document.getElementById('world').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
    expect(p.locator('#storybook')).to_be_visible()
    expect(p.locator('#skyInfo')).to_contain_text('3Dを利用できない')
    assert step(p,17000)['until']==initial['until'] and step(p)['paused']
    click(p,'#skyClose')
    assert step(p)['stats']['book'] and not step(p)['paused']
    capture(p,'lost-resumed')
    answer(p,True);arrive(p)
    assert step(p,1730,'ask')['stage']==1
    print('PASS forced WebGL loss, pause, ink renderer continues next station')

if __name__=='__main__':
    gl='gl' in sys.argv
    with browser(gl) as b:
        if gl:
            with tab(b,sizes[1]) as p:lost(p)
        else:
            with tab(b,sizes[1]) as p:
                corrupt(p,'{"best":','broken')
                corrupt(p,'{"v":2,"best":7562}','{"v":2,"keep":true}')
            for fn in (stale,quota,interrupted,committed):
                with tab(b,sizes[1],go=fn!=quota) as p:fn(p)
