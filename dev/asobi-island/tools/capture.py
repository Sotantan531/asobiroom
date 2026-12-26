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
p.add_argument('--seed',type=int,help='Override the recommended replay seed for all stages')
opt=p.parse_args()
times={
    1:10.44, 2:3.4, 3:4.3, 4:1.29, 5:6, 6:0.73, 7:2.9,
    8:8.15, 9:4.05, 10:1.67, 11:14.8, 12:4.3, 13:1.9, 14:1.9,
    15:10.2, 16:2.35, 17:4.68, 18:3.2, 19:1.55, 20:9.52, 21:2.64,
    22:8.8, 23:0.48, 24:3.8, 25:11, 26:2.9, 27:1.28, 28:2,
    29:2, 30:5.17, 31:4, 32:2, 33:1.9, 34:3.54, 35:3.63,
    36:0.55, 37:2.58, 38:3.53, 39:8.93, 40:2.25, 41:2.5, 42:2.65,
    43:2.82, 44:13.52, 45:17.4, 46:17.98, 47:0.82, 48:3.88, 49:13.28,
    50:27.2, 51:3.72, 52:0.74, 53:1.95, 54:1.71, 55:3, 56:3.24,
    57:2.46, 58:2.81, 59:4.97, 60:3.8, 61:0.65, 62:1.18, 63:2.79,
    64:3.74, 65:1.13, 66:2.57, 67:5.06, 68:3.78, 69:7.48, 70:2.27,
}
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
    seed=opt.seed if opt.seed is not None else (84 if i==9 else 962 if (19<=i<=34 or 58<=i<=64) else 4)
    got=page.evaluate('(args)=>show(...args)',[i,times[i],0,seed,not opt.thumbs])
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
