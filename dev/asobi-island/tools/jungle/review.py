"""Exercise Jungle scenes through the local Vite lab and the normal InputHub."""

import argparse
from pathlib import Path
import re

from playwright.sync_api import sync_playwright


GAMES = [*range(19, 35), *range(58, 65)]
KEYS = dict(L="ArrowLeft", R="ArrowRight", U="ArrowUp", D="ArrowDown", A="Space", B="x")


def replay_action(page, game):
    """Reproduce a tactical decision through browser keyDown/keyUp only."""
    rows = Path(__file__).with_name("actions.txt").read_text().splitlines()
    row = next(line for line in rows if line.startswith(f"{game} "))
    _, seed, score, *runs = row.split()
    page.evaluate("p => play(p.id, false, p.seed)", dict(id=game, seed=int(seed)))
    held = ""
    total = 0
    actions = set()
    for run in runs:
        n, current = re.fullmatch(r"(\d+)([LRUDAB]*)", run).groups()
        for key in held:
            if key not in current:
                page.keyboard.up(KEYS[key])
        for key in current:
            if key not in held:
                page.keyboard.down(KEYS[key])
        held = current
        total += int(n)
        result = page.evaluate("n => tick(n, false)", int(n))
        if game == 61:
            word = page.locator('[data-action-seat="0"]').inner_text()
            assert word == result["primary"], (run, word, result)
            actions.add(word)
    for key in held:
        page.keyboard.up(KEYS[key])
    assert result["frame"] == total, (row, result)
    assert result["scores"][0] == int(score), (row, result)
    assert page.evaluate("actionUsed()"), (row, result)
    if game == 61:
        assert actions == {"奪う", "投げる"}, actions
    assert not any(page.evaluate("hub.poll()[0]").values())
    print(game, seed, result["frame"], score, "OK", flush=True)


def verify_controls(page, game, errors):
    page.evaluate("id => play(id, false)", game)
    local = page.evaluate("ctx.local")
    buttons = page.locator("[data-hit]").evaluate_all("""
        nodes => nodes.map(node => {
            const r = node.getBoundingClientRect();
            return [node.dataset.hit, +node.dataset.row, r.x, r.y, r.width, r.height];
        })
    """)
    assert len(buttons) >= len(local)
    for key, row, x, y, width, height in buttons:
        assert width > 0 and height > 0
        if key == "stick":
            page.mouse.move(x + width * 0.5, y + height * 0.5)
            page.mouse.down()
            page.mouse.move(x + width * 0.841, y + height * 0.335)
            state = page.evaluate("hub.poll()")
            page.mouse.up()
        else:
            page.touchscreen.tap(x + width * 0.5, y + height * 0.5)
            state = page.evaluate("hub.poll()")
        reply = state[local[row]]
        checks = {
            "stick": reply["x"] > 0.5 and reply["y"] < -0.2,
            "left": reply["x"] == -1,
            "right": reply["x"] == 1,
            "a": reply["a"],
            "b": reply["b"],
        }
        if not checks[key]:
            errors.append((game, key, row, reply))
        for seat in local:
            if seat != local[row] and any(state[seat].values()):
                errors.append((game, "cross input", seat))
        if any(page.evaluate("hub.poll()")[local[row]].values()):
            errors.append((game, "held", row, key))
    print(game, len(local), len(buttons), len(errors), flush=True)


def keyboard_round(page, game):
    page.evaluate("id => play(id, false)", game)
    for key in ["ArrowUp", "ArrowRight", "Space"]:
        page.keyboard.down(key)
    page.evaluate("tick(23, false)")
    for key in ["Space", "ArrowRight", "ArrowUp"]:
        page.keyboard.up(key)
    for _ in range(7):
        page.keyboard.press("x")
        page.evaluate("tick(11, false)")
        page.keyboard.press("Space")
        page.evaluate("tick(12, false)")
    page.evaluate("tick(180, false)")
    return page.evaluate("tick(2000, false)")


def inspect(page, args):
    errors = []

    def emit(msg):
        if msg.type in ["debug", "log"]:
            return
        if msg.type == "error":
            errors.append(msg.text)
        print(msg.text[:960], flush=True)

    def browser_error(err):
        errors.append(str(err))
        print(str(err), flush=True)

    page.route_web_socket("**", lambda ws: None)
    page.on("pageerror", browser_error)
    page.on("console", emit)
    page.goto("http://127.0.0.1:5132/tools/jungle/?" + args.query)
    page.wait_for_function("window.shot != null", timeout=60000)
    for name in args.samples:
        parts = name.split("-")
        game = int(parts[0])
        assert game in GAMES
        if args.actions:
            replay_action(page, game)
        elif args.audit:
            result = page.evaluate("id => audit(id)", game)
            print(name, result, flush=True)
            errors.extend(f"{game} {e}" for e in result["issues"])
        elif args.touch:
            verify_controls(page, game, errors)
        elif args.input:
            a = keyboard_round(page, game)
            b = keyboard_round(page, game)
            print(game, a, b, flush=True)
            assert a == b and a["done"]
        else:
            t = float(parts[1]) if len(parts) > 1 else 3.5
            result = page.evaluate("pair => shot(...pair)", [game, t])
            page.evaluate("document.fonts.ready")
            page.screenshot(path=args.dir / f"{name}.jpg", type="jpeg", quality=96, timeout=80000)
            print(name, result, flush=True)
    assert not errors, errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("samples", nargs="*", default=list(map(str, GAMES)))
    parser.add_argument("--query", default="q=0")
    parser.add_argument("--size", default="1024x576")
    parser.add_argument("--dir", type=Path, default=Path("test-results/jungle"))
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--audit", action="store_true", help="Check scenes, framing, effects and disposal.")
    mode.add_argument("--input", action="store_true", help="Compare two full rounds with identical key inputs.")
    mode.add_argument("--touch", action="store_true", help="Check taps and drags against each local seat.")
    mode.add_argument(
        "--actions",
        action="store_true",
        help="Replay actions.txt with 1P keyboard input and three level 2 CPU opponents.",
    )
    args = parser.parse_args()
    args.dir.mkdir(exist_ok=True, parents=True)
    width, height = map(int, args.size.split("x"))
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path="/usr/bin/chromium",
            args=["--no-sandbox", "--enable-unsafe-swiftshader"],
        )
        try:
            page = browser.new_page(viewport={"width": width, "height": height}, has_touch=args.touch)
            inspect(page, args)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
