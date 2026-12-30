"""Use a local Miniflare gateway after npm run build.

Start PORT=3391 node test/gateway.mjs --serve in a separate terminal.
MODE=online runs all online cases. Set SEATS=2, 3 or 4 for one room size.
"""
from polling import until
import json
import os
import re
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import sync_playwright

PORT = int(os.environ.get('PORT', '3391'))
BASE = f'http://127.0.0.1:{PORT}/dev/yacht/'
KEY = 'asobiroom.dev.yacht.v1.'
errors = []


def start(browser, name, url=BASE, speed=1000):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1)
    context.route('**/*', lambda r: r.continue_() if r.request.url.startswith(BASE) else r.abort())
    page = context.new_page()
    page.set_default_timeout(25000)
    page.set_default_navigation_timeout(60000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
    page.on('console', lambda msg: print(name, 'console:', msg.text, flush=True) if msg.type == 'error' else None)
    page.add_init_script("""
        localStorage.setItem('asobiroom.dev.profile.v2', JSON.stringify({name:NAME}))
        localStorage.setItem('asobiroom.dev.yacht.v1.learned','true')
        localStorage.setItem('asobiroom.dev.yacht.v1.settings',JSON.stringify({
          quality:'low',haptic:false,reduced:true,speed:SPEED
        }))
        // Observe incoming messages. Only the simultaneous rematch test
        // delays one outgoing vote, preserving its original contents.
        window.rolls = []; window.states = []; window.decisions = []; window.sent = []
        window.Worker = class extends Worker {
          constructor(url, config) {
            super(url, config)
            this.addEventListener('message', ({data}) => {
              if (data.result?.faces) rolls.push(data.result.faces)
              if ('category' in data) decisions.push(data)
            })
          }
        }
        window.WebSocket = class extends WebSocket {
          constructor(...args) {
            super(...args)
            window.roomSocket = this
            this.addEventListener('message', e => {
              const state = JSON.parse(e.data)
              if (window.dropResult && state.event?.kind === 'throw') {
                window.dropResult = false
                return e.stopImmediatePropagation()
              }
              states.push(state)
            })
          }
          send(payload) {
            const {op} = JSON.parse(payload)
            sent.push(op)
            if (window.dropThrow && op === 'throw') {
              window.dropThrow = false
              return
            }
            if (window.delayVote && JSON.parse(payload).op === 'rematch') {
              window.ballot = JSON.parse(payload)
              window.releaseVote = () => super.send(payload)
            } else super.send(payload)
          }
        }
    """.replace('NAME', json.dumps(name)).replace('SPEED', str(speed)))
    page.goto(url)
    page.wait_for_selector('#loading', state='hidden')
    return page


def wait_turn(page, who, rnd):
    until(page, """([who,rnd]) => !document.getElementById('roll').disabled
      && document.getElementById('playerName').textContent === who
      && document.querySelector('#round b').textContent === String(rnd)""", arg=[who, rnd])


def throw(page):
    n = page.evaluate('rolls.length')
    page.click('#roll')
    until(page, 'n => rolls.length === n+1', arg=n)
    page.wait_for_selector('#scores .values:enabled')


def commit(page, row):
    page.click(f'#cat{row} .values')
    predicted = int(page.locator(f'#cat{row} .values .now').inner_text())
    assert f'{predicted}点' in page.locator('#confirm').inner_text()
    page.click('#confirm')
    assert not page.locator('#zero').count()
    return predicted


def cpu_match(browser):
    page = start(browser, 'Player')
    page.click('#cpu')
    page.select_option('#level', index=3)
    page.click('#go')
    for rnd in range(1, 13):
        wait_turn(page, 'Player', rnd)
        throw(page)
        if rnd == 1:
            page.keyboard.press('1')
            until(page, "document.getElementById('hint').textContent.includes('キープ 1')")
            throw(page)
        commit(page, rnd-1)
        print('CPU round', rnd, flush=True)
    page.wait_for_selector('#again')
    assert page.evaluate('decisions.length') >= 12
    stats = page.evaluate('key => JSON.parse(localStorage.getItem(key+"stats"))', KEY)
    assert stats['matches'] == stats['played'] == 1
    print('CPU match', page.locator('.win').inner_text(), page.evaluate('rolls.length'), 'throws', flush=True)
    page.click('#details')
    actual = page.locator('#dialog tr').evaluate_all(
        'rows=>rows.map(r=>[...r.cells].map(c=>c.textContent))')
    assert len(actual) == 19 and not any('–' in row for row in actual)
    for col in [1, 2]:
        upper = sum(int(row[col]) for row in actual[1:7])
        lower = sum(int(row[col]) for row in actual[7:13])
        assert int(actual[17][col]) == upper + lower + (35 if upper >= 63 else 0)
    page.click('#x')
    page.click('#again')
    wait_turn(page, 'Player', 1)
    assert page.locator('.row.used').count() == 0
    page.context.close()


def four_seats(browser):
    for mode in ['local', 'cpu']:
        page = start(browser, 'East', speed=1)
        page.click('#'+mode)
        page.select_option('#count','4')
        names = ['East','North','South','West']
        if mode == 'local':
            for i, name in enumerate(names):
                page.fill(f'#name{i}',name)
        page.click('#go')
        for who in names if mode == 'local' else names[:1]:
            wait_turn(page, who, 1)
            throw(page)
            commit(page, 6)
        if mode == 'cpu':
            for expected in ['2倍速','4倍速','スキップ']:
                page.click('#speed')
                assert expected in page.locator('#speed').inner_text()
        wait_turn(page, 'East', 2)
        card = page.evaluate('key => JSON.parse(localStorage.getItem(key+"saved")).game',KEY)
        assert len(card['players']) == 4
        assert all(sum(v is not None for v in player['card']) == 1 for player in card['players'])
        page.click('#compare')
        assert page.locator('#dialog th').count() == 5
        page.click('#x')
        print(mode, 'four seats, turn 2', page.evaluate('rolls.length'), 'throws', flush=True)
        page.context.close()


def snapshot(page):
    return page.evaluate('states.at(-1)')


def join(browser, name, url, *, by_code=False, watch=False):
    page = start(browser, name, BASE if by_code else url)
    code = parse_qs(urlsplit(url).query)['room'][0]
    assert re.fullmatch('[A-Z0-9]{8}', code)
    if by_code:
        page.click('#online')
        page.fill('#code', code.lower())
    else:
        assert page.input_value('#code') == code
    page.click('#watch' if watch else '#join')
    until(page, 'states.at(-1)?.joined')
    assert (snapshot(page)['seat'] == -1) == watch
    return page


def check_replays(page):
    # Each browser runs its own frame-capturing simulation. Compare only
    # throws actually observed by this connection (late spectator / reload).
    events = page.evaluate("states.filter(s=>s.event?.kind==='throw')")
    assert events
    until(page, 'n=>rolls.length===n', arg=len(events))
    for event, dice in zip(events, page.evaluate('rolls'), strict=True):
        game = event['game']
        assert dice == [v for v, held in zip(game['dice'], game['held']) if not held]
    assert not page.evaluate('states.some(s=>s.error)')


def reload_seat(page):
    prior = snapshot(page)
    page.reload()
    page.click('#join')
    until(page, 'states.at(-1)?.joined')
    current = snapshot(page)
    for key in ['match', 'seat', 'seq', 'game', 'names', 'ready']:
        assert current[key] == prior[key], key


def commit_during_disconnect(host, guest):
    # The guest misses exactly one event. On reconnect its first snapshot
    # has seq+1 and no event. This must still transfer control to the guest.
    host.click('#cat6 .values')
    seq = snapshot(host)['seq']
    host.evaluate("""() => {
        const onDrop = e => {
            if (JSON.parse(e.data).connected[1]) return
            window.roomSocket.removeEventListener('message', onDrop)
            document.getElementById('confirm').click()
        }
        window.roomSocket.addEventListener('message', onDrop)
    }""")
    guest.evaluate('window.roomSocket.close(1000)')
    until(guest, 'seq=>states.at(-1)?.seq===seq+1', arg=seq)
    assert 'event' not in snapshot(guest)
    assert snapshot(guest)['game']['turn'] == 1
    assert snapshot(guest)['seat'] == 1
    wait_turn(guest, 'West', 1)


def result_and_rematch(players, spectator):
    host, guest = players
    peers = players + [spectator]
    for page in peers:
        page.wait_for_selector('#details')
    last = snapshot(host)
    assert last['game']['over']
    totals = []
    for p in last['game']['players']:
        card = p['card']
        assert all(v is not None for v in card)
        totals.append(sum(card) + (35 if sum(card[:6]) >= 63 else 0))
    best = max(totals)
    title = '引き分け' if totals.count(best) > 1 else last['names'][totals.index(best)] + ' の勝利'
    for page in peers:
        check_replays(page)
        assert snapshot(page)['game'] == last['game']
        assert page.locator('.win').inner_text() == title
        stats = page.evaluate('key=>JSON.parse(localStorage.getItem(key+"stats"))', KEY)
        if page == spectator:
            assert stats is None and not page.locator('#again').count()
        else:
            assert stats['matches'] == stats['played'] == 1
            assert stats['sum'] == totals[players.index(page)]
        page.click('#details')
        cells = page.locator('#dialog tr').evaluate_all(
            'rows=>rows.map(r=>[...r.cells].map(c=>c.textContent))')
        for index, player in enumerate(last['game']['players']):
            assert [int(row[index+1]) for row in cells[1:13]] == player['card']
        assert list(map(int, cells[17][1:])) == totals
        page.click('#x')
    # Both clicks originate from the same result. Hold one packet until
    # the server counts the other, then forward the original payload.
    guest.evaluate('window.delayVote=true')
    guest.click('#again')
    assert guest.evaluate('window.ballot') == {
        'op': 'rematch', 'seq': last['seq'], 'match': last['match']
    }
    host.click('#again')
    until(guest, 'states.at(-1).ready[0]')
    assert snapshot(guest)['game']['over'] and snapshot(guest)['match'] == last['match']
    guest.evaluate('window.releaseVote()')
    wait_turn(host, 'East', 1)
    for page in peers:
        until(page, 'id=>states.at(-1).match!==id', arg=last['match'])
        current = snapshot(page)
        assert current['names'] == last['names']
        assert current['ready'] == [False, False]
        assert current['game']['round'] == 1 and current['game']['turn'] == 0
        assert current['game']['rolls'] == 0
        assert all(p['card'] == [None]*12 for p in current['game']['players'])
        page.wait_for_selector('#dialog', state='hidden')
        assert page.is_disabled('#roll') == (page != host)
    throw(host)
    until(guest, 'states.at(-1).game.rolls===1')
    print('Online results and rematch', totals, title, flush=True)


def room_game(browser, count):
    names = ['East', 'West', 'North', 'South'][:count]
    host = start(browser, names[0])
    host.click('#online')
    host.click('#make')
    host.wait_for_selector('#copy')
    assert not host.locator('#start').count()
    players = [host]
    for i, name in enumerate(names[1:], 1):
        guest = join(browser, name, host.url, by_code=i != 1)
        assert snapshot(guest)['seat'] == i
        players.append(guest)
    full = count == 2
    # In the two-player match a late spectator joins during round 12.
    spectator = None if full else join(browser, 'Viewer', host.url, by_code=True, watch=True)
    host.click('#start')
    wait_turn(host, 'East', 1)
    assert snapshot(host)['names'] == names
    for page in players[1:] + ([spectator] if spectator else []):
        page.wait_for_selector('#roll')
        assert page.is_disabled('#roll')
    throw(host)
    host.keyboard.press('2')
    until(host, "document.getElementById('hint').textContent.includes('キープ 1')")
    throw(host)
    assert snapshot(host)['game']['held'] == [False, True, False, False, False]
    commit_during_disconnect(host, players[1])
    # A Yacht and a Big Straight can never both score. Consume a guaranteed
    # zero through the normal role-selection and single confirmation flow.
    throw(players[1])
    zero = 10 if len(set(snapshot(players[1])['game']['dice'])) == 1 else 11
    assert commit(players[1], zero) == 0
    until(host, 'i=>states.at(-1).game.players[1].card[i]===0', arg=zero)
    for i in range(2, count):
        wait_turn(players[i], names[i], 1)
        if i == count-1:
            check_replays(players[i])
            reload_seat(players[i])
            wait_turn(players[i], names[i], 1)
        throw(players[i])
        commit(players[i], 6)
    wait_turn(host, 'East', 2)
    for page in players + ([spectator] if spectator else []):
        until(page, "document.querySelector('#round b')?.textContent === '2'")
        assert snapshot(page)['game'] == snapshot(host)['game']
        check_replays(page)
        if page != host:
            assert page.is_disabled('#roll')
    print('Online first round, reconnect and zero', count, 'players', flush=True)
    if full:
        for rnd in range(2, 13):
            for seat, player in enumerate(players):
                wait_turn(player, names[seat], rnd)
                if rnd == 12 and not spectator:
                    spectator = join(browser, 'Viewer', host.url, by_code=True, watch=True)
                    spectator.wait_for_selector('#roll')
                    assert spectator.is_disabled('#roll')
                    assert snapshot(spectator)['game'] == snapshot(host)['game']
                throw(player)
                card = snapshot(player)['game']['players'][seat]['card']
                assert card.count(None) == 13-rnd
                commit(player, card.index(None))
            print('Online round', rnd, flush=True)
        result_and_rematch(players, spectator)
    host.click('#menuBtn')
    host.click('#quit')
    host.click('#exit')
    for page in players[1:] + [spectator]:
        page.wait_for_selector('#leave')
        assert snapshot(page)['game'] is None
        assert snapshot(page)['names'] == names[1:]
    print('Online exit', count, 'players, spectator and host', flush=True)
    for page in players + [spectator]:
        page.context.close()


def online(browser):
    seats = int(os.environ.get('SEATS', 0))
    assert seats in (0, 2, 3, 4)
    for count in [seats] if seats else [2, 3, 4]:
        room_game(browser, count)


def silent(browser):
    host = start(browser, 'East')
    host.click('#online')
    host.click('#make')
    host.wait_for_selector('#copy')
    guest = join(browser, 'West', host.url)
    host.click('#start')
    wait_turn(host, 'East', 1)
    # A sent throw whose reply never arrives must be recovered by sync
    # without a second throw, including when the old socket stays open.
    host.evaluate('window.dropResult=true')
    host.click('#roll')
    until(guest, 'states.at(-1).game.rolls===1')
    host.wait_for_selector('#scores .values:enabled')
    first = snapshot(guest)
    assert snapshot(host)['game'] == first['game'] and first['game']['rolls'] == 1
    assert host.evaluate("sent.slice(-2)") == ['throw', 'sync']
    assert int(host.inner_text('#cat6 .now')) == sum(first['game']['dice'])
    # A lost request instead of a lost reply leaves the cup usable again.
    host.evaluate('window.dropThrow=true')
    host.click('#roll')
    until(host, "sent.filter(op=>op==='sync').length===2 && !roll.disabled")
    assert snapshot(host)['game'] == snapshot(guest)['game'] == first['game']
    assert host.evaluate("sent.filter(op=>op==='throw').length") == 2
    throw(host)
    until(guest, 'states.at(-1).game.rolls===2')
    assert snapshot(host)['game'] == snapshot(guest)['game']
    print('Missing throw and missing reply both recover, no automatic retransmit', flush=True)
    # Losing both local compute paths cannot invalidate the room's third roll.
    host.route('**/rapier.wasm', lambda r: r.abort())
    host.evaluate("""() => {
        Worker.prototype.postMessage = () => { throw new Error('Worker unavailable') }
    }""")
    host.click('#roll')
    until(guest, 'states.at(-1).game.rolls===3')
    host.wait_for_selector('#scores .values:enabled')
    assert snapshot(host)['game'] == snapshot(guest)['game']
    assert int(host.inner_text('#cat6 .now')) == sum(snapshot(guest)['game']['dice'])
    assert host.inner_text('#roll') == '投球終了'
    print('Unavailable local simulation uses the authoritative room roll', flush=True)
    for p in (host, guest):
        p.context.close()


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', headless=True,
        args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling',
              '--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding'])
    try:
        print('Chromium', browser.version, flush=True)
        modes = {'cpu':cpu_match, 'online':online, 'four':four_seats, 'silent':silent}
        for name in ([os.environ['MODE']] if 'MODE' in os.environ else modes):
            modes[name](browser)
    finally:
        for ctx in browser.contexts:
            for page in ctx.pages:
                print('Remaining page', page.url, page.locator('body').inner_text()[:500], flush=True)
        print('Errors', errors, flush=True)
        browser.close()
    assert not errors
