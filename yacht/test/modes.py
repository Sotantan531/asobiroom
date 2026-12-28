"""Run after npm run build and PORT=3391 node test/gateway.mjs --serve, exclusively against localhost."""
from polling import until
import json
import os
import re
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:3391/dev/yacht/'
KEY = 'asobiroom.dev.yacht.v1.'
errors = []


def start(browser, name, url=BASE, speed=1000):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1)
    context.route('**/*', lambda r: r.continue_() if r.request.url.startswith(BASE) else r.abort())
    page = context.new_page()
    page.set_default_timeout(25000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
    page.on('console', lambda msg: print(name, 'console:', msg.text, flush=True) if msg.type == 'error' else None)
    page.add_init_script("""
        localStorage.setItem('asobiroom.dev.profile.v2', JSON.stringify({name:NAME}))
        localStorage.setItem('asobiroom.dev.yacht.v1.learned','true')
        localStorage.setItem('asobiroom.dev.yacht.v1.settings',JSON.stringify({
          quality:'low',haptic:false,reduced:true,speed:SPEED
        }))
        // Observe real application messages without changing their order or contents.
        window.rolls = []; window.states = []; window.decisions = []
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
            this.addEventListener('message', e => states.push(JSON.parse(e.data)))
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
    zero = page.locator('#confirm').evaluate('el => el.classList.contains("danger")')
    page.click('#confirm')
    if zero:
        page.click('#zero')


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


def online(browser):
    host = start(browser, 'East')
    host.click('#online')
    host.click('#make')
    host.wait_for_selector('#copy')
    code = parse_qs(urlsplit(host.url).query)['room'][0]
    assert re.fullmatch('[A-Z0-9]{8}', code)
    guest = start(browser, 'West', host.url)
    assert guest.input_value('#code') == code
    guest.click('#join')
    host.wait_for_selector('#start')
    spectator = start(browser, 'Viewer')
    spectator.click('#online')
    spectator.fill('#code', code)
    spectator.click('#watch')
    spectator.wait_for_selector('#copy')
    peers = [host,guest,spectator]
    host.click('#start')
    wait_turn(host, 'East', 1)
    for page in [guest, spectator]:
        page.wait_for_selector('#roll')
        assert page.is_disabled('#roll')
    throw(host)
    host.keyboard.press('2')
    until(host, "document.getElementById('hint').textContent.includes('キープ 1')")
    throw(host)
    commit(host, 6)
    wait_turn(guest, 'West', 1)
    throw(guest)
    commit(guest, 10)
    wait_turn(host, 'East', 2)
    for page in peers:
        until(page, 'rolls.length === 3 && states.at(-1).game?.round === 2')
        until(page, "document.querySelector('#round b')?.textContent === '2'")
        assert page.evaluate('rolls') == host.evaluate('rolls')
        assert page.evaluate('states.at(-1).game') == host.evaluate('states.at(-1).game')
        for event, dice in zip(page.evaluate("states.filter(s=>s.event?.kind==='throw')"), page.evaluate('rolls'), strict=True):
            game = event['game']
            assert dice == [v for v, held in zip(game['dice'], game['held']) if not held]
        assert not page.evaluate('states.some(s=>s.error)')
    # Reload reuses the tab token, retaining the seat and authoritative card.
    guest.reload()
    guest.click('#join')
    until(guest, "states.at(-1)?.seat === 1 && states.at(-1)?.game?.round === 2")
    host.click('#menuBtn')
    host.click('#quit')
    host.click('#exit')
    guest.wait_for_selector('#leave')
    spectator.wait_for_selector('#leave')
    print('Online pass. Three clients, synchronized rolls', host.evaluate('rolls'), flush=True)
    for page in peers:
        page.context.close()


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', headless=True,
        args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling',
              '--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding'])
    try:
        print('Chromium', browser.version, flush=True)
        modes = {'cpu':cpu_match, 'online':online, 'four':four_seats}
        for name in ([os.environ['MODE']] if 'MODE' in os.environ else modes):
            modes[name](browser)
    finally:
        for ctx in browser.contexts:
            for page in ctx.pages:
                print('Remaining page', page.url, page.locator('body').inner_text()[:500], flush=True)
        print('Errors', errors, flush=True)
        browser.close()
    assert not errors
