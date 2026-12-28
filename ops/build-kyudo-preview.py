"""Make a reproducible private asset Worker from a tracked kyudo revision.

python ops/build-kyudo-preview.py <full commit> /tmp/kyudo-preview
Only the authenticated portal may reach the service. Do not enable a public URL.
"""
import base64
import gzip
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import sys
import tarfile

ROOT = Path(__file__).resolve().parents[1]
revision, directory = sys.argv[1:]
if not re.fullmatch('[0-9a-f]{40}', revision):
    raise SystemExit('Use a full commit hash')
out = Path(directory).resolve()
if out == ROOT or ROOT in out.parents:
    raise SystemExit('Keep the bundle out of the public repository')
out.mkdir(parents=True, exist_ok=True)
site = [
    'asobi-brand.css', 'asobi-brand.js', 'asobi-share.js', 'asobi-theme.js',
    'asobi-runtime.js', 'asobi-guides.js', 'asobi-controls.js', 'asobi-controls.css',
    'asobi-stage.css', 'asobi-mesh.js', 'asobi-raster.js', 'asobi-config.js',
    'launch-help.css', 'info.css', 'official-links.css', 'icon-192.png',
    'assets/home/kyudo.webp', 'thumbs/kyudo-tile.webp',
    'billiards/vendor/three.module.min.js', 'billiards/vendor/three.core.min.js',
]
mime = {'.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
        '.css':'text/css; charset=utf-8', '.mp3':'audio/mpeg', '.webp':'image/webp', '.png':'image/png'}
archive = subprocess.check_output(['git','archive',revision,'kyudo.html','kyudo-range',
    'guides/kyudo', *site],cwd=ROOT)
files = {}
manifest = []
with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
    for entry in tar:
        if not entry.isfile() or entry.name.startswith('kyudo-range/test-'):
            continue
        data = tar.extractfile(entry).read()
        name = entry.name
        ext = Path(name).suffix
        if name in site:
            if name == 'asobi-config.js':
                data = b"window.ASOBIROOM_API_BASE='';window.asobiApi=path=>path;window.ASOBIROOM_RECORDS_API=undefined;"
            if name == 'asobi-brand.js':
                data = data.replace(b"'/icon-192.png'", b"'/kyudo-range/site/icon-192.png'")
            name = 'kyudo-range/site/' + name
        elif ext == '.html':
            html = data.decode().replace('data-game="kyudo"', 'data-game="kyudo" data-experimental')
            if name == 'kyudo.html':
                # The laboratory is only reachable from this private build.
                game = "import('/kyudo-range/game.js?v=kyudo20261229')"
                if html.count(game) != 1:
                    raise ValueError('Review the game bootstrap before deploying')
                html = html.replace(game, "new URLSearchParams(location.search).get('motion')==='1'"
                    " ? import('/kyudo-range/motion-lab.js').then(m=>m.openMotionLab()) : " + game)
            html = re.sub(r'<script\b[^>]*src="/asobi-(?:player|activity)\.js[^"]*"></script>', '', html)
            html = re.sub(r'(href|src)="https://asobiroom\.net/', r'\1="/', html)
            for path in site:
                html = html.replace('"/' + path, '"/kyudo-range/site/' + path)
            if re.search(r'<script\b[^>]*src="(?:https?:|//|/asobi-)', html):
                raise ValueError('Unexpected script in ' + name)
            data = html.encode()
        elif name.startswith('kyudo-range/') and ext == '.js':
            data = data.replace(b'../asobi-',b'./site/asobi-').replace(b'../billiards/',b'./site/billiards/')
        key = '/' + name
        if key in files:
            raise ValueError(key)
        manifest.append([name,hashlib.sha256(data).hexdigest()])
        files[key] = [mime[ext],base64.b64encode(gzip.compress(data,mtime=0)).decode()]
        path = out / 'site' / name
        path.parent.mkdir(exist_ok=True, parents=True)
        path.write_bytes(data)
worker = '''const revision = %s;
const files = %s;
export default {
  async fetch(req) {
    const u = new URL(req.url);
    if (u.hostname !== 'kyudo-assets.invalid' || !['GET','HEAD'].includes(req.method)) {
      return new Response(null, {status:404});
    }
    const path = u.pathname === '/guides/kyudo/' ? u.pathname + 'index.html' : u.pathname;
    const item = files[path];
    if (!item) return new Response(null, {status:404});
    const headers = {'Content-Type':item[0], 'X-Preview-Build':revision,
      'Cache-Control':'private, no-store', 'X-Robots-Tag':'noindex, nofollow, noarchive'};
    if (req.method === 'HEAD') return new Response(null,{headers});
    const binary = atob(item[1]);
    const bytes = new Uint8Array(binary.length);
    for (let i=0;i<bytes.length;i++) bytes[i] = binary.charCodeAt(i);
    const body = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(body, {headers});
  }
};
''' % (json.dumps(revision), json.dumps(files,sort_keys=True,separators=(',',':')))
(out/'assets.mjs').write_text(worker)
(out/'manifest.json').write_text(json.dumps(sorted(manifest)))
print(len(files), 'files,',len(worker), 'bytes,', hashlib.sha256(worker.encode()).hexdigest())
