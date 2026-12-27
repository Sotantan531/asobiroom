"""Local-only browser checks. Run from repository root with Playwright."""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
import os
ROOT=Path.cwd().resolve()
shots=Path(os.getenv('HOME_SHOTS','../scratch'))
shots.mkdir(exist_ok=True,parents=True)
def check(browser,w,h,dev=False):
 errors=[]
 def route(r):
  u=urlsplit(r.request.url)
  if u.path.endswith('/adsbygoogle.js'):return r.fulfill(body='',content_type='application/javascript')
  if '/api/' in u.path or '/dev/home-library/' in u.path and u.path!='/dev/home-library/':
   return r.fulfill(json={'feed':[],'leaderboard':[],'name':'ゲスト','periods':{}},headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'})
  f=(ROOT/u.path.lstrip('/').removeprefix('dev/platform/')).resolve()
  if f.is_dir():f=f/'index.html'
  if dev and u.path=='/dev/home-library/':return r.fulfill(path=shots/'dev.html')
  if u.hostname=='localhost' and f.is_relative_to(ROOT) and f.is_file():return r.fulfill(path=f)
  errors.append(u.path)
  r.abort()
 mobile=w<1100
 ctx=browser.new_context(viewport=dict(width=w,height=h),has_touch=mobile,service_workers='block',locale='ja-JP',color_scheme='dark' if w in (320,768,1366) else 'light',reduced_motion='reduce')
 ctx.route('**/*',route)
 ctx.route_web_socket('**/*',lambda ws:ws.close())
 p=ctx.new_page()
 p.set_default_timeout(25000)
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto('http://localhost/'+('dev/home-library/' if dev else ''))
 press=p.tap if mobile else p.click
 ids=lambda:p.locator('#apGames article').evaluate_all('els=>els.map(e=>e.dataset.gameId)')
 def fit():
  assert not errors,errors
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(w,'overflow')
  assert p.locator('.ap-arrange').evaluate('e=>e.getBoundingClientRect().right<=innerWidth+1'),(w,'sort')
 def shot(s):
  if w in [320,390,1440] or dev:p.screenshot(path=shots/(('dev-' if dev else '')+s+str(w)+'.png'))
 try:
  fit()
  assert len(ids())==(44 if dev else 18),ids()
  shot('home')
  press('[data-lib-genre="スポーツ"]')
  press('.ap-refine')
  press('[data-condition=online]')
  assert set(ids())=={'kyudo','darts','gravity-crash','billiards'},ids()
  fit()
  p.locator('#apConditions').scroll_into_view_if_needed()
  shot('filter')
  press('#apConditions div button:first-child')
  press('.ap-refine')
  press('[data-condition=local]')
  press('[data-condition="5"]')
  assert set(ids())=={'bowling','gunman','darts','gravity-crash'},ids()
  press('#apConditions div button:first-child')
  if not p.is_visible('#libSearch'):press('.ap-mobile-search')
  p.fill('#libSearch','ぼうりぐ')
  assert not ids()
  assert p.is_visible('.ap-suggestions button')
  fit()
  press('.ap-suggestions button')
  assert ids()==['bowling'],ids()
  press('.ap-clear')
  assert p.is_visible('.ap-suggestions button')
  p.fill('#libSearch','ビリヤード　オンライン')
  assert ids()==['billiards']
  p.keyboard.press('Enter')
  p.reload()
  if not p.is_visible('#libSearch'):press('.ap-mobile-search')
  p.focus('#libSearch')
  p.keyboard.press('ArrowDown')
  p.keyboard.press('Enter')
  assert ids()==['billiards'],ids()
  fit()
  print('PASS',w,h,dev,flush=True)
 except Exception:
  print(errors,flush=True)
  p.screenshot(path=shots/('failure'+str(w)+'.png'))
  raise
 finally:ctx.close()
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path='/usr/bin/chromium')
  sizes=[(1440,900),(390,844),(320,568),(1920,1080),(1366,768),(375,667),(393,852),(430,932),(768,1024),(1024,768)]
  for w,h in sizes+[(h,w) for w,h in sizes if w<500]:
   check(b,w,h)
  b.close()
