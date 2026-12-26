"""Run with Vite on 127.0.0.1:5132 to sample real Jungle scenes."""
from playwright.sync_api import sync_playwright
import argparse
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('samples',nargs='*',default=[str(i) for i in [*range(19,35),*range(58,65)]])
p.add_argument('--query',default='q=0')
p.add_argument('--size',default='1024x576')
p.add_argument('--dir',default='test-results/jungle')
p.add_argument('--audit',action='store_true')
p.add_argument('--input',action='store_true')
p.add_argument('--touch',action='store_true')
args=p.parse_args()
out=Path(args.dir);out.mkdir(exist_ok=True,parents=True)
w,h=map(int,args.size.split('x'))
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':w,'height':h},has_touch=args.touch)
 errors=[]
 def emit(msg):
  if msg.type in ['debug','log']:return
  if msg.type=='error':errors.append(msg.text)
  print(msg.text[:960],flush=True)
 page.route_web_socket('**',lambda ws:None)
 def browser_error(err):
  errors.append(str(err))
  print(str(err),flush=True)
 page.on('pageerror',browser_error)
 page.on('console',emit)
 page.goto('http://127.0.0.1:5132/tools/jungle/?'+args.query)
 page.wait_for_function('window.shot!=null',timeout=60000)
 for name in args.samples:
  parts=name.split('-');i=int(parts[0]);t=float(parts[1]) if len(parts)>1 else 3.5
  if args.audit:
   result=page.evaluate('id=>audit(id)',i)
   print(name,result,flush=True)
   errors.extend([str(i)+' '+e for e in result['issues']])
  elif args.touch:
   page.evaluate('id=>play(id,false)',i)
   local=page.evaluate('ctx.local')
   buttons=page.locator('[data-hit]').evaluate_all('''nodes=>nodes.map(node=>{
     const r=node.getBoundingClientRect();
     return [node.dataset.hit,+node.dataset.row,r.x,r.y,r.width,r.height];
   })''')
   assert len(buttons)>=len(local)
   for key,row,x,y,width,height in buttons:
    assert width>0 and height>0
    if key=='stick':
     page.mouse.move(x+width*.5,y+height*.5)
     page.mouse.down()
     page.mouse.move(x+width*.841,y+height*.335)
     state=page.evaluate('hub.poll()')
     page.mouse.up()
    else:
     page.touchscreen.tap(x+width*.5,y+height*.5)
     state=page.evaluate('hub.poll()')
    reply=state[local[row]]
    checks={'stick':reply['x']>.5 and reply['y']<-.2,'left':reply['x']==-1,'right':reply['x']==1,'a':reply['a'],'b':reply['b']}
    if not checks[key]:errors.append((i,key,row,reply))
    for j in local:
     if j!=local[row] and any(state[j].values()):errors.append((i,'cross input',j))
    if any(page.evaluate('hub.poll()')[local[row]].values()):errors.append((i,'held',row,key))
   print(i,len(local),len(buttons),len(errors),flush=True)
  elif args.input:
   def run():
    page.evaluate('id=>play(id,false)',i)
    page.keyboard.down('ArrowUp')
    page.keyboard.down('ArrowRight')
    page.keyboard.down('Space')
    page.evaluate('tick(23,false)')
    page.keyboard.up('Space')
    page.keyboard.up('ArrowRight')
    page.keyboard.up('ArrowUp')
    for k in range(7):
     page.keyboard.press('x')
     page.evaluate('tick(11,false)')
     page.keyboard.press('Space')
     page.evaluate('tick(12,false)')
    page.evaluate('tick(180,false)')
    return page.evaluate('tick(2000,false)')
   a=run();b=run()
   print(i,a,b,flush=True)
   assert a==b and a['done']
  else:
   result=page.evaluate('pair=>shot(...pair)',[i,t])
   page.evaluate('document.fonts.ready')
   page.screenshot(path=str(out/(name+'.jpg')),type='jpeg',quality=96,timeout=80000)
   print(name,result,flush=True)
 assert not errors,errors
 browser.close()
