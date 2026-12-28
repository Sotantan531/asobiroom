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
    'choice-ten': Scene(
        '#dialog', '#dialog .setup, .splash h1, #bankCount',
        css="""#dialog { display:grid; grid-template-columns:1fr; place-items:center;
                    width:1280px;max-width:none;height:850px;border:0;border-radius:0 }
               #dialog .setup { display:none }
               .splash { display:grid;place-items:center }
               .splash .deck { font-size:155px; margin:0 }
               .splash :is(h1,#bankCount) { display:none }""",
        portrait_css='.splash .deck {font-size:102px;transform:translateY(-114px)}',
    ),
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
FEATURES = {'bowling', 'crystal-pop', 'zero-dive', 'homerun-impact', 'kyudo', 'sector-02', 'sector-03', 'billiards', 'yacht'}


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
    known = [*SCENES, 'yacht']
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
