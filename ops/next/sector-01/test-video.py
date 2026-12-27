"""Inspect real renderer settings before/after buffer budget changes.

Arguments as test-browser.py. Uses synthetic frame times in the local fixture.
"""
from pathlib import Path
import runpy
from playwright.sync_api import sync_playwright

suite=runpy.run_path(str(Path(__file__).with_name('test-browser.py')))
files,assets,shots=[suite[k] for k in ('files','assets','shots')]
from offline import ORIGIN,launch,context
key='next/sector-01/plant.js'
anchor='window.__gpu=renderer.info.render;'
assert files[key].count(anchor)==1
files[key]=files[key].replace(anchor,anchor+"""
 window.videoSample=()=>{
   const rgb=new Uint8Array(256);
   context.readPixels(Math.floor(canvas.width*.5),Math.floor(canvas.height*.35),8,8,context.RGBA,context.UNSIGNED_BYTE,rgb);
   return {mode:settings.quality,width:canvas.width,height:canvas.height,shadow:renderer.shadowMap.enabled?spot.shadow.mapSize.x:0,
     energy:rgb.reduce((v,x,i)=>i%4===3?v:v+x,0),reflection:!!pool,msaa:context.getContextAttributes().antialias};
 };
""")

with sync_playwright() as pw:
    browser=launch(pw)
    ctx,p,errors=context(browser,files,assets,375,667,True)
    try:
        p.goto(ORIGIN+'/dev/refresh/sector-01/')
        p.tap('#to-plant')
        for mode,shadow in [('auto',512),('eco',0),('standard',512),('high',1024),('ultra',1536)]:
            p.locator('#pump-room details').evaluate('d=>d.open=true')
            p.select_option('[name=quality]',mode)
            p.evaluate('window.videoSample=null')
            p.tap('[data-start]')
            p.wait_for_function("!!window.videoSample&&!document.querySelector('.overlay')")
            sample=p.evaluate('()=>{__drawAt(16);return videoSample();}')
            print(sample,flush=True)
            assert sample['mode']==mode and sample['shadow']==shadow and sample['energy']>90
            assert sample['reflection']==(mode!='eco')
            if mode=='auto':
                low=p.evaluate('()=>{for(let j=1;j<=4;j++)__drawAt(16+270*j);return videoSample()}')
                assert low['width']<sample['width'] and low['energy']>90,low
                print('busier frame',low,flush=True)
            p.screenshot(path=shots/f'sector-01-preset-{mode}.png')
            p.tap('[data-cmd=map]')
            p.tap('[data-options]')
        assert not errors,errors
    finally:
        ctx.close()
        browser.close()
