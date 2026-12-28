from time import monotonic


def until(page, script, arg=None):
    # Playwright's built-in wait_for_function serializes via eval, blocked
    # by the live gateway CSP. Keep that policy intact for browser tests.
    timeout = monotonic() + 50
    while monotonic() < timeout:
        if page.evaluate(script, arg):
            return
        page.wait_for_timeout(60)
    raise AssertionError(script)
