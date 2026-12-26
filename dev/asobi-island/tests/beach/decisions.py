"""Keyboard fixtures for the first human against three level-2 CPUs on seed 4.

A segment starts with a duration in simulation ticks. The remaining symbols
are keys held together for that duration. A bare duration releases all keys.
Only inspect the simulation after the sequence, never write to the game or
construct synthetic pads. This also exercises simultaneous control changes.
"""
import re

KEYS = {"A": "Space", "B": "x", "<": "ArrowLeft", ">": "ArrowRight",
        "^": "ArrowUp", "v": "ArrowDown"}

ROUTES = {
    # Start the second run, cross the fast gate, then brake before the cliff.
    1: ("478 192A 92B", "p.earned===600 && p.drop<0 && p.stopped>0"),
    # Four strides in the wake let a late starter dive from a distance.
    2: ("141 1A 14 " + "8> 8< " * 8 + "8> 1B 31", "p.slingshot && p.grab>=0"),
    # Three jumps, then stay submerged until the current reaches the ring.
    3: ("113 2A 121 2A 120 2A 120 33B 1", "p.jets===1 && p.clears===4"),
    4: ("104 13v> 22v 9 1A 12", "p.early && p.error<.359"),
    5: ("9> 190 23< 39", "p.mixes===1 && p.caught===3"),
    # Let the enemy commit a shot. A timed guard makes a one-tick tap gold.
    6: ("54 1B 8 1A 1", "p.counters===1 && p.hp===3 && s.shots.some(q=>q.player===i && q.charged)"),
    7: ("115 85A 101", "p.lost===12 && p.bonus===28"),
    8: ("502 4A 46 34A", "p.doubles===1"),
    10: ("24A< 91A 65B", "p.lifts===1 && p.jet && p.depth>1"),
    # Follow the shell's identity through the final two physical swaps.
    11: ("191 1> 2 1> 3 16A 301", "p.tag===0 && p.cursor===1 && p.bonus>=154"),
    12: ("222 25> 29<", "p.catches===1 && p.ring"),
    13: ("17< 1A 116 " + "1B 11 " * 7 + "1B 48 1A 107", "p.ringAt>0 && p.bounce>0"),
    14: ("40 58A 23 6B", "p.giant>1000 && p.ambush===122"),
    15: ("24 27A 1", "p.bold && s.privateFrom===0 && p.chipRound<0 && !s.scores.some(Boolean)"),
    # Follow a competitor's public trail, dig at its tip.
    16: ("95> 12>^ 18>v 18v 18A", "p.claims===1 && p.score>=18"),
    # Jump, turn, and level the board on both gold ramps and then the red one.
    17: ("12> 9 1> 79 6A 7AB 1B 22<B 1B 69 6A 7AB 1B 23<B 3< 59 6A 13AB 18B 28",
         "p.rubies===1 && p.tricks===3"),
    51: ("114 1A 41 1B 41 1A 62 1A", "p.restored===1 && p.combo===3"),
    52: ("1>A 3 1> 21A", "p.bonus===10 && p.served===1"),
    53: ("99 9^ 20 1A", "p.pairs===1 && !p.scope && p.bonus>=100"),
    54: ("1A 13 " * 6 + "1A 27 1B", "p.catches===1 && p.value>100"),
    55: ("49v 20vA 18v", "p.crossed>=2 && p.stolen>=2"),
    56: ("56 1>A 35", "p.gift===14 && p.prizes===1"),
    57: ("45 1A 91 1B 14", "p.saved===1 && p.magnet"),
}


def check_decision(page, game, step, verify):
    route, expected = ROUTES[game]
    page.evaluate("window.lab.reset()")
    held = ""
    try:
        for part in route.split():
            frames, keys = re.fullmatch(r"(\d+)(.*)", part).groups()
            for button in held:
                if button not in keys:
                    page.keyboard.up(KEYS[button])
            for button in keys:
                if button not in held:
                    page.keyboard.down(KEYS[button])
            held = keys
            step(int(frames))
    finally:
        for button in held:
            page.keyboard.up(KEYS[button])
    verify(expected)
    if game == 15:
        step(188)
        verify("p.chipRound===0 && s.privateFrom===undefined")
