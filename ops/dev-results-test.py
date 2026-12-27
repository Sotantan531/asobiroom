"""Offline Chromium test with an authorized DEV refresh JSON map.
    python ops/dev-results-test.py ../scratch/live-refresh.json
    python ops/dev-results-test.py ../scratch/games4.json ../scratch/feature-test.mjs
Optional DEV_GAMES and DEV_WIDTHS environment variables select comma-separated cases.
Result probes are added in memory solely to the local Playwright response. They
expose the games' own handlers, never send events or write deployment files.
Keep the private input files outside the repository. HTTP and WS are intercepted.
"""
from base64 import b64decode
import gzip
import json
import mimetypes
import os
from pathlib import Path
import struct
import subprocess
import sys
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'http://localhost'
REFRESH = '/dev/refresh/'
FEATURES = '/dev/platform/features/'
NODE = """
import {patchDevResults} from './ops/dev-results.mjs';
import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';
const original = JSON.parse(readFileSync(process.argv[1], 'utf8'));
const files = original['shogi/index.html'].includes('/dev/platform/features/asobi-share.js')
  ? original : patchDevResults(original);
for (const [path, source] of Object.entries(files)) {
  if (path.endsWith('.js') && (source.includes('asobiShare?.mount') || source.includes('asobiPlayer?.result'))) new SourceTextModule(source);
}
process.stdout.write(JSON.stringify(files));
"""


# A known winning launch goes through the actual Hanger Toss physics. The
# archery drill advances the existing finite-state machine, including flight.
# Other game fixtures enter the real result handlers after normal game start.
PROBES = {
    'billiards/game.js': ('function finish(winner, reason)', """
        if (!rules) match(0);
        finish(0,'9番をポケット');"""),
    'bowling/game.js': ('function newGame()', """
        for(let i=0;i<12;i++) match.count([1,2,3,4,5,6,7,8,9,10],[]);
        if (!match.done) throw Error('incomplete Scorecard');
        end();"""),
    'darts/game.js': ('function play(x, y)', """
        closeModal();
        rules = { entry:'501', opponent:'solo', out:'double', bull:'split', bonus:[441,0] };
        reset(); play(...targetCenter(20,1)); play(...targetCenter(20,1));
        play(...targetCenter(10,2));"""),
    'gravity-crash/game.js': ('function recap(won)', 'trackStart(); fallenAt = 1; result();'),
    'gunman.js': ('function endAttempt(ms, title)', """
        for(const ms of [242,303,255,284,227]) endAttempt(ms,'反応時間');"""),
    'hanger-toss/game.js': ('function complete(now)', """
        if (!enabled()) start();
        if (!fire({power:139, heading:[0,1]})) throw Error('launch rejected');
        for(let n=1; n<=60 && !sim.winner; n++) advance(clock+100);
        if (!sim.winner) throw Error('rack missed');"""),
    'homerun/game.js': ('function finish()', """
        for(let n=0;n<5000 && live();n++) advance(.03);
        if (ballResults.filter(Boolean).length!==10) throw Error('incomplete batting round');"""),
    'kyudo-range/game.js': ('function recordResults()', """
        for(let i=0;i<25000 && !session.finished;i++) {
          if($('orderDialog')?.open){confirmOrder();continue}
          if($('eliminationDialog')?.open){beginSpectating(true);continue}
          if($('roundDialog')?.open){$('roundNext').click();continue}
          if(state==='breathe') beginHold('keyboard');
          if(state==='kai' && kai>=4.8) release();
          if(state==='review') nextShot();
          runUpdate(.05);
        }
        if(!session.finished) throw Error('archery stalled '+state);"""),
    'new-year-jump/jump.js': ('function beginClock()', 'return zeroAt-playClock.performance.now();'),
    'shogi/game.js': ('function finish(winner, reason)', "finish(near, '詰み');"),
    'reversi/game.js': ('function finish(winner, reason', "finish(player, '対局終了');"),
    'sector-01/game.js': ('function event(kind, data, g)', """
        game.outcome='escape'; game.clock=109; game.found=game.switches.length;
        event('finish','escape',game); mode('end'); modal.show(game.outcome, game, record);"""),
    'sector-02/game.js': ('function event(type, data)', """
        Object.assign(s,{phase:'end',success:true,progress:100,time:83});
        event('win');"""),
    'zero-dive/index.html': ('function endGame()', 'endGame();'),
}

GAMES = ('kyudo', 'bowling', 'darts', 'billiards', 'hanger-toss', 'gravity-crash',
         'gunman', 'homerun-impact', 'reversi', 'sector-01', 'sector-02', 'zero-dive',
         'dobon-quiz', 'crystal-pop', 'shogi', 'new-year-jump', 'otoshidama-gacha', 'choice-ten')


def instrument(bundle):
    result = dict(bundle)
    for key, (marker, fixture) in PROBES.items():
        assert bundle[key].count(marker) == 1, (key, marker)
        result[key] = bundle[key].replace(marker, 'globalThis.__devResultProbe=()=>{'+fixture+'};\n'+marker)
    return result


def features(path):
    # Decode the asset table without evaluating an external Worker module.
    source = Path(path).read_text()
    table = json.JSONDecoder().raw_decode(source.split('const assets=', 1)[1])[0]
    return {key.lstrip('/'): (mime, gzip.decompress(b64decode(data))) for key, (mime, data) in table.items()}


def exercise(browser, bundle, width, assets, game):
    phone = width < 600
    ctx = browser.new_context(viewport={'width': width, 'height': 844 if phone else 900},
                              locale='ja-JP', reduced_motion='reduce', has_touch=phone,
                              is_mobile=phone, service_workers='block')
    errors, forbidden, missing = [], [], []

    def route(r):
        req = r.request
        url = urlsplit(req.url)
        # DEV embeds Three.js and Cannon via dynamic import followed by an offline fallback.
        if url.hostname == 'cdn.jsdelivr.net' and url.path.endswith(('/three.module.js', '/cannon-es.js')):
            return r.abort()
        if not req.url.startswith(ORIGIN + '/') or req.method != 'GET':
            forbidden.append((req.method, url.hostname))
            return r.abort()
        if url.path.startswith(REFRESH):
            file = url.path[len(REFRESH):]
            if file.endswith('/'):
                file += 'index.html'
            if file in bundle:
                mime = mimetypes.guess_type(file)[0]
                return r.fulfill(body=bundle[file], content_type=(mime or 'text/plain')+'; charset=utf-8')
            if Path(file).suffix in ('.html', '.js', '.mjs', '.css'):
                missing.append(file)
                return r.abort()
        elif url.path.startswith(FEATURES):
            file = url.path[len(FEATURES):]
            if assets is not None:
                if file not in assets:
                    missing.append(file)
                    return r.abort()
                mime, data = assets[file]
                return r.fulfill(body=data, content_type=mime)
        else:
            forbidden.append((req.method, url.path))
            return r.abort()
        local = (ROOT / file).resolve()
        if not local.is_relative_to(ROOT) or not local.is_file():
            missing.append(file)
            return r.abort()
        return r.fulfill(path=local)

    ctx.route('**/*', route)
    ctx.route_web_socket('**/*', lambda ws: ws.close())
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(32000)
    expect.set_options(timeout=26000)
    if game in ('crystal-pop', 'choice-ten', 'dobon-quiz', 'new-year-jump'):
        page.clock.install()
    click = page.tap if phone else page.click
    find = page.locator
    more = 'asobi-controls [data-panel=more]'
    full = 'asobi-controls [data-action=fullscreen]'
    close = 'asobi-controls [data-action=close]'
    try:
        path = game + ('.html' if game in ('gunman', 'homerun-impact', 'kyudo') else
                       '/play.html' if game == 'choice-ten' else '/')
        page.goto(ORIGIN + REFRESH + path + '?invite=private')
        expect(find('script[src*="asobi-share.js"]')).to_have_count(1)
        if assets is not None:
            page.evaluate('''() => {
              const player=window.asobiPlayer, report=player.result;
              if (typeof report!=='function') throw Error('No DEV result hook');
              window.__events=[];
              player.result=function(id,facts){
                __events.push([id,facts]); return report.apply(this,arguments);
              };
            }''')
        if game == 'crystal-pop':
            click(more)
            if page.evaluate('document.fullscreenEnabled'):
                click(full)
                page.wait_for_function('!!document.fullscreenElement')
                expect(find(full)).to_have_text('全画面を終了')
                click(full)
                page.wait_for_function('!document.fullscreenElement')
                expect(find(full)).to_have_text('全画面で遊ぶ')
            else:
                expect(find(full)).to_have_count(0)
            click(close)
            print('PASS fullscreen', width, page.evaluate('document.fullscreenEnabled'), flush=True)
            click('[data-mode=hard]')
            page.clock.fast_forward(92000)
        elif game == 'shogi':
            click('#start')
            if assets is not None:
                page.evaluate('window.__devResultProbe()')
            else:
                click('#resign')
                click('#confirmResign')
        elif game == 'new-year-jump':
            click('#start')
            if assets is not None:
                find('#jump').wait_for()
                remaining = page.evaluate('window.__devResultProbe()')
                page.clock.fast_forward(max(1, int(remaining)-300))
                page.evaluate("document.querySelector('#jump').click()")
                page.clock.fast_forward(1800)
            else:
                page.clock.fast_forward(22000)
            page.clock.fast_forward(3000)
        elif game == 'choice-ten':
            click('#start')
            page.clock.fast_forward(125000)
        elif game=='otoshidama-gacha':
            click('#open')
        elif game=='dobon-quiz':
            click('#levels button:nth-child(2)')
            page.clock.fast_forward(82000)
            click('dialog.finale[open] button:has-text("解答盤に戻る")')
        else:
            start = {'billiards':'#startButton', 'bowling':'#newGame', 'gunman':'[data-mode=practice]',
                     'hanger-toss':'#levelCards button:first-child', 'zero-dive':'#startBtn'}
            if game!='darts':
                click(start.get(game,'#start'))
            if game=='gravity-crash':
                page.wait_for_selector('body[data-page=play]',state='attached',timeout=40000)
            if game=='billiards':
                page.wait_for_selector('#coinOverlay',state='hidden')
            page.evaluate('() => window.__devResultProbe()')
        if assets is not None:
            page.wait_for_function('window.__events.length>0')
            events=page.evaluate('window.__events')
            assert len(events)==1 and events[0][0]==('sector-09' if game=='sector-01' else game),events
            key, facts = events[0]
            assert facts and all(isinstance(x, int) and x >= 0 for x in facts.values()), events
            saved = page.evaluate('window.asobiPlayer.get().journey.best')
            for field, value in facts.items():
                assert saved.get(key + '.' + field) == value, (key, field, value, saved)
        if assets is not None and page.evaluate('!!window.devRoundDetails'):
            recap = find('.asobi-share-result').get_by_role('button',name='成績・XP')
            recap.click()
            summary = page.get_by_role('dialog',name='プレイ記録')
            expect(summary).to_be_visible()
            expect(summary.locator('progress')).to_have_count(1)
            assert summary.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
            if target:=os.getenv('RECAP_IMAGES'):
                page.screenshot(path=Path(target)/('recap-'+game+'-'+str(width)+'.png'))
            summary.get_by_role('button', name='閉じる').click()
            expect(summary).to_have_count(0)
        click('.asobi-share-result button[aria-haspopup=dialog]')
        save = 'dialog a[download]'
        expect(find(save)).to_have_attribute('download', 'asobiroom-' + game + '-square.png')
        with page.expect_download() as download:
            click(save)
        data = download.value.path().read_bytes()
        assert data[:4] == b'\x89PNG' and struct.unpack('>II', data[16:24]) == (1080, 1080)
        click('dialog[open] button#close:visible')
        expect(find(save)).to_have_count(0)
        assert not errors and not forbidden and not missing,(errors,forbidden,missing)
        kind = {
            'kyudo': 'clock + release', 'hanger-toss': 'physics launch',
            'homerun-impact': 'ten pitches', 'bowling': 'scorecard fixture',
            'darts': 'target inputs', 'new-year-jump': 'timed jump',
            'dobon-quiz': 'timeout', 'choice-ten': 'timeout', 'crystal-pop': 'timeout',
            'otoshidama-gacha': 'draw',
        }.get(game, 'result handler fixture')
        print('PASS DEV', width, game, kind, '/ PNG / close',
              page.evaluate('window.__events') if assets is not None else '', flush=True)
    finally:
        if errors or forbidden or missing:
            print('Errors:', errors, 'Blocked:', forbidden, 'Missing:', missing, flush=True)
        ctx.close()


if __name__ == '__main__':
    files = json.loads(subprocess.check_output(
        ['node', '--experimental-vm-modules', '--input-type=module', '-e', NODE, Path(sys.argv[1]).resolve()],
        cwd=ROOT))
    pages = [path for path, src in files.items() if path.endswith('.html') and FEATURES + 'asobi-share.js' in src]
    assert len(pages) == 18
    package = features(sys.argv[2]) if len(sys.argv)>2 else None
    files = instrument(files)
    games = os.getenv('DEV_GAMES', ','.join(GAMES)).split(',')
    widths = [int(n) for n in os.getenv('DEV_WIDTHS','1440,390').split(',')]
    failures = []
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'))
        for viewport in widths:
            for game in games:
                assert game in GAMES, game
                try:
                    exercise(chromium, files, viewport, package, game)
                except Exception as exc:
                    failures.append((viewport,game))
                    print('FAIL DEV', viewport, game, str(exc)[:670], flush=True)
        chromium.close()
    assert not failures, failures
