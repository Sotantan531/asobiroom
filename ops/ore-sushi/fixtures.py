"""Deterministic draws for repeatable browser photographs and video length.
Only the single-word route draw is pinned. All other calls use Web Crypto.
Use the unmodified RNG in smoke.py and rush.py.
"""

import json


def route_draws(seeds):
    return """
    (() => {
      const draws = %s
      const original = crypto.getRandomValues.bind(crypto)
      crypto.getRandomValues = (buf) => {
        if (draws.length && buf instanceof Uint32Array && buf.length === 1) {
          buf[0] = draws.shift()
          return buf
        }
        return original(buf)
      }
    })()
    """ % json.dumps(seeds)
