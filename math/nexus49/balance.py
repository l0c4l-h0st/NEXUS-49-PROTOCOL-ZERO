"""Lookup-table weighting for NEXUS 49 (replaces the SDK optimiser for this game).

Every simulated book belongs to one criteria (see game_config.py). The published
weight of a book is

    weight = P(criteria) * T / N(criteria)

where N is the number of books simulated for that criteria and T a large integer
scale. P(criteria) is:

  base modes   P(k)        = probability of k scatters on the reveal (k = 3..6),
                             from the mode's scatter table; the 3/4/5 values are
                             multiplied by one factor `s` solved so that the RTP of
                             the published table equals TARGET_RTP_EXACT
               P(wincap)   = MAXWIN_FREQUENCY of the mode (design value)
               P(k0)       = everything else
  boost modes  same, except P(k6): it is lowered so that the total probability
               of reaching PROTOCOL ZERO per round (k6 books + max-win books that
               go through it) equals that of the matching 1x mode. BOOST must
               never increase the chance of PROTOCOL ZERO.
  purchasable  the price is a fixed round number (config.BUY_COSTS / SPIN_COSTS)
  modes        P(bigwin)   = FEATURE_BIGWIN_P (modes with that criteria only)
               P(wincap)   = solved so that the RTP equals TARGET_RTP_EXACT; it
                             must fall between 1 / 10,000,000 and 1 / 5,000, which
                             fails loudly if the bonus content pays too much (or
                             far too little) for its price
               P(bonus) or P(spin) = 1 - P(wincap) - P(bigwin)

The resulting RTP is computed exactly (integer arithmetic) from the written table.
"""

import csv
import json
import math
import os
from fractions import Fraction

from game_config import GAME
from n49.config import WINCAP_X

TARGET_RTP_EXACT = Fraction(96699, 100000)  # as close to 96.70% as possible, never above
RTP_CEILING = Fraction(967, 1000)
SCALE = 2**60  # total weight of a table (fits in uint64 with margin)
FEATURE_MAXWIN_P_RANGE = (Fraction(1, 10_000_000), Fraction(1, 5_000))

# Probability of a max-win round per base-mode spin (design values; the Stake
# Engine guideline is "typically more frequent than 1 in 10,000,000").
# CHAOS is limited by the volatility risk check (std <= 60): at 100,000x the max
# win alone adds P * 1e10 to the variance.
MAXWIN_FREQUENCY = {
    "stable": Fraction(1, 9_000_000),
    "dynamic": Fraction(1, 7_500_000),
    "chaos": Fraction(1, 6_000_000),
}


def maxwin_frequency(mode) -> Fraction:
    base = MAXWIN_FREQUENCY[mode.profile]
    return base * 3 if mode.boost else base


def read_books(library: str, mode_name: str):
    """Return [(id, criteria, payout_int)] in lookup-table order."""
    lut = os.path.join(library, "lookup_tables", f"lookUpTable_{mode_name}.csv")
    seg = os.path.join(library, "lookup_tables", f"lookUpTableSegmented_{mode_name}.csv")
    criteria = {}
    with open(seg, encoding="UTF-8") as f:
        for row in csv.reader(f):
            criteria[int(row[0])] = row[1]
    books = []
    with open(lut, encoding="UTF-8") as f:
        for row in csv.reader(f):
            book_id, payout = int(row[0]), int(row[2])
            books.append((book_id, criteria[book_id], payout))
    return books


def protocol_share(library: str, mode_name: str, books, stats) -> dict:
    """Fraction of the books of each criteria that reach PROTOCOL ZERO.

    Read from the SDK force record, where gamestate.record_round files every
    bonus level a book enters under the search key {"level": <level>}.
    """
    path = os.path.join(library, "forces", f"force_record_{mode_name}.json")
    with open(path, encoding="UTF-8") as f:
        records = json.load(f)
    ids = set()
    for rec in records:
        keys = {k["name"]: k["value"] for k in rec["search"]}
        if keys.get("level") == "protocol":
            ids.update(rec["bookIds"])
    counts = {c: 0 for c in stats}
    for bid, crit, _ in books:
        if bid in ids:
            counts[crit] += 1
    return {c: Fraction(counts[c], stats[c]["n"]) for c in stats}, ids


def bucket_stats(books):
    stats = {}
    for _, crit, pay in books:
        n, s = stats.get(crit, (0, 0))
        stats[crit] = (n + 1, s + pay)
    return {c: {"n": n, "mean": Fraction(s, n)} for c, (n, s) in stats.items()}


def solve_base(mode, stats, cost: Fraction, share: dict = None, protocol_target: Fraction = None):
    sc = (mode.scatter_table or GAME.profiles[mode.profile].scatter_table).as_dict()
    total = sum(sc.values())
    p = {k: Fraction(sc.get(k, 0), total) for k in (3, 4, 5, 6)}
    p_cap = maxwin_frequency(mode)
    if protocol_target is not None:
        # Only k6 and max-win books can reach PROTOCOL ZERO (level-ups stop at
        # SYSTEM COLLAPSE); with that, P(k6) is fixed by the target directly.
        assert share["k6"] == 1 and all(share[c] == 0 for c in ("k0", "k3", "k4", "k5")), share
        p6 = protocol_target - p_cap * share["wincap"]
        assert 0 < p6 <= p[6], (mode.name, float(p6), float(p[6]))
        p[6] = p6
    m = {c: v["mean"] / 100 for c, v in stats.items()}
    fixed = p_cap * m["wincap"] + p[6] * m["k6"] + (1 - p_cap - p[6]) * m["k0"]
    slope = sum(p[k] * (m[f"k{k}"] - m["k0"]) for k in (3, 4, 5))
    s = (TARGET_RTP_EXACT * cost - fixed) / slope
    probs = {
        "wincap": p_cap,
        "k6": p[6],
        "k5": s * p[5],
        "k4": s * p[4],
        "k3": s * p[3],
    }
    probs["k0"] = 1 - sum(probs.values())
    assert s > 0 and probs["k0"] > 0, (mode.name, s)
    return probs, {"scatter_scale": float(s)}


# Probability of a round in [10,000x, max win) for feature modes that have a
# "bigwin" criteria (see game_config.FEATURE_BIGWIN_QUOTA): a design value that
# continues the natural tail of the mode (no gap below the max win).
FEATURE_BIGWIN_P = {"breach": Fraction(1, 40_000)}


def solve_feature(mode, stats):
    """Purchasable mode with a fixed price: solve P(max win) for the target RTP."""
    main = "bonus" if mode.buy_level else "spin"
    cost = Fraction(mode.cost).limit_denominator()
    m_b = stats[main]["mean"] / 100
    m_c = stats["wincap"]["mean"] / 100
    p_big = FEATURE_BIGWIN_P.get(mode.name, Fraction(0)) if "bigwin" in stats else Fraction(0)
    big = p_big * (stats["bigwin"]["mean"] / 100 - m_b) if p_big else Fraction(0)
    p = (TARGET_RTP_EXACT * cost - m_b - big) / (m_c - m_b)
    lo, hi = FEATURE_MAXWIN_P_RANGE
    assert lo <= p <= hi, (
        f"{mode.name}: price {float(cost):g}x needs P(max win) = {float(p):.3g}, outside "
        f"[1/{float(1 / lo):,.0f}, 1/{float(1 / hi):,.0f}]: mean {float(m_b):.2f}x vs target "
        f"{float(TARGET_RTP_EXACT * cost):.2f}x, retune the content"
    )
    probs = {"wincap": p, main: 1 - p - p_big}
    if p_big:
        probs["bigwin"] = p_big
    return probs, {"cost": float(cost)}


def integer_weights(books, stats, probs):
    per_book = {c: probs[c] * SCALE / stats[c]["n"] for c in stats}
    return [(bid, int(per_book[crit]), pay) for bid, crit, pay in books]


def exact_rtp(weighted, cost) -> Fraction:
    tw = sum(w for _, w, _ in weighted)
    tp = sum(w * pay for _, w, pay in weighted)
    return Fraction(tp, tw * 100) / cost


def balance_mode(library: str, publish: str, mode, protocol_target: Fraction = None) -> dict:
    books = read_books(library, mode.name)
    stats = bucket_stats(books)
    share, protocol_ids = protocol_share(library, mode.name, books, stats)
    if mode.buy_level or mode.feature_spin:
        probs, extra = solve_feature(mode, stats)
        cost = Fraction(mode.cost).limit_denominator()
        assert all(v == 0 for v in share.values()), "a purchased mode must never reach PROTOCOL ZERO"
    else:
        cost = Fraction(mode.cost).limit_denominator()
        probs, extra = solve_base(mode, stats, cost, share, protocol_target)
    weighted = integer_weights(books, stats, probs)
    rtp = exact_rtp(weighted, cost)
    assert rtp <= RTP_CEILING, (mode.name, float(rtp))
    assert rtp >= Fraction(960, 1000), (mode.name, float(rtp))

    out = os.path.join(publish, f"lookUpTable_{mode.name}_0.csv")
    tmp = out + ".tmp"
    with open(tmp, "w", encoding="UTF-8") as f:
        for bid, w, pay in weighted:
            f.write(f"{bid},{w},{pay}\n")
    os.replace(tmp, out)  # atomic: readers never see a partial table

    tw = sum(w for _, w, _ in weighted)
    capped = sum(w for _, w, pay in weighted if pay >= WINCAP_X * 100)
    # probability of PROTOCOL ZERO per round, from the published integer weights
    protocol_p = Fraction(sum(w for bid, w, _ in weighted if bid in protocol_ids), tw)
    return {
        "mode": mode.name,
        "cost": float(cost),
        "rtp": float(rtp),
        "rtp_exact": f"{rtp.numerator}/{rtp.denominator}",
        "books": len(books),
        "criteria": {
            c: {
                "books": stats[c]["n"],
                "mean_x": round(float(stats[c]["mean"] / 100), 4),
                "probability": float(probs[c]),
                "one_in": round(float(1 / probs[c]), 1) if probs[c] > 0 else None,
            }
            for c in stats
        },
        "maxwin_probability": capped / tw,
        "maxwin_one_in": round(tw / capped) if capped else None,
        "protocol_probability": float(protocol_p),
        "protocol_one_in": round(float(1 / protocol_p), 1) if protocol_p else None,
        "_protocol_exact": protocol_p,
        **extra,
    }


def balance_all(config, modes=None) -> dict:
    library = config.library_path
    publish = config.publish_path
    results = {}
    protocol = {}  # profile -> exact P(PROTOCOL ZERO) per round of its 1x mode
    # 1x modes first: their PROTOCOL ZERO probability is the target of their boost mode.
    def purchased(m):
        return m.buy_level is not None or m.feature_spin

    for mode in sorted(GAME.modes, key=lambda m: (m.boost, purchased(m))):
        if mode.boost and mode.profile not in protocol:
            base = next(m for m in GAME.modes if m.profile == mode.profile and not m.boost and not purchased(m))
            protocol[mode.profile] = balance_mode(library, publish, base)["_protocol_exact"]
        if modes and mode.name not in modes:
            continue
        # one part per billion below the 1x mode, so integer rounding can never put BOOST above it
        target = protocol[mode.profile] * (1 - Fraction(1, 10**9)) if mode.boost else None
        results[mode.name] = balance_mode(library, publish, mode, target)
        if not mode.boost and not purchased(mode):
            protocol[mode.profile] = results[mode.name]["_protocol_exact"]
        r = results[mode.name]
        pz = f"  PROTOCOL ZERO 1 in {1 / r['protocol_probability']:,.0f}" if r["protocol_probability"] else ""
        print(f"[balance] {mode.name:14s} cost {r['cost']:>7g}x  RTP {r['rtp']*100:.4f}%  max win 1 in {r['maxwin_one_in']:,}{pz}")
    for mode in GAME.modes:
        if mode.boost and mode.name in results:
            assert results[mode.name]["_protocol_exact"] <= protocol[mode.profile], mode.name
    for r in results.values():
        r.pop("_protocol_exact")
    return results
