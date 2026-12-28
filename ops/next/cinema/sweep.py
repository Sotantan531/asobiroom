"""Checks on the actual 47-card UI, using the generated gateway and assets.
No remote request, autoplay bypass, synthetic video or fake code path.
"""
from pathlib import Path
from time import perf_counter
from playwright.sync_api import expect
import json
from qa import matrix

def collection(t):
    p=t.visit(1440,3600,quiet=True)
    p.wait_for_function("""()=>[...document.querySelectorAll('#apGames .ap-cover img')].length===47&&
      [...document.querySelectorAll('#apGames .ap-cover img')].every(i=>i.complete&&i.naturalWidth>0)""")
    node=p.locator('#apGames')
    assert not t.media
    # naturalWidth becomes nonzero before the asynchronous WebP decode has
    # necessarily reached the compositor. Persist a fully painted overview.
    node.evaluate("""async e=>{
      await Promise.all([...e.querySelectorAll('.ap-cover img')].map(i=>i.decode()));
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    }""")
    node.screenshot(path=t.output/'all-covers.png')
    widths=node.locator('.ap-card .ap-shot-title').evaluate_all("""titles=>titles.map(s=>{
      const style=getComputedStyle(s);
      return [s.closest('article').dataset.gameId,s.textContent,Math.round(s.clientWidth),
        Number.parseFloat(style.fontSize),Math.round(s.clientHeight),s.scrollWidth>s.clientWidth+1];
    })""")
    assert len(widths)==47 and not any(row[-1] for row in widths),widths
    assert not t.media
    (t.output/'covers.json').write_text(json.dumps(widths,ensure_ascii=False))
    p.context.close()
    print('PASS all 47 game titles, covers and zero media requests')

def visible(t):
    p=t.visit(390,844,quiet=True)
    for w,h in matrix:
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(70)
        info=p.locator('#apGames .ap-card').evaluate_all("""a=>a.flatMap(c=>{
          const b=c.querySelector('.ap-preview');
          const f=c.querySelector('[data-lib-fav]');
          const l=c.querySelector('.ap-updated');
          const q=c.querySelector('.ap-shot-title');
          const p=b?.getBoundingClientRect(),r=f?.getBoundingClientRect(),t=l?.getBoundingClientRect();
          const g=c.querySelector('.ap-image').getBoundingClientRect();
          const hit=(u,v)=>Math.min(u.right,v.right)>Math.max(u.left,v.left)+2&&
            Math.min(u.bottom,v.bottom)>Math.max(u.top,v.top)+2;
          return !p||!r||hit(p,r)||(t&&hit(p,t))||p.width<35||p.height<35||
            p.top<g.top-3||p.left<g.left-3||p.right>g.right+3||q.scrollWidth>q.clientWidth+1?
            [[c.dataset.gameId,p?.toJSON(),r?.toJSON(),t?.toJSON(),g.toJSON()]]:[];
        })""")
        assert not info,(w,h,info[:3])
        expect(p.locator('#apGames .ap-preview')).to_have_count(47)
        assert not t.media
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        if w in (320,390,1366):t.snap(p,'idle-'+str(w))
    p.context.close()
    print('PASS viewport changes, favorite/preview hit boxes, all titles and zero video requests')

def play_all(t,card,playing,stopped):
    index=json.loads((t.pack/'data.json').read_text())
    p=t.visit(390,844)
    p.set_default_timeout(20000)
    ids=p.locator('#apGames .ap-card').evaluate_all('a=>a.map(e=>e.dataset.gameId)')
    assert len(ids)==47 and sorted(ids)==sorted(set(index)-{'grand-prix'})
    session=p.context.new_cdp_session(p)
    def counts():
        session.send('HeapProfiler.collectGarbage')
        return {**session.send('Memory.getDOMCounters'),'heap':session.send('Runtime.getHeapUsage')['usedSize']}
    before=counts()
    times=[]
    checks=[]
    for i,key in enumerate(ids+ids[:5]):
        a=card(p,key)
        begin=perf_counter()
        a.locator('button.ap-preview').tap()
        info=playing(p,a)
        delay=(perf_counter()-begin)*1000
        url,mute,width,height,duration,loop=info[:6]
        codec=url.rsplit('.',1)[1]
        assert [width,height]==[index[key]['width'],index[key]['height']],key
        assert abs(duration-index[key]['ms']/1000)<.06 and loop and mute,key
        assert '/'+key+'.'+index[key][codec][1][:24]+'.'+codec in url,key
        v=a.locator('video').element_handle()
        if i<47 and key in ['trick-shot','kyudo','asobi-island','sector-11','medal-pusher']:
            p.wait_for_function('v=>v.currentTime>=0.7',arg=v)
            t.snap(p,'play-'+key)
        a.locator('button.ap-preview').tap()
        stopped(p,v)
        v.dispose()
        assert p.url==t.origin+'/dev/home-library/' and not p.locator('dialog[open]').count()
        times.append({'id':key,'codec':codec,'ms':round(delay,1)})
        if (i+1)%8==0 or i==len(ids)+4:
            sample=counts()
            print('PASS decode + release',i+1,'frames',sample)
            checks.append(sample)
    assert not p.locator('video').count()
    assert len(set(t.media))==47
    assert checks[-1]['documents']<=before['documents']+1
    (t.output/'decoder.json').write_text(json.dumps({'before':before,'after':checks,'delays':times,
        'requests':len(t.media)},indent=2))
    session.detach()
    p.context.close()
    print('PASS 47 unique paths and five returning visits')
