"""Optional second-engine smoke check. Use a desktop or Xvfb and a WebKitGTK
4.1 installation with PyGObject. The test drives the loopback game with its
own clock, no score submission and an ephemeral browser context. This is a
WebKit compatibility check; the screen dimensions do not emulate iOS hardware.
"""

import json
import sys
import time
from pathlib import Path
import gi
from fixtures import route_draws

gi.require_version("WebKit2", "4.1")
gi.require_version("Gtk", "3.0")
gi.require_version("Gdk", "3.0")
from gi.repository import WebKit2 as WK, Gtk, GLib, Gdk  # noqa: E402

url = "http://127.0.0.1:4319/dev/ore-sushi/"
out = Path(sys.argv[1])
out.mkdir(exist_ok=True, parents=True)
print(
    "WebKitGTK",
    WK.get_major_version(),
    WK.get_minor_version(),
    WK.get_micro_version(),
    flush=True,
)
window = Gtk.Window()
window.set_default_size(393, 852)
window.set_decorated(False)
web = WK.WebView.new_with_context(WK.WebContext.new_ephemeral())
settings = web.get_settings()
settings.set_enable_webgl(True)
settings.set_hardware_acceleration_policy(WK.HardwareAccelerationPolicy.ALWAYS)
settings.set_enable_write_console_messages_to_stdout(True)
settings.set_enable_page_cache(False)
window.add(web)
window.show_all()
web.get_user_content_manager().add_script(
    WK.UserScript.new(
        route_draws([13,2]) + ";\n" +
        """
if (location.hostname==='127.0.0.1'){
  localStorage.setItem('asobiroom-community-publish-v1','off')
  localStorage.setItem('ore-sushi-v1-prefs',JSON.stringify({quality:'auto',mute:true}))
  window.errors=[]
  window.addEventListener('error',e=>errors.push(e.message))
  window.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)))
}""",
        WK.UserContentInjectedFrames.TOP_FRAME,
        WK.UserScriptInjectionTime.START,
        None,
        None,
    )
)


def permit(view, decision, kind):
    if kind == WK.PolicyDecisionType.NAVIGATION_ACTION:
        if not decision.get_navigation_action().get_request().get_uri().startswith(url):
            decision.ignore()
            return True
    return False


def shot(name):
    pixbuf = Gdk.pixbuf_get_from_window(
        window.get_window(),
        0,
        0,
        window.get_allocated_width(),
        window.get_allocated_height(),
    )
    pixbuf.savev(str(out / (name + ".png")), "png", [], [])


def evaluate(script, callback=None):
    web.evaluate_javascript(script, -1, None, None, None, callback, None)


probe = """
JSON.stringify(document.querySelector('#loading')&&{
  current:document.querySelector('section:not([hidden])')?.id,
  score:document.querySelector('#score strong')?.textContent,
  modal:document.querySelector('dialog[open]')?.id,
  total:document.querySelector('#total')?.textContent,
  stats:document.querySelector('#stats')?.textContent,
  size:[innerWidth,innerHeight],
  errors,
  posts:performance.getEntriesByType('resource').filter(e=>e.name.includes('/ranks')).length
})"""
stage = "title"
start = time.monotonic()
deadline = start + 150


def later(fn, ms):
    def call():
        fn()
        return False

    GLib.timeout_add(ms, call)


def check():
    if time.monotonic() > deadline:
        shot("timeout")
        Gtk.main_quit()
    else:
        evaluate(probe, inspect)


def inspect(view, result, unused):
    global stage
    try:
        item = json.loads(web.evaluate_javascript_finish(result).to_string())
        if not item:
            return later(check, 400)
        current = item.get("current")
        score = int(item["score"])
        modal = item.get("modal")
        print(
            round(time.monotonic() - start, 1), stage, current, score, modal, flush=True
        )
        assert (
            item["size"] == [393, 852] and not item["errors"] and not item["posts"]
        ), item
        if stage == "title" and current == "title":

            def begin():
                global stage
                shot("title")
                stage = "run"
                evaluate("document.querySelector('#start').click();true")
                later(check, 350)

            return later(begin, 2200)
        if modal == "paused":
            evaluate("document.querySelector('#resume').click();true")
        elif stage == "run" and current == "game" and score >= 10:
            shot("run")
            stage = "capture"
        elif stage == "capture" and current == "cinema":
            assert score == 29
            later(lambda: shot("cinema"), 1300)
            stage = "result"
        elif stage == "result" and modal == "result" and item["total"] == "29 点":
            assert "非公開" in item["stats"] and "3.0 m" in item["stats"]

            def retry():
                global stage
                shot("result")
                stage = "retry"
                # Check the immediate reset without waiting for a frame.
                evaluate("document.querySelector('#retry').click();" + probe, inspect)

            return later(retry, 1700)
        elif stage == "retry":
            assert current == "game" and score == 0 and not modal
            stage = "pass"
            Gtk.main_quit()
            return
        later(check, 350)
    except Exception as exc:
        print("FAIL", repr(exc))
        Gtk.main_quit()


web.connect("decide-policy", permit)
web.load_uri(url)
later(check, 700)
Gtk.main()
if stage != "pass":
    sys.exit(1)
print("WebKitGTK PASS")
