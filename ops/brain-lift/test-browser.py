"""Chromium UI regression tests. Serve the repo root on 127.0.0.1:4381.

Uses the real app, DOM, inputs, images and Web Audio. Intercept only the 3D
module, simulate the game clock and visibility changes, mock speech and the
microphone. No production, remote API or real microphone access.
"""
from contextlib import contextmanager
import sys
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = "http://127.0.0.1:4381/brain-lift/"
NORMAL_MS = 2200
FAST_MS = 790
SCENE = """export async function createScene() {
  return {draw(frame) {window.qa.frame = frame}, resize(){}, dispose(){}};
}"""

INIT = """
window.qa = {
  time: 1000, hidden: false, requests: 0, stopped: 0,
  step(ms) {
    this.time += ms;
    return new Promise(resolve => requestAnimationFrame(() =>
      requestAnimationFrame(() => resolve(document.querySelector('#app').dataset.state))));
  },
  visible(yes) {
    this.hidden = !yes;
    document.dispatchEvent(new Event('visibilitychange'));
  },
  async question() {
    const {questions} = await import('./questions.js');
    const id = JSON.parse(localStorage.getItem('brain-lift.recent.v1')).at(-1);
    const {answer,reading,explanation,genre,difficulty} = questions.find(q=>q.id===id);
    return {id,answer,reading,explanation,genre,difficulty};
  },
  async choose(correct) {
    const {answer} = await this.question();
    const el = [...document.querySelectorAll('#choices button')].find(b =>
      (b.querySelector('span').textContent===answer)===correct);
    el.click();
    return document.querySelector('#app').dataset.state;
  }
};
Object.defineProperty(performance,'now',{value:()=>qa.time});
Object.defineProperty(Event.prototype,'timeStamp',{get:()=>qa.time});
Object.defineProperty(document,'hidden',{get:()=>qa.hidden});
Object.defineProperty(navigator,'mediaDevices',{value:{
  async getUserMedia({audio}) {
    if(!audio)throw Error('expected mic');
    qa.requests++;
    if(qa.deny)throw new DOMException('denied','NotAllowedError');
    return {getTracks:()=>[{stop(){qa.stopped++}}]};
  }
}});
window.webkitSpeechRecognition = undefined;
window.SpeechRecognition = class {
  start() { qa.rec = this; this.onstart(); }
  abort() { this.aborted = true; }
  emit(text,final) {
    const result = [{transcript:text}];
    result.isFinal = final;
    this.onresult({results:[result],resultIndex:0});
  }
};
"""


@contextmanager
def fixture(browser, phone=False, speech=True):
    ctx = browser.new_context(
        viewport={"width": 390, "height": 844} if phone else {"width": 1280, "height": 720},
        is_mobile=phone, has_touch=phone, device_scale_factor=2 if phone else 1,
    )
    page = ctx.new_page()
    page.set_default_timeout(3500)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("response", lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)

    def serve(route):
        url = urlsplit(route.request.url)
        if url.scheme == "data":
            return route.continue_()
        if url.netloc != "127.0.0.1:4381" or route.request.method != "GET":
            errors.append(("unexpected network", route.request.url))
            return route.abort()
        if url.path == "/brain-lift/scene.js":
            return route.fulfill(body=SCENE, content_type="text/javascript")
        return route.continue_()

    page.route("**/*", serve)
    page.add_init_script(INIT + ("" if speech else "window.SpeechRecognition=undefined;"))
    try:
        page.goto(ROOT)
        page.wait_for_selector("#start:enabled")
        assert state(page) == "TITLE"
        yield page
        assert not errors, errors
    except Exception:
        print("Browser diagnostics", errors, page.evaluate("""() => ({
          screen:document.querySelector('#app')?.dataset.state, frame:qa.frame,
          text:document.body.innerText.slice(0,600)
        })"""))
        raise
    finally:
        ctx.close()


def state(p):
    return p.locator("#app").get_attribute("data-state")


def step(p, ms, expected=None):
    value = p.evaluate("ms => qa.step(ms)", ms)
    if expected:
        assert value == expected, (ms, value, expected)
    return value


def choose(p, correct=True):
    value = p.evaluate("ok => qa.choose(ok)", correct)
    assert value == ("CORRECT" if correct else "WRONG"), value


def select(p, kind, value):
    p.click("#" + kind)
    p.click('.option[data-value="' + value + '"]')


def begin(p, configured=False):
    p.click("#start")
    if configured:
        p.click("#go")
    step(p, 1000, "COUNTDOWN")
    step(p, 960, "QUESTION")


def result(p, final, best):
    assert state(p) == "RESULT"
    floors = p.locator(".results b").all_text_contents()
    assert floors == [final, best], floors


def pace(p):
    # Start with no preferences. The regular ascent keeps the new floor's
    # doors shut after arrival and opens them just before the next clue.
    begin(p)
    first = p.evaluate("qa.question()")
    clue = """() => {
        const el = document.querySelector('#clue');
        return el.querySelector('img')?.src || el.textContent;
    }"""
    initial = p.evaluate(clue)
    choose(p)
    step(p, 179, "CORRECT")
    assert p.evaluate("qa.frame.floor === 1 && qa.frame.duration === 2.2")
    step(p, 1, "ASCENDING")
    step(p, 510, "ASCENDING")
    assert p.evaluate("qa.frame.speed > 0 && qa.frame.floor > 1 && qa.frame.floor < 2")
    assert p.evaluate("document.querySelector('#monitor').style.opacity") == '0'
    step(p, 509, "ASCENDING")
    assert p.text_content("#floor") == "01"
    step(p, 1, "ASCENDING")
    assert p.text_content("#floor") == "02"
    assert p.evaluate("Math.abs(qa.frame.floor - 2) < .00001")

    def gap():
        return p.evaluate("""() => {
            const panel = document.querySelector('#landing');
            if (panel.hidden) throw Error('Expected closed or partially open doors');
            return parseFloat(panel.style.getPropertyValue('--gap'));
        }""")

    assert gap() == 0
    step(p, 819, "ASCENDING")
    assert p.evaluate(clue) == initial
    step(p, 1, "ASCENDING")
    assert gap() == 0
    step(p, 90, "ASCENDING")
    assert 0 < gap() < 52
    upcoming = p.evaluate(clue)
    assert upcoming and upcoming != initial
    assert p.evaluate("document.querySelector('#monitor').style.opacity") == '1'
    assert p.is_hidden("#controls")
    assert p.text_content("#seconds") == "5.0"
    p.keyboard.press("1")
    step(p, 89, "ASCENDING")
    assert p.evaluate("qa.question()") == first
    step(p, 1, "QUESTION")
    assert p.is_hidden("#landing")
    assert p.evaluate("qa.question()") != first
    assert p.evaluate(clue) == upcoming
    assert p.is_visible("#controls")
    assert p.text_content("#time") == "57.8" and p.text_content("#seconds") == "5.0"

    # Test both the settings UI and the persisted value across fresh page loads.
    for fast, duration in [(True, FAST_MS), (False, NORMAL_MS)]:
        p.click("#pause")
        p.click("#quit")
        p.click("#settings")
        assert p.is_checked("#fast") != fast
        p.set_checked("#fast", fast)
        p.click("#done")
        p.reload()
        p.wait_for_selector("#start:enabled")
        p.click("#settings")
        assert p.is_checked("#fast") == fast
        p.click("#done")
        begin(p)
        choose(p)
        launch = 76 if fast else 180
        step(p, launch - 1, "CORRECT")
        step(p, 1, "ASCENDING")
        assert p.evaluate("qa.frame.duration * 1000") == duration
        opening = 623 if fast else 2020
        step(p, opening - launch, "ASCENDING")
        assert gap() == 0
        step(p, 80, "ASCENDING")
        assert 0 < gap() < 52
        step(p, duration - opening - 81, "ASCENDING")
        step(p, 1, "QUESTION")
        assert p.text_content("#floor") == "02"
        assert p.text_content("#seconds") == "5.0"
        choose(p, False)
        step(p, 350, "FALLING")
        step(p, 349, "LANDING")
        step(p, 1, "QUESTION")
        assert p.text_content("#floor") == "01"


def solo(p):
    p.click("#favorite")
    p.click("#settings")
    assert not p.is_checked("#fast")
    p.check("#fast")
    p.locator("#music").press("Home")
    p.locator("#effects").press("ArrowLeft")
    p.click("#done")
    p.reload()
    p.wait_for_selector("#start:enabled")
    assert p.get_attribute("#favorite", "aria-pressed") == "true"
    levels = p.evaluate("AsobiRoom.levels")
    assert levels["music"] == 0 and levels["effects"] == 99, levels
    begin(p)
    assert p.text_content("#time") == "60.0" and p.text_content("#seconds") == "5.0"
    assert p.locator("#choices button").count() == 4
    assert p.evaluate("""() => {const image = document.querySelector('#clue img');
        return image.complete && image.naturalWidth > 0}""")
    step(p, 5060, "WRONG")
    assert "時間切れ" in p.text_content("#answerMark")
    step(p, 450, "QUESTION")
    assert p.text_content("#floor") == "01"
    # 9 ascents after the timeout. Reach 10F with just over 3 s remaining.
    for floor in range(2, 11):
        step(p, 4900)
        if floor == 2:
            correct = p.evaluate("""async () => {
              const q=await qa.question();
              return [...document.querySelectorAll('#choices span')].findIndex(el=>el.textContent===q.answer)+1;
            }""")
            p.keyboard.press(str(correct))
            assert state(p) == "CORRECT"
        else:
            choose(p)
        step(p, 180, "ASCENDING")
        step(p, 620, "QUESTION")
        assert p.text_content("#floor") == f"{floor:02}"
    assert p.text_content("#genre") == "最終問題"
    assert p.locator("#clock.danger").count() == 1
    step(p, 59900 - 5510 - 9 * 5700, "QUESTION")
    assert p.text_content("#time") == "0.1"
    choose(p, False)
    step(p, 790, "FALLING")
    assert 1 < int(p.text_content("#floor")) < 10
    assert p.text_content("#time") == "0.0"
    step(p, 1390, "LANDING")
    step(p, 150, "TIME_UP")
    step(p, 960, "RESULT")
    result(p, "1階", "10階")
    assert p.locator("details .review").count() == 2
    p.click("#retry")
    step(p, 2000, "QUESTION")
    assert p.text_content("#time") == "60.0"
    for play in range(2):
        for i in range(10):
            step(p, 150)
            choose(p)
            step(p, 800 if i < 9 else 1500, "QUESTION" if i < 9 else "ROOFTOP")
        assert p.text_content("#floor") == "RF"
        if play:
            p.click("#skip")
        else:
            assert not p.is_visible("#skip")
            step(p, 1300)
            assert "完全クリア" in p.text_content("#announcement")
            step(p, 3600, "RESULT")
        result(p, "屋上", "屋上")
        if not play:
            p.click("#retry")
            step(p, 2000, "QUESTION")
    p.click("#homeBtn")
    p.click("#ranking")
    panel = p.text_content("#panel")
    assert "プレイ 3 回" in panel and "クリア 2 回" in panel and "屋上" in panel, panel
    p.click("#back")
    p.click("#settings")
    p.select_option("#duration", "20")
    p.click("#done")
    begin(p)
    for _ in range(2):
        step(p, 19900)
        choose(p)
        step(p, 800, "QUESTION")
    step(p, 18500)
    assert p.text_content("#time") == "0.1"
    choose(p)
    step(p, 145, "ASCENDING")
    step(p, 680, "TIME_UP")
    step(p, 1000, "RESULT")
    result(p, "4階", "4階")
    p.click("#homeBtn")
    p.click("#ranking")
    assert "プレイ 1 回" in p.text_content("#panel")


def all_drops(p):
    # A sweep through all 45 ascents and 10 drops fits into one fast run.
    p.click("#settings")
    p.check("#fast")
    p.click("#done")
    begin(p)
    for floor in range(1, 11):
        for i in range(floor - 1):
            choose(p)
            step(p, 340, "ASCENDING")
            assert p.evaluate("document.querySelector('#monitor').style.opacity") == '0'
            step(p, 460, "QUESTION")
        assert int(p.text_content("#floor")) == floor
        choose(p, False)
        length = 440 if floor == 1 else 700 + 200 * (floor - 2)
        step(p, length / 2, "FALLING")
        if floor > 1:
            assert 1 < p.evaluate("qa.frame.floor") < floor
        step(p, length / 2 - 90, "LANDING")
        step(p, 100, "QUESTION")
        assert p.text_content("#floor") == '01'
    assert p.evaluate("qa.time < 63000")


def coop(p):
    select(p, "mode", "coop")
    for _ in range(3):
        p.click("#add")
    assert p.is_disabled("#add")
    for i, name in enumerate(["ゆう", "りん", "しん", "ひな", "みお"]):
        p.locator("#names input").nth(i).fill(name)
    p.locator(".rename").nth(1).locator('button[aria-label="前へ移動"]').click()
    p.click("#go")
    begin(p, True)
    assert p.text_content("#player").startswith("りん")
    assert "ゆう" in p.text_content("#player small")
    step(p, 800)
    p.keyboard.press("Escape")
    assert state(p) == "PAUSED"
    p.keyboard.press("1")
    step(p, 62000, "PAUSED")
    p.click("#resume")
    step(p, 0, "QUESTION")
    assert p.text_content("#time") == "59.2"
    choose(p)
    step(p, NORMAL_MS, "QUESTION")
    assert p.text_content("#player").startswith("ゆう")
    p.evaluate("qa.visible(false)")
    step(p, 61200, "PAUSED")
    p.evaluate("qa.visible(true)")
    assert state(p) == "PAUSED"
    p.click("#resume")
    step(p, 0, "QUESTION")
    assert p.text_content("#seconds") == "5.0"
    choose(p, False)
    step(p, 705, "QUESTION")
    assert p.text_content("#player").startswith("ゆう") and p.text_content("#floor") == "01"
    choose(p)
    step(p, NORMAL_MS, "QUESTION")
    assert p.text_content("#player").startswith("しん")


def battle(p):
    select(p, "mode", "battle")
    p.locator("#names input").nth(0).fill("朝")
    p.locator("#names input").nth(1).fill("夜")
    p.select_option("#duration", "20")
    p.click("#go")
    begin(p, True)
    for i, name in enumerate(["朝", "夜", "朝", "夜"]):
        assert p.text_content("#player") == name
        for _ in range(2):
            step(p, 20060, "WRONG")
            step(p, 450, "QUESTION")
        if i == 2:
            step(p, 18880)
            choose(p)
            step(p, NORMAL_MS, "TIME_UP")
        else:
            step(p, 19040, "TIME_UP")
        step(p, 1000, "RESULT")
        if i == 1:
            assert "同点・決勝戦" in p.text_content("#heading")
        if i < 3:
            p.click("#retry")
            step(p, 2000, "QUESTION")
    assert p.text_content("#heading") == "朝 の勝利！"
    assert p.locator(".scores li").all_text_contents()[:2] == ["朝2階", "夜1階"]


def keyboard_practice(p):
    select(p, "input", "keyboard")
    select(p, "mode", "practice")
    p.select_option("#genreSelect", "国旗")
    p.select_option("#difficulty", "1")
    p.select_option("#duration", "12")
    p.click("#go")
    begin(p, True)
    assert p.text_content("#time") == "∞" and p.text_content("#seconds") == "12.0"
    q = p.evaluate("qa.question()")
    assert q["genre"] == "国旗" and q["difficulty"] == 1
    roman = {"日本": "Nihon", "フランス": "Furansu", "イタリア": "Itaria",
             "ドイツ": "Doitsu", "スイス": "Suisu", "中国": "Chuugoku"}
    p.keyboard.press("Escape")
    assert state(p) == "PAUSED"
    p.locator("#resume").press("Enter")
    step(p, 100, "QUESTION")
    assert p.evaluate("document.activeElement.id") == "answer"
    p.fill("#answer", roman[q["answer"]] + "x")
    p.keyboard.press("Backspace")
    p.dispatch_event("#answer", "compositionstart")
    p.keyboard.press("Enter")
    assert state(p) == "QUESTION"
    p.dispatch_event("#answer", "compositionend")
    p.keyboard.press("Enter")
    assert state(p) == "CORRECT"
    step(p, NORMAL_MS, "REVIEW")
    assert q["explanation"] in p.text_content(".review")
    step(p, 70000, "REVIEW")
    p.click("#next")
    step(p, 10, "QUESTION")
    q = p.evaluate("qa.question()")
    p.fill("#answer", q["reading"])
    p.keyboard.press("Enter")
    step(p, NORMAL_MS, "REVIEW")
    assert "正解" in p.text_content("#heading")
    p.click("#next")
    step(p, 10)
    step(p, 12080)
    step(p, 1000, "REVIEW")
    assert p.text_content("#heading") == "時間切れ"
    p.click("#end")
    result(p, "1階", "3階")
    p.click("#retry")
    step(p, 2000, "QUESTION")
    p.keyboard.press("Escape")
    p.click("#quit")
    p.locator("#input").press("Enter")
    assert p.is_visible('[data-value="choice"]')


def mobile_kana(p):
    select(p, "input", "kana")
    begin(p)
    q = p.evaluate("qa.question()")

    def press(key):
        p.locator("#pad").get_by_role("button", name=key, exact=True).tap()

    for key in ["は","゜","た","゛","つ","小字","ー","削除"]:
        press(key)
    assert p.input_value("#answer") == "ぱだっ"
    press("全消去")
    assert p.input_value("#answer") == ""
    p.set_viewport_size({"width": 844, "height": 390})
    step(p, 10, "QUESTION")
    for selector in ["#monitor", "#pad", "#confirm"]:
        box = p.locator(selector).bounding_box()
        assert box["y"] >= -1 and box["y"] + box["height"] <= 391, (selector, box)
    p.set_viewport_size({"width": 390, "height": 844})
    step(p, 10, "QUESTION")
    for c in q["reading"]:
        plain = "かきくけこさしすせそたちつてとはひふへほう"
        voiced = "がぎぐげござじずぜぞだぢづでどばびぶべぼゔ"
        if c in voiced:
            press(plain[voiced.index(c)])
            press("゛")
        elif c in "ぱぴぷぺぽ":
            press("はひふへほ"["ぱぴぷぺぽ".index(c)])
            press("゜")
        elif c in "ぁぃぅぇぉゃゅょっゎ":
            press("あいうえおやゆよつわ"["ぁぃぅぇぉゃゅょっゎ".index(c)])
            press("小字")
        else:
            press(c)
    assert p.input_value("#answer") == q["reading"]
    p.tap("#confirm")
    assert state(p) == "CORRECT"
    step(p, NORMAL_MS, "QUESTION")


def endless(p):
    select(p, "mode", "endless")
    begin(p)
    for i in range(20):
        step(p, 3100)
        choose(p)
        step(p, NORMAL_MS, "QUESTION")
    assert p.text_content("#floor") == "21" and p.text_content("#time") == "∞"
    p.click("#pause")
    p.click("#end")
    result(p, "21階", "21階")


def speech(p):
    select(p, "input", "voice")
    p.click("#start")
    assert "外部" in p.text_content("#panel") and p.evaluate("qa.requests") == 0
    p.click("#allow")
    step(p, 2000, "QUESTION")
    assert p.evaluate("qa.requests===1 && qa.stopped===1 && qa.rec.lang==='ja-JP'")
    assert "認識中" in p.text_content("#hearing")
    p.evaluate("qa.rec.emit('未確定',false)")
    p.click("#confirm")
    assert state(p) == "QUESTION" and p.input_value("#answer") == ""
    p.evaluate("qa.rec.emit('誤認識',true)")
    assert state(p) == "QUESTION" and p.input_value("#answer") == "誤認識"
    p.click("#repeat")
    assert p.input_value("#answer") == ""
    p.evaluate("async () => qa.rec.emit((await qa.question()).reading,true)")
    p.click("#confirm")
    step(p, NORMAL_MS, "QUESTION")
    assert p.text_content("#floor") == "02"
    p.evaluate("qa.rec.onerror({error:'network'})")
    assert "音声認識を使えません" in p.text_content("#heading")
    assert p.evaluate("!JSON.stringify(localStorage).includes('誤認識')")
    p.click("#close")
    p.evaluate("qa.deny=true")
    p.click("#start")
    p.click("#allow")
    assert "マイクの許可" in p.text_content("#panel")
    p.click("#other")
    assert p.is_enabled('[data-value="choice"]')


def unsupported(p):
    p.click("#input")
    assert p.is_disabled('[data-value="voice"]')
    assert "非対応" in p.text_content('[data-value="voice"]')


with sync_playwright() as runtime:
    browser = runtime.chromium.launch(executable_path="/usr/bin/chromium")
    cases = [pace, solo, all_drops, coop, battle, keyboard_practice, mobile_kana, endless, speech, unsupported]
    tests = {case.__name__: case for case in cases}
    for name in sys.argv[1:] or tests:
        scenario = tests[name]
        with fixture(browser, phone=scenario == mobile_kana, speech=scenario != unsupported) as page:
            scenario(page)
        print("PASS", scenario.__name__, flush=True)
    browser.close()
