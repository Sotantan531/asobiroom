"""After npm run build: compare the browser module Worker with the Node solver.

Uses the same installed Python Playwright and Chromium as ops/capture-covers.py.
The local origin serves only the solver assets, without a game or backend.
"""
import json
import os
import subprocess
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
release = os.getenv("YACHT_TEST_PUBLIC") == "1"
PUBLIC = (Path(os.getenv("YACHT_PUBLIC_ROOT", ROOT.parent)) / "yacht/compiled" if release
          else ROOT / "dist/public")
CORPUS = [
    dict(seed=(0xA592F8ED * i) % (2**32), count=1 + i % 5, strength=(i // 5) / 7)
    for i in range(40)
] + [
    dict(seed=50331940, count=5, strength=1, version=1),
    dict(seed=2**32-1, count=5, strength=.5),
    dict(seed=50332964, count=5, strength=1, version=1),
    dict(seed=50331698, count=5, strength=1, version=1),
    dict(seed=177415135, count=5, strength=.25, version=2),
    dict(seed=220579457, count=5, strength=1, version=2),
    dict(seed=3112418997, count=5, strength=1, version=2),
    dict(seed=2670585667, count=5, strength=.75, version=3),
    dict(seed=251607112, count=5, strength=.75, version=3),
    dict(seed=1595083440, count=5, strength=1, version=3),
    dict(seed=50332710, count=5, strength=1),
]

# Compare multiple mid-flight ring samples, the complete impact count, final
# orientations and faces. The samples use raw numbers, without rounding.
SUMMARY = """({frames,impacts,corrections,faces,duration})=>({
    samples:[frames[20],frames[66],frames[95],frames.at(-1)],
    landings:frames.filter(f=>f.landings).map(f=>f.landings),
    sounds:impacts.length,corrections,faces,duration
})"""


class Scene(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/":
            mime, data = "text/html", b"<!doctype html><title>Replay test</title>"
        elif self.path in ("/thrower.js", "/rapier.wasm"):
            mime = "application/wasm" if self.path.endswith(".wasm") else "text/javascript"
            data = (PUBLIC / self.path[1:]).read_bytes()
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *_args):
        pass


def main():
    js = """
        import {initPhysics,simulate} from './src/physics.ts'
        await initPhysics()
        const inputs=JSON.parse(process.argv[1])
        const summary=SUMMARY
        console.log(JSON.stringify(inputs.map(({seed,count,strength,version})=>
            summary(simulate(seed,count,strength,true,version))
        )))
    """.replace("SUMMARY", SUMMARY)
    # A pre-update public tab calls the new Worker without a version.
    # New public tabs always supply one. Exercise both paths.
    inputs = CORPUS
    if release:
        inputs = [{'version': 3, **c} for c in CORPUS]
        inputs += [dict(seed=691525041, count=5, strength=.5), dict(seed=1234, count=1, strength=.875)]
    reference = [{'version': 1, **c} for c in inputs] if release else inputs
    expected = json.loads(subprocess.check_output(
        ["node", "--input-type=module", "-e", js, json.dumps(reference)], cwd=ROOT
    ))
    run = """async inputs=>{
        const worker=new Worker('./thrower.js',{type:'module'})
        const {compute} = await import('./thrower.js')
        const summary=SUMMARY
        const results=[]
        try {
            for(const [id,input] of inputs.entries()){
                const row=await new Promise((resolve,reject)=>{
                    const timer=setTimeout(()=>reject(new Error('worker timeout')),5000)
                    worker.onerror=e=>reject(new Error(e.message))
                    worker.onmessage=({data})=>{
                        clearTimeout(timer)
                        if(data.error||data.id!==id)reject(new Error('bad replay'))
                        else resolve(summary(data.result))
                    }
                    worker.postMessage({id,...input})
                })
                results.push([row, summary(await compute(input))])
            }
        } finally { worker.terminate() }
        return results
    }""".replace("SUMMARY", SUMMARY)
    with ThreadingHTTPServer(("127.0.0.1", 0), Scene) as httpd, sync_playwright() as pw:
        Thread(target=httpd.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium")
        try:
            page = browser.new_page()
            page.goto("http://127.0.0.1:%d/" % httpd.server_port)
            actual = page.evaluate(run, inputs)
            for i, row in enumerate(expected):
                assert actual[i][0] == row, f"worker replay drift at {inputs[i]}"
                assert actual[i][1] == row, f"fallback replay drift at {inputs[i]}"
            print(f"{len(expected)} exact replays in Chromium {browser.version} worker, fallback and Node")
        finally:
            browser.close()
            httpd.shutdown()


if __name__ == "__main__":
    main()
