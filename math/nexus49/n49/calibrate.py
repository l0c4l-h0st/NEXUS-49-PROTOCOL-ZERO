"""Calibration: estimate every mode's RTP from conditional expectations.

RTP(mode) = sum_k P_mode(k scatters) * E[round payout | k] / cost
E[. | k] is estimated by simulation with the scatter count forced to k, which
is exactly how the publication pipeline samples rounds (one criteria bucket per
k, see tools/balance.py). Usage: python -m n49.calibrate [N_BASE] [N_BONUS]
"""

import random
import sys
from multiprocessing import Pool

from .config import WINCAP, build_game
from .engine import Engine


def _job(args):
    mode_name, force, n, seed = args
    game = build_game()
    mode = game.mode(mode_name)
    eng = Engine(random.Random(seed), game, WINCAP)
    tot = sq = base = capped = 0
    for _ in range(n):
        r = eng.play(mode, force)
        tot += r.payout
        sq += r.payout * r.payout
        base += r.base_win
        capped += r.capped
    return mode_name, (force or {}).get("scatters"), n, tot, sq, base, capped


def estimate(n_base: int = 40_000, n_bonus: int = 1_500, processes: int = 4):
    game = build_game()
    jobs = []
    seed = 1000
    for prof in ("stable", "dynamic", "chaos"):
        for k in (0, 1, 2):
            jobs.append((prof, {"scatters": k}, n_base, seed)); seed += 1
        for k, n in ((3, n_bonus * 2), (4, n_bonus), (5, n_bonus // 2), (6, n_bonus // 4)):
            jobs.append((prof, {"scatters": k}, n, seed)); seed += 1
    for buy in ("breach", "overclock", "collapse"):
        jobs.append((buy, None, n_bonus * 2, seed)); seed += 1
    with Pool(processes) as pool:
        results = pool.map(_job, jobs)
    cond = {}
    for mode_name, k, n, tot, sq, base, capped in results:
        mean = tot / n
        var = sq / n - mean * mean
        cond[(mode_name, k)] = {"n": n, "mean": mean / 100, "se": (var / n) ** 0.5 / 100,
                                "base": base / n / 100, "capped": capped}
    out = {}
    for mode in game.modes:
        if mode.buy_level:
            c = cond[(mode.name, None)]
            out[mode.name] = {"rtp": c["mean"] / mode.cost, "mean": c["mean"], "se": c["se"], "fair_cost": c["mean"] / 0.965}
            continue
        table = mode.scatter_table or game.profiles[mode.profile].scatter_table
        rtp = 0.0
        parts = {}
        for k in range(7):
            p = table.prob(k)
            c = cond[(mode.profile, k)]
            parts[k] = p * c["mean"]
            rtp += parts[k]
        out[mode.name] = {"rtp": rtp / mode.cost, "parts": {k: v / mode.cost for k, v in parts.items()}}
    return cond, out


def solve(cond: dict, target: float = 0.968, ratios=(6.0, 40.0)) -> dict:
    """Solve P(3) (with P4 = P3/r4, P5 = P3/r5, P6 and P0-2 as configured) so that
    the 1x mode RTP equals `target`, then the Boost factor for a 3x mode."""
    game = build_game()
    out = {}
    for prof in ("stable", "dynamic", "chaos"):
        table = game.profiles[prof].scatter_table
        p1, p2, p6 = table.prob(1), table.prob(2), table.prob(6)
        e = {k: cond[(prof, k)]["mean"] for k in range(7)}
        r4, r5 = ratios
        unit = e[3] + e[4] / r4 + e[5] / r5
        # P0 depends on P3 too; iterate.
        p3 = 0.004
        for _ in range(50):
            p0 = 1 - p1 - p2 - p3 * (1 + 1 / r4 + 1 / r5) - p6
            base = p0 * e[0] + p1 * e[1] + p2 * e[2]
            p3 = (target - base - p6 * e[6]) / unit
        bonus35 = p3 * unit
        f = (3 * target - base - p6 * e[6]) / bonus35
        out[prof] = {"p3": p3, "p4": p3 / r4, "p5": p3 / r5, "base": base, "bonus35": bonus35,
                     "pz": p6 * e[6], "boost_factor": f}
    return out


if __name__ == "__main__":
    nb = int(sys.argv[1]) if len(sys.argv) > 1 else 40_000
    nbo = int(sys.argv[2]) if len(sys.argv) > 2 else 1_500
    cond, out = estimate(nb, nbo)
    for key, c in sorted(cond.items(), key=lambda kv: (kv[0][0], kv[0][1] if kv[0][1] is not None else -1)):
        print(f"{key[0]:10s} k={key[1]}: mean={c['mean']:.3f}x +/- {c['se']:.3f} base={c['base']:.3f} capped={c['capped']} n={c['n']}")
    for name, o in out.items():
        extra = ""
        if "parts" in o:
            extra = " | " + " ".join(f"k{k}:{v:.3f}" for k, v in o["parts"].items())
        if "fair_cost" in o:
            extra = f" | mean={o['mean']:.1f}x +/- {o['se']:.1f} -> cost@96.5%={o['fair_cost']:.1f}"
        print(f"{name:14s} RTP={o['rtp']:.4f}{extra}")
    for prof, s in solve(cond).items():
        print(f"SOLVE {prof}: P3=1/{1/s['p3']:.0f} ({round(s['p3']*1e7)}) P4=1/{1/s['p4']:.0f} ({round(s['p4']*1e7)}) "
              f"P5=1/{1/s['p5']:.0f} ({round(s['p5']*1e7)}) base={s['base']:.3f} bonus35={s['bonus35']:.3f} "
              f"pz={s['pz']:.4f} boost_factor={s['boost_factor']:.2f}")
