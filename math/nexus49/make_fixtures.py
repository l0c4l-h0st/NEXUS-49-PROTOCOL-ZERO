"""Cross-language fixtures: rounds produced by the engine plus the board after
every board-changing event, computed by the Python reference (n49.replay).
The front-end test-suite rebuilds the same boards in TypeScript.

Usage (from math/nexus49):  python make_fixtures.py
"""

import json
import os
import random
import sys

GAME_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, GAME_DIR)

from n49.config import WINCAP, build_game  # noqa: E402
from n49.engine import Engine  # noqa: E402
from n49.replay import boards_after_events, verify_events  # noqa: E402

OUT = os.path.join(GAME_DIR, "..", "..", "frontend", "src", "lib", "game", "__fixtures__", "rounds.json")
BOARD_EVENTS = {"reveal", "tumble", "systemEvent", "crateOpen", "wildExpand", "rewrite"}
WANTED = {
    "tumble_with_fixed": lambda evs: any(e["type"] == "wildDischarge" for e in evs),
    "crate_open": lambda evs: any(e["type"] == "crateOpen" for e in evs),
    "rewrite": lambda evs: {e.get("sequence") for e in evs if e["type"] == "rewrite"} >= {"ROW_SHIFT", "LOCKDOWN"},
    "level_up": lambda evs: any(e["type"] == "levelUp" for e in evs),
    "system_events": lambda evs: any(e["type"] == "systemEvent" for e in evs) and any(e["type"] == "tumble" for e in evs),
    "wild_expand": lambda evs: any(e["type"] == "wildExpand" for e in evs),
    # the signature of the base game: a winning base spin multiplied by its cores
    "base_cores": lambda evs: not any(e["type"] in ("freeSpin", "systemEvent") for e in evs)
    and any(e["type"] == "spinWin" and e["coreMult"] > 1 and e["baseWin"] > 0 for e in evs),
}
PLANS = [("override", 0), ("dynamic", 0), ("dynamic", 6), ("dynamic", 5), ("chaos", 4), ("stable", 3), ("dynamic", 1), ("chaos", 0)]


def main():
    game = build_game()
    found = {}
    for mode, k in PLANS:
        for seed in range(400):
            if len(found) == len(WANTED):
                break
            res = Engine(random.Random(seed), game, WINCAP).play(game.mode(mode), {"scatters": k})
            for name, pred in WANTED.items():
                if name not in found and pred(res.events) and len(res.events) < 400:
                    verify_events(res.events, WINCAP, res.payout)
                    boards = boards_after_events(res.events)
                    expected = {str(i): b for i, (ev, b) in enumerate(zip(res.events, boards)) if ev["type"] in BOARD_EVENTS}
                    found[name] = {"mode": mode, "seed": seed, "payout": res.payout, "events": res.events, "boards": expected}
    missing = set(WANTED) - set(found)
    assert not missing, missing
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="UTF-8") as f:
        json.dump(found, f, separators=(",", ":"))
    print(f"wrote {OUT} ({os.path.getsize(OUT) // 1024} KiB): {sorted(found)}")


if __name__ == "__main__":
    main()
