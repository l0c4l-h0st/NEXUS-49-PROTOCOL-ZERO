"""Fast calibration run (no book output): python -m n49.quicksim MODE N [seed]."""

import random
import sys
import time
from collections import Counter

from .config import WINCAP, build_game
from .engine import Engine


def run(mode_name: str, n: int, seed: int = 1, force=None):
    game = build_game()
    mode = game.mode(mode_name)
    rng = random.Random(seed)
    eng = Engine(rng, game, WINCAP)
    total = base = 0
    hits = 0
    trig = Counter()
    maxw = 0
    t = time.time()
    sq = 0
    for _ in range(n):
        res = eng.play(mode, force)
        total += res.payout
        base += res.base_win
        sq += res.payout ** 2
        hits += res.payout > 0
        maxw = max(maxw, res.payout)
        if res.trigger:
            trig[res.trigger] += 1
        for lv in res.levels:
            trig["lvl_" + lv] += 1
    dt = time.time() - t
    cost = mode.cost * 100
    mean = total / n
    var = sq / n - mean ** 2
    print(f"{mode_name}: n={n} rtp={total / n / cost:.4f} base_rtp={base / n / cost:.4f} "
          f"hit={hits / n:.3f} std={var ** 0.5 / cost:.2f} max={maxw / 100:.1f}x "
          f"mean={mean / 100:.2f}x {n / dt:.0f} rounds/s")
    for k, v in sorted(trig.items()):
        print(f"   {k}: {v} (1 in {n / v:.0f})")
    return total / n


if __name__ == "__main__":
    mode = sys.argv[1]
    n = int(sys.argv[2])
    seed = int(sys.argv[3]) if len(sys.argv) > 3 else 1
    force = None
    if len(sys.argv) > 4:
        force = {"scatters": int(sys.argv[4])}
    run(mode, n, seed, force)
