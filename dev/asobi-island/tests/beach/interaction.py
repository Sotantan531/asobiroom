"""Exercise the player's real touch, stick, keyboard and CPU routing for every beach game."""
from argparse import ArgumentParser
from pathlib import Path

from decisions import check_decision
from player import lab

parser = ArgumentParser()
parser.add_argument("ids", nargs="*", type=int)
parser.add_argument("--resolution", default="844x390")
parser.add_argument("--quality", type=int, default=0)
parser.add_argument("--seed", type=int, default=4)
parser.add_argument("--level", type=int, default=2)
parser.add_argument("--active", default="0123")
parser.add_argument("--local", default="0")
parser.add_argument("--out", type=Path)
parser.add_argument("--ui-only", action="store_true", help="exercise views without expensive GPU rendering")
parser.add_argument("--decisions", action="store_true", help="replay a real-keyboard tactical example for each game on seed 4")
parser.add_argument("--roundtrip", action="store_true", help="play to the end and retry twice through the same view")
parser.add_argument("--prefix", default="input")
parser.add_argument("--port", type=int, default=5131)
args = parser.parse_args()
local = list(map(int, args.local))
focus = local[0]
assert set(args.local) <= set(args.active)
assert not (args.ui_only and args.out)
if args.decisions:
    assert (args.local, args.active, args.seed, args.level) == ("0", "0123", 4, 2)
if args.out:
    args.out.mkdir(parents=True, exist_ok=True)

# Expected inputs are independent of the catalog, which generates the actual controls.
buttons = {
    1: "a b", 2: "left right a b", 3: "a b", 4: "stick a", 5: "left right",
    6: "stick a b", 7: "a b", 8: "a", 10: "stick a b", 11: "left right a",
    12: "left right", 13: "left right a b", 14: "a b", 15: "left right a",
    16: "stick a", 17: "left right a b",
    51: "a b", 52: "left right a b", 53: "stick a b", 54: "a b",
    55: "stick a", 56: "left right a b", 57: "left right a b",
}

# Read only. Assertions inspect the active rules instance, never alter its state.
def read(expression):
    return page.evaluate("""i => {
        const {sim:s} = window.lab.get()
        const p = s.crew ? s.crew[i] : s.craft[i]
        return (""" + expression + ") }", focus)


def verify(expression):
    assert read(expression), (game, expression, read("p"), read("s.frame"))


def step(frames=1):
    page.evaluate("""([n,level]) => {
        const {sim,hub}=window.lab.get()
        while(n-->0&&!sim.done)sim.tick(hub.poll(),level)
    }""", [frames, args.level])


def hold(key, frames):
    page.keyboard.down(key)
    step(frames)
    page.keyboard.up(key)
    step()


def press(key):
    page.keyboard.press(key)
    step()
    step()


def validate_button(row, key):
    button = page.locator(f'[data-hit="{key}"][data-row="{row}"]')
    rect = button.bounding_box()
    assert rect and rect["width"] >= 18 and rect["height"] >= 18, (game, row, key, rect)
    x = rect["x"] + rect["width"] * (.747 if key == "stick" else .5)
    y = rect["y"] + rect["height"] * .5
    visible = button.evaluate("(el, p) => el.contains(document.elementFromPoint(...p))", [x, y])
    assert visible, (game, row, key, rect)
    if key == "stick":
        # A stick must remain down when sampled. A face button intentionally gets
        # both edges between consecutive simulation ticks to check short taps.
        cdp.send("Input.dispatchTouchEvent",
                 {"type": "touchStart", "touchPoints": [{"x": x, "y": y, "id": 1}]})
    else:
        page.touchscreen.tap(x, y)
    poll = page.evaluate("window.lab.get().hub.poll()")
    if key == "stick":
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    for i, pad in enumerate(poll):
        if i not in local:
            assert pad is None, (game, row, poll)
        elif i == local[row]:
            if key in ("a", "b"):
                assert pad[key], (game, row, key, poll)
            elif key == "left":
                assert pad["x"] < -.5, (game, row, key, poll)
            else:
                assert pad["x"] > .5, (game, row, key, poll)
        else:
            assert not any(pad.values()), (game, row, key, poll)
    released = page.evaluate("window.lab.get().hub.poll()")
    assert all(not p or not any(p.values()) for p in released), (game, key, released)


def chord(expected):
    # Press every occupied seat at once, then hold for a second tick. A face
    # button must stay down but generate only one rising edge for that seat.
    key = "a" if "a" in expected else "right"
    points = []
    for row in range(len(local)):
        control = page.locator(f'[data-hit="{key}"][data-row="{row}"]')
        box = control.bounding_box()
        points.append({"x": box["x"] + box["width"] * .5,
                       "y": box["y"] + box["height"] * .5, "id": row + 1})
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": points})
    step()
    first = page.evaluate("window.lab.get().sim.pads")
    step()
    held = page.evaluate("window.lab.get().sim.pads")
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    for row in local:
        if key == "a":
            assert first[row]["tap"] and held[row]["a"] and not held[row]["tap"], (game, row, held)
        else:
            assert first[row]["side"] == 1 and not held[row]["side"], (game, row, held)
    page.evaluate("window.lab.reset()")


def exercise(game):
    if game == 1:
        hold("Space", 66)
        verify("p.speed>3 && p.started")
        hold("x", 75)
        verify("p.stopped>0 && p.drop<0")
    elif game == 2:
        step(read("s.whistle+1"))
        press("Space")
        step(14)
        press("ArrowLeft")
        step(5)
        press("ArrowRight")
        verify("p.ready>=0 && p.step===2")
        press("x")
        verify("p.dive>=0")
    elif game == 3:
        hold("x", 17)
        verify("p.dive>.5")
    elif game == 4:
        step(read("s.hide+1"))
        hold("ArrowRight", 23)
        press("Space")
        verify("p.x>.05 && p.strike>=0")
    elif game == 5:
        hold("ArrowLeft", 22)
        verify("p.x<-.05")
    elif game == 6:
        page.keyboard.down("ArrowUp")
        page.keyboard.down("x")
        hold("Space", 12)
        page.keyboard.up("x")
        page.keyboard.up("ArrowUp")
        verify("p.shot>0 && p.boost>0 && s.shots.some(v=>v.player===i)")
    elif game == 7:
        hold("Space", 60)
        verify("p.height>0")
        level = read("p.height")
        hold("x", 55)
        assert read("p.height") < level
    elif game == 8:
        hold("Space", 14)
        verify("p.height>.25")
    elif game == 10:
        hold("Space", 35)
        verify("p.depth>.7 && p.air<1")
        hold("x", 60)
        verify("p.depth===0")
    elif game == 11:
        step(read("s.answerAt+1"))
        press("ArrowLeft")
        press("Space")
        verify("p.locked>=0 && p.cursor===1")
    elif game == 12:
        hold("ArrowRight", 27)
        verify("p.lean>.04 && p.body>.3")
    elif game == 13:
        hold("ArrowLeft", 25)
        press("Space")
        verify("p.locked")
        step(read("s.powerAt-s.frame"))
        press("x")
        step(38)
        press("Space")
        verify("p.power>.71 && p.spin>.13")
    elif game == 14:
        step(read("p.hook"))
        length = read("p.length")
        hold("Space", 38)
        assert read("p.length") < length
        strain = read("p.tension")
        hold("x", 17)
        assert read("p.tension") < strain
    elif game == 15:
        step(read("s.open"))
        press("ArrowRight")
        press("Space")
        verify("p.locked>=0 && p.cursor===3")
        if read("s.duel"):
            step(read("s.protect-s.frame"))
            press("ArrowLeft")
            press("Space")
            verify("p.pick===3 && p.cursor===1 && s.guarding")
    elif game == 16:
        depth = read("p.z")
        hold("ArrowUp", 24)
        assert read("p.z") < depth
        press("Space")
        step(18)
        verify("p.dug===1")
    elif game == 17:
        hold("ArrowLeft", 20)
        press("Space")
        hold("x", 13)
        verify("p.x<-.12 && p.height>.04 && p.trick")
    elif game == 51:
        step(read("s.notes[0].at-1"))
        press("Space")
        verify("p.perfect===1 && p.combo===1 && s.scores[i]===20")
        press("x")
        verify("p.left>p.right")
    elif game == 52:
        press("ArrowRight")
        press("Space")
        verify("p.cursor===2 && p.tray.length===1 && p.tray[0]===2")
        press("x")
        verify("p.tray.length===0")
    elif game == 53:
        page.keyboard.down("x")
        hold("ArrowRight", 12)
        press("Space")
        verify("p.x>.3 && p.scope && p.shots===1")
        page.keyboard.up("x")
        step()
        verify("!p.scope")
    elif game == 54:
        hold("Space", 12)
        verify("p.pumped===1 && p.volume>.06")
        press("x")
        verify("p.launches===1 && p.volume===0")
    elif game == 55:
        direction = "ArrowRight" if read("p.x<0") else "ArrowLeft"
        prev = read("p.x")
        page.keyboard.down(direction)
        press("Space")
        step(11)
        page.keyboard.up(direction)
        step()
        verify("p.dash===1 && p.tiles>=2")
        assert abs(read("p.x")-prev)>1
    elif game == 56:
        page.keyboard.down("ArrowLeft")
        press("x")
        step(11)
        press("Space")
        verify("p.x<-.3 && p.height>.55 && p.swing>0")
        page.keyboard.up("ArrowLeft")
        step()
    elif game == 57:
        hold("ArrowLeft", 8)
        press("Space")
        step(8)
        verify("p.phase===1 && p.x<-.1 && p.h<2.8")
        press("x")
        verify("p.phase===2 && p.item===-1")


query = (f"manual&seed={args.seed}&quality={args.quality}&focus={focus}&level={args.level}"
         f"&active={args.active}&local={args.local}")
if args.ui_only:
    query += "&ui-only"
with lab(args.port, args.resolution, query) as page:
    cdp = page.context.new_cdp_session(page)
    for game in args.ids or buttons:
        page.evaluate("id=>window.lab.mount(id)", game)
        expected = buttons[game].split()
        for row in range(len(local)):
            actual = page.locator(f'[data-hit][data-row="{row}"]').evaluate_all(
                "nodes=>nodes.map(el=>el.dataset.hit)")
            assert sorted(actual) == sorted(expected), (game, actual)
            for key in expected:
                validate_button(row, key)
        if len(local) >= 2:
            chord(expected)
        exercise(game)
        if args.decisions:
            check_decision(page, game, step, verify)
        info = page.evaluate("paint=>window.lab.draw(0, paint)", not args.ui_only)
        if not args.ui_only:
            assert info["calls"] > 0 and info["triangles"] > 1000
        assert page.evaluate("""() => {
            const {sim,app}=window.lab.get()
            return app.actors.every((a,i)=>sim.enabled[i]||!a.model.visible&&!a.shadow.visible)
        }""")
        assert page.locator(".beach-rail:visible").count() == int(len(local) == 1)
        assert not page.locator(".beach-props").evaluate(
            "n => /NaN|undefined|Infinity/.test(n.textContent)")
        if args.out:
            page.screenshot(path=str(args.out / f"{args.prefix}{game}.png"))
        if args.roundtrip:
            page.evaluate("""() => {
                const lab = window.lab
                let firstResult
                for(let cycle=0; cycle<3; cycle++){
                    if(cycle>0)lab.reset()
                    const {sim,app} = lab.get()
                    if(cycle>0 && (sim.frame||sim.scores.some(x=>x)))throw Error("retry left state behind")
                    lab.draw(0,false)
                    let n=0
                    while(!sim.done && n++<3000) {
                        lab.tick([null,null,null,null])
                        if(sim.frame%41===0)app.update(sim,1/60)
                    }
                    if(!sim.done)throw Error("timeout")
                    lab.draw(1/60,false)
                    const result=JSON.stringify([sim.frame,sim.order,sim.scores])
                    if(cycle===1)firstResult=result
                    if(cycle===2 && firstResult!==result)throw Error("CPU retry diverged")
                    if(!sim.players.every(i=>sim.order.indexOf(i)<sim.players.length))throw Error("rank")
                }
            }""")
        page.evaluate("window.lab.detach()")
        print(f"{game:02d}  {len(local)}P  touch + keys  {info['label']}", flush=True)
