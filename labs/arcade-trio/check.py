from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROME"),args=['--no-sandbox','--disable-gpu'])
 for width,height in [(390,844),(1280,800),(844,390),(320,568)]:
  p=b.new_page(viewport={'width':width,'height':height},has_touch=True)
  p.on('pageerror',lambda x:print(x))
  p.set_default_timeout(1600)
  for g in ['hanabi','koori','sushi']:
   p.goto(Path(g+'.html').resolve().as_uri())
   if width==390:p.screenshot(path=g+'-title.png')
   p.tap('#start')
   p.wait_for_timeout(180)
   if width in [390,844]:p.screenshot(path=g+str(width)+'.png')
   print(width,g,p.evaluate('[document.body.scrollWidth,document.body.scrollHeight,document.querySelector("canvas").clientWidth]'))
   p.tap('canvas');p.click('#pause');p.click('#start');p.keyboard.press('Escape');p.click('#reset')
  p.close()
 b.close()
