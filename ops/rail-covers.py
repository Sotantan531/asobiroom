"""Capture the real game in cover compositions. Requires the local server on port 3022."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from base64 import b64encode
from PIL import Image
from io import BytesIO
import sys
url='http://127.0.0.1:3022/treasure-rail/?test=1'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium', args=['--enable-unsafe-swiftshader'])
    for key,w,h in [('landscape',1280,720),('portrait',600,800)]:
        pg=b.new_page(viewport=dict(width=w,height=h),device_scale_factor=1)
        pg.goto(url)
        pg.wait_for_function('!!window.rail')
        if pg.locator('#wake').is_visible(): pg.locator('#wake').click()
        pg.add_style_tag(content="""
            header,#menu{display:none!important}
            #home{padding:3vh 0 0;justify-content:flex-start}
            h1{width:83%;flex:0 0 auto;max-height:unset}
            h1 img{display:block;height:auto}
            @media(orientation:portrait){h1{width:94%}}
        """)
        pg.evaluate("document.querySelector('h1 img').decode()")
        pg.evaluate("rail.step(1800)")
        im=Image.open(BytesIO(pg.screenshot())).convert('RGB')
        pg.close()
        buf=BytesIO()
        im.save(buf,format='WEBP',quality=89)
        Path(f'treasure-rail/{key}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}"><image width="100%" height="100%" href="data:image/webp;base64,{b64encode(buf.getvalue()).decode()}"/></svg>')
        if key=='landscape':im.resize((640,360),Image.Resampling.LANCZOS).save('treasure-rail/tile.webp',quality=85)
        if len(sys.argv)>1:im.save(Path(sys.argv[1])/(key+'.png'))
    b.close()
