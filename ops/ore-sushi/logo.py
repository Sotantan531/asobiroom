"""Rasterize the title lockup. Pass a directory containing node_modules/@fontsource/reggae-one (OFL)."""

import base64
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
working = Path(sys.argv[1]).resolve()
font = working / "node_modules/@fontsource/reggae-one/400.css"
html = working / "sushi-type.html"
html.write_text(
    '''<!doctype html><meta charset=utf-8><link rel="stylesheet" href="'''
    + font.relative_to(working).as_posix()
    + """"><canvas width=1800 height=572></canvas>"""
)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium")
    page = browser.new_page()
    import functools
    import threading
    from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

    server = ThreadingHTTPServer(
        ("127.0.0.1", 0), functools.partial(SimpleHTTPRequestHandler, directory=str(working))
    )
    threading.Thread(target=server.serve_forever, daemon=True).start()
    page.goto(f"http://127.0.0.1:{server.server_port}/{html.name}")
    data = page.evaluate("""async()=>{
      await document.fonts.load("280px 'Reggae One'",'俺は回転寿司。')
      let canvas=document.querySelector('canvas'),c=canvas.getContext('2d')
      c.scale(2,2); c.translate(24,59);c.rotate(-.047);c.transform(1,0,-.09,1,0,0)
      c.lineJoin='round';c.textBaseline='middle'
      const cells=[['俺',0,122,159],['は',146,134,95],['回',240,115,143],['転',385,115,144],['寿',532,114,164],['司',693,114,143],['。',807,113,123]]
      for(const [s,width,dy] of [['#2e0c06',23,9],['#35130b',23,0],['#fff7dc',15,0],['#fff7dc',8,0],[null,3,0]]){
        for(let [t,x,y,h] of cells){
          c.font=h+"px 'Reggae One'"
          c.fillStyle=c.strokeStyle=s||(x>=532?'#ce2812':'#281309'); c.lineWidth=width
          c.strokeText(t,x,y+dy);c.fillText(t,x,y+dy)
        }
      }
      return canvas.toDataURL('image/webp',.97).split(',')[1]
    }""")
    (root / "ore-sushi/logo.webp").write_bytes(base64.b64decode(data))
    browser.close()
