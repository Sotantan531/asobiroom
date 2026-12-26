"""Export the source materials with Chromium. Run Vite first on localhost:5133."""
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright
where = Path(__file__).resolve().parents[2]/"src"/"mini"/"feature"/"stage"/"surface.webp"
with sync_playwright() as play:
    browser = play.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width':1536, 'height':1536})
    page.on('pageerror', lambda err:print(str(err)))
    page.goto('http://127.0.0.1:5133/tools/feature/materials.html')
    page.wait_for_selector('body[data-ready=true]')
    raw = page.evaluate("""document.querySelector('canvas').toDataURL('image/webp',0.86).split(',')[1]""")
    where.write_bytes(base64.b64decode(raw))
    print(where, where.stat().st_size)
    browser.close()
