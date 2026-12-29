"""Build an isolated DEV Worker. Run from repo root, with a full Git SHA."""
import base64
import gzip
import json
import re
import subprocess
import sys
from pathlib import Path

sha, path = sys.argv[1:]
out = Path(path).resolve()
if not re.fullmatch('[0-9a-f]{40}',sha) or Path.cwd() in (out,*out.parents):
    sys.exit("Use a full SHA and output outside the repository")
out.mkdir(exist_ok=True,parents=True)

def show(name):
    return subprocess.check_output(['git','show',sha+':'+name])

types = {'js':'text/javascript; charset=utf-8','html':'text/html; charset=utf-8',
         'css':'text/css; charset=utf-8','svg':'image/svg+xml','png':'image/png',
         'mp3':'audio/mpeg','woff2':'font/woff2','glb':'model/gltf-binary',
         'txt':'text/plain; charset=utf-8','webp':'image/webp'}
shared = ['icon-192.png','asobi-runtime.js','billiards/vendor/three.module.min.js',
          'billiards/vendor/three.core.min.js']
sources = subprocess.check_output(['git','ls-tree','-r','--name-only',sha,'brain-lift']).decode().splitlines()
files = {}
for name in sources + shared:
    key = 'site/'+name if name in shared else name.removeprefix('brain-lift/')
    data = show(name)
    if name in ('brain-lift/index.html','brain-lift/guide.html','brain-lift/scene.js'):
        for item in shared:
            data = data.replace(('../'+item).encode(),('./site/'+item).encode())
    files[key] = [types[key.rsplit('.',1)[1]],base64.b64encode(gzip.compress(data,9,mtime=0)).decode()]

(out/'files.mjs').write_text('export const revision="'+sha+'";\nexport const files='+json.dumps(files,separators=(',',':'))+';\n')
for module in ('preview.mjs','ranks.mjs'):
    (out/module).write_bytes(show('ops/brain-lift/'+module))
print(len(files),'assets from',sha)
