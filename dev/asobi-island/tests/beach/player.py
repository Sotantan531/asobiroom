"""Local browser fixture. No credentials, deployment environment or live rooms."""
from contextlib import contextmanager
from shutil import which

from playwright.sync_api import sync_playwright


@contextmanager
def lab(port, resolution, query):
    errors = []

    def error(value):
        errors.append(str(value))
        print("error", value, flush=True)

    def console(message):
        if message.type == "error" or "shader error" in message.text.lower():
            error(message.text)
        elif message.type == "warning":
            print("warning", message.text, flush=True)

    w, h = map(int, resolution.split("x"))
    with sync_playwright() as ctl:
        exe = which("chromium") or which("google-chrome")
        # Input-only tests use real DOM targets but never start a 3D renderer.
        # Avoid running the page compositor through SwiftShader for every tap.
        args = ["--disable-dev-shm-usage"]
        if "&ui-only" in query:
            args.append("--disable-gpu")
        else:
            args.extend(["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"])
        browser = ctl.chromium.launch(executable_path=exe, args=args)
        page = browser.new_page(viewport={"width": w, "height": h}, has_touch=True)
        page.set_default_timeout(150000)
        page.route_web_socket("**/*", lambda ws: None)
        page.on("pageerror", error)
        page.on("response", lambda r: error(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)
        page.on("console", console)
        page.goto(f"http://127.0.0.1:{port}/tools/beach/lab.html?defer&{query}", timeout=120000)
        page.wait_for_function("window.lab !== undefined", timeout=150000)
        try:
            yield page
        finally:
            browser.close()
    assert not errors, errors
