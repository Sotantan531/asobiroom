"""Series epilogue tests in isolated, local Chromium profiles only.

python3 -B ops/next/sector-common/test-zero.py SOURCE.json FEATURES.mjs SHOTS [XI.html] [III.json] [III.webp]
Authorized inputs stay outside the repository. Pass SECTOR_MODE=entry,route,matrix,chapters,xi.
"""
from pathlib import Path
import json,os,re,runpy,subprocess,sys
from playwright.sync_api import sync_playwright,expect
from offline import bundle,context,launch,ROOT,ORIGIN
codes=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {encode} from './ops/next/sector-common/passport.js';
import * as puzzle from './ops/next/sector-common/zero/case.js';
const seals=id=>id.startsWith('clear.');
const clues=['01.tape','02.receiver','03.reel','04.dark','11.pipe'];
const states=[],r=puzzle.begin(7635);
function save(){
  if(!puzzle.valid(r))throw Error('checkpoint invalid');
  states.push(JSON.stringify(r));
}
save();
while(!r.phase){
  const step=puzzle.aid(r.water);puzzle.select(r,step.i);puzzle.rotate(r,step.delta);
}
for(let i=0;i<3;i++){
  if(!i)save();
  puzzle.select(r,puzzle.tapes(r.seed,i).findIndex(x=>x.diff));
  puzzle.heard(r);puzzle.reply(r);
}
save();puzzle.depart(r,false,()=>true);save();r.phase=2;
r.digits=puzzle.pipes.map(x=>x[3]);puzzle.depart(r,true,()=>true);save();
console.log(JSON.stringify({
  four:encode(id=>seals(id)&&id!=='clear.11'),
  last:encode(id=>id==='clear.11'),
  five:encode(seals),full:encode(id=>seals(id)||clues.includes(id)),clues:encode(id=>clues.includes(id)),states
}));
"""],cwd=ROOT))
src,component=sys.argv[1:3]
out=Path(sys.argv[3]).resolve()
out.mkdir(exist_ok=True,parents=True)
steps=set(os.getenv('SECTOR_MODE','entry').split(','))
store='asobiroom.sector.dev.v1.'
key=store+'00.waterclock'
book='aside[data-sector-research]'
path={'01':'/dev/refresh/sector-01/','02':'/dev/refresh/sector-02/','03':'/dev/sector-03/',
      '04':'/dev/refresh/labs/sector-04/','11':'/sector-11/'}
archive={'01':'#sector-archive','02':'#duty-archive','03':'#read-case','04':'#incidents','11':'#xi-file'}

def load(browser,i,w,h,phone=False,ink=False):
    if i=='11':
        chapter=runpy.run_path(str(Path(__file__).resolve().parents[1]/'sector-11'/'test-browser.py'))
        files=chapter['build'](sys.argv[4])
        p,errors=chapter['context'](browser,files,w,h,phone)
    else:
        files,assets=bundle(src,component,'sector-'+i)
        if i=='03':
            files.update({'sector-03/'+name:body for name,body in json.loads(Path(sys.argv[5]).read_text()).items()})
        _,p,errors=context(browser,files,assets,w,h,phone)
        if i=='03':
            cover=Path(sys.argv[6] if len(sys.argv)>6 else Path(sys.argv[5]).with_name('sector03-play.webp')).resolve()
            p.context.route('**/sector-03/covers/play.webp',lambda r:r.fulfill(path=cover))
    p.set_default_timeout(40000)
    p.on('pageerror',lambda e:print('page issue',e.stack,flush=True))
    p.on('console',lambda msg:print('console',msg.text[:650],flush=True) if msg.type=='error' else None)
    if ink:p.add_init_script("""
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        if(type==='webgl2'&&this.parentElement?.classList.contains('finder'))return null;
        return get.call(this,type,...args);
      };
    """)
    p.goto(ORIGIN+path[i],wait_until='domcontentloaded')
    p.locator(archive[i]).wait_for()
    return p,errors
def press(p,s):
    el=p.locator(s)
    if p.evaluate('navigator.maxTouchPoints>0'):el.tap()
    else:el.click()
def shot(p,title):
    p.screenshot(path=out/f'sector-00-{title}.png',timeout=90000)
def advance(p,code):
    p.locator('.passport summary').click()
    p.get_by_label('受け取った資料コード').fill(code)
    p.get_by_role('button',name='追加する',exact=True).click()
    p.get_by_text('件追加しました。',exact=False).wait_for()
def open_file(p,i):
    press(p,archive[i])
    p.locator(book+' dialog').wait_for()
def visit(p,engine='three'):
    press(p,'[data-waterclock]')
    p.locator('.zero [data-chamber-engine]').wait_for()
    p.wait_for_function("""()=>{
      const f=document.querySelector('aside[data-sector-research]').shadowRoot.querySelector('.finder');
      return f.dataset.chamberEngine==='none'||f.querySelector('canvas')?.width!==300;
    }""")
    found=p.locator('.zero .finder').get_attribute('data-chamber-engine')
    if engine:assert found==engine,found
    return found
def cue(p,s):
    press(p,'[data-cue="'+s+'"]')
def state(p):
    return p.evaluate('key=>JSON.parse(localStorage.getItem(key))',key)
def store_proof(p,id):
    return p.evaluate('key=>JSON.parse(localStorage.getItem(key))',store+'00.'+id)
def route(browser,touch=False):
    w,h=(390,844) if touch else (1366,768)
    p,errors=load(browser,'01',w,h,touch,touch)
    t='tap' if touch else 'mouse'
    engine='ink' if touch else 'three'
    try:
        p.evaluate("localStorage.setItem('asobi:profile:v1','unchanged')")
        open_file(p,'01')
        advance(p,codes['five'])
        visit(p,engine)
        cue(p,'sound')
        expect(p.locator('[data-cue=sound]')).to_have_attribute('aria-pressed','true')
        first=state(p)
        if not touch:
            p.keyboard.press('ArrowRight')
            assert state(p)['slot']==1
            p.keyboard.press('ArrowLeft')
        def hint():
            cue(p,'hint')
            move=p.locator('.zero .ticker').inner_text()
            assert 'あと最短' in move,move
            cue(p,'plus' if '＋１' in move else 'minus')
        hint()
        if touch:cue(p,'undo')
        else:p.keyboard.press('z')
        assert state(p)['water']==first['water']
        for _ in range(8):
            if state(p)['phase']==1:break
            hint()
        assert state(p)['phase']==1
        assert store_proof(p,'relay')['unlocked']
        print(t,'balance',state(p)['turns'],flush=True)
        cue(p,'listen')
        cue(p,'help')
        press(p,'.handbook button')
        expect(p.locator('[data-cue=answer]')).to_be_disabled()
        shot(p,t+'-echo')
        before=state(p)
        p.reload(wait_until='domcontentloaded')
        open_file(p,'01')
        visit(p,engine)
        assert state(p)==before
        expect(p.locator('[data-cue=sound]')).to_have_attribute('aria-pressed','false')
        wrong=0
        for turn in range(3):
            found=None
            for i in range(5):
                press(p,'[data-slot="'+str(i)+'"]')
                cue(p,'listen')
                expect(p.locator('[data-cue=answer]')).to_be_enabled(timeout=15000)
                record,current=[p.locator('.track.'+n).get_attribute('aria-label') for n in ('record','current')]
                if record!=current:found=i
                elif not wrong:
                    cue(p,'answer')
                    wrong+=1
                    assert state(p)['wrong']==1
                if found is not None and wrong:break
            assert found is not None
            press(p,'[data-slot="'+str(found)+'"]')
            shot(p,t+'-match-'+str(turn))
            cue(p,'answer')
            assert state(p)['round']==turn+1
            print(t,'echo',turn+1,flush=True)
        expect(p.locator('[data-cue=search]')).to_be_disabled()
        cue(p,'page')
        expect(p.locator('.handbook h3')).to_contain_text('未回収')
        press(p,'.handbook button')
        cue(p,'depart')
        assert store_proof(p,'ending')['unlocked']
        shot(p,t+'-return')
        cue(p,'exit')
        advance(p,codes['clues'])
        visit(p,engine)
        assert state(p)['phase']==3
        cue(p,'again')
        cue(p,'search')
        assert state(p)['wrong']==2 and not store_proof(p,'voice')
        for i,n in enumerate([7,4,2,3,6]):
            press(p,'[data-slot="'+str(i)+'"]')
            cue(p,'page')
            expect(p.locator('.handbook h3')).not_to_contain_text('未回収')
            press(p,'.handbook button')
            for _ in range(min(n,10-n)):
                cue(p,'minus' if n>=5 else 'plus')
        shot(p,t+'-digits')
        assert state(p)['digits']==[7,4,2,3,6]
        cue(p,'search')
        final=store_proof(p,'voice')
        assert state(p)['phase']==4 and final['unlocked']
        shot(p,t+'-reunion')
        cue(p,'again');cue(p,'search')
        assert store_proof(p,'voice')==final
        cue(p,'new')
        assert state(p)['phase']==0 and state(p)['deep']
        assert p.evaluate("localStorage.getItem('asobi:profile:v1')")=='unchanged'
        cue(p,'exit')
        expect(p.locator('[data-waterclock]')).to_be_visible()
        assert not errors,errors
        print(t,'PASS balance, interruption, re-entry, all beats, wrong answers, missing clues, both endings, idempotence, deep reset',flush=True)
    except Exception:
        shot(p,t+'-fail')
        print(t,state(p),errors,flush=True)
        raise
    finally:p.context.close()
def chapters(browser,ids):
    for i in ids:
        p,errors=load(browser,i,1024,768)
        try:
            open_file(p,i);advance(p,codes['full']);visit(p)
            cue(p,'next')
            assert state(p)['slot']==1
            cue(p,'exit')
            expect(p.locator('[data-waterclock]')).to_be_visible()
            assert not errors,errors
            print(i,'PASS casebook, merge, enter, save, return',flush=True)
        except Exception:
            shot(p,i+'-fail');print(i,errors,flush=True);raise
        finally:p.context.close()
def matrix(browser):
    sizes=[(320,568),(375,667),(390,844),(393,852),(430,932),(768,1024)]
    sizes+=[(h,w) for w,h in sizes]
    sizes+=[(1366,768),(1440,900),(1920,1080)]
    p,errors=load(browser,'01',390,844,True,True)
    try:
        open_file(p,'01');advance(p,codes['full'])
        bad=[]
        for f,value in enumerate(codes['states']):
            p.evaluate('([key,run])=>localStorage.setItem(key,run)',[key,value])
            visit(p,'ink')
            for w,h in sizes:
                p.set_viewport_size(dict(width=w,height=h))
                result=p.locator('.zero').evaluate("""root=>{
                  const panel=root.querySelector('.casepanel'),dialog=root.parentNode;
                  const buttons=Array.from(root.querySelectorAll('button')).filter(el=>el.getClientRects().length);
                  const bad=[];
                  for(const [i,a] of buttons.entries()){
                    const b=a.getBoundingClientRect();
                    if(b.left<-.5||b.right>innerWidth+.5||a.scrollWidth>a.clientWidth+3||a.scrollHeight>a.clientHeight+3||
                       (b.bottom>innerHeight+1.5&&panel.scrollHeight<=panel.clientHeight&&dialog.scrollHeight<=dialog.clientHeight))
                       bad.push([a.textContent,b.left,b.right,b.bottom,a.scrollHeight,a.clientHeight]);
                    for(const c of buttons.slice(i+1)){
                      const z=c.getBoundingClientRect();
                      if(Math.min(b.right,z.right)-Math.max(b.left,z.left)>1&&Math.min(z.bottom,b.bottom)-Math.max(z.top,b.top)>1)
                        bad.push([a.textContent,c.textContent]);
                    }
                  }
                  for(const x of [document.documentElement,dialog,root,panel]){
                    if(x.scrollWidth>x.clientWidth+2)bad.push([x.className,x.scrollWidth,x.clientWidth]);
                  }
                  return {bad,scroll:[dialog.scrollHeight-dialog.clientHeight,panel.scrollHeight-panel.clientHeight]};
                }""")
                if result['bad']:bad.append((w,h,f,result))
                if (w,h) in [(320,568),(568,320),(375,667),(768,1024),(1920,1080)]:
                    shot(p,'matrix-'+str(w)+'-'+str(f))
            cue(p,'exit')
            print('matrix',f,'issues',len(bad),flush=True)
        assert not bad,bad[:9]
        assert not errors,errors
        print('PASS',len(sizes),'viewport sizes x five stages',flush=True)
    finally:p.context.close()
def motion(browser):
    p,errors=load(browser,'01',1366,768)
    p.emulate_media(reduced_motion='no-preference')
    try:
        open_file(p,'01');advance(p,codes['full'])
        p.evaluate('([key,run])=>localStorage.setItem(key,run)',[key,codes['states'][2]])
        visit(p)
        shot(p,'opening-dial')
        p.mouse.move(519,605)
        p.mouse.down()
        p.mouse.move(448,664,steps=5)
        p.mouse.up()
        assert state(p)['digits'][0]>0,state(p)
        p.mouse.move(615,308);p.mouse.down();p.mouse.move(344,234,steps=5);p.mouse.up()
        assert state(p)['slot']==1
        cue(p,'depart')
        cue(p,'skip')
        shot(p,'tunnel-skip')
        cue(p,'again');cue(p,'depart')
        p.wait_for_timeout(1910)
        shot(p,'tunnel-motion')
        expect(p.locator('[data-cue=skip]')).to_be_hidden(timeout=10000)
        shot(p,'tunnel-complete')
        cue(p,'again')
        p.locator('.finder canvas').evaluate("""el=>el.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()""")
        expect(p.locator('.finder')).to_have_attribute('data-chamber-engine','ink')
        cue(p,'plus')
        assert state(p)['digits'][1]==1
        shot(p,'lost-context')
        cue(p,'exit')
        assert not errors,errors
        print('PASS direct valve drag, swipe, skip, animated portal, lost WebGL context and recovery',flush=True)
    except Exception:
        shot(p,'motion-fail');print('motion',errors,flush=True);raise
    finally:p.context.close()
def entry(browser):
    for w,h,touch in [(1366,768,False),(390,844,True)]:
        p,errors=load(browser,'01',w,h,touch)
        try:
            open_file(p,'01')
            advance(p,codes['four'])
            expect(p.locator('[data-waterclock]')).to_have_count(0)
            advance(p,codes['last'])
            if touch:shot(p,'five-seals')
            visit(p)
            shot(p,f'{w}-atrium')
            press(p,'[data-cue=next]')
            expect(p.locator('[data-slot="1"]')).to_have_attribute('aria-pressed','true')
            shot(p,f'{w}-phone')
            press(p,'[data-cue=help]')
            press(p,'.handbook button')
            press(p,'[data-cue=exit]')
            p.locator('[data-waterclock]').wait_for()
            assert not errors,errors
            print(w,'locked, restored, open, rotate, help, return',flush=True)
        except Exception:
            shot(p,'fail')
            print('errors',errors,flush=True)
            raise
        finally:p.context.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=launch(pw)
        try:
            if 'entry' in steps:entry(browser)
            if 'route' in steps:route(browser)
            if 'tap' in steps:route(browser,True)
            if 'chapters' in steps:chapters(browser,['01','02','03','04'])
            if 'xi' in steps:chapters(browser,['11'])
            if 'matrix' in steps:matrix(browser)
            if 'motion' in steps:motion(browser)
        finally:browser.close()
