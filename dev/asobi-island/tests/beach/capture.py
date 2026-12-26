"""Render deterministic beach scenes from the local Vite lab with production controls."""
from argparse import ArgumentParser
from pathlib import Path

from player import lab

parser = ArgumentParser()
parser.add_argument("scenes", nargs="+", help="game:seconds[:seconds…]")
parser.add_argument("--resolution", default="1120x630")
parser.add_argument("--out", type=Path, default=Path("/tmp/asobi-beach"))
parser.add_argument("--quality", type=int, default=1)
parser.add_argument("--seed", type=int, default=4)
parser.add_argument("--level", type=int, default=2)
parser.add_argument("--active", default="0123")
parser.add_argument("--focus", type=int, default=0)
parser.add_argument("--options", default="")
parser.add_argument("--prefix", default="")
parser.add_argument("--loop", type=int, default=1)
parser.add_argument("--no-save", action="store_true")
parser.add_argument("--port", type=int, default=5131)
p = parser.parse_args()
p.out.mkdir(parents=True, exist_ok=True)
query = (f"seed={p.seed}&quality={p.quality}&focus={p.focus}&level={p.level}"
         f"&active={p.active}&{p.options}")
with lab(p.port, p.resolution, query) as page:
    baseline = None
    for loop in range(p.loop):
        for spec in p.scenes:
            game, *times = spec.split(":")
            page.evaluate("id=>window.lab.mount(id)", int(game))
            for t in times or ["0"]:
                info = page.evaluate("t=>window.lab.show(t)", float(t))
                print(info, flush=True)
                assert all(i in map(int, p.active) for i in info["order"][:len(p.active)])
                assert info["triangles"] > 1000 and info["calls"] > 0
                if not p.no_save:
                    page.screenshot(path=str(p.out / f"{p.prefix}{game}-{t}.png"))
            detached = page.evaluate("window.lab.detach()")
            print("detached", detached, flush=True)
            if not baseline:
                baseline = detached
            else:
                assert detached == baseline, (baseline, detached)
