"""Local-only board review. Start Vite on port 5132, then run this with tile numbers."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import argparse,time
p=argparse.ArgumentParser()
p.add_argument('images',nargs='*',default=['title','7','45','61','map'])
p.add_argument('--size',default='1280x720')
p.add_argument('--dir',default='test-results/world')
p.add_argument('--query',default='')
p.add_argument('--pick',default='')
p.add_argument('--probe',action='store_true')
p.add_argument('--audit',action='store_true')
p.add_argument('--cpu',action='store_true')
p.add_argument('--hour',default=1,type=int)
p.add_argument('--quality',choices=['full','fast'],default='full')
args=p.parse_args()
w,h=map(int,args.size.split('x'))
output=Path(args.dir)
output.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':w,'height':h})
 page.on('pageerror',lambda error:print(str(error)))
 page.on('console',lambda msg: print(msg.text[:2100]) if msg.type!='debug' else None)
 now=time.monotonic()
 page.route_web_socket('**',lambda ws:None)
 page.goto('http://127.0.0.1:5132/tools/world/?lab&'+('fast&' if args.quality=='fast' else '')+('fast&probe&' if args.probe else '')+args.query)
 page.wait_for_function('window.look!=null',timeout=90000)
 print('Boot',time.monotonic()-now,flush=True)
 if args.cpu:
  for q in [0,2]:
   print('World matrix and tick CPU ms quality',q,page.evaluate('q=>cpuProfile(q)',q),flush=True)
 for name in args.images:
  if args.probe:
   stats=page.evaluate('mode=>probe(island,camera,2,mode)',name)
   print(name,round(time.monotonic()-now,3),stats,flush=True)
   assert not stats
   continue
  label,*extra=name.split('-')
  i=int(label) if label.isdigit() else 0
  view=(extra[0] if extra and extra[0] else 'turn') if label.isdigit() else label
  hour=int(extra[1]) if len(extra)>1 else args.hour
  t=float(extra[2]) if len(extra)>2 else 1
  durability=int(extra[3]) if len(extra)>3 else 3
  t0=time.monotonic()
  info=page.evaluate('v=>look(...v)',[i,view,hour,t,durability])
  if args.pick:
   print(page.evaluate('''([u,v])=>{
    const r=new T.Raycaster();
    r.setFromCamera({x:u*2-1,y:1-v*2},camera);
    const all=[];
    scene.traverseVisible(o=>{if(o instanceof T.Mesh&&o.material.depthWrite)all.push(o)});
    return r.intersectObjects(all,false).slice(0,5).map(o=>[o.object.name,o.point.toArray()]);
   }''',list(map(float,args.pick.split(',')))))
  page.screenshot(path=str(output/(name+'.jpg')),type='jpeg',quality=94,timeout=90000)
  print(name,round(time.monotonic()-t0,3),info,flush=True)
 if args.audit:
  summary=page.evaluate('audit(island,scene)')
  print('Geometry and lifetime',summary,flush=True)
  assert not summary['violations']
 b.close()
