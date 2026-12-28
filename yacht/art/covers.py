"""Render the covers with the game's real WebGL scene and logo.

Run from yacht with python art/covers.py after npm ci. Requires Playwright for
Python and a Chromium executable (set CHROMIUM to override). No remote requests.
"""
from pathlib import Path
from base64 import b64decode
from os import environ
from subprocess import run
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
target = Path(environ.get('YACHT_COVERS', root / 'covers'))
target.mkdir(exist_ok=True)
bundle = run([
    str(root / 'node_modules/.bin/esbuild'), '--bundle', '--format=iife',
    '--global-name=Yacht', 'src/studio.ts'
], cwd=root, check=True, capture_output=True, text=True).stdout

capture = """async ([width,height,mark])=>{
    const c = document.querySelector('canvas')
    const studio = new Yacht.Studio(c)
    await studio.ready
    studio.setQuality('ultra')
    studio.title(true)
    const logo = new Image()
    logo.src='/logo.svg'
    await logo.decode()
    const film=document.createElement('canvas')
    const w=film.width=width*2,h=film.height=height*2
    const g=film.getContext('2d')
    studio.render(0)
    g.drawImage(c,0,0,w,h)
    if(mark){
        const portrait=height>width
        const wash=g.createLinearGradient(0,0,0,h*.56)
        wash.addColorStop(0, '#100a06c7')
        wash.addColorStop(.5,'#140e0999')
        wash.addColorStop(.8,'#0e0a0615')
        wash.addColorStop(1,'#0e0a0600')
        g.fillStyle=wash
        g.fillRect(0,0,w,h)
        const span=w*(portrait?.835:.425)
        g.shadowColor='#080504'
        g.shadowBlur=span*.016
        g.shadowOffsetY=span*.007
        g.drawImage(logo,(w-span)/2,h*(portrait?.098:.027),span,span*244/472)
    }
    const scaled=document.createElement('canvas')
    scaled.width=width;scaled.height=height
    const ctx=scaled.getContext('2d')
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(film,0,0,width,height)
    studio.dispose()
    return scaled.toDataURL('image/webp',width>640?.86:.91).split(',')[1]
}"""

def local(route):
    name = route.request.url.removeprefix('http://localhost/')
    if not name:
        route.fulfill(content_type='text/html', body=(
            '<!doctype html><meta charset=utf-8>'
            '<style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>'))
    elif name == 'logo.svg' or name.startswith('models/'):
        route.fulfill(path=root / name)
    else:
        route.abort()

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=environ.get('CHROMIUM', '/usr/bin/chromium'), args=['--enable-unsafe-swiftshader'])
    for name,w,h in [('tile',640,360),('landscape',1280,720),('portrait',600,800),('play',1344,756)]:
        page = browser.new_page(viewport={'width':w,'height':h}, device_scale_factor=2)
        page.route('**/*',local)
        page.goto('http://localhost/')
        page.add_script_tag(content=bundle)
        data=page.evaluate(capture,[w,h,name!='play'])
        page.close()
        assert b64decode(data)[8:12] == b'WEBP'
        if name in ('portrait', 'landscape'):
            (target / (name + '.svg')).write_text(
                f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
                f'viewBox="0 0 {w} {h}" role="img">\n'
                '  <title>ヨット</title>\n'
                f'  <image width="{w}" height="{h}" href="data:image/webp;base64,{data}" />\n'
                '</svg>\n')
        else:
            (target / (name + '.webp')).write_bytes(b64decode(data))
        print(name,w,h,len(b64decode(data)))
    browser.close()
