"""Render the actual, navigable title scene to the DEV catalog's formats.
No external art, image resizing or production assets are written here.
Usage: start Vite (port 5129); python tools/covers.py
"""
from smoke import setup,args
from pathlib import Path
from playwright.async_api import async_playwright
import asyncio,base64,os
thumbs=Path('public/thumbs')
home=Path('public/assets/home')
thumbs.mkdir(exist_ok=True,parents=True)
(home/'play').mkdir(parents=True,exist_ok=True)
title='ASOBI ISLAND 冒険島すごろく'
async def run():
 async with async_playwright() as pw:
    b=await pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=args)
    errors=[]
    p=await setup(b,errors)
    cdp=await p.context.new_cdp_session(p)
    await p.add_style_tag(content="""
      html[data-asobi-room]{--asobi-bar:0px!important}
      asobi-controls, .startOptions, .homeBar, .profileName{display:none!important}
      .islandLogo{width:52vw;top:15.6%}
      @media(max-aspect-ratio:1/1){.islandLogo{width:95vw;top:10%}}
      *,:after,:before{transition:none!important;animation:none!important}
    """)
    async def snap(w,h,logo=True):
       await p.set_viewport_size({'width':w,'height':h})
       await p.evaluate('''async show=>{
         document.querySelector('.islandLogo').hidden=!show;
         await document.fonts.ready;
         island.time=1.21;island.render(0);
         await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
       }''',logo)
       got=await cdp.send('Page.captureScreenshot',{'format':'webp','quality':90,'fromSurface':True})
       data=base64.b64decode(got['data'])
       assert data[8:12]==b'WEBP' and len(data)>3000
       print(w,h,len(data),flush=True)
       return data
    def svg(w,h,data):
       blob=base64.b64encode(data).decode('ascii')
       return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img"><title>{title}</title><image width="{w}" height="{h}" href="data:image/webp;base64,{blob}"/></svg>\n'
    (thumbs/'asobi-island-tile.webp').write_bytes(await snap(640,360))
    (thumbs/'asobi-island-portrait.svg').write_text(svg(600,800,await snap(600,800)))
    wide=await snap(1280,720)
    (thumbs/'asobi-island-landscape.svg').write_text(svg(1280,720,wide))
    (home/'asobi-island.webp').write_bytes(wide)
    Path('public/cover.svg').write_text(svg(1280,720,wide))
    (home/'play/asobi-island.webp').write_bytes(await snap(1344,756,False))
    await b.close()
    assert not errors,errors
if __name__=='__main__':asyncio.run(run())
