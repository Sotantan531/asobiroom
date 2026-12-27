"""Playwright fixture for DEV sector overlays. Operates entirely in memory.

Arguments are local, authorized DEV source JSON, feature Worker .mjs and an
output directory. Probe hooks, when supplied, never enter the built assets.
"""
from base64 import b64decode
from pathlib import Path
from urllib.parse import urlsplit
import gzip
import json
import mimetypes
import os
import re
import subprocess

ROOT = Path(__file__).resolve().parents[3]
ORIGIN = 'http://localhost'
BUILD = """
import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';
const files=JSON.parse(readFileSync(process.argv[1],'utf8'));
const path=process.argv[2];
const {apply}=await import('./ops/next/'+path+'/apply.mjs');
apply(files);
for(const [key,text] of Object.entries(files)){
  if((key.startsWith('next/') || key.startsWith(path+'/') || key.startsWith('labs/'+path+'/')) && key.endsWith('.js')) new SourceTextModule(text);
}
process.stdout.write(JSON.stringify(Object.fromEntries(Object.entries(files)
  .filter(([key])=>!key.includes('/') || key.startsWith(path+'/') || key.startsWith('next/')
    || key.startsWith('billiards/vendor/') || key.startsWith('labs/'+path+'/')
    || path==='sector-04'&&['labs/arcade/hall.js','labs/jackpot/band.js'].includes(key)))));
"""

def bundle(source, worker, chapter):
    data = subprocess.check_output(['node','--experimental-vm-modules','--input-type=module',
                                    '-e',BUILD,str(Path(source).resolve()),chapter], cwd=ROOT)
    files = json.loads(data)
    table = json.JSONDecoder().raw_decode(Path(worker).read_text().split('const assets=',1)[1])[0]
    assets = {key.lstrip('/'): (mime, gzip.decompress(b64decode(data))) for key, (mime,data) in table.items()}
    return files, assets


def launch(pw):
    return pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),
        args=['--enable-unsafe-swiftshader','--disable-background-networking'])


def context(browser,files,assets,width,height,touch=False,*,loopback=None):
    if loopback is not None and not re.fullmatch(r'http://127\.0\.0\.1:\d+',loopback):
        raise ValueError('The optional room harness is local only')
    ctx=browser.new_context(viewport={'width':width,'height':height},locale='ja-JP',
                            has_touch=touch,is_mobile=touch,reduced_motion='reduce',service_workers='block')
    errors=[]
    def route(r):
        url=urlsplit(r.request.url)
        if not r.request.url.startswith((loopback or ORIGIN)+'/') or r.request.method!='GET':
            errors.append((r.request.method,url.hostname,url.path))
            return r.abort()
        if loopback and url.path=='/dev/refresh/sector-01/':
            return r.continue_()
        if url.path.startswith(('/dev/refresh/','/dev/sector-03/')):
            prefix='/dev/' if url.path.startswith('/dev/sector-03/') else '/dev/refresh/'
            file=url.path[len(prefix):]
            if file.endswith('/'):
                file+='index.html'
            if file=='sector-03/icon-192.png':
                file='icon-192.png'
            if file in files:
                mime=mimetypes.guess_type(file)[0] or 'text/plain'
                return r.fulfill(body=files[file],content_type=mime+'; charset=utf-8')
            local=(ROOT/file).resolve()
            if local.is_relative_to(ROOT) and local.is_file() and local.suffix in ['.webp','.png','.jpg','.woff2','.svg','.ico']:
                return r.fulfill(path=local)
        elif url.path.startswith('/dev/platform/features/'):
            file=url.path[len('/dev/platform/features/'):]
            if file in assets:
                mime,data=assets[file]
                return r.fulfill(body=data,content_type=mime)
        errors.append(('missing',url.path))
        return r.abort()
    ctx.route('**/*',route)
    forbidden='**/*' if not loopback else re.compile(
        '^(?!'+re.escape(loopback.replace('http:','ws:')+'/dev/platform/next/rooms/')+'(?:new|[0-9]{6})$)')
    ctx.route_web_socket(forbidden,lambda ws:ws.close())
    page=ctx.new_page()
    page.on('pageerror',lambda e:errors.append(str(e)))
    def console(msg):
        if msg.type=='error':
            errors.append(msg.text[:500])
        if msg.type=='warning' and not msg.text.startswith(('[.WebGL-','[GroupMarker')):
            print(msg.text[:550])
    page.on('console',console)
    page.set_default_timeout(90000)
    return ctx,page,errors
