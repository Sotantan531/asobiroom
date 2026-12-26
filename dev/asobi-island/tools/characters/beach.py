"""Capture the board and its animated beach with the studio camera.
Run against Vite. Only the separate 3D model viewer uses the resulting frame.
"""
import os
import sys
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(sys.argv[1])
out.parent.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME","/usr/bin/chromium"),
        args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
    p = b.new_page(viewport=dict(width=1360,height=760),device_scale_factor=1)
    failures = []
    p.on('pageerror',lambda e: failures.append(str(e)))
    p.set_default_timeout(360000)
    p.add_init_script('localStorage.setItem("asobiroom.island.dev.v1.settings",JSON.stringify({quality:3,environment:0}))')
    p.goto('http://127.0.0.1:'+os.environ.get('PORT','5129')+'/?lab&still')
    p.wait_for_function('window.island?.ready && !island.loading')
    got = p.evaluate("""()=>{
       const {board,studio,host}=island;
       host.begin();
       studio.sandbar.photo(board,1.4,0);
       studio.paint('crew',1.4,[]);
       return host.renderer.domElement.toDataURL('image/webp',.92);
    }""")
    assert got.startswith('data:image/webp;base64,') and not failures, failures
    out.write_bytes(base64.b64decode(got.split(',')[1]))
    print(out,out.stat().st_size,flush=True)
    b.close()
