"""A strict, local-only browser fixture for the GP modules. Preview content
is supplied by the caller. Do not copy preview or generated bundles to Git.
"""
from pathlib import Path
import base64,gzip,json,mimetypes,subprocess

ROOT=Path(__file__).resolve().parents[1]
MOUNT='/dev/platform'

def assets(preview):
    source=json.loads(Path(preview).read_text().splitlines()[1][12:-1])
    checked=subprocess.check_output(['node','--input-type=module','-e',"""
        import {verifySports,verifyPrevious} from './grand-prix/test-assets.mjs';
        import {readFileSync} from 'node:fs';
        verifyPrevious(JSON.parse(readFileSync(process.argv[1],'utf8').split('\\n')[1].slice(12,-1)));
        console.log(JSON.stringify(Object.keys(verifySports())));
    """,str(Path(preview).resolve())],text=True,cwd=ROOT)
    previous={MOUNT+k:(gzip.decompress(base64.b64decode(v[1])),v[0]) for k,v in source.items()
              if not k.startswith('/assets/')}
    current={k:v for k,v in previous.items() if not k.startswith(MOUNT+'/grand-prix/')}
    def put(key):
        path=ROOT/key.lstrip('/')
        data=path.read_bytes()
        if key=='/grand-prix/index.html':
            assert data.count(b'<head>')==1
            data=data.replace(b'<head>',b'<head><meta name="asobi-daily" content="v1"><meta name="asobi-room" content="v1">')
        mime=mimetypes.guess_type(path)[0] or 'application/octet-stream'
        current[MOUNT+key]=(data,mime)
    for key in json.loads(checked):put(key)
    for path in (ROOT/'grand-prix').iterdir():
        if path.name.startswith('test-') or path.name in ['room-actions.mjs','sport-referee.mjs']:continue
        if path.suffix in ('.mjs','.js','.html','.css'):put('/grand-prix/'+path.name)
    return previous,current
