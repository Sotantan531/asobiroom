"""The original game, the P7 compatibility build and the next DEV patch.

The isolated Playwright router denies all third-party calls, writes, API
requests and live sockets. Executed against approved local fixtures only.
"""
from pathlib import Path
import sys,json,subprocess
folder=Path(__file__).resolve().parent
sys.path.insert(0,str(folder.parent/'life-jackpot'))
from qa import *
slug='trick-shot'
path='labs/trick-shot-room'
src,features,out=sys.argv[1:4]
out=Path(out)
base=sys.argv[4:5]==['base']
def load_suite(patched=True):
    s=Suite(src,features)
    source=r"""
import {readFileSync} from 'node:fs';
import {apply as hanger} from './ops/next/hanger-toss/apply.mjs';
import {preservePractice} from './ops/next/hanger-toss/practice.mjs';
import {localModules,offlineFirst} from './ops/next/dependencies.mjs';
import {roomQR} from './ops/next/core/qr.mjs';
const [input,edition]=process.argv.slice(1);
const old=JSON.parse(readFileSync(input));
const all={...old};
hanger(all);
if(edition==='expanded'){
    const {apply}=await import('./ops/next/trick-shot/apply.mjs');
    apply(all,old);
    for(const name of ['start.js','sheet.js','sheet.css','film.js','room.js'])
      all['next/core/'+name]=readFileSync('ops/next/core/'+name,'utf8');
    all['next/core/qr.js']=roomQR();
    const key='labs/trick-shot-room/index.html';
    all[key]=all[key].replace('</head>','<script data-game="trick-shot" src="/dev/refresh/next/core/start.js"></script></head>');
}else preservePractice(all,old);
Object.assign(all,localModules(new URL('./vendor', 'file://'+input).pathname));
offlineFirst(all,['trick-shot']);
process.stdout.write(JSON.stringify(Object.fromEntries(Object.entries(all).filter(([p])=>
    p.startsWith('next/') || p.startsWith('hanger-toss/') || p.startsWith('labs/trick-shot-room/')
))));
"""
    data=subprocess.check_output(['node','--input-type=module','-e',source,str(Path(src).resolve()),
        'expanded' if patched else 'base'],cwd=ROOT)
    s.files.update(json.loads(data))
    return s
suite=load_suite(not base)
def stage(p,key='menu',timeout=48000):
    expect(p.locator('#app')).to_have_attribute('data-page',key,timeout=timeout)
def get(p,k):
    return p.evaluate('k=>localStorage.getItem(k)',k)
def put(p,k,x):
    p.evaluate('([k,v])=>localStorage.setItem(k,v)',[k,x])
def preview(p,name):
    snapshot(p,out/(name+'.png'))
