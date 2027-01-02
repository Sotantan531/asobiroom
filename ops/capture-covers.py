"""Photograph the actual title scenes locally. See thumbs/README.md for the workflow."""

import argparse
import base64
import html
import os
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CATALOG = {
    gid: (title, path)
    for gid, title, path in re.findall(
        r"\{ id: '(.+?)', title: '(.+?)', href: '(/[^']+)'",
        (ROOT / 'home-catalog.js').read_text(),
    )
}


@dataclass(frozen=True)
class Scene:
    stage: str
    hide: str = ''
    ready: str = '#start'
    css: str = ''
    size: tuple = (1664, 992)
    settle: int = 580
    play: bool = False
    portrait_css: str = ''


# These are changes to the layout in a disposable tab, never replacements
# for the renderer. The only art is the running game's own DOM and canvases.
SCENES = {
    'billiards': Scene('#worldWrap', '#mast', '#startButton', settle=1200),
    'bowling': Scene('#viewport', '#cover', '#newGame', settle=1400),
    'crystal-pop': Scene(
        '#board', ready='[data-mode=normal]', size=(1744, 1280), settle=1700, play=True,
    ),
    'darts': Scene('.arena', ready='#settings', size=(1776, 1096)),
    'dobon-quiz': Scene(
        'main.panel', ready='#levels button:nth-child(2)',
        css="""#stage .panel {height:835px;border:0;border-radius:0}
               #stage .body {display:grid;place-items:center;padding:0;height:100%}
               #stage .panel .body>:not(#intro),#intro>div { display:none!important }
               #stage #intro {width:100%;height:100%;padding-bottom:130px;justify-content:center}
               #intro .bomb {width:643px;height:auto}
               body[data-screen=menu] #stage {width:1280px;max-width:none}""",
    ),
    'gravity-crash': Scene('#stage', '#station', settle=1300),
    'gunman': Scene('#arena', '#menu', '[data-mode=practice]'),
    'hanger-toss': Scene('#scene', '#menu', '#levelCards button:first-child', settle=1300),
    'homerun-impact': Scene('#stage', '#menu', settle=1300),
    'kyudo': Scene('#stage', '#menu', settle=1300),
    'new-year-jump': Scene('#app', '#menu,#appHeader', settle=1400),
    'otoshidama-gacha': Scene('#stage', '#panel', '#open', settle=1200),
    'reversi': Scene('#scene', '#settings', settle=1100),
    'sector-01': Scene('#world', '#menu', settle=1150),
    'sector-02': Scene('#world', '#menu', settle=1150),
    'sector-03': Scene('#world', '#menu', settle=1150),
    'shogi': Scene('#scene', '#settings', settle=1100),
    'zero-dive': Scene(
        '.startSea', '.startBrand,.depthStrip,#startSound', '#startBtn',
        css="""#startModal .modal {width:1450px;max-width:none;height:882px;
                   grid-template-columns:1fr;border:0;border-radius:0}
               #startModal .briefing {display:none}
               #startModal #ship {width:61%;max-width:none}""",
        portrait_css='#startModal #ship {width:42%;margin-bottom:185px}',
    ),
}
FEATURES = {'bowling', 'crystal-pop', 'zero-dive', 'homerun-impact', 'kyudo', 'sector-02', 'sector-03', 'billiards', 'yacht', 'ore-sushi'}


def guard(context, base, cache):
    """No API writes, service workers, socket sessions or third-party trackers."""
    def route(r):
        req = r.request
        if req.method == 'GET' and req.url.startswith(base + '/') and '/api/' not in req.url:
            return r.continue_()
        if req.method == 'GET' and req.url.startswith('https://cdn.jsdelivr.net/npm/'):
            if not cache:
                return r.continue_()
            file = (cache / unquote(urlsplit(req.url).path[5:])).resolve()
            if not file.is_relative_to(cache) or not file.is_file():
                raise ValueError('Missing JS module in cache: ' + file.name)
            return r.fulfill(path=file, content_type='text/javascript', headers={'Access-Control-Allow-Origin': '*'})
        if req.method == 'OPTIONS':
            return r.fulfill(status=204, headers={
                'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*',
                'Access-Control-Allow-Methods': 'OPTIONS,GET,POST',
            })
        return r.fulfill(json={'ok': True}, headers={'Access-Control-Allow-Origin': '*'})

    context.route('**/*', route)
    context.route_web_socket('**/*', lambda ws: ws.close())


def capture(browser, base, cache, scene, path, output):
    w, h = scene.size
    context = browser.new_context(
        viewport={'width': w, 'height': h}, device_scale_factor=1, locale='ja-JP', service_workers='block',
    )
    try:
        guard(context, base, cache)
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.set_default_timeout(60000)
        page.goto(base + path)
        page.wait_for_selector(scene.ready + ':enabled')
        page.wait_for_function("!document.documentElement.hasAttribute('data-asobi-boot')")
        if scene.play:
            page.locator(scene.ready).first.click()
        hide = (',' + scene.hide) if scene.hide else ''
        page.add_style_tag(content='asobi-controls' + hide + ' {visibility:hidden!important}\n' + scene.css)
        page.evaluate('document.fonts.ready')
        page.wait_for_timeout(scene.settle)
        stage = page.locator(scene.stage).first
        rect = stage.bounding_box()
        if not rect or min(rect['width'], rect['height']) < 300:
            raise RuntimeError(f'{path} stage is not ready: {rect}')
        stage.screenshot(path=output, animations='allow', timeout=45000)
        if scene.portrait_css:
            page.add_style_tag(content=scene.portrait_css)
            page.wait_for_timeout(220)
            stage.screenshot(path=output.with_suffix('.vertical.png'), animations='allow', timeout=45000)
        if errors:
            raise RuntimeError(errors)
        print(output.stem, round(rect['width']), '×', round(rect['height']), flush=True)
    finally:
        context.close()


def svg(title, data, width, height):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
            f'viewBox="0 0 {width} {height}" role="img" aria-labelledby="title">\n'
            f'  <title id="title">{html.escape(title)}</title>\n'
            f'  <image width="{width}" height="{height}" href="data:image/webp;base64,{data}" />\n'
            '</svg>\n')


def export(browser, src, out, gid):
    page = browser.new_page(locale='ja-JP')
    try:
        page.set_content('<html lang="ja"><meta charset="utf-8"></html>')
        page.add_script_tag(path=str(ROOT / 'ops/cover-titles.js'))
        png = base64.b64encode(src.read_bytes()).decode('ascii')
        other = src.with_suffix('.vertical.png')
        vertical = base64.b64encode(other.read_bytes()).decode('ascii') if SCENES[gid].portrait_css else ''
        title = CATALOG[gid][0]
        data = page.evaluate('input => renderGameCover(input)', {
            'id': gid, 'image': 'data:image/png;base64,' + png, 'title': title,
            'feature': gid in FEATURES, 'vertical': 'data:image/png;base64,' + vertical if vertical else '',
        })
        write_covers(out, gid, data)
    finally:
        page.close()


def write_covers(out, gid, data):
    title = CATALOG[gid][0]
    for shape, w, h in [('landscape', 1280, 720), ('portrait', 600, 800)]:
        target = out / 'thumbs' / f'{gid}-{shape}.svg'
        target.parent.mkdir(exist_ok=True, parents=True)
        target.write_text(svg(title, data[shape], w, h))
    (out / 'thumbs' / f'{gid}-tile.webp').write_bytes(base64.b64decode(data['tile']))
    if gid in FEATURES:
        target = out / 'assets/home/play' / f'{gid}.webp'
        target.parent.mkdir(exist_ok=True, parents=True)
        target.write_bytes(base64.b64decode(data['feature']))
    if (ROOT / 'assets/home' / f'{gid}.webp').exists():
        target = out / 'assets/home' / f'{gid}.webp'
        target.parent.mkdir(exist_ok=True, parents=True)
        target.write_bytes(base64.b64decode(data['landscape']))
    if (ROOT / gid / 'cover.svg').exists():
        target = out / gid / 'cover.svg'
        target.parent.mkdir(exist_ok=True, parents=True)
        target.write_text(svg(title, data['landscape'], 1280, 720))
    print(gid, 'landscape', len(data['landscape']) * 3 // 4, 'bytes', flush=True)


def yacht_covers(folder, args, chromium):
    # The WebGL scene has its own camera, compositor and vector logo.
    shots = folder / 'yacht'
    if args.only != 'export':
        subprocess.run([sys.executable, str(ROOT / 'yacht/art/covers.py')], check=True,
                       env={**os.environ, 'CHROMIUM': chromium, 'YACHT_COVERS': str(shots.resolve())})
    if args.only != 'capture':
        data = {shape: re.search(r'base64,([^"]+)', (shots / f'{shape}.svg').read_text())[1]
                for shape in ('landscape', 'portrait')}
        for key, name in [('tile', 'tile'), ('feature', 'play')]:
            data[key] = base64.b64encode((shots / f'{name}.webp').read_bytes()).decode('ascii')
        write_covers(args.output, 'yacht', data)


def sushi_covers(folder, args, browser):
    # Run the actual game renderer in a private tab. Never load profile, tracking or ads.
    shots = folder / 'ore-sushi'
    shapes = {'tile': (640, 360), 'portrait': (600, 800), 'landscape': (1280, 720), 'feature': (1344, 756)}
    if args.only != 'export':
        shots.mkdir(exist_ok=True)
        page = browser.new_page(locale='ja-JP', service_workers='block')
        page.set_default_timeout(120000)

        def files_only(route):
            uri = urlsplit(route.request.url)
            path = uri.path.lstrip('/')
            target = (ROOT / path).resolve()
            if uri.netloc != 'localhost' or route.request.method != 'GET':
                route.abort()
            elif path == 'ore-sushi/':
                route.fulfill(content_type='text/html', body="""<!doctype html><meta charset="utf-8">
<style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style>
<canvas></canvas><img id="logo" src="logo.webp" hidden>
<script type="module">
import { DefaultLoadingManager as loader } from '../billiards/vendor/three.module.min.js'
import { Run } from './rules.js'
import { makeScene } from './scene.js'
const shot = document.querySelector('canvas'), view = makeScene(shot, {quality:'high'})
const logo = document.getElementById('logo')
view.select(0)
loader.onLoad = async () => {
  await logo.decode()
  window.photo = (shape, width, height) => {
    view.resize()
    const run = new Run(0, undefined, 47)
    const tall = shape === 'portrait'
    const reference = new Run(0, undefined, 47)
    while (!reference.caught && reference.ticks < 600) reference.step(0)
    if (!reference.caught || reference.caught.side !== 1) throw Error('Expected the right-hand reach')
    const tick = reference.ticks - (tall ? 10 : 13)
    while (run.ticks < tick && !run.caught) run.step(0)
    if (run.caught) throw Error('Capture must show a playable warning')
    view.draw(run,run.ticks/120,.5)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const g = canvas.getContext('2d')
    g.drawImage(shot,0,0,width,height)
    if (shape !== 'feature') {
      // The wide shelf has badges at the top and video controls below.
      // In the tall detail art, keep the upper left clear for the close button.
      const x = width * (tall ? .275 : .012), y = height * (tall ? -.013 : .264)
      const w = width * (tall ? .71 : .49)
      const shade = g.createLinearGradient(0,0,tall ? 0 : width*.60,tall ? height*.28 : 0)
      shade.addColorStop(0,'#24080077')
      shade.addColorStop(1,'#24080000')
      g.fillStyle = shade
      g.fillRect(0,0,width,height)
      g.shadowColor = '#220600'
      g.shadowBlur = width*.01
      g.shadowOffsetY = height*.008
      g.drawImage(logo,x,y,w,w*logo.naturalHeight/logo.naturalWidth)
    }
    return canvas.toDataURL('image/webp',.91).split(',')[1]
  }
}
</script>""")
            elif path.startswith(('ore-sushi/', 'billiards/vendor/')) and target.is_relative_to(ROOT):
                route.fulfill(path=target)
            else:
                route.abort()

        try:
            page.route('**/*', files_only)
            page.goto('http://localhost/ore-sushi/')
            page.wait_for_function('!!window.photo')
            for shape, (w, h) in shapes.items():
                scale = 2 if w <= 640 else 1
                page.set_viewport_size({'width': w * scale, 'height': h * scale})
                encoded = page.evaluate('args => photo(...args)', [shape, w, h])
                (shots / f'{shape}.webp').write_bytes(base64.b64decode(encoded))
        finally:
            page.close()
    if args.only != 'capture':
        write_covers(args.output, 'ore-sushi', {
            shape: base64.b64encode((shots / f'{shape}.webp').read_bytes()).decode('ascii')
            for shape in shapes
        })


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('games', nargs='*', help='Game ids (all by default)')
    parser.add_argument('--port', type=int, default=4173)
    parser.add_argument('--cache', type=Path, help='Local mirror of the existing jsDelivr npm files')
    parser.add_argument('--browser', help='Path to an installed Chromium')
    parser.add_argument('--scenes', type=Path, help='Keep local raw captures here for inspection')
    parser.add_argument('--output', type=Path, default=ROOT, help='Output site root')
    parser.add_argument('--only', choices=['capture', 'export'])
    args = parser.parse_args()
    known = [*SCENES, 'yacht', 'ore-sushi']
    games = args.games or known
    if (set(games) - set(known)) or (set(CATALOG) != set(known)):
        parser.error('Catalog and scenes differ or an unknown id was supplied')
    if args.only and not args.scenes:
        parser.error('--only needs --scenes')
    with TemporaryDirectory() as scratch, sync_playwright() as pw:
        folder = args.scenes or Path(scratch)
        folder.mkdir(parents=True, exist_ok=True)
        browser = pw.chromium.launch(executable_path=args.browser, args=[
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage',
        ])
        for gid in games:
            if gid == 'ore-sushi':
                sushi_covers(folder, args, browser)
                continue
            if gid == 'yacht':
                yacht_covers(folder, args, args.browser or pw.chromium.executable_path)
                continue
            src = folder / f'{gid}.png'
            if args.only != 'export':
                capture(browser, f'http://127.0.0.1:{args.port}', args.cache and args.cache.resolve(),
                        SCENES[gid], CATALOG[gid][1], src)
            if args.only != 'capture':
                export(browser, src, args.output, gid)
        browser.close()


if __name__ == '__main__':
    main()
