"""Generate the static CubeUV texture used by all reflective objects."""

from base64 import b64decode
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=[
            "--use-gl=angle",
            "--use-angle=gl-egl",
            "--ignore-gpu-blocklist",
            "--enable-webgl",
            "--enable-gpu",
        ],
    )
    page = b.new_page()

    def handler(r):
        path = urlsplit(r.request.url).path
        if path == "/":
            r.fulfill(content_type="text/html", body="<!doctype html>")
        elif path == "/ops/ore-sushi/reflection.mjs" or path.startswith("/billiards/vendor/"):
            r.fulfill(content_type="text/javascript", path=root / path[1:])
        else:
            r.abort()

    page.route("**/*", handler)
    page.goto("http://localhost/")
    data = page.evaluate("""async()=> (await import('/ops/ore-sushi/reflection.mjs')).bake()""")
    asset = root / "ore-sushi/reflection.png"
    asset.write_bytes(b64decode(data.split(",")[1]))
    print(asset.name, asset.stat().st_size)
    b.close()
