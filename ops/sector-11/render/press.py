"""Render the DEV library tiles and six-second silent WebM with the actual game scene."""
from pathlib import Path
from base64 import b64decode
from subprocess import run
from tempfile import TemporaryDirectory
import argparse
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'qa'))
from local import website, chrome, new_page

SIZES = {'tile': (640, 360), 'landscape': (1280, 720), 'feature': (1344, 756), 'portrait': (600, 800)}
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('output', type=Path)
parser.add_argument('--part', choices=['poster', 'clip', 'both', 'proof'], default='both')
args = parser.parse_args()
args.output.mkdir(exist_ok=True, parents=True)
with website({'game.js': Path(__file__).with_suffix('.js')}) as url, chrome() as browser:
    page, errors = new_page(browser)
    page.goto(url)
    page.wait_for_function('window.ready || window.failed')
    assert not page.evaluate('window.failed'), page.evaluate('window.failed')
    assert not errors, errors
    if args.part in ('poster', 'both', 'proof'):
        for label, (w, h) in SIZES.items():
            if args.part == 'proof' and label not in ('tile', 'portrait'):
                continue
            supersample = 1 if args.part == 'proof' else 3 if label == 'tile' else 1.65
            cover = b64decode(page.evaluate('window.poster', [w, h, supersample, None]))
            assert len(cover) > 28000
            (args.output / (label + '.webp')).write_bytes(cover)
            print(label, w, h, len(cover), flush=True)
    if args.part == 'proof':
        for frame in (0, 47, 48, 95, 96, 143):
            (args.output / (str(frame) + '.png')).write_bytes(b64decode(page.evaluate('window.reel', frame)))
    if args.part in ('clip', 'both'):
        with TemporaryDirectory() as tmp:
            for frame in range(144):
                data = b64decode(page.evaluate('window.reel', frame))
                (Path(tmp) / ('%04d.png' % frame)).write_bytes(data)
                if not (frame + 1) % 12:
                    print('film', frame + 1, flush=True)
            clip = args.output / 'clip.webm'
            # This muted film is used by the portal at tile scale. Bound the
            # download and let VP9 distribute bits between the three cuts.
            for step in [1, 2]:
                dest = ['-f', 'null', '-'] if step == 1 else [str(clip)]
                run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-framerate', '24',
                     '-i', str(Path(tmp) / '%04d.png'), '-pix_fmt', 'yuv420p', '-c:v', 'libvpx-vp9',
                     '-an', '-b:v', '1890k', '-g', '48', '-pass', str(step),
                     '-passlogfile', str(Path(tmp) / 'statistics'), '-row-mt', '1',
                     '-threads', '3', '-deadline', 'good', '-cpu-used', '3', *dest], check=True)
            print('clip bytes', clip.stat().st_size, flush=True)
    assert not errors, errors
