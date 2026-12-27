"""Package only the GP runtime, inert markup templates and released-game clips.
Run from repo root with a full git SHA and an output file outside the checkout.
"""
import base64
import gzip
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

online='--rooms' in sys.argv
daily='--daily' in sys.argv
rev,target=[a for a in sys.argv[1:] if a not in ('--rooms','--daily')]
assert re.fullmatch('[0-9a-f]{40}',rev) and not Path(target).resolve().is_relative_to(Path.cwd())
def git(*args):
    return subprocess.check_output(['git',*args])
paths=['icon-192.png','asobi-raster.js','home-theme.js','gunman.js','gunman.html',
       'gunman-scene.js','gunman.css','billiards/vendor/three.module.min.js','billiards/vendor/three.core.min.js']
paths.extend('darts/'+f for f in ('index.html','style.css','layout.css','party.js','board.js','workshop.js',
       'rival.js','flight.js','modes.js','arena.js','sound.js','game.js','audio/arena.mp3'))
typ={'.mp3':'audio/mpeg','.webm':'video/webm','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png',
     '.svg':'image/svg+xml','.html':'text/plain; charset=utf-8','.css':'text/css','.webp':'image/webp'}
for name in git('ls-tree','-r','--name-only',rev,'grand-prix','new-year-jump','crystal-pop','otoshidama-gacha','assets/home/previews').decode().splitlines():
    f=Path(name)
    if f.suffix in typ and not f.stem.startswith(('test-', 'release-')):
        paths.append(name)
for game in ['darts','gunman','new-year-jump','crystal-pop','otoshidama-gacha']:
    paths.append('thumbs/'+game+'-tile.webp')
files={}
for name in sorted(paths):
    data=git('show',rev+':'+name)
    mime=typ[Path(name).suffix]
    if name in ('grand-prix/index.html','grand-prix/race.html','grand-prix/darts-frame.html'):
        mime='text/html; charset=utf-8'
        data=data.replace(b'<a href="../">',b'<a href="/dev/#builds">')
        if online and name=='grand-prix/index.html':
            data=data.replace(b'<head>',b'<head><meta name="asobi-room" content="v1">')
        if daily and name=='grand-prix/index.html':
            data=data.replace(b'<head>',b'<head><meta name="asobi-daily" content="v1">')
    elif name.endswith('.html'):
        # GP consumes only the inert DOM. Exclude advertising and service URLs.
        data=re.sub(rb'<script\b[^>]*>.*?</script>',b'',data,flags=re.S|re.I)
    files['/'+name]=[mime,base64.b64encode(data if name.endswith('.webm') else gzip.compress(data,mtime=0)).decode()]
src='const revision='+json.dumps(rev)+';\nconst files='+json.dumps(files,separators=(',',':'))+''';
export default {
  async fetch(req) {
    const url=new URL(req.url);
    const path=url.pathname==='/grand-prix/'?'/grand-prix/index.html':url.pathname;
    if(url.hostname!=='platform-assets.invalid'||!['GET','HEAD'].includes(req.method)||!Object.hasOwn(files,path))
      return new Response(null,{status:404});
    const [type,content]=files[path], video=type==='video/webm';
    const frame=['/grand-prix/race.html','/grand-prix/darts-frame.html'].includes(path);
    const headers={
      'Content-Type':type, 'X-Preview-Build':revision,'X-Content-Type-Options':'nosniff',
      'Cache-Control':video?'private, max-age=3600':'private, no-store',
      'X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer',
      'X-Frame-Options':frame?'SAMEORIGIN':'DENY',
      'Content-Security-Policy':"default-src 'self';script-src 'self'"+(frame?" 'unsafe-inline'":"")+";style-src 'self' 'unsafe-inline';connect-src 'self';img-src 'self' data: blob:;object-src 'none';form-action 'none';base-uri 'none';frame-src 'self';frame-ancestors "+(frame?"'self'":"'none'")
    };
    if(req.method==='HEAD')return new Response(null,{headers});
    const binary=atob(content);
    const bytes=new Uint8Array(binary.length);
    for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i);
    if(video)headers['Content-Length']=String(bytes.length);
    const body=video?bytes:new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(body,{headers});
  }
};
'''
if online:
    src=src.replace("connect-src 'self';","connect-src 'self' wss://asobiroom-dev.aza106302.workers.dev;")
Path(target).write_text(src)
print(len(files),len(src),len(gzip.compress(src.encode())),hashlib.sha256(src.encode()).hexdigest())
