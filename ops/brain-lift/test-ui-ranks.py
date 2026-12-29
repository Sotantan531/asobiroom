"""Offline Chromium -> actual /ranks handler -> in-memory SQLite integration.

Run with Python Playwright, Chromium and Node 24+. Intercept every page request
without forwarding any to the network. The DEV URL only selects records.js's
DEV branch. Use no browser profile, remote API, existing D1 or auth cookies.
"""
import json
import mimetypes
from pathlib import Path
import subprocess
from urllib.parse import urlsplit
from uuid import uuid4

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
ORIGIN = "https://asobiroom-dev.aza106302.workers.dev"
PATH = "/dev/brain-lift/"
NODE = r"""
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {ranks} from './ranks.mjs';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync('schema.sql','utf8'));
const DB = {
  prepare(text) {
    const stmt = db.prepare(text);
    return {bind: (...args) => () => stmt.columns().length
      ? {results: stmt.all(...args)} : {results: [], meta: stmt.run(...args)}};
  },
  async batch(queries) {
    db.exec('BEGIN');
    try {
      const results = queries.map(q=>q());
      db.exec('COMMIT');
      return results;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  },
};
for await (const line of createInterface({input: process.stdin})) {
  const {path, ...init} = JSON.parse(line);
  const response = await ranks(new Request('https://brain-lift.invalid/' + path, init), {DB});
  console.log(JSON.stringify({status:response.status, body:await response.json()}));
}
db.close();
"""

# Step the game's animation frames deterministically. The DOM handlers, timer
# logic, question bank, controls, records module and UI are unmodified.
CLOCK = """
let now = 1000, frames = [];
window.requestAnimationFrame = fn => frames.push(fn);
Object.defineProperty(performance,'now',{value:()=>now});
Object.defineProperty(Event.prototype,'timeStamp',{get:()=>now});
const get = selector => document.querySelector(selector);
window.step = (dt,expected) => {
  now += dt;
  const callbacks = frames.splice(0);
  callbacks.forEach(fn => fn(now));
  if (get('#app').dataset.state !== expected) throw Error(get('#app').dataset.state+' != '+expected);
};
window.begin = (retry=false) => {
  get(retry?'#retry':'#start').click();
  step(2000,'QUESTION');
};
window.solve = async ({delay,count=10,fast=true}) => {
  const {questions} = await import('./questions.js');
  for(let i=1; i<=count; i++) {
    step(delay,'QUESTION');
    const current = JSON.parse(localStorage.getItem('brain-lift.recent.v1')).at(-1);
    const q = questions.find(q=>q.id===current);
    if(get('#play').dataset.input==='keyboard') {
      get('#answer').value = q.reading;
      get('#confirm').click();
    } else {
      [...document.querySelectorAll('#choices button')].find(b=>b.querySelector('span').textContent===q.answer).click();
    }
    const finish = i === 10 ? 1450 : fast ? 800 : 2200;
    step(200,'ASCENDING');
    step(finish - 200,i===10?'ROOFTOP':'QUESTION');
  }
  if(count===10) step(4900,'RESULT');
  else {
    get('#pause').click();
    get('#end').click();
  }
};
"""

events, errors = [], []


def intercept(route):
    req = route.request
    url = urlsplit(req.url)
    if url.scheme != "https" or url.netloc != urlsplit(ORIGIN).netloc:
        errors.append(("external", req.url))
        return route.abort()
    path = url.path.removeprefix(PATH)
    if path in ("ranks", "ranks/start"):
        headers = req.all_headers()
        if req.method == "POST" and headers.get("origin") != ORIGIN:
            errors.append(("origin", headers.get("origin")))
            return route.abort()
        msg = {
            "method": req.method, "path": path + ("?" + url.query if url.query else ""),
            "body": req.post_data,
            "headers": {k: v for k, v in headers.items() if k in ("content-type", "sec-fetch-site")},
        }
        worker.stdin.write(json.dumps(msg) + "\n")
        worker.stdin.flush()
        response = json.loads(worker.stdout.readline())
        events.append((path, req.post_data_json if req.method == "POST" else None, response["body"]))
        if response["status"] != 200:
            errors.append((path, response))
        return route.fulfill(status=response["status"], json=response["body"])
    if path == "scene.js":
        return route.fulfill(body="export async function createScene(){return {draw(){},dispose(){}}}",
                             content_type="text/javascript")
    asset = (ROOT / url.path.removeprefix("/dev/")).resolve()
    if url.path == PATH:
        asset = asset / "index.html"
    if req.method != "GET" or not asset.is_relative_to(ROOT) or not asset.is_file():
        errors.append(("unexpected", req.method, url.path))
        return route.abort()
    return route.fulfill(path=asset, content_type=mimetypes.guess_type(asset)[0])


def posts():
    return [(path, data) for path, data, _ in events if data]


def click(selector):
    page.eval_on_selector(selector, "el=>el.click()")


def show_board():
    click("#ranking")
    page.wait_for_selector("#remote h3")
    data = events[-1][2]
    assert events[-1][:2] == ("ranks", None)
    assert "全" + str(data["plays"]) + "プレイ" in page.text_content("#remote")
    assert "クリア " + str(data["stats"]["clears"]) + "回" in page.text_content("#remote")
    return data


def set_profile(name):
    profile = {"id": str(uuid4()), "name": name, "sessionToken": "synthetic-local-marker"}
    page.evaluate("p=>localStorage.setItem('asobiroom-player-v1',JSON.stringify(p))", profile)
    page.reload()
    page.wait_for_selector("#start:enabled")
    return profile


def play(delay, retry=False, count=10, opt_out=False, fast=True):
    n = len(posts())
    page.evaluate("retry=>begin(retry)", retry)
    page.evaluate("opts=>solve(opts)", {"delay": delay, "count": count, "fast": fast})
    if opt_out:
        page.wait_for_selector("#online p")
        assert "端末内" in page.text_content("#online")
        assert len(posts()) == n
        return
    page.wait_for_selector("#online .scores li")
    writes = posts()[n:]
    assert [path for path, _ in writes] == ["ranks/start", "ranks"], writes
    start, end = (entry[1] for entry in writes)
    assert all(start[key] == end[key] for key in ("id", "playerId", "board", "name"))
    assert end["history"] == [1] * count and end["final"] == count + 1
    assert end["clearMs"] == (10 * delay + 9 * (800 if fast else 2200) if count == 10 else None)
    return end


def toggle_speed(fast):
    click("#settings")
    assert page.is_checked("#fast") != fast
    click("#fast")
    assert page.is_checked("#fast") == fast
    click("#done")


def check():
    page.goto(ORIGIN + PATH)
    page.wait_for_selector("#start:enabled")
    first = set_profile("あお")
    standard = play(400, fast=False)
    assert standard["board"] == "solo-choice-5-2200"
    assert "自己ベスト屋上 ・ 23.80秒" in page.text_content(".summary")
    click("#homeBtn")
    standard_board = show_board()
    assert standard_board["rows"] == [{"name": "あお", "final": 11, "clearMs": 23800}]
    click("#back")
    toggle_speed(True)
    assert show_board()["plays"] == 0
    assert "あお　プレイ 0 回" in page.text_content("#panel")
    click("#back")
    page.evaluate("begin()")
    active = page.evaluate("""async () => {
      const {fetchBoard} = await import('./records.js');
      return fetchBoard({mode:'solo',input:'choice',seconds:5,fast:true});
    }""")
    assert active["plays"] == 1 and active["stats"]["active"] == 1
    assert active["stats"]["finishes"] == 0 and active["rows"] == []
    page.evaluate("solve({delay:400})")
    page.wait_for_selector("#online .scores li")
    assert len(posts()) == 4
    assert all(data["board"] == "solo-choice-5" for _, data in posts()[-2:])
    assert "あお屋上 ・ 11.20秒" in page.text_content("#online")
    assert "自己ベスト屋上 ・ 11.20秒" in page.text_content(".summary")
    slow = play(720, retry=True)
    assert "自己ベスト屋上 ・ 11.20秒" in page.text_content(".summary")
    fast = play(175, retry=True)
    assert slow["playerId"] == fast["playerId"] != first["id"]
    assert "自己ベスト屋上 ・ 8.95秒" in page.text_content(".summary")
    click("#homeBtn")
    board = show_board()
    assert board["rows"] == [{"name": "あお", "final": 11, "clearMs": 8950}]
    assert board["stats"] == {
        "active": 0, "clears": 3, "finishes": 3, "players": 1,
        "correct": 30, "wrong": 0, "durationMs": 11200 + 14400 + 8950,
    }
    assert "あお　プレイ 3 回" in page.text_content("#panel")
    assert len(board["recent"]) == 3 and "プレイ速報" in page.text_content("#remote")
    click("#back")
    print("PASS start, finish, PB improvement, shared display name, stats and feed", flush=True)

    toggle_speed(False)
    assert show_board() == standard_board
    assert "自己ベスト　屋上 ・ 23.80秒" in page.text_content("#panel")
    click("#back")
    toggle_speed(True)
    assert show_board() == board
    assert "自己ベスト　屋上 ・ 8.95秒" in page.text_content("#panel")
    click("#back")
    print("PASS standard and legacy ascent-speed separation for local and DEV scores", flush=True)

    click("#input")
    click('[data-value="keyboard"]')
    assert show_board()["plays"] == 0
    click("#back")
    assert play(300)["board"] == "solo-keyboard-5"
    click("#homeBtn")
    click("#settings")
    page.select_option("#duration", "8")
    click("#done")
    assert show_board()["plays"] == 0
    click("#back")
    click("#mode")
    click('[data-value="endless"]')
    assert play(500, count=3)["board"] == "endless-keyboard-8"
    click("#homeBtn")
    assert show_board()["rows"] == [{"name": "あお", "final": 4, "clearMs": None}]
    click("#back")
    click("#mode")
    click('[data-value="solo"]')
    click("#input")
    click('[data-value="choice"]')
    assert show_board()["plays"] == 3
    click("#back")
    print("PASS mode, input and answer-duration separation", flush=True)

    second = set_profile("はる")
    assert show_board()["rows"] == board["rows"]
    assert "はる　プレイ 0 回" in page.text_content("#panel")
    click("#back")
    other = play(200)
    assert other["playerId"] not in (second["id"], fast["playerId"])
    assert page.locator("#online li").all_text_contents() == ["あお屋上 ・ 8.95秒", "はる屋上 ・ 9.20秒"]
    click("#homeBtn")
    public = show_board()
    assert public["stats"]["players"] == 2
    assert public["plays"] == public["stats"]["finishes"] == 4
    click("#back")
    page.evaluate("localStorage.setItem('asobiroom-community-publish-v1','off')")
    play(130, opt_out=True)
    assert "自己ベスト屋上 ・ 8.50秒" in page.text_content(".summary")
    click("#homeBtn")
    assert show_board() == public
    assert "はる　プレイ 2 回" in page.text_content("#panel")
    output = json.dumps(posts())
    assert not any(marker in output for marker in [first["id"], second["id"], "synthetic-local-marker"])
    assert not errors, errors
    print("PASS profile isolation, top scores, opt-out, no external requests", flush=True)


with subprocess.Popen(["node", "--input-type=module", "-e", NODE],
                      text=True, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                      cwd=Path(__file__).resolve().parent) as worker, sync_playwright() as runtime:
    browser = runtime.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=["--host-resolver-rules=MAP * ~NOTFOUND", "--disable-background-networking"],
    )
    page = browser.new_page(service_workers="block")
    page.set_default_timeout(8000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", intercept)
    page.add_init_script(CLOCK)
    try:
        check()
    except Exception:
        print("Diagnostics:", errors, events[-1:] if events else [], page.text_content("body")[:500])
        raise
    finally:
        browser.close()
        worker.stdin.close()
