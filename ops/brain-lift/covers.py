"""Capture the real game, keeping private previews outside the public catalog."""
from base64 import b64encode
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[2] / 'brain-lift/covers'
OUT.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',
                                 args=['--enable-unsafe-swiftshader'])
    for portrait in (False, True):
        w, h = (600, 800) if portrait else (1280, 720)
        tab = browser.new_page(viewport=dict(width=w, height=h))
        tab.add_init_script("localStorage.setItem('brain-lift.prefs.1','{\"reduced\":true}')")
        tab.goto('http://127.0.0.1:4381/brain-lift/')
        tab.wait_for_selector('#start:enabled')
        tab.add_style_tag(content='header,footer,.launch{display:none} h1{top:54%;width:93%}')
        image = tab.screenshot()
        tab.close()

        def webp(width):
            return subprocess.check_output([
                'ffmpeg', '-threads','2','-v','error','-i','pipe:0',
                '-vf',f'scale={width}:-1:flags=lanczos','-c:v','libwebp',
                '-quality','90','-f','webp','pipe:1'],input=image)

        if not portrait:
            (OUT / 'tile.webp').write_bytes(webp(640))
        data = b64encode(webp(w)).decode()
        svg = f'<svg width="{w}" height="{h}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}"><title>BRAIN LIFT</title><image width="{w}" height="{h}" href="data:image/webp;base64,{data}"/></svg>'
        (OUT / ('portrait.svg' if portrait else 'landscape.svg')).write_text(svg)
    browser.close()
