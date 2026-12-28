"""Touch museum, lifecycle, context and disposal. Fresh localhost browser only."""
import json
from portal_fixture import sample, cases, activate, state, wait, start, click, quick, fire, step, shot


def collect(p,cdp):
    # Playwright stores inspected search fields under DevTools console
    # handles. Preserve actual browser errors in the page fixture.
    cdp.send('Runtime.discardConsoleEntries')
    cdp.send('HeapProfiler.collectGarbage')
    return dict(**cdp.send('Memory.getDOMCounters'),
        heap=cdp.send('Runtime.getHeapUsage')['usedSize'],
        stats=state(p)['stats'],canvases=p.locator('canvas:not(.effects)').count())


def drag(p,cdp):
    host=p.locator('.turntable')
    host.scroll_into_view_if_needed()
    box=host.bounding_box()
    x=box['x']+box['width']*.22
    y=box['y']+box['height']*.45
    for i in range(9):
        cdp.send('Input.dispatchTouchEvent',dict(type='touchStart' if i==0 else 'touchMove',
            touchPoints=[dict(x=x+i*17,y=y+i*6,id=1)]))
    cdp.send('Input.dispatchTouchEvent',dict(type='touchCancel',touchPoints=[]))
    assert p.evaluate("document.activeElement.matches('.turntable')")


def stress(browser,root,out):
    with sample(browser,root,out,w=390,h=844,calm=True) as (p,_):
        cdp=p.context.new_cdp_session(p)
        cdp.send('Runtime.enable')
        metrics=[]
        for i in range(8):
            activate(p,'gallery')
            quick(p,'.model-items button:nth-child(2)')
            if i==0:
                before=p.locator('.turntable').screenshot()
                drag(p,cdp)
                p.wait_for_timeout(700)
                after=p.locator('.turntable').screenshot()
                assert before!=after
                p.keyboard.press('ArrowLeft')
                shot(p,out,'drag')
            quick(p,'#atlas-back')
            click(p,'#to-study')
            # A boolean condition avoids Playwright retaining the matching
            # field itself in the inspector while waiting for the module.
            p.wait_for_function("!!document.querySelector('.word-form input')")
            p.locator('.word-form input').tap()
            p.keyboard.insert_text('サクラ 春')
            click(p,'[data-id="kt-桜"]>button')
            wait(p,'intro')
            start(p)
            fire(p)
            step(p,1500,'result')
            click(p,'#result .back')
            assert p.locator('#menu').is_visible()
            p.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))")
            row=collect(p,cdp)
            print('Cycle',i+1,row,flush=True)
            metrics.append(row)
            assert row['canvases']==1
        (out/'memory.json').write_text(json.dumps(metrics,indent=2))
        first,last=metrics[1],metrics[-1]
        assert first['documents']==last['documents']
        for prop in ['geometries','textures','programs']:
            assert first['stats'][prop]==last['stats'][prop],prop
        assert last['jsEventListeners']<=first['jsEventListeners']+4
        assert last['nodes']<=first['nodes']+20
        assert last['heap']<=first['heap']+1_000_000


if __name__=='__main__':
    cases(dict(stress=stress))
