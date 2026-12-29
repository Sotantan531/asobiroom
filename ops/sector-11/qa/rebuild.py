"""Exercise both renderers and force a context loss within one paused run."""
import argparse
from pathlib import Path
from local import chrome
from session import test_page, report


def run(out, port):
    out.mkdir(exist_ok=True, parents=True)
    with chrome() as browser:
        page, errors, url = test_page(browser, port, 844, 390, True, 2)
        page.add_init_script("""localStorage.setItem('asobiroom.sector11.archive.v1','{"seen":true}')""")
        page.on("console",lambda m:print(m.text,flush=True) if m.text.startswith("phase:") else None)
        page.add_init_script("""new MutationObserver(r=>{
          if(r.some(k=>k.attributeName==='data-phase'))console.debug('phase:'+document.body.dataset.phase);
        }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-phase']})""")
        page.goto(url)
        page.wait_for_selector('#start:enabled')
        def inspect(label, expect):
            state = page.get_attribute('body', 'data-phase')
            assert state == expect, (state, expect, errors)
            data = report(page)
            print(label, state, data['buffer'], data['measuredHeap'], flush=True)
            assert not errors, errors
        def tap(selector):
            print('tap', selector, flush=True)
            target = page.locator(selector)
            target.wait_for(state="visible", timeout=18000)
            target.scroll_into_view_if_needed()
            target.tap(force=True)
        def quality(q, phase, expect):
            if not page.is_visible('#picturePrefs'):
                tap('#options button[data-pane="picturePrefs"]')
            page.select_option('#options select[name=quality]', q)
            print('selected', q, flush=True)
            page.wait_for_function('()=>!document.querySelector("#restoring").open')
            page.wait_for_function("""([lo,hi])=>{
                const w=document.getElementById('world').width;
                return w>=lo&&w<=hi;
            }""",arg=expect, timeout=20000)
            inspect(q, phase)
            size = report(page)['buffer']
            assert expect[0] <= size[0] <= expect[1], (q, size)
            assert page.is_visible('#options')
        def status():
            return [page.text_content('#'+i) for i in ['roomName','elapsed','inventory','mission']]
        inspect('load', 'menu')
        page.wait_for_timeout(620)
        tap('#settings')
        page.wait_for_timeout(850)
        page.screenshot(path=out/'settings.png', scale='css')
        quality('low', 'menu', [730, 780])
        quality('high', 'menu', [1400, 1530])
        tap('#options [data-close]')
        tap('#start')
        tap('#skip')
        page.wait_for_function("['play','paused'].includes(document.body.dataset.phase)", timeout=24000)
        # llvmpipe can exceed the suspension threshold after a full-quality
        # shader warm-up. A safety pause is also a valid paused state.
        if page.get_attribute('body', 'data-phase') == 'play':
            page.keyboard.press('Escape')
        page.wait_for_selector('#resume', timeout=24000)
        run = status()
        tap('#pauseSettings')
        page.wait_for_selector('#options[open]', timeout=12000)
        quality('medium', 'paused', [1090, 1140])
        quality('auto', 'paused', [450, 855])
        tap('#options [data-close]')
        assert status() == run
        page.evaluate("""()=>{
          const gl=document.querySelector('#world').getContext('webgl2');
          window.loss=gl.getExtension('WEBGL_lose_context');
          loss.loseContext();
        }""")
        page.wait_for_selector('#restoring')
        page.wait_for_timeout(500)
        page.evaluate('loss.restoreContext()')
        page.wait_for_selector('#restoring', state='hidden')
        inspect('restored', 'paused')
        assert status() == run and page.is_visible('#resume')
        tap('#resume')
        page.wait_for_selector('body[data-phase=play]', timeout=15000)
        page.screenshot(path=out/'resume.png', scale='css')
        inspect('ready', 'play')
        page.close()


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('out', type=Path)
    p.add_argument('--port', type=int, required=True)
    args = p.parse_args()
    run(args.out, args.port)
