"""DEV-only browser harness. Fixtures are local and ephemeral.
NEXT_VENDOR=<local packages> python3 -B ops/next/sector-11/test-browser.py sector11.html out/
"""
from pathlib import Path
from urllib.parse import urlsplit
import json, mimetypes, os, re, subprocess, sys
from playwright.sync_api import sync_playwright,expect
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'sector-common'))
from offline import ROOT,launch

BUILD="""
import {readFileSync} from 'node:fs';
import {compose} from './ops/next/isolation/chapel.mjs';
import {apply} from './ops/next/sector-11/apply.mjs';
const {files}=await compose(readFileSync(process.argv[1],'utf8'),process.env.NEXT_VENDOR,'a'.repeat(40),apply);
for(const m of files['sector-11/index.html'].matchAll(/<script>(.*?)<\\/script>/sg))new Function(m[1]);
process.stdout.write(JSON.stringify(files));
"""
DOC='sector-11/index.html'
origin='http://localhost'
def build(source):
    return json.loads(subprocess.check_output(
        ['node','--input-type=module','-e',BUILD,str(Path(source).resolve())],cwd=ROOT))
def instrument(files):
    files=files.copy()
    def hook(name,needle,value):
        assert files[name].count(needle)==1,needle
        files[name]=files[name].replace(needle,value)
    probe=Path(__file__).with_name('test-probe.inc').read_text()
    hook(DOC,"window.sector11Ready=true;",probe+"\nwindow.sector11Ready=true;")
    files['sector-11/next/xi-tests/mission.js']=Path(__file__).with_name('mission.js').read_text()
    return files
def context(browser,files,w,h,touch=False,origin=origin):
    ctx=browser.new_context(viewport=dict(width=w,height=h),locale='ja-JP',has_touch=touch,
                            is_mobile=touch,reduced_motion='reduce',service_workers='block')
    errors=[]
    def route(r):
        url=urlsplit(r.request.url)
        if not r.request.url.startswith(origin+'/') or r.request.method!='GET':
            errors.append((r.request.method,url.hostname,url.path))
            return r.abort()
        if url.path=='/sector-11/' and url.hostname=='127.0.0.1':
            return r.continue_()
        key=DOC if url.path=='/sector-11/' else url.path[1:]
        if key not in files:
            errors.append(('missing',key))
            return r.abort()
        mime=mimetypes.guess_type(key)[0] or 'text/plain'
        return r.fulfill(body=files[key],content_type=mime+'; charset=utf-8')
    ctx.route('**/*',route)
    forbidden='**/*' if origin=='http://localhost' else re.compile(
        '^(?!'+re.escape(origin.replace('http:','ws:')+'/dev/platform/next/rooms/')+')')
    ctx.route_web_socket(forbidden,lambda ws:ws.close())
    if 'window.fixture=probe;' in files[DOC] or 'window.benchXI=' in files[DOC]:
        ctx.add_init_script("""
        const real=requestAnimationFrame;
        window.requestAnimationFrame=fn=>fn.name==='frame'?0:real(fn);
        HTMLCanvasElement.prototype.requestPointerLock=()=>{};
        """)
    page=ctx.new_page()
    page.on('pageerror',lambda e:(print(e.stack,flush=True),errors.append(str(e))))
    def log(m):
        if m.type=='error':
            errors.append(m.text[:400])
        if m.type in ['error','warning'] and not m.text.startswith(('[.WebGL-','[GroupMarker')):
            print(m.type,m.text[:610],flush=True)
    page.on('console',log)
    page.set_default_timeout(75000)
    return page,errors
def goto(page,path=origin+'/sector-11/'):
    if page.url==path:page.reload(wait_until='domcontentloaded')
    else: page.goto(path,wait_until='domcontentloaded')
    page.wait_for_function('window.sector11Ready')
    assert page.evaluate('!!window.AsobiNext')
    assert not page.locator('#xi-file').is_hidden()
def snap(p,title):
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    p.screenshot(path=str(out/('sector-11-'+title+'.png')))
def smoke(browser,files):
    p,errors=context(browser,files,1366,768)
    goto(p)
    snap(p,'pc-title')
    p.click('#xi-survey')
    snap(p,'pc-brief')
    p.click('#xi-begin')
    p.wait_for_function("sector11Diagnostics().state==='play'")
    p.keyboard.press('f')
    p.wait_for_function('sector11Diagnostics().clock>=.3')
    snap(p,'pc-hall')
    print(p.evaluate('sector11Diagnostics()'),errors,flush=True)
    p.context.close()
    assert not errors
def button(p,selector):
    if p.evaluate('navigator.maxTouchPoints>0'): p.tap(selector)
    else: p.click(selector)
def submit(p,s,guest=None,wrong=False,erase=False):
    operator=guest or p
    if wrong:
        button(p,'.xi-mark button[data-choice="%s"]'%(s['mark']%5+1))
        button(p,'#xi-check-mark')
        expect(p.locator('.xi-notice')).to_contain_text('合いません')
    button(p,'.xi-mark button[data-choice="%s"]'%s['mark'])
    if not guest: button(p,'#xi-check-mark')
    button(operator,'.xi-tools button[data-choice="%s"]'%s['tool'])
    for _ in range(abs(s['dial']-4)):
        button(operator,'button[aria-label="周波数を%sげる"]'%('上' if s['dial']>4 else '下'))
    expect(operator.locator('.xi-energy b')).to_have_text('信号 100%')
    button(operator,'.xi-count button[data-choice="%s"]'%s['amount'])
    button(operator,'#xi-measure')
    if guest: button(p,'#xi-check-mark')
    if erase:button(p,'#xi-erase')
    else:button(p,'#xi-commit')
def route(browser,files):
    p,errors=context(browser,files,430,932)
    goto(p)
    print(p.evaluate('fixture.mapTests()'),flush=True)
    p.click('#sound')
    for seed in [108,367]:
        p.evaluate("n=>fixture.order('easy',n)",seed)
        for step in range(4):
            d=p.evaluate("fixture.walk()")
            print('walk',seed,step,{k:d[k] for k in ('state','x','z','clock','site','wait','metres','turns','observations','death')},flush=True)
            if d['state']=='inspect':
                submit(p,d['site'])
            else:break
        if d['state']=='end' and not d['death']:break
    expect(p.locator('#modalTitle')).to_have_text('結末 Ⅲ　妹の声')
    assert not errors
    snap(p,'walk-win')
    button(p,'#xi-replay')
    snap(p,'walk-replay')
    p.get_by_role('button',name='結果に戻る').click()
    button(p,'#xi-invite')
    challenge=p.locator('[data-next-modal] input[readonly]').input_value()
    assert challenge.startswith(origin+'/sector-11/#ch=')
    ticket,problems=context(browser,files,375,667,touch=True)
    goto(ticket,challenge)
    button(ticket,'#xi-survey')
    button(ticket,'#xi-challenge')
    assert ticket.evaluate("fixture.detail().seed")==seed
    assert ticket.evaluate("sector11Diagnostics().level==='easy'")
    button(ticket,'#pause')
    button(ticket,'#back')
    assert ticket.evaluate("sector11Diagnostics().level==='normal'")
    assert not problems,problems
    ticket.context.close()
    print('challenged coordinates match, player settings preserved',flush=True)
    p.context.close()
def alternate(browser,files):
    p,errors=context(browser,files,393,852,touch=True)
    p.add_init_script("""
        const make=BaseAudioContext.prototype.createPanner;
        window.channels=[];
        BaseAudioContext.prototype.createPanner=function(){
          const pan=make.call(this);window.channels.push(pan);return pan;
        };
        localStorage.setItem('sector11prefs',JSON.stringify({sound:true,spatial:true}));
    """)
    goto(p)
    button(p,'[data-level=hard]')
    button(p,'#xi-survey')
    button(p,'#xi-begin')
    for i in range(5):
        d=p.evaluate('fixture.advance()')
        button(p,'#use')
        submit(p,d['site'],erase=i==4)
        if i<4:p.evaluate('fixture.step(3)')
    heard=p.evaluate("channels.filter(p=>p.panningModel==='HRTF'&&p.distanceModel==='inverse').length")
    assert heard,heard
    p.evaluate('fixture.time(231);fixture.advance()')
    button(p,'#use')
    expect(p.locator('#modalTitle')).to_have_text('結末 Ⅰ　灰色の雪')
    snap(p,'393-ashes')
    button(p,'#confirm')
    d=p.evaluate("fixture.detail()")
    assert d['state']=='play' and d['mode']=='solo' and d['step']==0,d
    print('hard 5 measurements, erase, HRTF channels',heard,'retry',flush=True)
    assert not errors,errors
    p.context.close()
def benchmark(browser,files,source):
    for current in [False,True]:
        fixture=files.copy()
        raw=files[DOC] if current else Path(source).read_text()
        if not current:
            loader=next(s for s in raw.splitlines() if s.startswith('function loadSectorEngine()'))
            raw=raw.replace(loader,"async function loadSectorEngine(){ return import('/sector-11/next/vendor/three-0.160.1.js'); }")
        bench="""
          window.benchXI=(part)=>{
            if(part==='start'){prefs.sound=false;start();playerUpdate(1/60);}
            if(part==='survey'){home();prefs.level='easy';start({level:'easy',seed:7331,role:'solo'});playerUpdate(1/60);}
            if(part==='home'){home();frame(1100);}
            const gl=renderer.getContext();
            const b=new Uint8Array(4);
            let times=[];
            for(let i=0;i<(part==='sample'?9:1);i++){
              const a=performance.now();
              if(part==='sample')playerUpdate(1/60);
              if(typeof renderXi==='function')renderXi();else renderer.render(scene,camera);
              gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,b);
              times.push(+(performance.now()-a).toFixed(1));
            }
            times.sort((a,b)=>a-b);
            return {part,frame:times[times.length>>1],times,
              calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
              textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,
              dimensions:[canvas.width,canvas.height],heap:performance.memory?.usedJSHeapSize};
          };
        """
        fixture[DOC]=raw.replace('window.sector11Ready=true;',bench+'window.sector11Ready=true;')
        p,errors=context(browser,fixture,390,844,touch=True)
        p.add_init_script("""
            let seed=7331;
            Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
        """)
        p.goto(origin+'/sector-11/')
        p.wait_for_function('window.sector11Ready')
        phase='XI' if current else 'original'
        print('ready ms',phase,round(p.evaluate('performance.now()')),flush=True)
        print(phase,p.evaluate("benchXI('start')"),flush=True)
        print(phase,p.evaluate("benchXI('sample')"),flush=True)
        if current:
            retained=[]
            for _ in range(5):
                p.evaluate("benchXI('survey')")
                memory=p.evaluate("benchXI('home')")
                retained.append((memory['geometries'],memory['textures']))
            print('retained',retained,flush=True)
            assert len(set(retained))==1
        assert not errors,errors
        p.context.close()
def fit(page,selector,surface='html'):
    faults=page.evaluate("""([selector,surface])=>{
      const errors=[];
      const zone=document.querySelector(surface);
      if(zone&&zone.scrollWidth>zone.clientWidth+1)errors.push('overflow: '+surface);
      const found=[...document.querySelectorAll(selector)].map(node=>({
        name:node.id||node.textContent,box:node.getBoundingClientRect()
      })).filter(e=>e.box.width&&e.box.height);
      if(!found.length)errors.push('missing '+selector);
      for(let i=0;i<found.length;i++){
        const a=found[i],r=a.box;
        if(r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5)
          errors.push('clipped '+a.name+' '+JSON.stringify(r));
        for(const b of found.slice(0,i)){
          const q=b.box;
          if(Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top)>1&&Math.min(r.right,q.right)-Math.max(r.left,q.left)>1)
            errors.push('overlap '+a.name+' / '+b.name);
        }
      }
      return errors;
    }""",[selector,surface])
    assert not faults,(page.viewport_size,faults)
def matrix(browser,files):
    sizes=[(320,568),(375,667),(390,844),(393,852),(430,932),(768,1024)]
    for touch,group in [(True,sizes+[(h,w) for w,h in sizes]),(False,[(1920,1080),(1440,900),(1366,768)])]:
        p,errors=context(browser,files,*group[0],touch=touch)
        goto(p)
        button(p,'#sound')
        for w,h in group:
            p.set_viewport_size({'width':w,'height':h})
            p.wait_for_function("([w,h])=>innerWidth===w&&innerHeight===h",arg=[w,h])
            fit(p,'#menu button, #menu header a, #menu .hero h1','#menu')
            if w in (320,390,568):
                p.evaluate('fixture.render()')
                snap(p,str(w)+'-title')
            button(p,'#xi-survey')
            fit(p,'#xi-desk','#xi-desk')
            button(p,'#xi-local')
            if touch:button(p,'#xi-guide')
            else:p.keyboard.press('f')
            p.evaluate('fixture.step(12)')
            fit(p,'#hud button,#hud .radarWrap,#hud #stick,#hud .statusbar,#hud .hudleft,#hud #message.show')
            if w in (320,390,568):
                p.evaluate('fixture.render()')
                snap(p,str(w)+'-entry')
            d=p.evaluate('fixture.advance()')
            assert d['selected']
            button(p,'#use')
            fit(p,'#xi-desk','#xi-desk')
            if w in (320,390,568):snap(p,str(w)+'-plate')
            button(p,'.xi-mark button[data-choice="%s"]'%d['site']['mark'])
            button(p,'#xi-check-mark')
            fit(p,'#xi-desk','#xi-desk')
            if w in (320,390,568):snap(p,str(w)+'-measure')
            button(p,'#xi-desk .xi-wide')
            button(p,'#xi-back')
            button(p,'#pause')
            button(p,'#back')
            print('touch' if touch else 'desktop',w,h,'ok',flush=True)
        assert not errors,errors
        p.context.close()
def classics(browser,files):
    p,errors=context(browser,files,390,844,touch=True)
    p.add_init_script("""
        if(!localStorage.getItem('sector11prefs'))
          localStorage.setItem('sector11prefs',JSON.stringify({level:'easy',sensitivity:80,invert:true,bob:.5,
            quality:'low',left:true,sound:false,music:30,foreign:{schema:18}}));
        if(!localStorage.getItem('asobiroom:protected'))
          localStorage.setItem('asobiroom:protected','old profile');
    """)
    goto(p)
    button(p,'#settings')
    assert p.locator('#sensitivity').input_value()=='80'
    assert p.locator('#musicVolume').input_value()=='30'
    assert p.locator('#left').is_checked()
    assert p.locator('#invert').is_checked()
    assert p.locator('#bob').input_value()=='0.5'
    assert p.locator('#quality').input_value()=='low'
    assert p.locator('#soft').is_checked()
    p.select_option('#quality','high')
    button(p,'#confirm')
    assert p.evaluate("JSON.parse(localStorage.sector11prefs).foreign.schema===18")
    for i,level in enumerate(['easy','normal','hard']):
        button(p,'[data-level='+level+']')
        button(p,'#start')
        d=p.evaluate('sector11Diagnostics()')
        assert d['switches']==4+2*i and d['enemies']==7 and d['traps']>=24,d
        p.evaluate("fixture.step(12)")
        button(p,'#scan')
        p.evaluate('fixture.render()')
        if i==0:snap(p,'390-switches')
        assert p.evaluate("sector11Diagnostics().scanUntil>6")
        for j in range(d['switches']):
            selected=p.evaluate("fixture.advance()")
            assert selected['selected'],selected
            button(p,'#use')
            assert p.evaluate("fixture.detail().tally")==j+1
        p.evaluate("fixture.time(125);fixture.advance()")
        button(p,'#use')
        expect(p.locator('#modalTitle')).to_have_text('脱出成功')
        p.wait_for_function('(i)=>AsobiNext.book().wins===i',arg=i+1)
        button(p,'#confirm')
        assert p.evaluate("fixture.detail().mode==='classic'")
        button(p,'#pause')
        button(p,'#back')
        print('switches',level,d['switches'],d['traps'],'win, retry',flush=True)
    button(p,'[data-level=easy]')
    button(p,'#xi-survey')
    button(p,'#xi-local')
    p.evaluate('fixture.step(12);fixture.render()')
    driver=p.context.new_cdp_session(p)
    def fingers(event,points):
        driver.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':points})
    b=p.locator('#stick').bounding_box()
    at={'x':b['x']+b['width']*.5,'y':b['y']+b['height']*.19,'id':1}
    fingers('touchStart',[at,{'x':170,'y':390,'id':2}])
    fingers('touchMove',[at,{'x':213,'y':402,'id':2}])
    d=p.evaluate('fixture.step(9)')
    fingers('touchEnd',[])
    assert d['z']<76.55 and abs(d['yaw'])>.04,d
    p.evaluate("fixture.order('easy',8013,'local')")
    d=p.evaluate("fixture.advance()")
    button(p,'#use')
    assert p.evaluate("fixture.detail().state==='inspect'"),p.evaluate('fixture.detail()')
    submit(p,d['site'],wrong=True)
    assert p.evaluate('fixture.detail().notes===1 && fixture.detail().misses===1')
    p.evaluate('fixture.trap()')
    expect(p.locator('#modalTitle')).to_have_text('トラップに倒れた')
    button(p,'#xi-continue')
    d=p.evaluate('fixture.detail()')
    assert d['step']==1 and d['resumed'] and d['misses']==1,d
    for j in range(1,3):
        d=p.evaluate('fixture.advance()')
        button(p,'#use')
        submit(p,d['site'])
    p.evaluate("fixture.time(182);fixture.advance()")
    button(p,'#use')
    expect(p.locator('#modalTitle')).to_have_text('結末 Ⅱ　残響')
    expect(p.locator('#modalCopy')).to_contain_text('参考記録')
    assert p.evaluate("AsobiNext.book().wins===3")
    button(p,'#back')
    print('touch gesture, high-quality light, trap and checkpoint',flush=True)
    button(p,'#xi-file')
    p.locator('.passport summary').click()
    code=p.get_by_label('現在の資料コード').input_value()
    assert re.fullmatch(r'S1-\w{4}-\w{4}-\w{2}',code)
    p.get_by_label('受け取った資料コード').fill('S1-not-valid')
    expect(p.get_by_role('button',name='追加する')).to_be_disabled()
    p.get_by_label('受け取った資料コード').fill(code)
    expect(p.get_by_role('button',name='追加する')).to_be_disabled()
    snap(p,'390-receipt')
    p.get_by_role('button',name='閉じる',exact=True).tap()
    assert p.evaluate("localStorage.getItem('asobiroom:protected')==='old profile'")
    p.evaluate("""localStorage.setItem('sector11prefs','{damaged');""")
    goto(p)
    button(p,'[data-level=easy]')
    expect(p.locator('#xi-save-error')).to_be_visible()
    assert p.evaluate("localStorage.getItem('sector11prefs')==='{damaged'")
    assert not errors,errors
    p.context.close()
    print('malformed settings untouched',flush=True)
    other,errors=context(browser,files,375,667,touch=True)
    goto(other)
    button(other,'#xi-file')
    other.locator('.passport summary').click()
    other.get_by_label('受け取った資料コード').fill(code)
    expect(other.get_by_role('button',name='追加する')).to_be_enabled()
    assert other.evaluate("!localStorage.getItem('asobiroom.sector.dev.v1.clear.11')")
    other.get_by_role('button',name='追加する').tap()
    other.get_by_text('件追加しました。',exact=False).wait_for()
    assert other.evaluate("JSON.parse(localStorage.getItem('asobiroom.sector.dev.v1.clear.11')).at===null")
    assert other.evaluate("!localStorage.getItem('asobiroom:next:v1:sector-11')")
    assert not errors,errors
    other.context.close()
    print('collection-only import, opt-in and idempotence',flush=True)
def fallback(browser,files):
    for mode,engine in [('webgl2','local WebGL'),('webgl','software 3D')]:
        p,errors=context(browser,files,375,667,touch=True)
        p.add_init_script("""const getGL=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(kind,...args) {
              if(kind.includes('"""+mode+"""'))return null;
              return getGL.call(this,kind,...args);
            };""")
        goto(p)
        d=p.evaluate('sector11Diagnostics()')
        assert d['engine']==engine,d
        button(p,'#sound')
        button(p,'#xi-survey')
        button(p,'#xi-begin')
        button(p,'#xi-guide')
        p.evaluate('fixture.step(8);fixture.render()')
        snap(p,'375-'+mode)
        d=p.evaluate('fixture.advance()')
        assert d['selected'],d
        p.evaluate("""window.eventsXI=[];for(const type of ['pointerdown','pointerup','click','close','cancel'])document.addEventListener(type,e=>eventsXI.push([e.type,e.detail,e.pointerType,e.target.id,e.timeStamp,e.isTrusted]),true)""")
        button(p,'#use')
        check=p.evaluate("fixture.detail()")
        if check['state']!='inspect' or p.locator('.xi-mark').count()==0:
            print(p.evaluate("eventsXI"),flush=True)
            snap(p,'375-'+mode+'-probe')
            raise AssertionError((check,errors))
        submit(p,d['site'])
        d=p.evaluate('fixture.detail()')
        assert d['step']==1,d
        assert not errors,errors
        p.context.close()
        print(engine,'entry, measurement, resume',flush=True)
def room(browser,files):
    server=subprocess.Popen(['node','ops/next/sector-common/room-sandbox.mjs','/sector-11/'],
        cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
    try:
        server.stdin.write(files[DOC])
        server.stdin.close()
        host=server.stdout.readline().strip()
        assert host.startswith('http://127.0.0.1:'),host
        a,ea=context(browser,files,1024,768,origin=host)
        b,eb=context(browser,files,390,844,touch=True,origin=host)
        errors=[]
        def room_button(p,label):
            if label=='対戦開始':
                return p.locator('[data-next-modal]').get_by_role('button',name=re.compile(r'開始$'))
            if label=='同じメンバーで再戦':
                return p.locator('[data-next-modal]').get_by_role('button',name=re.compile(r'同じメンバー'))
            return p.locator('[data-next-modal]').get_by_role('button',name=label,exact=True)
        def intro(p,path,level=False):
            goto(p,path)
            if level: button(p,'[data-level=easy]')
            button(p,'#xi-survey')
            button(p,'#xi-online')
        intro(a,host+'/sector-11/',True)
        a.locator('[data-next-modal] input[type=password]').fill('0151')
        a.get_by_text('新しい部屋を作る',exact=False).click()
        a.get_by_text('招待リンクとQRコード',exact=True).click()
        url=a.locator('[data-next-modal] input[readonly]').input_value()
        assert re.search(r'#nr=\d{6}\.monitor$',url)
        print('invite and PIN',flush=True)
        intro(b,url)
        b.locator('[data-next-modal] input[type=password]').fill('0151')
        room_button(b,'番号で参加').tap()
        def start(leader):
            room_button(b,'準備完了').tap()
            room_button(a,'準備完了').click()
            expect(room_button(leader,'対戦開始')).to_be_enabled()
            room_button(leader,'対戦開始').click()
            a.wait_for_function("fixture.detail().mode==='explorer'")
            b.wait_for_function("fixture.detail().state==='operator'")
            b.locator('#xi-light').wait_for()
            assert b.evaluate("AsobiNext.roomActive()")
        start(a)
        print('connected',flush=True)
        a.evaluate("fixture.near();fixture.step(3)")
        a.wait_for_timeout(650)
        a.evaluate("fixture.step()")
        expect(b.locator('#xi-light')).to_be_enabled(timeout=9000)
        snap(b,'390-observer')
        b.tap('#xi-light')
        a.wait_for_function("fixture.detail().cooldown>10")
        a.keyboard.press('p')
        b.get_by_text('探索係が一時停止中',exact=True).wait_for(timeout=9000)
        button(a,'#confirm')
        print('remote flash and pause',flush=True)
        for i in range(3):
            d=a.evaluate('fixture.advance()')
            assert d['site'] and d['selected'],d
            a.keyboard.press('e')
            a.locator('#xi-check-mark').wait_for(timeout=16000)
            b.locator('#xi-measure').wait_for(timeout=16000)
            if i==0:
                snap(a,'pc-explorer')
                snap(b,'390-operator')
                intro(b,url)
                room_button(b,'この部屋に復帰').tap()
                b.locator('#xi-measure').wait_for(timeout=15000)
                print('operator reload and restore',flush=True)
            submit(a,d['site'],b)
            d=a.evaluate("fixture.detail()")
            assert d['notes']==i+1 or d['resumed'],d
            b.locator('#xi-light').wait_for(timeout=17000)
            if i==0:
                intro(a,host+'/sector-11/')
                room_button(a,'この部屋に復帰').click()
                a.wait_for_function("fixture.detail().mode==='explorer'")
                d=a.evaluate("fixture.detail()")
                assert d['resumed'] and d['step']==1,d
                print('explorer reload and restore',flush=True)
            a.evaluate("fixture.time("+str((i+1)*20)+")")
        a.evaluate("fixture.advance()")
        a.keyboard.press('e')
        for p in [a,b]:
            expect(p.locator('[data-next-modal] li').filter(has_text='60秒')).to_have_count(2,timeout=16000)
            assert p.evaluate("!!localStorage.getItem('asobiroom.sector.dev.v1.11.twin')")
        print('two results, joint award',flush=True)
        leader=a if room_button(a,'同じメンバーで再戦').count() else b
        print('leader',1 if leader==a else 2,flush=True)
        room_button(leader,'同じメンバーで再戦').click()
        start(leader)
        a.evaluate('fixture.trap()')
        for p in [a,b]:
            expect(p.locator('[data-next-modal] li').filter(has_text=re.compile('0秒|未達'))).to_have_count(2,timeout=16000)
        room_button(leader,'退出・終了').click()
        room_button(leader,'部屋を解散').click()
        for p in [a,b]:
            p.wait_for_function("!AsobiNext.roomActive()")
            p.context.close()
        errors=ea+eb
        assert not errors,errors
        print('co-op rematch death, disband, no external requests',flush=True)
    finally:
        server.terminate()
        server.wait(timeout=30)
if __name__=='__main__':
    out=Path(sys.argv[2]).resolve()
    out.mkdir(exist_ok=True,parents=True)
    files=build(sys.argv[1])
    with sync_playwright() as pw:
        browser=launch(pw)
        steps=os.getenv('SECTOR_MODE','smoke,route').split(',')
        if 'smoke' in steps:smoke(browser,files)
        if 'bench' in steps:benchmark(browser,files,sys.argv[1])
        files=instrument(files)
        if 'route' in steps:route(browser,files)
        if 'alternate' in steps:alternate(browser,files)
        if 'matrix' in steps:matrix(browser,files)
        if 'classic' in steps:classics(browser,files)
        if 'fallback' in steps:fallback(browser,files)
        if 'room' in steps:room(browser,files)
        browser.close()
