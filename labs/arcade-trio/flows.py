from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROME"),args=['--no-sandbox','--disable-gpu'])
 for g in ['hanabi','koori','sushi']:
  p=b.new_page(viewport={'width':390,'height':844})
  errors=[]
  p.on('pageerror',lambda x:errors.append(str(x)))
  p.add_init_script("""Math.random=()=>0;let t=0,fn;window.requestAnimationFrame=f=>{fn=f;return 1};window.cancelAnimationFrame=()=>fn=null;
  window.advance=n=>{t=t||performance.now();for(let i=0;i<n&&fn;i++){t+=250;fn(t)}}""")
  p.goto(Path(g+'.html').resolve().as_uri())
  p.evaluate("document.querySelector('#start').click()")
  if g=='hanabi':
   p.evaluate('advance(7)');p.keyboard.press('s');p.evaluate('advance(180)')
   assert '300' in p.inner_text('h1')
  if g=='koori':
   for seq in 'UR DRUD RURUR ULRDRU URULDLU URDRDLRU RURLDRUDR DLURUDRULD RLDRDRURURD URULDLURULDL RLURULRURLDLUL ULURDULDLURULULD'.split():
    for char in seq:
     p.keyboard.press(dict(U='ArrowUp',D='ArrowDown',L='ArrowLeft',R='ArrowRight')[char]);p.evaluate('advance(2)')
    p.evaluate('advance(6)')
   assert '12,000' in p.inner_text('h1')
  if g=='sushi':
   for i in range(3):
    p.evaluate('advance(16)');p.keyboard.press('6');p.evaluate('advance(8)')
  print(g,p.inner_text('h1'),p.inner_text('p'),errors)
  assert not errors and p.inner_text('#start')=='もう一度'
  p.evaluate("document.querySelector('#start').click()")
  assert p.inner_text('strong')=='0'
  p.close()
 b.close()
