"""Render live thumbnail WebPs, and optional HUD reference shots from actual gameplay.
Run inside the game folder. Requires a local Vite server and Python Playwright."""
from pathlib import Path
import argparse,base64,os
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser()
p.add_argument('ids',nargs='+',type=int)
p.add_argument('--port',type=int,default=5129)
p.add_argument('--out',default='test-results/mini')
p.add_argument('--quality',type=int,default=3)
p.add_argument('--width',type=int,default=1024)
p.add_argument('--height',type=int,default=576)
p.add_argument('--thumbs',action='store_true')
p.add_argument('--seed',type=int,default=4)
opt=p.parse_args()
times={9:4.55,18:3.2,36:3.17,40:2.46,41:2.5,42:2.9,43:2.48,44:3.25,45:3.61,46:17.28,47:5.81,49:4.87,50:28.0,65:2.72,66:8.2,67:25.00,68:3.71,69:6.24,70:2.80,51:3.93,52:2.9,53:4.3,54:2.12,55:5.53,56:3.88,57:1.53,58:2.2,59:1.75,60:1.27,61:0.53,62:0.7,63:8.6,64:3.87}
times.update({30:7.85,32:8.36,50:28.5,65:3.73,66:8.43,67:0.85,68:3.71,69:.55,70:6.35})
dest=Path(opt.out)
if opt.thumbs:dest=Path('public/captures')
dest.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),headless=True,
  args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 page=b.new_page(viewport={'width':opt.width,'height':opt.height},device_scale_factor=1)
 errors=[]
 page.on('console',lambda m:errors.append(m.text[:400]) if m.type=='error' else None)
 page.on('pageerror',lambda ex:errors.append(str(ex)[:480]))
 page.on('response',lambda r:errors.append(str(r.status)+' '+r.url[:90]) if r.status>=400 else None)
 page.set_default_timeout(250000)
 page.goto(f'http://127.0.0.1:{opt.port}/tools/stages.html?quality={opt.quality}')
 page.wait_for_function('!!window.show')
 for i in opt.ids:
    got=page.evaluate('(args)=>show(...args)',[i,times.get(i,4.2),0,opt.seed,not opt.thumbs])
    if opt.thumbs:
       data=base64.b64decode(got.split(',')[1])
       assert data[8:12]==b'WEBP' and len(data)>3000
       (dest/f'{i}.webp').write_bytes(data)
       print(i,len(data),flush=True)
    else:
       print(i,got,flush=True)
       page.screenshot(path=dest/f'{i}.jpg',quality=96)
    assert not errors,errors
 b.close()
