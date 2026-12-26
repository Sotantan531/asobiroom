"""Capture deterministic moments from the local Vite lab (port 5133)."""
from pathlib import Path
import argparse
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser()
parser.add_argument("id",type=int,choices=(35,*range(37,51),*range(65,71)))
parser.add_argument("times",nargs="*",type=float)
parser.add_argument("--resolution",default="1280x720")
parser.add_argument("--seed",type=int,default=4)
parser.add_argument("--level",type=int,default=2)
parser.add_argument("--quality",type=int,default=2)
parser.add_argument("--focus",type=int,default=0)
parser.add_argument("--active",default="0123")
parser.add_argument("--options",default="")
parser.add_argument("--prefix",default="")
parser.add_argument("--out",type=Path,default=Path("/workspace/scratch/volcano"))
parser.add_argument("--debug",action="store_true")
parser.add_argument("--repeat",type=int,default=0)
p=parser.parse_args()
p.out.mkdir(parents=True,exist_ok=True)
w,h=map(int,p.resolution.split("x"))
with sync_playwright() as ctl:
    browser=ctl.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox","--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader","--disable-dev-shm-usage"])
    page=browser.new_page(viewport=dict(width=w,height=h))
    page.set_default_timeout(120000)
    page.route_web_socket("**/*",lambda ws:None)
    page.on("pageerror",lambda e:print("error",e))
    page.on("response",lambda r:print("http",r.status,r.url,flush=True) if r.status>=400 else None)
    page.on("console",lambda m:print(m.type,m.text) if m.type not in ("debug",) else None)
    page.goto(f"http://127.0.0.1:5133/tools/volcano/?id={p.id}&seed={p.seed}&quality={p.quality}&focus={p.focus}&level={p.level}&active={p.active}&defer&{p.options}")
    page.wait_for_function("window.lab !== undefined",timeout=180000)
    for t in p.times or [0]:
        info=page.evaluate("(time)=>window.lab.show(time)",t)
        if not p.debug:
            info.pop("people",None)
        print(info,flush=True)
        page.wait_for_timeout(110)
        page.screenshot(path=str(p.out/(p.prefix+str(p.id)+"-"+str(t)+".png")))
    for k in range(p.repeat):
        info=page.evaluate("window.lab.mount()")
        print("restart",k,info["memory"],flush=True)
    browser.close()
