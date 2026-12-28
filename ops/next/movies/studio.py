"""One scene per fresh, silent, offline Chromium context.

The output folder lives outside the repository. Each scene driver records its
actual actions, seed and timing and can expose the game's *existing* clock or
input handler in the isolated capture browser. There is no render substitute.
"""
import argparse
import base64
import datetime
import importlib
import json
import os
import re
import time
from pathlib import Path
from playwright.sync_api import sync_playwright
from offline import ORIGIN, ROOT, Source, bundle_file, digest

FPS = 24


def step_ms(index):
    return round((index+1)*1000/FPS)-round(index*1000/FPS)


def save(path, data):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')


def result_id(name):
    if not re.fullmatch(r'[a-z][a-z0-9-]{0,55}',name):
        raise ValueError(name)
    return name


def external(path):
    root=Path(path).resolve()
    if root==ROOT or root.is_relative_to(ROOT):
        raise ValueError('Use a private capture folder outside the repository')
    return root


class Studio:
    def __init__(self, browser, root, job, name, label):
        self.root=external(root)
        self.job=job
        self.name=result_id(name)
        self.label=result_id(label or name)
        self.src=Source(bundle_file(self.root/'sources.json'),name)
        self.frames=[]
        self.context=None
        self.browser=browser
        self.p=None
        self.actions=[]
        self.changed=[]
        self.dir=self.root/('stills' if job=='cover' else 'raw')/self.label
        self.dir.mkdir(parents=True,exist_ok=False)
        self.t0=time.monotonic()
        self.clip=None

    def note(self,action,**values):
        self.actions.append(dict(at=len(self.frames),action=action,**values))
        print(self.name,len(self.frames),action,values,flush=True)

    def setup(self,w=960,h=540,*,touch=False,scale=1,clock=False,calm=False,seed=None):
        assert self.context is None
        self.context=self.browser.new_context(
            viewport=dict(width=w,height=h),device_scale_factor=scale,
            locale='ja-JP',timezone_id='Asia/Tokyo',
            service_workers='block',accept_downloads=False,
            is_mobile=touch,has_touch=touch,reduced_motion='reduce' if calm else 'no-preference',
        )
        self.p=self.src.connect(self.context)
        self.cdp=self.context.new_cdp_session(self.p)
        self.note('browser',w=w,h=h,touch=touch,scale=scale,clock=clock,calm=calm,seed=seed)
        if clock:
            begin=datetime.datetime(2026,12,27,7,0,tzinfo=datetime.timezone.utc)
            self.p.clock.install(time=begin)
            self.p.clock.pause_at(begin+datetime.timedelta(seconds=1))
        if seed is not None:
            assert 0<seed<2**32
            self.p.add_init_script(
                f"(()=>{{ let v={int(seed)};Math.random=()=>((v=(Math.imul(v,1664525)+1013904223)>>>0)/4294967296) }})()")
        return self.p

    def goto(self,query=''):
        assert self.p and (query=='' or query[0] in '?#')
        result=self.p.goto(ORIGIN+self.src.route+query)
        assert result and result.status==200
        self.p.evaluate('document.fonts.ready')
        self.note('open',path=self.src.route+query)
        return self.p

    def css(self,rules):
        self.changed.append(rules)
        self.p.add_style_tag(content=rules)

    def hide(self,selectors):
        self.css(selectors+'{visibility:hidden!important;pointer-events:none!important}')

    def shoot(self,path=None):
        options=dict(format='png',captureBeyondViewport=False,fromSurface=True,optimizeForSpeed=True)
        if self.clip:
            x,y,w,h=self.clip
            assert min(x,y)>=0 and min(w,h)>0
            options['clip']=dict(x=x,y=y,width=w,height=h,scale=1)
        raw=base64.b64decode(self.cdp.send('Page.captureScreenshot',options)['data'])
        if path:path.write_bytes(raw)
        return raw

    def frame(self,description=''):
        index=len(self.frames)
        path=self.dir/('%04d.png'%index)
        raw=self.shoot(path)
        w,h=[int.from_bytes(raw[k:k+4],'big') for k in [16,20]]
        if not self.frames or description or index%24==0:
            print(self.name,index,w,h,description,round(time.monotonic()-self.t0,1),'s',flush=True)
        self.frames.append(dict(id=index,label=description,width=w,height=h,sha256=digest(raw)))
        return path

    def collect(self,n,advance=None,inputs=None):
        advance=advance or self.p.clock.run_for
        for i in range(n):
            if inputs:inputs(i)
            advance(step_ms(i))
            self.frame()

    def close(self,success):
        if self.context:
            if not success:
                try:
                    self.clip=None
                    self.shoot(self.dir/'failure.png')
                    print('Last view',self.p.locator('body').inner_text()[-660:],flush=True)
                except Exception as error:
                    print('Screenshot unavailable',error,flush=True)
            self.context.close()
        record=dict(game=self.name,job=self.job,label=self.label,
            success=bool(success and self.frames and not self.src.errors and not self.src.blocked),
            sec=round(time.monotonic()-self.t0,2),
            chromium=self.browser.version,driver=self.driver,
            actions=self.actions,css=self.changed,localHooks=self.src.changes,
            errors=self.src.errors,blocked=self.src.blocked,requests=self.src.requested,frames=self.frames)
        save(self.dir/'scene.json',record)
        print(self.label,'done',len(self.frames),'frames',len(self.src.requested),'requests',
            'errors',self.src.errors,'blocked',self.src.blocked,flush=True)
        if success:
            assert record['success'],(record['errors'],record['blocked'])


def run(args):
    root=external(args.root)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=[
            '--disable-background-networking','--disable-dev-shm-usage','--mute-audio',
            '--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
        try:
            if len(args.names)>1:assert not args.label
            for name in args.names:
                module=importlib.import_module(result_id(args.driver).replace('-','_'))
                scene=Studio(browser,root,args.job,name,args.label)
                scene.driver=Path(module.__file__).name
                success=False
                try:
                    getattr(module,args.job)(scene)
                    success=True
                finally:
                    scene.close(success)
        finally:
            browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('root')
    parser.add_argument('job',choices=['cover','clip'])
    parser.add_argument('driver')
    parser.add_argument('names',nargs='+')
    parser.add_argument('--label')
    run(parser.parse_args())
