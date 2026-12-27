from pathlib import Path
import sys,subprocess,json
folder=Path(__file__).resolve().parent
sys.path.insert(0,str(folder.parent/'life-jackpot'))
from qa import *
slug='dungeon-jackpot'
path='labs/'+slug
src,features,out=sys.argv[1:4]
out=Path(out)
suite=fixture(src,features,slug)
suite.files['next/core/qr.js']=subprocess.check_output(['node','--input-type=module','-e',
  "import {roomQR} from './ops/next/core/qr.mjs';process.stdout.write(roomQR())"],cwd=ROOT,text=True)
career='asobiroom.dungeon-jackpot.career.v1'
abyss='asobiroom.dev.dungeon-jackpot.abyss.v1'
book='asobiroom:next:v1:dungeon-jackpot'
prefs='asobiroom.dev.dungeon-jackpot.settings.v1'
def itinerary(seed,order=0,trial=0):
    return json.loads(subprocess.check_output(['node','--experimental-vm-modules','--no-warnings',str(folder/'test-model.mjs'),
       src,str(seed),str(order),str(trial)],text=True,cwd=ROOT))
def get(p,k):
    return p.evaluate('k=>localStorage.getItem(k)',k)
def put(p,k,x):
    p.evaluate('([k,v])=>localStorage.setItem(k,v)',[k,x])
def check(p,page):
    expect(p.locator('#spireShell')).to_have_attribute('data-page',page)
def start(p,seed,order=0,trial=0):
    p.click('#spire');check(p,'welcome');p.click('#spireStart');check(p,'order')
    p.click('#spireJob'+str(order))
    p.select_option('#spireTrial',index=trial)
    p.fill('#spireSeed',str(seed));p.click('#spireEnter');check(p,'route')
def action(p,step):
    page,decision,*_=step
    check(p,page)
    if page=='supply':
        if decision[0]:p.click('#spireHeal')
        p.click('#spireProceed')
    elif page=='ready':p.click('#spireSpin')
    elif page=='verdict':p.click('#spireNext')
    else:p.click('#spirePick'+str(decision[0]))
