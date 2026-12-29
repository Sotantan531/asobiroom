"""Startup and context recovery of the real client. Inject faults only on loopback."""
from pathlib import Path
import json
import os
import sys

from local import chrome, website

INIT = """
localStorage.setItem('asobiroom.sector11.settings.v1', JSON.stringify({quality:'__QUALITY__',sound:false}));
localStorage.setItem('asobiroom.sector11.archive.v1', JSON.stringify({seen:true}));
const mode = location.hash.slice(1);
const totals = window.totals = {started:0,running:0,maps:0,deleted:0,pending:0,stops:0,hide:0,uncaught:[],writes:0};
const wait = ms=>new Promise(resolve=>setTimeout(resolve,ms));
window.addEventListener('unhandledrejection',e=>totals.uncaught.push(String(e.reason)));
const net=window.fetch;
window.fetch=async function(url,options){
  if(!/\\.(webp|glb)$/.test(String(url)))return net(url,options);
  totals.started++;
  ++totals.running;
  const signal=options?.signal;
  if(signal)signal.addEventListener('abort',()=>totals.stops++,{once:true});
  try {
    if(mode==='net' && String(url).endsWith('/choir.glb')){
      await wait(75);
      return new Response('',{status:503});
    }
    if(mode==='damaged'&&String(url).endsWith('/abbey.glb')){
      await wait(180);
      return new Response(new Uint8Array(60));
    }
    return await net(url,options);
  } finally { totals.running--; }
};
const decode=window.createImageBitmap;
window.createImageBitmap=async function(...args){
  const i=++totals.pending;
  try {
    const img=await decode.apply(window,args);
    if(mode==='image'&&i===2){
      img.close();
      throw new Error('Test decode failure');
    }
    totals.maps++;
    const close=img.close.bind(img);
    img.close=()=>{totals.deleted++;close();};
    if(mode==='leave'&&!totals.hide){
      totals.hide++;
      window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}));
    }
    return img;
  }finally{totals.pending--;}
};
window.addEventListener('DOMContentLoaded',()=>{
  new MutationObserver(()=>{totals.writes++}).observe(document.querySelector('.gauge'),{attributes:true});
});
"""

READ = """
;window.inspectRun=()=>({tick:sim?.state.tick,phase,lost,
  gaze:sim?.state.hunters.map(h=>[h.x,h.y,h.z,h.yaw,h.pose]),
  geometry:view?.renderer.info.memory.geometries,triangles:view?.renderer.info.render.triangles,
  materials:view?.renderer.info.memory.textures});
"""


def run(out, modes):
    out.mkdir(parents=True, exist_ok=True)
    with website({'game.js': lambda text: text+READ}) as url, chrome() as browser:
        for mode in modes:
            page = browser.new_page(viewport={'width': 560, 'height': 315}, has_touch=True)
            page.set_default_timeout(160000)
            page.add_init_script(INIT.replace('__QUALITY__',os.environ.get('QUALITY','medium')))
            errors, logs = [], []
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.on('console',lambda m:errors.append(m.text[:192]) if m.type=='warning' and
                    ('INVALID_' in m.text or 'Resource cleanup failed' in m.text) else None)
            page.on('console',lambda m: logs.append(m.text[:170]) if m.type=='error' else None)
            page.goto(url+'#'+mode,wait_until='domcontentloaded')
            if mode in ('net','damaged','image'):
                page.wait_for_selector('#lost[open]')
                assert page.locator('#reloadGame').is_enabled()
                assert page.get_attribute('body','data-phase')=='failed'
                expected=dict(net='503',damaged='Invalid workshop GLB',image='Test decode failure')[mode]
                assert any(expected in x for x in logs),logs
            elif mode=='leave':
                page.wait_for_function('totals.hide > 0')
                assert not page.locator('#lost').is_visible()
            elif mode=='restore':
                page.wait_for_selector('#menu:visible')
                before=page.evaluate("""async()=>{
                  document.querySelector('#start').click();
                  document.querySelector('#skip').click();
                  const gl=document.getElementById('world').getContext('webgl2');
                  window.ext=gl.getExtension('WEBGL_lose_context');
                  if(!ext)throw Error('No context loss extension');
                  window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));
                  await new Promise(resolve=>setTimeout(resolve,85));
                  window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}));
                  const record=inspectRun();
                  ext.loseContext();
                  return record;
                }""")
                print('loss requested',before,flush=True)
                assert before['phase']=='play' and before['tick']>0,before
                page.wait_for_selector('#restoring[open]')
                paused=page.evaluate('inspectRun()')
                assert paused['phase']=='paused' and paused['lost'],paused
                page.keyboard.press('Escape')
                assert page.locator('#restoring').is_visible()
                page.wait_for_function("""()=>{
                  const t=document.getElementById('renderStatus');
                  const r=t.getBoundingClientRect();
                  return getComputedStyle(t.closest('dialog')).opacity==='1' &&
                    document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===t;
                }""")
                page.screenshot(path=out/'restoring.png')
                page.context.set_offline(True)
                page.evaluate('ext.restoreContext()')
                page.wait_for_function("!inspectRun().lost && inspectRun().geometry>0")
                assert page.locator('#pauseMenu').is_visible()
                after=page.evaluate('inspectRun()')
                assert after['tick']==paused['tick'] and after['gaze']==paused['gaze'],(before,paused,after)
                page.evaluate("""async()=>{
                  document.querySelector('#resume').click();
                  window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyA'}));
                  await new Promise(resolve=>setTimeout(resolve,93));
                  window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyA'}));
                }""")
                page.wait_for_function("t=>inspectRun().tick>t && inspectRun().triangles>1000",arg=paused['tick'])
                live=page.evaluate('inspectRun()')
                print('context',before,paused,after,live,flush=True)
                assert live['materials']>0 and live['phase']=='play'
                page.screenshot(path=out/'recovered.png')
                print('after screenshot',page.evaluate('inspectRun()'),flush=True)
                assert not logs,logs
                page.evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}))")
            else:
                raise ValueError(mode)
            page.wait_for_function('!totals.running && !totals.pending && totals.stops>0')
            settled=page.evaluate('totals.writes')
            page.wait_for_timeout(300)
            report=page.evaluate('totals')
            assert not errors and not report['uncaught'],(errors, report)
            assert report['started']==report['stops'],report
            assert report['deleted']==report['maps'],report
            assert settled==report['writes'],report
            print('PASS',mode,report,flush=True)
            (out/(mode+'.json')).write_text(json.dumps(report))
            page.close()


if __name__=='__main__':
    run(Path(sys.argv[1]),sys.argv[2:] or ['net','damaged','image','leave','restore'])
