"""Native Chromium sleep/activation under Xvfb. Disposable loopback profile."""
from harness import *
from tempfile import TemporaryDirectory
from websockets.sync.client import connect
import os,time
sys.path.insert(0,str(folder.parent))
from lab_browser import fixture

def trial(origin,conn):
    n=0
    def call(method,session=None,**kwargs):
        nonlocal n
        n+=1
        command=dict(id=n,method=method,params=kwargs)
        if session:command.update(sessionId=session)
        conn.send(json.dumps(command))
        while True:
            item=json.loads(conn.recv(timeout=15))
            if item.get('id')==n:
                if 'error' in item:raise RuntimeError(item['error'])
                return item['result']
    new=lambda url:call("Target.createTarget",url=url,background=False,newWindow=False)['targetId']
    tab=new(origin+path+'?test=1')
    session=call("Target.attachToTarget",targetId=tab,flatten=True)['sessionId']
    def evaluate(script):
        reply=call('Runtime.evaluate',session,expression=script,returnByValue=True)
        if 'exceptionDetails' in reply: raise RuntimeError(reply['exceptionDetails']['text'])
        return reply['result'].get('value')
    for _ in range(100):
        if evaluate('!!window.rail'):break
        time.sleep(.10)
    evaluate("""(()=>{window.events=[];
      for(const k of ['visibilitychange','resume','freeze','focus','blur'])
        window.addEventListener(k,e=>events.push([e.type,document.visibilityState,e.isTrusted]),true)
      document.getElementById('start').click();
      rail.step(1700)
    })()""")
    ms=evaluate('rail.step(1100).until')
    print("Before",ms,evaluate('[document.visibilityState,document.hasFocus()]'))
    front=new('about:blank')
    call('Target.activateTarget',targetId=front)
    time.sleep(.35)
    print('Outside',evaluate('[document.visibilityState,document.hasFocus(),events,rail.state().paused]'))
    call('Page.setWebLifecycleState',session,state='frozen')
    time.sleep(.4)
    call('Page.setWebLifecycleState',session,state='active')
    call('Target.closeTarget',targetId=front)
    call('Target.activateTarget',targetId=tab)
    time.sleep(.25)
    print('Return',evaluate('[document.visibilityState,document.hasFocus(),events,rail.state().paused]'))
    old=evaluate("rail.step(16000)")
    assert old['paused'] and old['until']==ms
    assert evaluate("['freeze','resume','visibilitychange'].every(k=>events.some(([type,,trusted])=>k===type&&trusted))")
    evaluate("document.getElementById('skyClose').click()")
    assert evaluate("!rail.state().paused")
    assert evaluate("rail.step(700).until")==ms-700
    print('PASS hidden/freeze/resume/visible, no offscreen clock advance')

with TemporaryDirectory() as temp, fixture(bundle,sys.argv[4],custom=files) as (base_url,visits):
    home=Path(temp)
    process=subprocess.Popen(['/usr/bin/chromium','--user-data-dir='+temp,'--no-sandbox','--disable-dev-shm-usage',
      '--disable-webgl','--no-first-run','--disable-background-networking','--disable-component-update',
      '--no-default-browser-check','--disable-sync','--proxy-server=http://127.0.0.1:1',
      '--proxy-bypass-list=127.0.0.1','--host-resolver-rules=MAP * ~NOTFOUND,EXCLUDE 127.0.0.1',
      '--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','about:blank'],
      env={**os.environ,'HOME':temp,'XDG_CACHE_HOME':temp+'/cache','XDG_CONFIG_HOME':temp+'/config'},
      stderr=subprocess.DEVNULL)
    try:
        file=home/'DevToolsActivePort'
        for _ in range(100):
            if file.exists():break
            time.sleep(.09)
        port,pathpart=file.read_text().splitlines()[:2]
        with connect('ws://127.0.0.1:'+port+pathpart,proxy=None) as conn:
            trial(base_url,conn)
        assert visits and all(found for key,found in visits)
    finally:
        process.terminate()
        process.wait(timeout=20)
